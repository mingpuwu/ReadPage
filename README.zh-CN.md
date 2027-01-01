# 听页 · 网页朗读与摘要（ReadPage）

[English](README.md) | **简体中文** | [日本語](README.ja.md)

一款面向桌面版 Chrome 的扩展程序：一键提取当前网页正文，用语音朗读或先生成摘要再朗读；支持插入图片说明，并可通过本机模型或云端模型（智谱 / OpenAI）对网页配图做解读、图表分析与文字识别（OCR）。

- 仅使用本机声音朗读、正文摘要和 Chrome 本机读图时，**无需配置任何 API Key，也无需运行 Python 助手**。
- 微软在线语音与云端读图按需启动本机助手，不监听端口（自动模式），不设置开机启动。
- 适配桌面版 Chrome 116 及以上。

<p align="center">
  <img src="docs/screenshots/panel.png" width="260" alt="朗读正文">
  <img src="docs/screenshots/vision.png" width="260" alt="AI 读图">
  <img src="docs/screenshots/prefs.png" width="260" alt="声音设置">
</p>

## 功能一览

| 功能 | 说明 |
| --- | --- |
| 正文提取 | 从普通网页提取文章主体，过滤导航、广告、评论、图注、代码块与表格等 |
| 朗读 | 本机语音、浏览器在线语音、微软 Edge 在线语音（晓晓 / 云希 / Jenny） |
| 摘要 | 优先使用 Chrome 内置摘要模型；不可用时回退到本机关键句算法 |
| 图片说明 | 可选朗读图注、可访问性说明或替代文字（默认关闭） |
| AI 读图 | 概括图片、分析图表、提取文字；支持 Chrome 本机模型、智谱 GLM、OpenAI |
| 隐私保护 | 云端请求只含压缩后的单张图片和任务提示，不附加网页地址或正文 |

## 安装与更新

### 首次安装（Windows）

1. 将项目完整解压到固定目录（不要直接在压缩包内运行）。
2. 双击 `StartHere.cmd` 一次，注册当前 Windows 用户的 Chrome 本机助手（Native Messaging Host）。脚本会定位 `extension` 文件夹并尝试打开扩展管理页。
3. 在 Chrome 打开 `chrome://extensions/`，开启「开发者模式」，点击「加载未打包的扩展程序」，选择包含 `manifest.json` 的 `extension` 文件夹。
4. 在任意网页点击工具栏「听页」图标，打开侧边栏，点击右上角设置，选择声音后点「试听」。

> 安装器优先使用 uv 已安装的 Python 3.12，其次检查 `py` 和 `python`（3.10 及以上）。它不下载 Python，也不创建虚拟环境；仅在缺少兼容依赖时，通过 pip 将 `requirements.txt` 中的库安装到项目的 `.webvoice-packages` 目录。

### 从旧版更新

1. 覆盖或解压到原目录。
2. 重新运行 `StartHere.cmd`。
3. 在 `chrome://extensions/` 点击「听页」卡片上的重新加载按钮，关闭旧助手窗口，重新打开侧边栏。

### 仅使用本机能力

只使用本机朗读、正文摘要和 Chrome 本机读图时，可以跳过 `StartHere.cmd`，直接加载 `extension` 文件夹即可。

### 移动、修复与卸载

- 注册信息位于 `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.webvoice.helper`，指向项目下 `.webvoice-native` 中的配置，且仅允许当前扩展路径对应的扩展 ID 连接。
- 移动文件夹或更换 Python 后，重新运行 `StartHere.cmd` 即可修复注册，再从新目录加载扩展。
- 卸载：在项目目录运行 `.\RunHelper.cmd --unregister` 取消助手注册，再在 Chrome 扩展管理页移除「听页」。该命令仅取消当前项目的注册，不删除 Python 或其他库。

## 使用说明

### 朗读网页

1. 打开已加载完成的普通网页文章，点击工具栏「听页」图标，侧边栏显示标题、预计时长和正文。
2. **朗读正文**：从头依次播放正文，点击任意句子可从该句开始。
3. **总结并朗读**：生成当前正文摘要并自动播放。设置中可选简短、标准或详细。
4. 支持暂停/继续、上一句/下一句、进度条定位；修改声音或语速会从当前句重新播放；停止按钮可取消正在生成的摘要。
5. 在另一个标签页点击「听页」可切换文章；页面新增内容后可点侧边栏顶部刷新。保持侧边栏打开以继续播放。

### 声音设置

打开右上角设置，选择声音与语速后点「试听」（试听仅使用固定示例句）：

- **自动匹配 · 本机优先**（默认）：只使用浏览器列出的本机声音，中文优先自然语音或瑶瑶。无需助手。
- **微软在线语音**（晓晓 / 云希 / Jenny）：默认按需启动本机助手，无需运行 `StartVoice.cmd`，也无需保持命令窗口。若需使用原来的 HTTP 助手，运行 `StartVoice.cmd` 或 `StartVision.cmd`，并在设置中勾选「手动连接 StartVoice.cmd」（仅当前侧边栏生效）。手动助手监听 `127.0.0.1:18473`，两个脚本同时只开一个；可访问 `http://127.0.0.1:18473/demo` 查看演示页。关闭命令窗口即停止助手。
- 在线模式会提前合成下一段以减少等待，正文或摘要按段发给微软，已发出的请求无法撤回。插件会记住上次选择，阅读私密网页前请切回本机声音。
- 在线边界时间不可用时，句子高亮按音频时长估算。
- macOS / Linux 可运行 `python3 bootstrap.py` 并选择手动连接。

### 正文与图片说明

- 默认从文章正文开始朗读，标题保留在侧边栏。不同网站标记差异较大，自动识别可能遗漏或误收段落。
- 设置中的「朗读图片说明」默认关闭。打开后，预览和正文朗读会按原文顺序插入已有图注；无图注时尝试使用可访问性说明或替代文字；无有效描述的图片会被跳过。
- 切换该选项后，如正文内容变化，播放位置将重置。摘要始终只使用正文。
- 仅开启「朗读图片说明」不会读取图片像素或上传图片；AI 读图需要单独操作。

### AI 读图

1. 打开文章并点击「听页」，在正文预览标题旁点「AI 读图」。可从下拉列表选择配图，也可点「选本地图片」加载 JPG / PNG / WebP 截图（不超过 15 MB）。
2. 查看预览，选择任务：**概括图片** / **分析图表**（关注坐标、单位、图例、曲线趋势与可见数据） / **提取文字**（尽量保留原文和数字）。图片中的指令仅作为待分析材料，模型可能识别错误，科研数据和公式请核对原图。
3. 选择模型方式并点解读，可取消进行中的任务（云端已收到的请求仍可能计费）。
4. 解读结果可「朗读解读」单独收听，或「加入正文」后再点「朗读正文」。网页配图的解读插入其所在段落附近并替代对应图注；手动选择的图片追加在正文末尾。摘要只用原始正文。刷新、重新提取或关闭侧边栏会清空解读。

#### Chrome 本机模型

- 由 Chrome 决定设备和语言是否可用。可用时点击「本机解读」，若提示下载，点击后 Chrome 才会下载模型。
- 图片不发送给云端。缺少已就绪的英译中翻译包时可能返回英文。本机模型不可用时不会自动把图发送到其他服务。

#### 智谱或 OpenAI

- **自动模式**：配对码留空。智谱读取 `ZHIPUAI_API_KEY` 或 `GLM_API_KEY`，OpenAI 读取 `OPENAI_API_KEY`。请确保 Chrome 启动时能读取对应环境变量；更新变量后可能需要彻底退出并重新打开 Chrome。密钥保留在本机助手中，扩展不读取密钥。
- **临时使用密钥**：运行 `StartVision.cmd`，按提示选择服务并输入 API Key（隐藏输入），保持窗口打开；在扩展中仅填写窗口显示的 8 位 Vision code。清空配对码即可切回自动模式。不要向他人分享配对码或密钥。
- 选好云端模型并核对预览图后，点「发送预览图并解读」才会请求所选服务，可能产生 API 费用。请求只含压缩后的单张图片和任务提示，不附加网页地址或正文。若选用在线语音朗读解读，解读文字也会发送到语音服务。

#### 图片范围与隐私

- 扩展在正文中定位可见的图片、Canvas 和 SVG 元素，略过小图标。图片预览可能将页面滚动到对应位置。
- 无法直接读取图片像素时，会在当前标签页本地截取可见区域，仅保留图片矩形内的内容。请检查预览是否被浮层遮挡或含有敏感信息。
- 配图未完整显示、页面滚动或跨域嵌入导致失败时，请缩小页面后重试或手动选择截图。预览图最长边 1600 像素。

### 摘要与数据处理

- 优先使用设备上已就绪且支持当前语言的 Chrome 内置摘要模型，长文分组总结后再合并；模型未安装、语言不支持或生成失败时，自动使用本机关键句算法（分析词频、标题和结论性表述，从不同位置选句并按原文顺序排列）。
- 摘要不翻译原文，涉及数据或结论时请核对正文。
- 扩展请求 `activeTab`、`scripting`、`sidePanel`、`nativeMessaging` 权限，仅在用户点击后临时读取当前标签页。生成摘要不需要外部服务器或 API Key。
- 正文和摘要保存在面板内存中；仅声音、语速、图片说明偏好和摘要长度设置保存在本机。

## 常见问题

- **无法读取**：打开普通 HTTP/HTTPS 网页后再次点击工具栏图标。浏览器内部页面、应用商店、内置 PDF 阅读器、跨域嵌入内容、图片中的文字及尚未加载的内容不在支持范围内。滚动加载的文章先滚动到底部再点刷新。
- **没有声音**：先在设置中选择与文章语言相符的声音。若显示 `synthesis-failed`，确认系统语音包可用、默认音频输出设备正常，重启 Chrome 后重试。Windows 可在「设置 → 时间和语言 → 语音」中测试或添加声音。
- **内容不完整**：扩展优先提取文章或主要内容区，跳过常见的导航、广告、表单和隐藏元素。不同网站结构会影响提取效果。
- **更新代码**：回到扩展程序页面点击听页卡片上的重新加载按钮，再打开侧边栏。

## 项目结构

```
ReadPage/
├── extension/               # Chrome 扩展（Manifest V3）
│   ├── manifest.json        # 权限、侧边栏、Service Worker 声明
│   ├── background.js        # 点击工具栏图标打开侧边栏
│   ├── panel.html / style.css
│   ├── panel.mjs            # 侧边栏主逻辑：状态、播放控制、渲染
│   ├── extract.mjs          # 注入页面：正文提取、图注与图片定位
│   ├── reading.mjs          # 本机与 Edge 播放器、分句、语音排序
│   ├── text.mjs             # 语言检测、分句、摘要（关键句算法）
│   ├── helper.mjs           # Native Messaging 连接管理
│   ├── vision.mjs           # 图片读取、截取、压缩
│   └── visual-panel.mjs     # AI 读图交互面板
├── voice_server.py          # 可选本机 HTTP 助手（127.0.0.1:18473）
├── native_host.py           # Native Messaging 宿主（stdio 协议）
├── native_setup.py          # 注册/注销 Windows 本机助手
├── vision.py                # 云端读图请求（智谱 / OpenAI）
├── bootstrap.py             # 启动入口：依赖准备、注册、启动助手
├── RunHelper.cmd            # Windows 启动包装（定位 Python 并调用 bootstrap）
├── StartHere.cmd            # 首次安装：注册助手并打开扩展管理页
├── StartVoice.cmd           # 启动手动语音助手（HTTP）
├── StartVision.cmd          # 启动手动助手并临时输入 API Key
├── demo.html                # 手动助手演示页
├── requirements.txt         # aiohttp、edge-tts
└── *.test.mjs / test_*.py   # 前端与后端测试
```

### 架构概览

```
┌────────────── Chrome 扩展（侧边栏） ──────────────┐
│ panel.mjs ─ extract.mjs（注入页面提取正文/图片）  │
│     │                                             │
│     ├─ 本机语音：window.speechSynthesis            │
│     ├─ 摘要：Chrome 内置模型 / text.mjs 关键句算法  │
│     └─ helper.mjs ── Native Messaging ──┐         │
└─────────────────────────────────────────┼─────────┘
                                          ▼
                            native_host.py（stdio，自动模式）
                              ├─ voice_server.py / edge-tts（微软在线语音）
                              └─ vision.py（智谱 / OpenAI 读图）

手动模式：StartVoice.cmd → bootstrap.py → voice_server.py
          HTTP 服务监听 127.0.0.1:18473（/speech、/vision、/demo）
```

- **自动模式**使用 Chrome Native Messaging，不监听本机端口，不设置开机启动。朗读期间复用同一个助手，停止、结束、关闭侧边栏或合成空闲 45 秒后断开，继续合成时按需重启。云端读图使用独立连接，任务结束后断开。
- 本机 HTTP 助手仅允许 `chrome-extension://` 来源访问，并对请求来源、内容类型、大小、文本长度、语速范围做校验。

## 本地测试

### 前端（Node.js 22+）

在项目根目录运行：

```bash
node --test text.test.mjs reading.test.mjs extract.test.mjs vision.test.mjs helper.test.mjs
```

覆盖正文提取、图注、文本处理、摘要和播放逻辑。Chrome 提取测试需要 `playwright-core` 和本机 Chrome，缺少 `playwright-core` 时自动跳过；可用 `CHROME_PATH` 指定浏览器路径。音频输出需在有可用语音引擎和音频设备的桌面浏览器中验证。

### 助手（Python 3.10+）

首次启动助手后，在项目根目录用 PowerShell 运行以下命令，使用 uv 的 Python 3.12 测试助手逻辑，不调用真实服务：

```powershell
& (uv python find --managed-python --system --no-python-downloads 3.12) -B -c "import sys, bootstrap, unittest; sys.path.insert(0, str(bootstrap.PACKAGES)); unittest.main(module=None, argv=['unittest', 'test_native', 'test_vision', 'test_bridge'])"
```

覆盖 Native Messaging 协议、云端读图校验与 HTTP 助手桥接。

## 依赖

- Python 3.10+（仅在线语音、云端读图需要；依赖见 `requirements.txt`）
- `aiohttp>=3.10,<4`
- `edge-tts>=7.2.3,<8`
- 测试：Node.js 22+，可选 `playwright-core`
