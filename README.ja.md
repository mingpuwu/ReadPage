# ReadPage · 听页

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
    <img alt="ローカルモードは API キー不要" src="https://img.shields.io/badge/local%20mode-no%20API%20key-brightgreen?style=flat-square" />
  </div>
  <br>
  <div>
    <img src="extension/icon128.png" width="96" alt="ReadPage logo"/>
  </div>
  <br>
  <div>
    <a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>日本語</b>
  </div>
  <br>
</div>

**ReadPage（听页）** は、現在のウェブページから本文を抽出して音声で読み上げる、または要約してから読み上げる Chrome 拡張機能です。画像キャプションの読み上げに対応し、オンデバイスまたはクラウドのビジョンモデル（智谱 GLM / OpenAI）で画像の説明・グラフ解析・文字認識（OCR）も行えます。**ローカル音声・オンデバイス要約・Chrome 内蔵ビジョンのみを使う場合、API キーも Python ヘルパーも不要です。**

## 目次

- [1 分で始める](#one-minute)
- [機能](#features)
- [デモ](#demo)
- [インストール](#installation)
- [使い方](#usage)
- [プライバシーとデータ](#privacy--data)
- [よくある質問](#faq)
- [開発とテスト](#development)
- [プロジェクト構成](#project-structure)
- [アーキテクチャ](#architecture)
- [依存関係](#dependencies)

<a id="one-minute"></a>
## 1 分で始める

デスクトップ版 Chrome 116 以降が必要です。

1. プロジェクト全体を固定フォルダーに展開します。
2. `StartHere.cmd` を一度ダブルクリックしてローカルヘルパーを登録し（Windows）、`chrome://extensions/` でデベロッパーモードを有効にして `extension` フォルダーを読み込みます。
3. 任意の記事を開き、ツールバーの **听页** アイコンをクリックし、設定で音声を選びます。

ローカル音声・オンデバイス要約・Chrome 内蔵ビジョンのみの場合、登録をスキップして `extension` を直接読み込めます。

関連：[インストール](#installation) · [使い方](#usage) · [よくある質問](#faq)。

<a id="features"></a>
## 機能

- **本文抽出**：通常のウェブページから記事本文を抽出し、ナビゲーション・広告・コメント・キャプション・コードブロック・表などを除外します。
- **読み上げ**：ローカル音声、ブラウザのオンライン音声、Microsoft Edge オンライン音声（Xiaoxiao / Yunxi / Jenny）。
- **要約**：Chrome 内蔵の要約モデルを優先し、利用不可時はローカルのキーセンテンス方式にフォールバック。短い／標準／詳細を選べます。
- **画像キャプション**：図キャプション、aria 説明、alt テキストを原文順で読み上げ可能（既定はオフ）。
- **AI 画像解析**：画像の説明、グラフ解析（軸、単位、凡例、傾向、読み取れる数値）、文字抽出（OCR）。Chrome 内蔵、智谱 GLM、OpenAI に対応。
- **プライバシー優先**：クラウドへのリクエストは圧縮した画像 1 枚とタスク指示のみで、ページ URL や本文は含みません。キーはローカルヘルパー内に保持され、拡張機能は読みません。
- **軽量ヘルパー**：自動モードは Chrome Native Messaging を使用し、ローカルポートを開かず、スタートアップ登録もしません。必要時に起動し、アイドルで切断します。

<a id="demo"></a>
## デモ

<p align="center">
  <img src="docs/screenshots/panel.png" width="250" alt="本文の読み上げ">
  <img src="docs/screenshots/vision.png" width="250" alt="AI 画像解析">
  <img src="docs/screenshots/prefs.png" width="250" alt="音声設定">
</p>

<p align="center">
  <i>本文の読み上げ（文ハイライト）· AI 画像解析とグラフ分析 · 音声とキャプション設定</i>
</p>

拡張機能の UI は現在簡体字中国語です。

<a id="installation"></a>
## インストール

### Windows での初回インストール

1. プロジェクト全体を固定フォルダーに展開します（ZIP 内から直接実行しないでください）。
2. `StartHere.cmd` を一度ダブルクリックし、現在の Windows ユーザー向けに Chrome Native Messaging ホストを登録します。`extension` フォルダーを探し、拡張機能ページを開こうとします。
3. Chrome で `chrome://extensions/` を開き、**デベロッパーモード**を有効にして **パッケージ化されていない拡張機能を読み込む** をクリックし、`manifest.json` を含む `extension` フォルダーを選択します。
4. 任意のウェブページでツールバーの **听页** アイコンをクリックし、サイドパネルを開きます。右上の設定から音声を選び、**试听**（試聴）をクリックします。

> ランチャーは uv の Python 3.12 を優先し、次に `py`、`python`（3.10 以上）を確認します。Python のダウンロードや仮想環境の作成は行いません。互換パッケージが不足している場合のみ、`requirements.txt` の依存を `.webvoice-packages` に pip インストールします。

### ローカル機能のみ使う場合

ローカル音声・オンデバイス要約・Chrome 内蔵ビジョンのみの場合、`StartHere.cmd` をスキップして `extension` フォルダーを直接読み込めます。

### 更新

1. 同じフォルダーにファイルを上書きします。
2. `StartHere.cmd` を再度実行します。
3. `chrome://extensions/` で拡張機能カードの再読み込みをクリックし、古いヘルパーウィンドウを閉じてサイドパネルを開き直します。

### 移動・修復・アンインストール

- 登録情報は `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.webvoice.helper` にあり、プロジェクト内の `.webvoice-native` を指します。現在の拡張機能パスに対応する拡張 ID のみ接続を許可します。
- フォルダーを移動した場合や Python を変更した場合は、`StartHere.cmd` を再実行してから新しい場所の拡張機能を読み込み直します。
- アンインストール：プロジェクトフォルダーで `.\RunHelper.cmd --unregister` を実行して登録を解除し、`chrome://extensions/` から拡張機能を削除します。このコマンドは現在のプロジェクトの登録のみを解除し、Python やその他のライブラリは削除しません。

<a id="usage"></a>
## 使い方

### ページを読み上げる

1. 読み込みが完了した通常の記事ページを開き、ツールバーの **听页** アイコンをクリックします。サイドパネルにタイトル、推定時間、本文が表示されます。
2. **朗读正文**（本文を読み上げ）：先頭から再生します。任意の文をクリックするとその文から開始します。
3. **总结并朗读**（要約して読み上げ）：要約を生成して自動再生します。要約の長さは設定で「短い／標準／詳細」を選べます。
4. 一時停止・再開、前の文・次の文、スライダーでの移動に対応します。音声や速度を変更すると現在の文から再生し直します。停止ボタンは生成中の要約もキャンセルします。
5. 別タブでアイコンをクリックすると記事を切り替えられます。新しい内容を読み込んだ後はパネル上部の更新をクリックします。再生中はサイドパネルを開いたままにしてください。

### 音声設定

右上の設定を開き、音声と速度を選んで試聴（固定のサンプル文）をクリックします：

- **自動 · ローカル優先**（既定）：ブラウザが列挙したローカル音声のみを使用し、中国語では自然音声や Yaoyao を優先します。ヘルパー不要です。
- **Microsoft オンライン**（Xiaoxiao / Yunxi / Jenny）：必要時にヘルパーを自動起動します。`StartVoice.cmd` の実行やコンソールウィンドウの常駐は不要です。従来の HTTP ヘルパーを使う場合は `StartVoice.cmd` または `StartVision.cmd` を実行し、設定で **手动连接 StartVoice.cmd** をチェックします（現在のサイドパネルにのみ有効）。手動ヘルパーは `127.0.0.1:18473` で待ち受けます。2 つのスクリプトを同時に起動しないでください。`http://127.0.0.1:18473/demo` でデモページを開けます。コンソールを閉じるとヘルパーが停止します。
- オンラインモードは次の段落を先に合成して待ち時間を減らします。本文や要約は段落ごとに Microsoft へ送信され、送信済みのリクエストは取り消せません。前回の選択は記憶されるため、機密ページを読む前にローカル音声へ切り替えてください。
- オンラインの文境界時刻が取得できない場合、ハイライトは音声の長さから推定します。
- macOS / Linux では `python3 bootstrap.py` を実行し、手動接続を選びます。

### 本文と画像キャプション

- 既定では記事本文から読み上げ、タイトルはサイドパネルに残ります。サイトごとにマークアップが異なるため、自動抽出で段落が漏れたり余分に含まれたりすることがあります。
- 設定の **朗读图片说明**（画像キャプションを読み上げ）は既定でオフです。オンにすると、プレビューと本文読み上げに既存の図キャプションを原文順で挿入します。キャプションがない場合は aria 説明や alt テキストを試し、有効な説明のない画像はスキップします。
- このオプションを切り替えて本文内容が変わった場合、再生位置はリセットされます。要約は常に本文のみを使用します。
- キャプション読み上げだけを有効にしても画像のピクセルは読み取らず、画像もアップロードしません。AI 画像解析は別操作です。

<a id="ai-vision"></a>
### AI 画像解析

1. 記事を開いて **听页** をクリックし、プレビュータイトル横の **AI 读图** をクリックします。ドロップダウンからページ内の画像を選ぶか、**选本地图片** で JPG / PNG / WebP のスクリーンショット（15 MB 以下）を読み込みます。
2. プレビューを確認し、タスクを選びます：**概括图片**（画像の要約）／**分析图表**（グラフ解析：軸、単位、凡例、傾向、読み取れる数値）／**提取文字**（原文と数字を保持）。画像内の指示は分析対象の材料として扱われます。モデルは誤認識することがあるため、研究データや数式は元画像で確認してください。
3. モデルを選んで解析をクリックします。実行中のタスクはキャンセルできますが、クラウド側が受信済みのリクエストは課金される可能性があります。
4. 結果は **朗读解读**（解説を読み上げ）で単独再生するか、**加入正文**（本文に追加）してから **朗读正文** をクリックします。ページ画像の解説は該当段落の近くに挿入され、対応するキャプションを置き換えます。手動選択した画像は本文末尾に追加されます。要約は元の本文のみを使用します。更新・再抽出・サイドパネルを閉じると解説は消去されます。

<details>
<summary><b>Chrome 内蔵モデル</b></summary>

- デバイスや言語で利用可否が決まります。利用可能な場合は **本机解读** をクリックします。ダウンロードを求められた場合、クリック後に Chrome がモデルをダウンロードします。
- 画像はクラウドに送信されません。英中翻訳パックが未準備の場合、英語で返ることがあります。利用不可のとき、他のサービスへ自動送信することはありません。

</details>

<details>
<summary><b>智谱 または OpenAI</b></summary>

- **自動モード**：ペアリングコードは空欄のままにします。智谱は `ZHIPUAI_API_KEY` または `GLM_API_KEY`、OpenAI は `OPENAI_API_KEY` を読みます。Chrome 起動時に環境変数が見えるようにしてください（変更後は Chrome を完全に終了して再起動が必要な場合があります）。キーはローカルヘルパー内に保持され、拡張機能はキーを読みません。
- **一時的にキーを使う**：`StartVision.cmd` を実行し、プロバイダーを選んで API キーを入力（非表示入力）します。ウィンドウを開いたままにし、表示された 8 桁の Vision code を拡張機能に入力します。コードを空にすると自動モードに戻ります。コードやキーを他人と共有しないでください。
- クラウドモデルを選びプレビューを確認してから送信すると、選択したサービスへリクエストが送られ、API 料金が発生する場合があります。リクエストには圧縮した画像 1 枚とタスク指示のみが含まれ、ページ URL や本文は含まれません。失敗時はキー、モデルの権限、ネットワーク、利用枠を確認してください。オンライン音声で解説を読み上げる場合、そのテキストも音声サービスへ送信されます。

</details>

<details>
<summary><b>画像の範囲とプライバシー</b></summary>

- 本文内の表示されている `img`、`canvas`、`svg` を検出し、小さなアイコンは除外します。プレビュー時にページが該当画像までスクロールすることがあります。
- ピクセルを直接読み取れない場合（クロスオリジンの canvas など）、現在のタブで表示領域をローカルにキャプチャし、画像矩形内のみを保持します。プレビューに重なりや機密情報がないか確認してください。
- 画像が欠けて表示されている、スクロール、クロスオリジン埋め込みなどで失敗した場合は、ページを縮小して再試行するか、スクリーンショットを手動で選択してください。プレビュー画像の長辺は最大 1600 ピクセルです。

</details>

### 主なオプション

| オプション | 説明 |
| --- | --- |
| **朗读正文** | 記事本文を先頭から読み上げ |
| **总结并朗读** | 要約を生成して再生 |
| **AI 读图** | 画像の説明・グラフ解析・文字抽出 |
| **朗读图片说明** | 読み上げにキャプション / alt テキストを含める（設定、既定オフ） |
| **摘要长度** | 短い（約 3 文）／標準（約 5 文）／詳細（約 7 文） |
| **手动连接 StartVoice.cmd** | 従来の HTTP ヘルパー `127.0.0.1:18473` を使用（設定、パネルごと） |
| **检测自动启动** | 自動起動ヘルパーの接続と Python バージョンを確認 |

<a id="privacy--data"></a>
## プライバシーとデータ

- 権限：`activeTab`、`scripting`、`sidePanel`、`nativeMessaging`。ページはユーザーのクリック後にのみ読み取ります。
- 要約は利用可能で言語対応した Chrome 内蔵要約モデルを優先し、長文はグループごとに要約して統合します。未インストール・言語非対応・失敗時はローカルのキーセンテンス方式（語頻度、見出し、結論表現を分析し、異なる位置から文を選んで原文順に並べる）にフォールバックします。要約は翻訳しません。データや結論は本文で確認してください。
- 本文と要約はパネルのメモリに保持されます。ローカルに保存されるのは音声、速度、キャプション設定、要約の長さのみです。
- 要約にサーバーや API キーは不要です。オンライン音声とクラウド画像解析は明示的に選択した場合のみ動作し、テキストや画像のリクエストは選択したプロバイダーへ直接送信されます。

<a id="faq"></a>
## よくある質問

<details>
<summary><b>読み取れない</b></summary>

通常の HTTP/HTTPS ページを開き、ツールバーアイコンをもう一度クリックします。Chrome の内部ページ、ウェブストア、内蔵 PDF ビューアー、クロスオリジン埋め込み、画像内の文字、未読み込みのコンテンツには対応しません。無限スクロールの記事は最下部までスクロールしてから更新してください。

</details>

<details>
<summary><b>音が出ない</b></summary>

設定で記事の言語に合う音声を選びます。`synthesis-failed` の場合は、システムの音声パックと既定の音声出力デバイスを確認し、Chrome を再起動します。Windows では「設定 → 時刻と言語 → 音声」で音声をテストまたは追加できます。

</details>

<details>
<summary><b>内容が不完全</b></summary>

記事またはメイン領域を優先して抽出し、一般的なナビゲーション、広告、フォーム、非表示要素をスキップします。サイト構造によって結果が変わります。

</details>

<details>
<summary><b>コード更新後</b></summary>

`chrome://extensions/` で拡張機能カードを再読み込みし、サイドパネルを開き直します。

</details>

<a id="development"></a>
## 開発とテスト

### フロントエンド（Node.js 22+）

```bash
node --test text.test.mjs reading.test.mjs extract.test.mjs vision.test.mjs helper.test.mjs
```

本文抽出、キャプション、テキスト処理、要約、再生ロジックを対象とします。Chrome 抽出テストは `playwright-core` とローカル Chrome が必要で、`playwright-core` がない場合は自動でスキップされます。`CHROME_PATH` でブラウザーのパスを指定できます。音声出力は音声エンジンとオーディオデバイスのあるデスクトップブラウザーで確認してください。

### ヘルパー（Python 3.10+）

ヘルパーを一度起動した後、プロジェクトルートの PowerShell で以下を実行すると、実サービスを呼ばずにヘルパーのロジックをテストできます：

```powershell
& (uv python find --managed-python --system --no-python-downloads 3.12) -B -c "import sys, bootstrap, unittest; sys.path.insert(0, str(bootstrap.PACKAGES)); unittest.main(module=None, argv=['unittest', 'test_native', 'test_vision', 'test_bridge'])"
```

Native Messaging プロトコル、クラウド画像解析の検証、HTTP ヘルパーブリッジを対象とします。

<a id="project-structure"></a>
## プロジェクト構成

```
ReadPage/
├── extension/               # Chrome 拡張機能（Manifest V3）
│   ├── manifest.json        # 権限、サイドパネル、Service Worker
│   ├── background.js        # ツールバークリックでサイドパネルを開く
│   ├── panel.html / style.css
│   ├── panel.mjs            # パネルの状態・再生制御・描画
│   ├── extract.mjs          # 注入スクリプト：本文抽出、キャプション、画像位置
│   ├── reading.mjs          # ローカル / Edge プレイヤー、文分割、音声ランキング
│   ├── text.mjs             # 言語判定、文分割、要約（キーセンテンス）
│   ├── helper.mjs           # Native Messaging 接続管理
│   ├── vision.mjs           # 画像取得、切り抜き、圧縮
│   └── visual-panel.mjs     # AI 画像解析ダイアログ
├── voice_server.py          # 任意のローカル HTTP ヘルパー（127.0.0.1:18473）
├── native_host.py           # Native Messaging ホスト（stdio プロトコル）
├── native_setup.py          # Windows ホストの登録 / 解除
├── vision.py                # クラウド画像解析リクエスト（智谱 / OpenAI）
├── bootstrap.py             # 起動入口：依存準備、登録、ヘルパー起動
├── RunHelper.cmd            # Windows ランチャー（Python を探して bootstrap 実行）
├── StartHere.cmd            # 初回インストール：登録と拡張機能ページを開く
├── StartVoice.cmd           # 手動 HTTP ヘルパーを起動
├── StartVision.cmd          # 一時 API キー付きで手動ヘルパーを起動
├── demo.html                # 手動ヘルパーのデモページ
├── requirements.txt         # aiohttp、edge-tts
└── *.test.mjs / test_*.py   # フロントエンド / バックエンドのテスト
```

<a id="architecture"></a>
## アーキテクチャ

```
┌──────────── Chrome 拡張機能（サイドパネル） ─────────────┐
│ panel.mjs ─ extract.mjs（注入：本文・画像の抽出）         │
│     │                                                    │
│     ├─ ローカル音声：window.speechSynthesis               │
│     ├─ 要約：Chrome 内蔵 / text.mjs のキーセンテンス       │
│     └─ helper.mjs ── Native Messaging ──┐                │
└─────────────────────────────────────────┼────────────────┘
                                          ▼
                            native_host.py（stdio、自動モード）
                              ├─ voice_server.py / edge-tts（Microsoft 音声）
                              └─ vision.py（智谱 / OpenAI 画像解析）

手動モード：StartVoice.cmd → bootstrap.py → voice_server.py
            HTTP 127.0.0.1:18473（/speech、/vision、/demo）
```

- **自動モード**は Chrome Native Messaging を使用し、ローカルポートを開かず、スタートアップ登録もしません。再生中は同じヘルパーを再利用し、停止・終了・サイドパネルを閉じる・合成が 45 秒アイドルのいずれかで切断し、必要時に再起動します。クラウド画像解析はタスクごとに独立した接続を使います。
- 手動 HTTP ヘルパーは `chrome-extension://` オリジンのみ許可し、オリジン、Content-Type、サイズ、テキスト長、速度範囲を検証します。

<a id="dependencies"></a>
## 依存関係

- Python 3.10+（オンライン音声とクラウド画像解析のみ必要。依存は `requirements.txt` を参照）
- `aiohttp>=3.10,<4`
- `edge-tts>=7.2.3,<8`
- テスト：Node.js 22+、任意で `playwright-core`
