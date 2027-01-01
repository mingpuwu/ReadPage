import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readingText} from './extension/extract.mjs';
import {analyze,cropBounds} from './extension/vision.mjs';

test('本机裁剪按视口缩放，拒绝只露出部分的图',()=>{
  const r={x:20,y:70,width:240,height:120,vw:500,vh:400};
  assert.deepEqual(cropBounds(r,1000,800),[40,140,480,240]);
  assert.throws(()=>cropBounds({...r,y:-10},1000,800),/完整/);
  assert.throws(()=>cropBounds({...r,x:280},1000,800),/完整/);
});
test('解读只在选中后加入正文，替代重复图注，不改变摘要输入',()=>{
  const v={caption:'图注',answer:'曲线先升后降。',after:1};
  const page={lang:'zh-CN',text:'原文。\n结尾。',visuals:[v],images:[{text:'图注',after:1}]};
  assert.equal(readingText(page,false),page.text);
  v.included=true;
  assert.equal(readingText(page,true),'原文。\nAI 读图，曲线先升后降。\n结尾。');
  assert.equal(page.text,'原文。\n结尾。');
  v.included=false;
  assert.equal(readingText(page,true),'原文。\n图片说明，图注\n结尾。');
});
const options={image:'data:image/jpeg;base64,/9j/2Q==',provider:'glm',task:'chart',
  signal:new AbortController().signal,code:'01234567'};
test('云端请求仅发送所选图片与任务，配对码不进入正文或网址',async t=>{
  const orig=globalThis.fetch;
  t.after(()=>{globalThis.fetch=orig;});
  let calls=0;
  globalThis.fetch=async(url,opts)=>{
    calls++;
    assert.equal(url,'http://127.0.0.1:18473/vision');
    assert.equal(opts.headers['X-WebVoice-Code'],options.code);
    assert.deepEqual(JSON.parse(opts.body),{provider:'glm',image:options.image,task:'chart'});
    return Response.json({text:'解读结果'});
  };
  await assert.rejects(analyze({...options,code:'123'}),/配对码/);
  assert.equal(await analyze({...options,text:'私人文章',url:'https://example.com'}),'解读结果');
  assert.equal(calls,1);
});
test('本地模型获得的是图像 Blob，遇到错误不会自动请求云服务',async t=>{
  const orig=globalThis.fetch;
  t.after(()=>{delete globalThis.LanguageModel;globalThis.fetch=orig;});
  let closed=false;
  globalThis.fetch=async url=>{assert.equal(url,options.image);return orig(url);};
  globalThis.LanguageModel={create:async()=>({
    async prompt(input){
      assert.ok(input[0].content[1].value instanceof Blob);
      return '测试文字';
    },destroy(){closed=true;}
  })};
  assert.equal(await analyze({...options,task:'ocr',provider:'local'}),'测试文字');
  assert.ok(closed);
  delete globalThis.LanguageModel;
  await assert.rejects(analyze({...options,provider:'local'}),/本机模型/);
});
