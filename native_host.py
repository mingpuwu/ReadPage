"""Chrome native messaging. One sequential connection per player or image job."""
import asyncio
import base64
import json
import os
import struct
import sys

from bootstrap import PACKAGES
from native_setup import origin

sys.path.insert(0, str(PACKAGES))
import vision
from voice_server import synthesize, valid_speech


def read_message(stream):
    size = stream.read(4)
    if not size:
        return None
    if len(size) != 4:
        raise ValueError("Truncated header")
    length, = struct.unpack("=I", size)
    if not 0 < length <= 3_100_000:
        raise ValueError("Invalid message size")
    payload = stream.read(length)
    if len(payload) != length:
        raise ValueError("Truncated message")
    data = json.loads(payload.decode("utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Expected object")
    return data


def write_message(stream, data):
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(payload) >= 1024 * 1024:
        payload = b'{"error":"result"}'
    stream.write(struct.pack("=I", len(payload)) + payload)
    stream.flush()


async def handle(data, output, speak=synthesize, analyze=vision.ask):
    if data.get("kind") == "check":
        write_message(output, {"python": sys.version.split()[0]})
        return
    if data.get("kind") == "vision":
        _, result = await vision.interpret(data, vision.configured_keys(), analyze)
        write_message(output, result)
        return
    args = (data.get("text"), data.get("voice"), data.get("rate"))
    if data.get("kind") != "speech" or not valid_speech(*args):
        write_message(output, {"error": "invalid"})
        return
    try:
        audio, times = await asyncio.wait_for(speak(*args), 20)
    except Exception:
        write_message(output, {"error": "speech"})
        return
    # Stay below Chrome's 1 MiB native-to-browser frame limit after base64.
    step = 512 * 1024
    for start in range(0, len(audio), step):
        part = base64.b64encode(audio[start:start + step]).decode("ascii")
        write_message(output, {"audio": part, "more": True})
    write_message(output, {"times": times})


async def main():
    if len(sys.argv) < 2 or sys.argv[1] != origin():
        return 1
    if os.name == "nt":
        import msvcrt
        for stream in (sys.stdin, sys.stdout):
            msvcrt.setmode(stream.fileno(), os.O_BINARY)
    try:
        while (request := read_message(sys.stdin.buffer)) is not None:
            await handle(request, sys.stdout.buffer)
    except (OSError, ValueError, RecursionError):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
