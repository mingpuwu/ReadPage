import {language} from './text.mjs';
import {helperConnection} from './helper.mjs';

// Keep the transcript unchanged. Normalize only the text sent to a voice.
export function spokenText(s) {
  return s.replace(/https?:\/\/[^\s，。！？、；）】)]+/gi, ' ')
    .replace(/\[\d+(?:\s*[-,，–]\s*\d+)*\]/g, '')
    .replace(/^[•●▪◆►▶★·#\s]+/u, '').replace(/[*_]{2,}/g,'')
    .replace(/\s+/g,' ').trim();
}

export function rankVoices(voices, lang) {
  const locale = lang.toLowerCase().replaceAll('_','-');
  const base = locale.split('-')[0];
  const score = v => {
    const name = v.name;
    const tag = v.lang.toLowerCase().replaceAll('_','-');
    const region = tag === locale ? 100 : base === 'zh' && tag === 'zh-cn' && !/tw|hk|hant/.test(locale) ? 90 : 0;
    return region + (/natural|neural|premium|enhanced|自然|神经/i.test(name) ? 40 :
      /yaoyao|瑶瑶/i.test(name) ? 15 : v.default ? 5 : 0);
  };
  return voices.filter(v => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === base)
    .sort((a,b)=>score(b)-score(a));
}

// A chunk contains complete sentences whenever possible. Store the original
// indices and offsets for click-to-seek and word boundary notifications.
export function chunks(parts, at, hint, {edge=false, remote=false, fixed=false}={}) {
  const result = [];
  let block;
  for (let i=at; i<parts.length; i++) {
    let s = spokenText(parts[i]);
    if (!/[\p{L}\p{N}]/u.test(s)) continue;
    const zh = /\p{Script=Han}/u.test(s);
    const lang = fixed || zh && /^zh/i.test(hint) || (s.length < 9 && /^zh/i.test(hint))
      ? hint : language(s,hint);
    const first = result.length < 2;
    const limit = remote ? (zh ? 75 : 175) : edge ?
      (first ? (zh ? 85 : 200) : (zh ? 225 : 500)) : (zh ? 130 : 305);
    const last = block?.text || '';
    const sep = /[.!?…。！？；;，,：:、”’」』)）]$/u.test(last) ? ' ' :
      zh ? '。' : '. ';
    if (!block || block.lang !== lang || last.length + s.length + sep.length > limit) {
      block = {text:'',lang,marks:[]};
      result.push(block);
    } else block.text += sep;
    block.marks.push({index:i,offset:block.text.length});
    block.text += s;
  }
  return result;
}

export function positionAt(block,offset) {
  return (block.marks.findLast(m=>m.offset<=offset) || block.marks[0]).index;
}

// Queue one block ahead in the browser. Old events must never advance a new
// session after the user changes the speed, switches mode or jumps to a line.
export function nativePlayer(synth, blocks, voiceFor, rate, callbacks) {
  let closed = false, paused = false, next = 0, active = null;
  const queue = new Set();
  function enqueue() {
    if (closed || paused || next >= blocks.length) return;
    const block = blocks[next++];
    const u = new SpeechSynthesisUtterance(block.text);
    const voice = voiceFor(block.lang);
    if (!voice) {
      closed = true;
      synth.cancel();
      callbacks.fail('没有匹配的本机语音',block.lang);
      return;
    }
    u.voice = voice;
    u.lang = voice?.lang || block.lang;
    u.rate = rate;
    queue.add(u);
    u.onstart = () => {
      if (closed) return;
      active = u;
      callbacks.line(block.marks[0].index);
    };
    u.onboundary = event => {
      if (!closed && active === u && !paused)
        callbacks.line(positionAt(block,event.charIndex));
    };
    u.onend = () => {
      if (closed || !queue.delete(u)) return;
      if (active === u) active = null;
      if (!queue.size && next === blocks.length) callbacks.done();
      else enqueue();
    };
    u.onerror = event => {
      if (closed || !queue.has(u)) return;
      closed = true;
      synth.cancel();
      callbacks.fail(event.error,block.lang,voice);
    };
    synth.speak(u);
  }
  return {
    start() {
      if (synth.paused) synth.resume();
      enqueue();
      enqueue();
    },
    pause() { paused = true; synth.pause(); },
    resume() {
      paused = false;
      synth.resume();
      while (!closed && queue.size<2 && next<blocks.length) enqueue();
    },
    stop() {
      closed=true;
      queue.clear();
      synth.cancel();
      if (synth.paused) synth.resume();
    }
  };
}

const endpoint = 'http://127.0.0.1:18473/speech';

async function requestAudio(ctx, block, voice, rate, cancel, helper) {
  const signal = AbortSignal.any([cancel,AbortSignal.timeout(24000)]);
  if (helper) {
    const {parts,times,error} = await helper.request({kind:'speech',text:block.text,voice,rate},signal);
    if (error || !parts.length) throw new Error('在线合成失败，请检查网络或更换声音。');
    const buffer = await ctx.decodeAudioData(await new Blob(parts).arrayBuffer());
    return {block,buffer,times};
  }
  const response = await fetch(endpoint,{
    method:'POST', mode:'cors', credentials:'omit', redirect:'error', cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({text:block.text, voice, rate}),
    signal
  });
  if (!response.ok) throw new Error('在线合成失败，请检查网络或更换声音。');
  const times = JSON.parse(response.headers.get('X-Sentences') || '[]');
  const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
  return {block,buffer,times};
}

// Decode the following MP3 during playback and schedule it on the same clock.
// Suspending the context pauses the clock as well as already scheduled audio.
export function edgePlayer(blocks, voice, rate, callbacks, manual=false) {
  const helper = manual ? null : helperConnection();
  const ctx = new AudioContext();
  const controller = new AbortController();
  const {signal} = controller;
  const scheduled = [];
  let next = 0, cursor = 0, fetching = false, timer, failure;
  function poll() {
    const item = scheduled[0];
    if (!item || signal.aborted || ctx.state !== 'running') return;
    const {block,start,buffer,times} = item;
    const elapsed = ctx.currentTime - start;
    if (elapsed < 0) return;
    const exact = times.length === block.marks.length;
    const pos = exact ? Math.max(0,times.findLastIndex(t=>t<=elapsed)) : -1;
    callbacks.line(exact ? block.marks[pos].index :
      positionAt(block,elapsed/buffer.duration * block.text.length));
  }
  async function fill() {
    if (signal.aborted || fetching || failure || scheduled.length>=2 || next>=blocks.length) return;
    fetching = true;
    try {
      const item = await requestAudio(ctx,blocks[next++],voice,rate,signal,helper);
      if (signal.aborted) return;
      const source = ctx.createBufferSource();
      source.buffer = item.buffer;
      source.connect(ctx.destination);
      item.start = Math.max(ctx.currentTime,cursor);
      cursor = item.start + item.buffer.duration;
      source.onended = () => {
        if (signal.aborted) return;
        scheduled.shift();
        if (!scheduled.length && failure) callbacks.fail(failure);
        else if (!scheduled.length && !fetching && next===blocks.length) callbacks.done();
        else { poll(); fill(); }
      };
      source.start(item.start);
      scheduled.push(item);
      poll();
    } catch (e) {
      if (signal.aborted) return;
      failure = manual && e.name==='TypeError' ? '手动模式未连接，请运行 StartVoice.cmd 或切回自动启动。' :
        e.name==='TimeoutError' ? '在线语音请求超时，请检查网络。' : e.message;
      if (!scheduled.length) callbacks.fail(failure);
    } finally {
      fetching = false;
      if (scheduled.length === 1) fill();
    }
  }
  return {
    start() {
      timer=setInterval(poll,100);
      ctx.resume().catch(()=>{if (!signal.aborted) callbacks.fail('无法启动音频设备。');});
      fill();
    },
    pause() { ctx.suspend(); },
    resume() { ctx.resume(); },
    stop() {
      if (signal.aborted) return;
      controller.abort();
      helper?.close();
      clearInterval(timer);
      ctx.close();
    }
  };
}
