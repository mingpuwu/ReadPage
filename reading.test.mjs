import test from 'node:test';
import assert from 'node:assert/strict';
import {chunks, nativePlayer, spokenText, rankVoices, positionAt, edgePlayer} from './extension/reading.mjs';
import {sentences} from './extension/text.mjs';

test('集中朗读短句，不读链接和引文编号，保留数字',()=>{
  const input = ['研究结果','温度降低了2.3度[12]。','https://example.org','一切正常。'];
  const [block] = chunks(input,0,'zh-CN');
  assert.equal(block.text,'研究结果。温度降低了2.3度。 一切正常。');
  assert.equal(positionAt(block,block.text.indexOf('一切')),3);
  assert.equal(spokenText('• **第 2 章**'),'第 2 章');
  assert.equal(sentences('汉'.repeat(90)+'。',true).length,1);
});
test('自动模式只选择本地匹配音色，优先自然语音',()=>{
  const voices=['Huihui','Yaoyao','Natural','Premium'].map((name,i)=>({name,localService:i!==3,lang:'zh-CN'}));
  assert.deepEqual(rankVoices(voices,'zh-CN').map(v=>v.name),['Natural','Yaoyao','Huihui']);
  assert.deepEqual(rankVoices(voices,'en-US'),[]);
});
test('本机排队和取消，停止后忽略过期事件',t=>{
  globalThis.SpeechSynthesisUtterance=class{constructor(s){this.text=s;}};
  t.after(()=>delete globalThis.SpeechSynthesisUtterance);
  const calls=[], positions=[];
  const synth={speak(u){calls.push(u);},cancel(){},pause(){},resume(){}};
  const groups=chunks(Array(20).fill('清晨，阳光落在远处的山上，鸟儿开始歌唱。'),0,'zh-CN');
  const player=nativePlayer(synth,groups,()=>({lang:'zh-CN'}),0.9,{
    line:i=>positions.push(i),done:()=>assert.fail(),fail:()=>assert.fail()
  });
  player.start();
  assert.equal(calls.length,2);
  calls[0].onstart();
  calls[0].onboundary({charIndex:groups[0].marks[1].offset});
  assert.deepEqual(positions,[0,1]);
  calls[0].onend();
  assert.equal(calls.length,3);
  player.stop();
  calls[1].onstart();
  calls[1].onend();
  assert.equal(calls.length,3);
  assert.deepEqual(positions,[0,1]);
});
test('在线模式仅预取下一段并连续调度，暂停和结束清理资源',async t=>{
  const original=globalThis.fetch;
  const tracks=[];
  let requests=0,closed=false,done=false;
  t.after(()=>{globalThis.fetch=original;delete globalThis.AudioContext;});
  globalThis.fetch=async()=>{ requests++; return new Response(new Uint8Array([1])); };
  globalThis.AudioContext=class{
    currentTime=0; state='running';
    async resume(){this.state='running';}
    suspend(){this.state='suspended';}
    close(){closed=true;}
    async decodeAudioData(){return {duration:4};}
    createBufferSource(){return {connect(){}, start(at){this.at=at;tracks.push(this);}};}
  };
  const blocks=chunks(['甲'.repeat(80),'乙'.repeat(110),'丙'.repeat(120)],0,'zh-CN',{edge:true});
  const player=edgePlayer(blocks,'xiaoxiao',1,{line(){},done(){done=true;},fail:assert.fail},true);
  t.after(()=>player.stop());
  player.start();
  await new Promise(setImmediate);
  assert.equal(requests,2);
  assert.deepEqual(tracks.map(t=>t.at),[0,4]);
  player.pause(); player.resume();
  tracks[0].onended();
  await new Promise(setImmediate);
  assert.equal(tracks[2].at,8);
  tracks[1].onended();
  tracks[2].onended();
  assert.ok(done);
  player.stop();
  assert.ok(closed);
});
