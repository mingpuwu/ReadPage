"""Optional loopback bridge for the user's installed edge-tts package."""
import asyncio
import json
import re
from aiohttp import web
from pathlib import Path
import os
import subprocess
import webbrowser
import vision
import secrets
import sys
from getpass import getpass

VOICES = {"xiaoxiao": "zh-CN-XiaoxiaoNeural", "yunxi": "zh-CN-YunxiNeural",
          "jenny": "en-US-JennyNeural"}
PORT = 18473


def valid_speech(text, name, rate):
    return (isinstance(text, str) and 0 < len(text.strip()) <= 600
            and isinstance(name, str) and name in VOICES
            and type(rate) in (int, float) and 0.75 <= rate <= 2)


async def synthesize(text, name, rate):
    import edge_tts
    speaker = edge_tts.Communicate(text, voice=VOICES[name],
                                   rate=f"{round(rate * 100) - 100:+d}%",
                                   connect_timeout=6, receive_timeout=12)
    audio = bytearray()
    times = []
    async for item in speaker.stream():
        if item["type"] == "audio":
            audio.extend(item["data"])
        elif item["type"] == "SentenceBoundary":
            times.append(round(item["offset"] / 10_000_000, 3))
    if not audio:
        raise ValueError("No audio")
    return bytes(audio), times


def make_app(generate=synthesize, keys=None, code=None, vision_generate=vision.ask):
    app = web.Application(client_max_size=3_100_000)
    limit = asyncio.Semaphore(2)

    async def speech(request):
        origin = request.headers.get("Origin", "")
        if (request.host != f"127.0.0.1:{PORT}" or
                not re.fullmatch(r"chrome-extension://[a-p]{32}", origin)):
            return web.Response(status=403)
        headers = {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Private-Network": "true",
            "Access-Control-Expose-Headers": "X-Sentences",
            "Cache-Control": "no-store",
            "Vary": "Origin",
        }
        if request.method == "OPTIONS":
            return web.Response(status=204, headers=headers)
        if (request.content_length or 0)>8192:
            return web.Response(status=413, headers=headers)
        if request.content_type != "application/json":
            return web.Response(status=415, headers=headers)
        try:
            data = await request.json()
            text, name, rate = data["text"], data["voice"], data["rate"]
            if not valid_speech(text, name, rate):
                raise ValueError()
        except (KeyError, ValueError, TypeError):
            return web.Response(status=400, headers=headers)
        try:
            async with limit:
                audio, times = await asyncio.wait_for(generate(text, name, rate), 20)
        except Exception as exc:
            # Do not log page content or upstream URLs.
            print("Speech request failed:", type(exc).__name__, flush=True)
            return web.Response(status=502, headers=headers)
        headers["X-Sentences"] = json.dumps(times)
        return web.Response(body=audio, content_type="audio/mpeg", headers=headers)

    app.router.add_options("/speech", speech)
    app.router.add_post("/speech", speech)
    async def demo(request):
        if request.host != f"127.0.0.1:{PORT}":
            return web.Response(status=403)
        return web.Response(text=Path(__file__).with_name("demo.html").read_text(encoding="utf-8"),
                            content_type="text/html",headers={"Cache-Control":"no-store",
                            "X-Frame-Options":"DENY","Referrer-Policy":"no-referrer"})

    app.router.add_get("/demo", demo)
    vision.register(app, PORT, keys or {}, code, generate=vision_generate)
    return app


def ready(message):
    url = f"http://127.0.0.1:{PORT}/demo"
    print(message, flush=True)
    print("WebVoice test page:", url, flush=True)
    if "--demo" not in sys.argv:
        return
    if os.name == "nt":
        for folder in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
            base = os.getenv(folder)
            if base:
                chrome = Path(base) / "Google" / "Chrome" / "Application" / "chrome.exe"
                if chrome.is_file():
                    try:
                        subprocess.Popen([str(chrome),url])
                        return
                    except OSError:
                        continue
    webbrowser.open(url)


if __name__ == "__main__":
    print("WebVoice | Online voices send speech text to Microsoft. Ctrl+C to stop.")
    keys = vision.configured_keys()
    if "--key" in sys.argv:
        provider = input("Provider [1 = GLM, 2 = OpenAI]: ").strip()
        if provider not in ("1", "2"):
            raise SystemExit("Please enter 1 or 2.")
        keys["glm" if provider == "1" else "openai"] = getpass("API Key (hidden, this run only): ").strip()
    code = f"{secrets.randbelow(100_000_000):08d}"
    configured = [k for k,v in keys.items() if v]
    if configured:
        print("Vision providers:", ", ".join(configured))
        print("Vision code:", code, flush=True)
    else:
        print("Cloud vision not configured. For cloud models close this window and use StartVision.cmd.")
    try:
        web.run_app(make_app(keys=keys, code=code), host="127.0.0.1", port=PORT,
                    access_log=None, handler_cancellation=True, print=ready)
    except OSError as exc:
        raise SystemExit(f"WebVoice could not start on port {PORT}. Close any other helper window first. ({exc.errno})")
