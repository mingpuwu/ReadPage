import {bindVision} from './visual-panel.mjs';
import {helperConnection} from './helper.mjs';
import {extractPage, readingText} from './extract.mjs';
import {language, seconds, sentences, summarize} from './text.mjs';

import {chunks, rankVoices, nativePlayer, edgePlayer} from './reading.mjs';

const $ = id => document.getElementById(id);
const synth = window.speechSynthesis;
let page, summary, pending, generation = 0;
let mode = 'full', state = 'idle', parts = [], index = 0, player, highlight, preview, buffering;
let voices = [], currentWindow;
const unavailable = new Set();
let pictureText = '';
const gallery = bindVision({
  getPage:()=>page, getWindow:()=>currentWindow,
  pause:()=>{ if (state==='playing') $('toggle').click(); },
  change:()=>{ stop(); applyReadingScope(); },
  listen:text=>{ stop(); mode='picture'; pictureText=text; transcript(text); speak(); },
  onlineVoice:()=> $('voice').value.startsWith('edge:') ||
    voices.some(v=>v.voiceURI===$('voice').value && !v.localService)
});
$('withImages').checked = localStorage.withImages === 'yes';
const edgeVoices = [
  ['晓晓 · 普通话女声','edge:xiaoxiao'],
  ['云希 · 普通话男声','edge:yunxi'],
  ['Jenny · 美式英语','edge:jenny']
];

$('tempo').replaceChildren(...Array.from($('rate').options, o=>o.cloneNode(true)));
$('tempo').value = $('rate').value = localStorage.rate || '1';
$('length').value = localStorage.lengthChoice || '5';

function describeVoice() {
  const key=$('voice').value;
  const voice=voices.find(v=>v.voiceURI===key);
  $('helperMode').hidden = !key.startsWith('edge:');
  $('checkHelper').hidden = $('manualVoice').checked;
  $('voiceHelp').textContent = key.startsWith('edge:') ?
    ($('manualVoice').checked ? '请保持手动助手窗口打开。' : '试听或朗读时自动启动助手。')+
    '试听会将示例句发给微软，朗读时会发送所选正文或摘要。' :
    voice && !voice.localService ? '在线声音会将朗读文本发送给语音服务商。' :
    '本机声音无需启动助手。可先试听，长文建议试试 0.9×。';
}
function loadVoices() {
  voices = synth.getVoices();
  const list = $('voice');
  list.replaceChildren(new Option('自动匹配 · 本机优先',''));
  function group(label,options) {
    if (!options.length) return;
    const g=document.createElement('optgroup');
    g.label=label;
    for(const [name,id] of options) g.append(new Option(name,id));
    list.append(g);
  }
  group('微软在线',edgeVoices);
  for(const local of [true,false]) {
    const choices=voices.filter(v=>v.localService===local)
      .sort((a,b)=>Number(/^zh/i.test(b.lang))-Number(/^zh/i.test(a.lang)));
    group(local?'本机声音':'浏览器在线声音',choices.map(v=>[
      v.name + ' · ' + v.lang + (local?' · 本机':' · 在线'),v.voiceURI
    ]));
  }
  list.value = [...list.options].some(o=>o.value===localStorage.voiceChoice) ? localStorage.voiceChoice : '';
  describeVoice();
  if (page) render();
}
synth.onvoiceschanged = loadVoices;
loadVoices();

function notice(text = '') {
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

function render() {
  const busy = !!pending;
  const playing = state === 'playing';
  const empty = !parts.length;
  $('full').disabled = !page?.reading;
  $('options').disabled = busy;
  $('pictures').disabled = busy || !page;
  $('pictures').querySelector('span').textContent = 'AI 读图' + (page?.visuals.length ? ' · '+page.visuals.length : '');
  $('brief').disabled = !page?.text || busy;
  $('toggle').disabled = $('duplicate').disabled = empty || busy;
  $('seek').disabled = empty || busy || parts.length < 2;
  $('end').disabled = !busy && (empty || (state === 'idle' && !index));
  $('back').disabled = busy || index <= 0;
  $('next').disabled = busy || index >= parts.length - 1;
  $('toggle').title = playing ? '暂停' : state === 'paused' ? '继续' : '播放';
  $('toggle').setAttribute('aria-label', $('toggle').title);
  $('toggle').querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  $('speedText').textContent = $('rate').selectedOptions[0].text;
  const descriptions = page?.images.length || 0;
  $('imageCount').textContent = page ? '本页 ' + descriptions + ' 条' : '';
  if (page?.reading) {
    const chars = page.reading.replace(/\s/g,'').length.toLocaleString();
    const mins = Math.max(1, Math.ceil(seconds(page.reading, Number($('rate').value)) / 60));
    $('meta').textContent = chars + ' 字符  ·  约 ' + mins + ' 分钟';
  } else $('meta').textContent = '';
  const kind = mode === 'picture' ? '图片' : mode === 'full' ? '正文' : '摘要';
  const status = {idle:'准备就绪', playing:buffering ? '正在合成语音…' : '正在朗读' + kind, paused:'已暂停', done:'已读完'};
  $('status').textContent = busy ? '正在总结正文…' : empty ? '等待网页' : status[state];
  const online = edgeVoices.find(([,key])=>key===$('voice').value);
  if (online && !busy && !empty) $('status').textContent += ' · ' + online[0].split(' ')[0] + '（在线）';
  else if (voices.some(v=>v.voiceURI===$('voice').value && !v.localService)) $('status').textContent += ' · 在线';
  $('position').textContent = empty || busy ? '' : (index+1) + ' / ' + parts.length + ' 句';
  $('seek').max = Math.max(1,parts.length-1);
  $('seek').value = index;
  $('seek').style.setProperty('--played', (state === 'done' ? 100 : index / $('seek').max * 100) + '%');
  $('mode').textContent = mode === 'picture' ? '图片解读' : mode === 'full' ? '网页正文' : '网页摘要';
  const inserted=page?.visuals.filter(v=>v.included).length;
  $('method').textContent = mode === 'picture' ? '' : mode === 'brief' ? summary?.label || '' :
    inserted ? '含 '+inserted+' 条解读' : descriptions && $('withImages').checked ? '含 ' + descriptions + ' 条图注' : '';
  highlight?.classList.remove('current');
  highlight = state === 'idle' || busy ? null : $('lines').children[index];
  highlight?.classList.add('current');
  highlight?.scrollIntoView({block:'nearest'});
}

function transcript(text) {
  parts = sentences(text, true);
  index = 0;
  state = 'idle';
  const fragment = document.createDocumentFragment();
  for (const [i,s] of parts.entries()) {
    const btn = document.createElement('button');
    btn.textContent = s;
    btn.dataset.index = i;
    fragment.append(btn);
  }
  $('lines').replaceChildren(fragment);
  $('lines').scrollTop = 0;
  render();
}

function silence() {
  const old = player;
  player = null;
  buffering = false;
  old?.stop();
}
function stopPreview(message = '') {
  const old = preview;
  preview = null;
  old?.stop();
  $('listen').querySelector('span').textContent = '试听';
  $('previewStatus').textContent = message;
  $('previewStatus').hidden = !message;
}
function stop() {
  pending?.abort();
  pending = null;
  stopPreview();
  silence();
  state = 'idle';
  index = 0;
  render();
}
function makePlayer(lines, at, lang, callbacks) {
  const key = $('voice').value;
  const edge = key.startsWith('edge:');
  const chosen = voices.find(v=>v.voiceURI===key);
  const blocks = chunks(lines,at,lang,{edge,remote:chosen && !chosen.localService,fixed:!!key});
  if (!blocks.length) return null;
  const rate = Number($('rate').value);
  if (edge) return edgePlayer(blocks,key.slice(5),rate,callbacks,$('manualVoice').checked);
  const localFor = code => rankVoices(voices,code).find(v=>!unavailable.has(v.voiceURI));
  const voiceFor = code => chosen || localFor(code) || localFor(lang);
  return nativePlayer(synth,blocks,voiceFor,rate,callbacks);
}

function speak(at = index) {
  if (!parts[at] || pending) return;
  stopPreview();
  silence();
  notice();
  index = at;
  state = 'playing';
  buffering = $('voice').value.startsWith('edge:');
  render();
  const current = makePlayer(parts,at,mode==='picture' ? language(pictureText,page.lang) : page.lang,{
    line(i) {
      if (current !== player || (index===i && !buffering)) return;
      buffering = false;
      index = i;
      render();
    },
    done() {
      if (current !== player) return;
      silence();
      state = 'done';
      index = parts.length-1;
      render();
    },
    fail(error,lang,voice) {
      if (current !== player) return;
      silence();
      if (state==='playing' && !$('voice').value && voice &&
          !['interrupted','canceled','not-allowed'].includes(error)) {
        unavailable.add(voice.voiceURI);
        if (rankVoices(voices,lang).some(v=>!unavailable.has(v.voiceURI))) {
          speak(index);
          return;
        }
      }
      state = 'idle';
      render();
      notice($('voice').value.startsWith('edge:') ? error :
        '朗读失败，请在设置里切换声音并试听。' + (error?'（'+error+'）':''));
    }
  });
  player = current;
  if (player) player.start();
  else { state='done'; render(); }
}

function applyReadingScope() {
  page.reading = readingText(page,$('withImages').checked);
  mode = 'full';
  notice(page.reading ? '' : '本页没有可朗读的正文。可点「AI 读图」解读图片，或在设置中开启图片说明。');
  transcript(page.reading);
}
$('withImages').onchange = () => {
  localStorage.withImages = $('withImages').checked ? 'yes' : 'no';
  if (!page) return;
  if (mode === 'full' && page.images.length) {
    stop();
    applyReadingScope();
  } else {
    page.reading = readingText(page,$('withImages').checked);
    render();
  }
};

async function readPage(tabId) {
  const request = ++generation;
  stop();
  gallery.reset();
  pictureText='';
  page = summary = null;
  mode = 'full';
  transcript('');
  notice();
  $('host').textContent = '当前网页';
  $('title').textContent = '正在读取网页…';
  $('title').title = '';
  try {
    const id = tabId ?? (await chrome.tabs.query({active:true,windowId:currentWindow}))[0]?.id;
    const [{result,documentId}] = await chrome.scripting.executeScript({target:{tabId:id},func:extractPage});
    if (request !== generation) return;
    if (!result?.text?.trim() && !result?.images?.length && !result?.visuals?.length) {
      $('title').textContent = '未找到可朗读的文字';
      notice('请打开有正文的网页，等待文字加载完成后重新读取。');
      return;
    }
    page = {...result,tabId:id,docId:documentId};
    page.lang = language(page.text || page.images[0]?.text || '',page.lang);
    $('host').textContent = page.host;
    $('title').textContent = $('title').title = page.title;
    applyReadingScope();
  } catch {
    if (request !== generation) return;
    $('title').textContent = '无法读取当前页面';
    notice('请在普通网页上点击工具栏中的「听页」图标，授权读取该页。Chrome 内部页面和应用商店不支持朗读。');
  }
}

$('full').onclick = () => {
  stop();
  mode = 'full';
  transcript(page.reading);
  speak();
};
$('brief').onclick = async () => {
  stop();
  notice();
  const task = pending = new AbortController();
  const count = Number($('length').value);
  render();
  try {
    if (summary?.count !== count) {
      const result = await summarize(page, count, task.signal, (i,n) => {
        if (pending === task) $('status').textContent = '正在总结正文… ' + i + '/' + n;
      });
      if (pending !== task) return;
      summary = {...result,count};
    }
    pending = null;
    mode = 'brief';
    transcript(summary.text);
    speak();
  } catch {
    if (pending !== task) return;
    pending = null;
    render();
    notice('生成摘要失败，请重新读取网页后重试。');
  }
};
$('toggle').onclick = () => {
  if (state === 'playing') {
    state = 'paused';
    player?.pause();
    render();
  } else if (state === 'paused' && player) {
    state = 'playing';
    player.resume();
    render();
  } else speak(state === 'done' ? 0 : index);
};
$('end').onclick = stop;
$('back').onclick = () => speak(index-1);
$('next').onclick = () => speak(index+1);
$('seek').onchange = () => speak(Number($('seek').value));
$('lines').onclick = e => {
  const btn = e.target.closest('button');
  if (btn && !pending) speak(Number(btn.dataset.index));
};
$('options').onclick = () => {
  if (pending) return;
  if (state==='playing') $('toggle').click();
  $('prefs').showModal();
};
$('prefs').onclose = () => stopPreview();
$('checkHelper').onclick = async () => {
  stopPreview('正在检测本机助手…');
  $('checkHelper').disabled = true;
  try {
    const result = await helperConnection().request({kind:'check'},AbortSignal.timeout(10000));
    if (!preview) stopPreview(result.python ? '连接成功 · Python '+result.python : '请重新注册助手。');
  } catch(e) {
    if (!preview) stopPreview(e.name==='TimeoutError'?'助手启动超时。':e.message);
  } finally { $('checkHelper').disabled = false; }
};
$('listen').onclick = () => {
  if (preview) { stopPreview(); return; }
  silence();
  const key = $('voice').value;
  const code = voices.find(v=>v.voiceURI===key)?.lang ||
    (key==='edge:jenny'?'en-US':key.startsWith('edge:')?'zh-CN':page?.lang || 'zh-CN');
  const sample = /^zh/i.test(code) ? '你好，欢迎使用听页。放松一下，接下来，就让我把这篇文章读给你听。' :
    'Welcome to Web Voice. Take a moment to relax, and let me read the article to you.';
  const test = makePlayer([sample],0,code,{
    line(){},
    done(){ if (test===preview) stopPreview(); },
    fail(error){ if (test===preview) stopPreview(key.startsWith('edge:') ? error : '试听失败，请切换声音。'); }
  });
  $('listen').querySelector('span').textContent = '停止试听';
  preview = test;
  test.start();
};
$('length').onchange = () => { localStorage.lengthChoice = $('length').value; };
$('manualVoice').onchange = $('voice').onchange = $('tempo').onchange = $('rate').onchange = event => {
  stopPreview();
  unavailable.clear();
  if (event.target === $('tempo')) $('rate').value = $('tempo').value;
  $('tempo').value = localStorage.rate = $('rate').value;
  localStorage.voiceChoice = $('voice').value;
  describeVoice();
  if (state === 'playing') speak();
  else { silence(); render(); }
};
$('duplicate').onclick = async () => {
  try {
    await navigator.clipboard.writeText(mode === 'picture' ? pictureText : mode === 'brief' ? summary.text : page.reading);
    const label = $('duplicate');
    const icon = label.querySelector('svg');
    if (!icon) return;
    label.textContent = '已复制';
    setTimeout(() => label.replaceChildren(icon), 1400);
  } catch { notice('浏览器未允许复制，请手动选择文字。'); }
};
$('reload').onclick = () => readPage();
window.addEventListener('pagehide',()=>{ gallery.reset(); stop(); });
currentWindow = (await chrome.windows.getCurrent()).id;
chrome.runtime.onMessage.addListener(msg => {
  if (msg.type === 'read' && msg.windowId === currentWindow) readPage(msg.tabId);
});
readPage();
