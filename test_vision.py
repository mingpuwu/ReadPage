"""Offline tests, including the loopback handler without a network listener."""
import base64
import json
import unittest
from types import SimpleNamespace

from aiohttp import web
import vision

IMAGE = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xfftest\xff\xd9").decode()


def immediate(coroutine):
    try:
        coroutine.send(None)
    except StopIteration as result:
        return result.value
    raise AssertionError("Unexpected network I/O")


class VisionTests(unittest.TestCase):
    def test_providers(self):
        glm = vision.payload("glm", IMAGE, "chart")
        self.assertEqual(glm["messages"][0]["content"][0]["image_url"]["url"], IMAGE)
        gpt = vision.payload("openai", IMAGE, "ocr")
        self.assertEqual(gpt["input"][0]["content"][1]["image_url"], IMAGE)
        self.assertFalse(gpt["store"])
        self.assertEqual(vision.extract_answer("glm", {"choices":[{"message":{"content":"示例"}}]}), "示例")
        value = {"output":[{"type":"message","content":[{"type":"output_text","text":"示例"}]}]}
        self.assertEqual(vision.extract_answer("openai", value), "示例")
        with self.assertRaises(ValueError):
            vision.extract_answer("openai", {"output":[]})

    def test_security_and_delivery(self):
        calls = []

        async def generate(*args):
            calls.append(args)
            return "图中信息"

        app = web.Application()
        vision.register(app, 18473, {"glm":"fake-secret"}, "01234567", generate)
        post = next(r.handler for r in app.router.routes() if r.method=="POST")
        data = dict(provider="glm", task="chart", image=IMAGE)

        async def body():
            return data

        req = SimpleNamespace(method="POST", host="127.0.0.1:18473", content_type="application/json",
                              headers={"Origin":"https://example.org"}, json=body)
        self.assertEqual(immediate(post(req)).status, 403)
        req.headers["Origin"]="chrome-extension://"+"k"*32
        self.assertEqual(immediate(post(req)).status, 403)
        req.headers["X-WebVoice-Code"]="01234567"
        data["image"]="https://example.org/photo"
        self.assertEqual(immediate(post(req)).status, 400)
        data.update(image=IMAGE,provider="openai")
        self.assertEqual(immediate(post(req)).status, 409)
        self.assertEqual(calls, [])
        data["provider"]="glm"
        response=immediate(post(req))
        self.assertEqual(response.status, 200)
        self.assertEqual(json.loads(response.body)["text"], "图中信息")
        self.assertNotIn(b"fake-secret",response.body)
        self.assertEqual(calls,[("glm","fake-secret",IMAGE,"chart")])