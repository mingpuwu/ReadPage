"""Run real loopback requests with fake model and audio providers. No keys needed."""
import unittest
from aiohttp.test_utils import TestServer, TestClient
from voice_server import make_app, PORT
from test_vision import IMAGE


class BridgeTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.requests = []

        async def speak(text, voice, rate):
            self.requests.append((text, voice, rate))
            return b"test-audio", [0.0, 1.4]

        async def analyze(provider, key, image, task):
            self.requests.append((provider, image, task))
            return "图表测试通过"

        app = make_app(speak, {"glm": "fixture-key"}, "00007777", analyze)
        self.client = TestClient(TestServer(app))
        await self.client.start_server()
        self.addAsyncCleanup(self.client.close)
        self.headers = {"Host": f"127.0.0.1:{PORT}", "Origin": "chrome-extension://"+"a"*32}

    async def test_demo(self):
        r = await self.client.get("/demo", headers=self.headers)
        self.assertEqual(r.status, 200)
        html = await r.text()
        self.assertIn("<article>", html)
        self.assertIn("<canvas", html)
        self.assertNotIn("fixture-key", html)
        self.assertNotIn("00007777", html)
        self.assertFalse(self.requests)

    async def test_voice(self):
        data = {"text": "你好。欢迎使用听页。", "voice": "xiaoxiao", "rate": .9}
        r = await self.client.post("/speech", headers=self.headers, json=data)
        self.assertEqual(r.status, 200)
        self.assertEqual(r.headers["X-Sentences"], "[0.0, 1.4]")
        self.assertEqual(r.content_type,"audio/mpeg")
        self.assertEqual(await r.read(), b"test-audio")
        self.assertEqual(self.requests, [(data["text"],"xiaoxiao",.9)])
        r = await self.client.post("/speech",headers=self.headers,json=dict(data,rate=500))
        self.assertEqual(r.status,400)

    async def test_cloud(self):
        data = {"provider":"glm", "image":IMAGE, "task":"chart"}
        res = await self.client.options("/vision",headers=self.headers)
        self.assertEqual(res.status,204)
        self.assertIn("X-WebVoice-Code",res.headers["Access-Control-Allow-Headers"])
        res = await self.client.post("/vision", headers=self.headers, json=data)
        self.assertEqual(res.status,403)
        self.assertFalse(self.requests)
        self.headers["X-WebVoice-Code"]="00007777"
        res = await self.client.post("/vision",headers=self.headers,json=data)
        self.assertEqual(res.status,200)
        self.assertEqual((await res.json())["text"],"图表测试通过")
        self.assertEqual(self.requests,[("glm",IMAGE,"chart")])
        res = await self.client.post("/vision",headers=self.headers,json=dict(data,provider="openai"))
        self.assertEqual(res.status,409)

    async def test_origin(self):
        for path in ["/vision","/speech"]:
            r=await self.client.post(path,headers={**self.headers,"Origin":"https://example.org"},json={})
            self.assertEqual(r.status,403)
            r=await self.client.post(path,headers={**self.headers,"Host":"example.org"},json={})
            self.assertEqual(r.status,403)
        self.assertFalse(self.requests)
