# ReadPage

<div align="center">
  <div>
    <a href="extension/manifest.json">
      <img alt="Chrome 116+" src="https://img.shields.io/badge/Chrome-116%2B-brightgreen?style=flat-square&logo=googlechrome&logoColor=white" />
    </a>
    <a href="extension/manifest.json">
      <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-blue?style=flat-square" />
    </a>
    <img alt="Version 1.3.2" src="https://img.shields.io/badge/version-1.3.2-brightgreen?style=flat-square" />
  </div>
  <div>
    <img alt="Python 3.10+" src="https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white" />
    <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" />
    <img alt="No API key needed for local mode" src="https://img.shields.io/badge/local%20mode-no%20API%20key-brightgreen?style=flat-square" />
  </div>
  <br>
  <div>
    <img src="extension/icon128.png" width="96" alt="ReadPage logo"/>
  </div>
  <br>
  <div>
    <b>English</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a>
  </div>
  <br>
</div>

**ReadPage** (codename **听页**, "Listen Page") is a Chrome extension that extracts the main article from the current webpage, reads it aloud, or summarizes it first and then reads the summary. It can include image captions, and can interpret web images with on-device or cloud vision models for captioning, chart analysis, and OCR. **No API key or Python helper is needed for local voices, on-device summaries, and Chrome's built-in vision.**

## Contents

- [In one minute](#in-one-minute)
- [Features](#features)
- [Demo](#demo)
- [Installation](#installation)
- [Usage](#usage)
- [Privacy & data](#privacy--data)
- [FAQ](#faq)
- [Development](#development)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Dependencies](#dependencies)

<a id="in-one-minute"></a>
## In one minute

Ensure you have desktop Chrome 116 or later.

1. Extract this repository to a fixed folder.
2. Double-click `StartHere.cmd` once (Windows) to register the local helper, then load the `extension` folder from `chrome://extensions/` with Developer mode enabled.
3. Open any article, click the **听页** toolbar icon, and choose a voice in settings.

Only local voices, on-device summaries, and Chrome's built-in vision? Skip step 2's registration and just load `extension`.

See also: [Installation](#installation) · [Usage](#usage) · [FAQ](#faq).

## Features

- **Article extraction** — extracts the main body from ordinary webpages, filtering navigation, ads, comments, captions, code blocks, and tables.
- **Read aloud** — local voices, browser online voices, and Microsoft Edge online voices (Xiaoxiao / Yunxi / Jenny).
- **Summaries** — prefers Chrome's built-in summarizer; falls back to a local key-sentence algorithm. Choose short, standard, or detailed.
- **Image captions** — optionally reads figure captions, aria descriptions, or alt text in document order (off by default).
- **AI vision** — describe an image, analyze a chart (axes, units, legend, trends, readable values), or extract text (OCR), with Chrome's built-in model, Zhipu GLM, or OpenAI.
- **Privacy-first** — cloud requests contain only one compressed image and the task prompt, never the page URL or body text. Keys stay in the local helper; the extension never reads them.
- **Lightweight helper** — auto mode uses Chrome Native Messaging: no listening port, no startup entries; the helper starts on demand and disconnects when idle.

## Demo

<p align="center">
  <img src="docs/screenshots/panel.png" width="250" alt="Reading the article">
  <img src="docs/screenshots/vision.png" width="250" alt="AI image reading">
  <img src="docs/screenshots/prefs.png" width="250" alt="Voice settings">
</p>

<p align="center">
  <i>Read the article with sentence highlighting · AI image reading with chart analysis · Voice and caption settings</i>
</p>

The extension UI is currently in Simplified Chinese.

<a id="installation"></a>
## Installation

### Windows

1. Extract the project to a fixed directory (do not run inside the ZIP).
2. Double-click `StartHere.cmd` once to register the Chrome Native Messaging host for the current Windows user. It locates the `extension` folder and tries to open the extensions page.
3. Open `chrome://extensions/`, enable **Developer mode**, click **Load unpacked**, and select the `extension` folder containing `manifest.json`.
4. On any webpage, click the **听页** toolbar icon, open settings (top right), pick a voice, and click **试听** (preview).

> The launcher prefers uv's Python 3.12, then `py` and `python` (3.10+). It never downloads Python or creates a virtualenv. Only if compatible packages are missing does it pip-install `requirements.txt` into `.webvoice-packages`.

### Local-only usage

For local voices, on-device summaries, and Chrome's built-in vision only, you can skip `StartHere.cmd` and load the `extension` folder directly.

### Updating

1. Replace files in the same directory.
2. Run `StartHere.cmd` again.
3. On `chrome://extensions/`, click reload on the extension card, close the old helper window, and reopen the side panel.

### Moving, repairing, uninstalling

- The registration lives at `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.webvoice.helper`, points to `.webvoice-native` in the project, and only allows the extension ID matching the current folder.
- After moving the folder or changing Python, run `StartHere.cmd` again, then reload the extension from the new location.
- To uninstall, run `.\RunHelper.cmd --unregister` in the project directory, then remove the extension from `chrome://extensions/`. This only removes the registration for this folder; Python and other packages are untouched.

<a id="usage"></a>
## Usage

### Read a webpage

1. Open a fully loaded ordinary article and click the **听页** toolbar icon. The side panel shows the title, estimated duration, and body text.
2. **朗读正文** (Read article): plays from the start; click any sentence to start from there.
3. **总结并朗读** (Summarize & read): generates a summary and plays it. Summary length (short / standard / detailed) is set in preferences.
4. Pause/resume, previous/next sentence, and seek by slider are supported. Changing voice or rate restarts from the current sentence. Stop also cancels a summary in progress.
5. Click the toolbar icon on another tab to switch articles; use refresh at the top of the panel after new content loads. Keep the side panel open for playback.

### Voices

Open settings (top-right), choose a voice and rate, then click preview (preview uses a fixed sample sentence):

- **Auto · local first** (default): uses only voices listed by the browser; prefers natural/neural Chinese voices or Yaoyao. No helper needed.
- **Microsoft online** (Xiaoxiao / Yunxi / Jenny): auto-starts the helper on demand; no `StartVoice.cmd` and no console window needed. To use the legacy HTTP helper instead, run `StartVoice.cmd` or `StartVision.cmd` and check **手动连接 StartVoice.cmd** in settings (per side panel). The manual helper listens on `127.0.0.1:18473`; run only one script at a time. Open `http://127.0.0.1:18473/demo` for a demo page. Closing the console stops the helper.
- Online mode prefetches the next paragraph to reduce latency. Text is sent to Microsoft per paragraph and cannot be recalled. The extension remembers your last choice, so switch back to a local voice before reading private pages.
- When online sentence timings are unavailable, highlighting is estimated from audio duration.
- On macOS / Linux, run `python3 bootstrap.py` and choose the manual connection.

### Captions

- Reading starts at the article body; the title stays in the panel. Sites vary widely, so automatic extraction may miss or include extra paragraphs.
- **朗读图片说明** (Read image captions) is off by default. When on, preview and playback insert existing captions in document order; without a caption, aria descriptions or alt text are tried; images with no usable description are skipped.
- Toggling this option resets the playback position if the content changes. Summaries always use body text only.
- Turning captions on alone never reads image pixels or uploads images; AI vision is a separate action.

<a id="ai-vision"></a>
### AI vision

1. Open an article, click **听页**, then **AI 读图** next to the preview title. Pick a page image from the dropdown, or click **选本地图片** to load a JPG / PNG / WebP screenshot (max 15 MB).
2. Check the preview and choose a task: **Describe image**, **Analyze chart** (axes, units, legend, trends, readable values), or **Extract text** (keeps original text and numbers). Instructions inside images are treated as material, not commands. Models can misread; verify research data and formulas against the original.
3. Pick a model and click analyze. In-progress tasks can be cancelled, but requests already received by a cloud provider may still be billed.
4. Use **朗读解读** (Read interpretation) to listen, or **加入正文** (Add to article) then **朗读正文**. Page-image interpretations are inserted near their paragraph and replace the caption; manually chosen images are appended at the end. Summaries use the original body only. Refreshing, re-extracting, or closing the side panel clears interpretations.

<details>
<summary><b>Chrome built-in model</b></summary>

- Availability depends on Chrome, device, and language. Click **本机解读** when available; if Chrome asks to download the model, it downloads only after you confirm.
- Images never leave the device. Results may be in English if the English→Chinese translation pack is not ready. When unavailable, images are never silently sent to another service.

</details>

<details>
<summary><b>Zhipu or OpenAI</b></summary>

- **Auto mode**: leave the pairing code empty. Zhipu reads `ZHIPUAI_API_KEY` or `GLM_API_KEY`; OpenAI reads `OPENAI_API_KEY`. Make sure Chrome can see these environment variables at launch (restart Chrome fully after changing them). Keys stay in the local helper; the extension never reads them.
- **Temporary key**: run `StartVision.cmd`, choose a provider, and enter the API key (hidden input). Keep the window open and enter the 8-digit Vision code shown there into the extension. Clear the code to return to auto mode. Never share the code or key.
- Choosing a cloud model and clicking send sends the preview image to that provider and may incur API charges. Requests contain only the compressed image and task prompt, with no page URL or body text. If a service fails, check key, model access, network, and quota. If online speech reads the interpretation, the text is also sent to the speech provider.

</details>

<details>
<summary><b>Image scope & privacy</b></summary>

- The extension finds visible `img`, `canvas`, and `svg` elements in the article, skipping small icons. Previewing may scroll the page to the image.
- When pixels cannot be read directly (e.g. cross-origin canvas), it captures the visible region locally and keeps only the image rectangle. Check the preview for overlays or sensitive content.
- If an image is clipped, scrolled, or embedded cross-origin, zoom out and retry or choose a local screenshot. Preview images are capped at 1600 px on the long side.

</details>

### Useful options

| Option | What it does |
| --- | --- |
| **朗读正文** | Read the article from the start |
| **总结并朗读** | Summarize the article, then play the summary |
| **AI 读图** | Describe, analyze, or OCR a page image |
| **朗读图片说明** | Include captions/alt text in reading (settings, off by default) |
| **摘要长度** | Short (~3 sentences), standard (~5), or detailed (~7) |
| **手动连接 StartVoice.cmd** | Use the legacy HTTP helper on `127.0.0.1:18473` (settings, per panel) |
| **检测自动启动** | Check the auto-started helper connection and Python version |

<a id="privacy--data"></a>
## Privacy & data

- Permissions: `activeTab`, `scripting`, `sidePanel`, `nativeMessaging`. The page is read only after a user click.
- Summaries prefer a ready, language-compatible Chrome built-in summarizer, summarizing long texts in groups and merging. If unavailable or failing, a local key-sentence algorithm takes over (word frequency, headings, conclusive phrasing; selects sentences across positions in original order). Summaries do not translate; verify data and conclusions against the article.
- Body text and summaries stay in panel memory. Only voice, rate, caption preference, and summary length are saved locally.
- No external server or API key is needed for summaries. Online voices and cloud vision only run when you explicitly choose them, and their text/image requests go directly to the selected provider.

<a id="faq"></a>
## FAQ

<details>
<summary><b>Cannot read the page</b></summary>

Open a normal HTTP/HTTPS page and click the toolbar icon again. Chrome internal pages, the Web Store, the built-in PDF viewer, cross-origin embeds, text inside images, and unloaded content are unsupported. For infinite-scroll articles, scroll to the bottom first, then refresh.

</details>

<details>
<summary><b>No sound</b></summary>

Choose a voice matching the article language in settings. On `synthesis-failed`, check that system speech packs work and the default audio output is available, then restart Chrome. On Windows, test or add voices under Settings → Time & language → Speech.

</details>

<details>
<summary><b>Incomplete content</b></summary>

Extraction prefers the article/main region and skips common navigation, ads, forms, and hidden elements; site structure affects results.

</details>

<details>
<summary><b>After updating code</b></summary>

Reload the extension card on `chrome://extensions/`, then reopen the side panel.

</details>

<a id="development"></a>
## Development

### Frontend tests (Node.js 22+)

```bash
node --test text.test.mjs reading.test.mjs extract.test.mjs vision.test.mjs helper.test.mjs
```

Covers article extraction, captions, text processing, summaries, and playback logic. The Chrome extraction test needs `playwright-core` and a local Chrome; it is skipped when `playwright-core` is missing. Set `CHROME_PATH` to pick a browser binary. Audio output must be verified in a desktop browser with a speech engine and audio device.

### Helper tests (Python 3.10+)

After starting the helper once, run this in PowerShell from the project root to test helper logic without calling real services:

```powershell
& (uv python find --managed-python --system --no-python-downloads 3.12) -B -c "import sys, bootstrap, unittest; sys.path.insert(0, str(bootstrap.PACKAGES)); unittest.main(module=None, argv=['unittest', 'test_native', 'test_vision', 'test_bridge'])"
```

Covers the Native Messaging protocol, cloud vision validation, and HTTP helper bridge.

<a id="project-structure"></a>
## Project structure

```
ReadPage/
├── extension/               # Chrome extension (Manifest V3)
│   ├── manifest.json        # Permissions, side panel, service worker
│   ├── background.js        # Opens the side panel on toolbar click
│   ├── panel.html / style.css
│   ├── panel.mjs            # Panel state, playback controls, rendering
│   ├── extract.mjs          # Injected: article extraction, captions, image location
│   ├── reading.mjs          # Local & Edge players, chunking, voice ranking
│   ├── text.mjs             # Language detection, sentence splitting, summary
│   ├── helper.mjs           # Native Messaging connection management
│   ├── vision.mjs           # Image capture, cropping, compression
│   └── visual-panel.mjs     # AI vision dialog
├── voice_server.py          # Optional local HTTP helper (127.0.0.1:18473)
├── native_host.py           # Native Messaging host (stdio protocol)
├── native_setup.py          # Register / unregister the Windows host
├── vision.py                # Cloud vision requests (Zhipu / OpenAI)
├── bootstrap.py             # Entry: dependency prep, registration, start helper
├── RunHelper.cmd            # Windows launcher (finds Python, runs bootstrap)
├── StartHere.cmd            # First install: register host, open extensions page
├── StartVoice.cmd           # Start manual HTTP helper
├── StartVision.cmd          # Start manual helper with a temporary API key
├── demo.html                # Manual helper demo page
├── requirements.txt         # aiohttp, edge-tts
└── *.test.mjs / test_*.py   # Frontend and backend tests
```

<a id="architecture"></a>
## Architecture

```
┌──────────── Chrome extension (side panel) ────────────┐
│ panel.mjs ─ extract.mjs (injected: text & images)     │
│     │                                                 │
│     ├─ Local voices: window.speechSynthesis           │
│     ├─ Summary: Chrome built-in / text.mjs key sentences │
│     └─ helper.mjs ── Native Messaging ──┐             │
└─────────────────────────────────────────┼─────────────┘
                                          ▼
                            native_host.py (stdio, auto mode)
                              ├─ voice_server.py / edge-tts (Microsoft voices)
                              └─ vision.py (Zhipu / OpenAI vision)

Manual mode: StartVoice.cmd → bootstrap.py → voice_server.py
             HTTP on 127.0.0.1:18473 (/speech, /vision, /demo)
```

- **Auto mode** uses Chrome Native Messaging: no local port, no startup entry. One helper is reused during playback and disconnects on stop, completion, panel close, or 45 s of idle synthesis; it restarts on demand. Cloud vision uses a separate connection per job.
- The manual HTTP helper only allows `chrome-extension://` origins and validates origin, content type, size, text length, and rate range.

## Dependencies

- Python 3.10+ (only for online voices and cloud vision; see `requirements.txt`)
- `aiohttp>=3.10,<4`
- `edge-tts>=7.2.3,<8`
- Tests: Node.js 22+, optional `playwright-core`
