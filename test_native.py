import base64
import io
import struct
import unittest
from unittest.mock import patch

import native_host as host
from test_vision import IMAGE


class NativeTests(unittest.IsolatedAsyncioTestCase):
    def test_framing(self):
        data = {"text": "中文\r\n消息"}
        stream = io.BytesIO()
        host.write_message(stream, data)
        stream.seek(0)
        self.assertEqual(host.read_message(stream), data)
        self.assertIsNone(host.read_message(stream))
        for invalid in [b"x", struct.pack("=I", 4)+b"{}", struct.pack("=I", 4_000_000)]:
            with self.assertRaises(ValueError):
                host.read_message(io.BytesIO(invalid))

    async def test_wrong_origin(self):
        with patch.object(host.sys, "argv", ["host", "chrome-extension://"+"a"*32+"/"]):
            self.assertEqual(await host.main(), 1)

    async def test_speech(self):
        stream = io.BytesIO()
        audio = bytes(range(256))*5000
        async def speak(text, voice, rate):
            self.assertEqual((text, voice, rate), ("这是一句测试", "yunxi", 1))
            return audio, [0.5]
        request = dict(kind="speech", text="这是一句测试", voice="yunxi", rate=1)
        await host.handle(request, stream, speak=speak)
        stream.seek(0)
        result = bytearray()
        while (frame := host.read_message(stream)).get("more"):
            self.assertLess(len(frame["audio"]), 1024*1024)
            result.extend(base64.b64decode(frame["audio"]))
        self.assertEqual(result, audio)
        self.assertEqual(frame, {"times":[0.5]})

    async def test_vision_and_invalid_input(self):
        async def analyze(provider, key, image, task):
            self.assertEqual((provider,key,image,task), ("glm","fixture",IMAGE,"chart"))
            return "图片测试"
        stream = io.BytesIO()
        with patch.object(host.vision, "configured_keys", return_value={"glm":"fixture"}):
            for msg in [dict(kind="speech", voice="yunxi", rate=True, text="a"),
                        dict(kind="vision", provider="glm", image="invalid", task="chart"),
                        dict(kind="vision", provider="glm", image=IMAGE, task="chart")]:
                await host.handle(msg, stream, analyze=analyze)
        stream.seek(0)
        self.assertEqual(host.read_message(stream), {"error":"invalid"})
        self.assertEqual(host.read_message(stream), {"error":"invalid"})
        self.assertEqual(host.read_message(stream)["text"], "图片测试")
        self.assertNotIn(b"fixture", stream.getvalue())
