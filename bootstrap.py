"""Start the helper with an existing Python and optional local packages."""
from pathlib import Path
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
PACKAGES = ROOT / ".webvoice-packages" / f"{sys.version_info.major}.{sys.version_info.minor}"
CHECK = ("import aiohttp.web, edge_tts, inspect; "
         "assert 'handler_cancellation' in inspect.signature(aiohttp.web.run_app).parameters; "
         "assert 'boundary' in inspect.signature(edge_tts.Communicate).parameters")


def compatible(env):
    try:
        result = subprocess.run([sys.executable, "-B", "-c", CHECK], env=env, cwd=ROOT, timeout=20,
                                stderr=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
        return result.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def prepare():
    env = os.environ.copy()
    env["PYTHONPATH"] = os.pathsep.join(filter(None, [str(PACKAGES), env.get("PYTHONPATH")]))
    if compatible(env):
        return env
    print("正在将语音和网络依赖安装到项目的 .webvoice-packages 目录。", flush=True)
    subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
                    "--target", str(PACKAGES), "--upgrade", "--no-compile",
                    "-r", str(ROOT / "requirements.txt")], check=True)
    if not compatible(env):
        raise RuntimeError("依赖版本不兼容。请检查 requirements.txt。")
    return env


def main():
    os.chdir(ROOT)
    flags = sys.argv[1:]
    if "--unregister" in flags:
        from native_setup import unregister
        unregister()
        return 0
    if sys.version_info < (3, 10):
        print("请先安装 Python 3.10 或以上版本。")
        return 1
    try:
        print(f"Python {sys.version.split()[0]} | {sys.executable}", flush=True)
        env = prepare()
        if "--setup" in flags:
            from native_setup import register
            register()
            return 0
    except (OSError, subprocess.CalledProcessError, RuntimeError) as exc:
        print("助手准备失败。请确认已经完整解压、安装 Python，且可以访问 Python 软件源。", exc)
        print("仍可加载 extension 文件夹，使用本机朗读和摘要。")
        return 1
    return subprocess.call([sys.executable, "-B", "-X", "utf8", str(ROOT / "voice_server.py"), *flags],
                           env=env)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        pass
