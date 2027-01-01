import {test} from 'node:test';
import assert from 'node:assert/strict';
import {helperConnection} from './extension/helper.mjs';
import {edgePlayer} from './extension/reading.mjs';
import {analyze} from './extension/vision.mjs';

function fakeChrome(t) {
  const ports=[];
  const fetch=globalThis.fetch;
  t.after(()=>{delete globalThis.chrome; globalThis.fetch=fetch;});
  globalThis.fetch=()=>assert.fail('Unexpected HTTP request');
  globalThis.chrome={runtime:{connectNative(name){
    assert.equal(name,'com.webvoice.helper');
    const port={
      sent:[], closed:false,
      onMessage:{addListener(fn){port.reply=fn;}},
      onDisconnect:{addListener(fn){port.lost=fn;}},
      postMessage(data){port.sent.push(data);},
      disconnect(){port.closed=true;}
    };
    ports.push(port);
    return port;
  }}};
  return ports;
}

test('在线朗读按需启动、合并音频帧、预取时复用连接、停止后断开',async t=>{
  const ports=fakeChrome(t);
  const decoded=[];
  globalThis.AudioContext=class {
    currentTime=0; state='running';
    async resume(){}
    close(){}
    async decodeAudioData(bytes){decoded.push([...new Uint8Array(bytes)]);return {duration:1};}
    createBufferSource(){return {connect(){},start(){}};}
  };
  t.after(()=>delete globalThis.AudioContext);
  const blocks=['甲','乙'].map((text,index)=>({text,marks:[{offset:0,index}]}));
  const player=edgePlayer(blocks,'xiaoxiao',1,{line(){},fail:assert.fail});
  t.after(()=>player.stop());
  assert.equal(ports.length,0);
  player.start();
  const [p]=ports;
  assert.deepEqual(p.sent,[{kind:'speech',text:'甲',voice:'xiaoxiao',rate:1}]);
  p.reply({audio:'AQI=',more:true});
  p.reply({audio:'Aw==',more:true});
  p.reply({times:[0]});
  await new Promise(setImmediate);
  assert.deepEqual(decoded,[[1,2,3]]);
  assert.equal(ports.length,1);
  assert.equal(p.sent[1].text,'乙');
  player.stop();
  assert.ok(p.closed);
});

test('云端读图留空配对码时只向本机助手发送所选图片和任务',async t=>{
  const ports=fakeChrome(t);
  const image='data:image/jpeg;base64,/9j/2Q==';
  const result=analyze({provider:'glm',task:'chart',image,code:'',text:'私人文章',
    signal:new AbortController().signal});
  const [p]=ports;
  assert.deepEqual(p.sent,[{kind:'vision',provider:'glm',task:'chart',image}]);
  p.reply({text:'结果'});
  assert.equal(await result,'结果');
  assert.ok(p.closed);
});

test('中止或断线不重发请求，忽略过期结果',async t=>{
  const ports=fakeChrome(t);
  const client=helperConnection();
  const cancel=new AbortController();
  const first=client.request({kind:'vision'},cancel.signal);
  cancel.abort();
  await assert.rejects(first,{name:'AbortError'});
  assert.ok(ports[0].closed);
  const second=client.request({kind:'check'},new AbortController().signal);
  ports[0].reply({text:'过期'});
  ports[1].lost();
  await assert.rejects(second,/StartHere/);
  assert.equal(ports.length,2);
});
