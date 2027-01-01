"""Register only this unpacked Chrome extension for the current Windows user."""
import hashlib
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
NAME = "com.webvoice.helper"
KEY = "Software\\Google\\Chrome\\NativeMessagingHosts\\" + NAME
DIRECTORY = ROOT / ".webvoice-native"
MANIFEST = DIRECTORY / (NAME + ".json")


def origin():
    # Chrome hashes the absolute Windows path as UTF-16, with an uppercase drive.
    path = str(ROOT / "extension")
    path = path[0].upper() + path[1:]
    digest = hashlib.sha256(path.encode("utf-16-le")).hexdigest()[:32]
    extension_id = "".join(chr(97 + int(char, 16)) for char in digest)
    return f"chrome-extension://{extension_id}/"


def register():
    import winreg
    if not (ROOT / "extension" / "manifest.json").is_file():
        raise FileNotFoundError("请先完整解压 extension 文件夹。")
    DIRECTORY.mkdir(exist_ok=True)
    launcher = DIRECTORY / "host.cmd"
    # Chrome owns the pipes. Never run the interactive bootstrap on this channel.
    python = sys.executable.replace("%", "%%")
    appdata = os.environ.get("APPDATA")
    if appdata and python.startswith(appdata + "\\"):
        python = "%APPDATA%" + python[len(appdata):]
    launcher.write_text(
        f'@echo off\n"{python}" -E -B -X utf8 "%~dp0..\\native_host.py" "%~1"\n',
        encoding="mbcs")
    manifest = {"name": NAME, "description": "WebVoice speech and image helper",
                "type": "stdio", "path": str(launcher), "allowed_origins": [origin()]}
    MANIFEST.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, KEY) as key:
        winreg.SetValueEx(key, "", 0, winreg.REG_SZ, str(MANIFEST))
    print("已注册听页助手，仅允许当前目录的 Chrome 扩展连接。", origin())
    print("请在 Chrome 加载或重新加载 extension 文件夹。以后可直接在网页上使用。")


def unregister():
    import winreg
    try:
        if winreg.QueryValue(winreg.HKEY_CURRENT_USER, KEY) == str(MANIFEST):
            winreg.DeleteKey(winreg.HKEY_CURRENT_USER, KEY)
            print("已取消注册当前目录的听页助手。")
            return
    except FileNotFoundError:
        pass
    print("当前目录没有已注册的助手。")
