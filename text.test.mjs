import test from 'node:test';
import assert from 'node:assert/strict';
import {language, seconds, sentences, extractSummary, summarize} from './extension/text.mjs';

test('中文、英文及小数分句',()=>{
  assert.deepEqual(sentences('结果为2.3%。\nHello there. Next!'),['结果为2.3%。','Hello there.','Next!']);
  assert.equal(language('这是一句中文。','en'),'zh-CN');
  assert.equal(language('The page is in English.','zh-CN'),'en-US');
  assert.ok(seconds('一二三四五六七八九十',2)<seconds('一二三四五六七八九十',1));
});

test('长段落分句，保留所有文字及 Unicode 字符',()=>{
  const line='测试段落🌳'.repeat(150);
  const parts=sentences(line);
  assert.equal(parts.join(''),line);
  assert.ok(parts.every(s=>s.length<=65 && s.isWellFormed()));
  assert.ok(extractSummary(line,'',3).length < line.length);
});

test('长文摘要跨段取句并保留结论',()=>{
  const lines = Array.from({length:60},(_,i)=>'第'+i+'组数据记录了城市街道的温度变化。');
  lines.push('结果表明，城市街道的温度与树荫覆盖面积有关。');
  const out=extractSummary(lines.join('\n'),'城市街道温度',5).split('\n');
  assert.equal(out.length,5);
  assert.equal(out.at(-1),lines.at(-1));
  assert.ok(out.every((v,i)=>lines.includes(v) && (!i || lines.indexOf(v)>lines.indexOf(out[i-1]))));
});

const page={title:'Sample',lang:'en-US',text:'This is the main result of the analysis. The findings confirm the original estimate. More research is planned for next year.'};
const run=(p=page)=>summarize(p,3,new AbortController().signal,()=>{});
test('模型尚未下载时不触发下载',async t=>{
  t.after(()=>delete globalThis.Summarizer);
  let created=false;
  globalThis.Summarizer={availability:async()=>'downloadable',create(){created=true;}};
  assert.equal((await run()).label,'原文关键句');
  assert.equal(created,false);
});

test('摘要模型覆盖长文末尾并合并各组结果',async t=>{
  t.after(()=>delete globalThis.Summarizer);
  const calls=[];
  let destroyed=false;
  globalThis.Summarizer={availability:async()=>'available',create:async()=>({
    async summarize(s){calls.push(s);return 'A summary of section '+calls.length+'.';},
    destroy(){destroyed=true;}
  })};
  const result=await run({...page,text:page.text.repeat(120)+' Final marker.'});
  assert.ok(calls.length>3 && calls.at(-2).includes('Final marker.'));
  assert.ok(calls.at(-1).includes('section 1.'));
  assert.equal(result.label,'Chrome AI 摘要');
  assert.ok(destroyed);
});

test('出错时保留本机摘要，取消时不再播放',async t=>{
  t.after(()=>delete globalThis.Summarizer);
  globalThis.Summarizer={availability:async()=>{throw new Error('Unavailable');}};
  assert.equal((await run()).label,'原文关键句');
  await assert.rejects(summarize(page,3,AbortSignal.abort(),()=>{}),{name:'AbortError'});
});