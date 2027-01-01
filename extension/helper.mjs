const host = 'com.webvoice.helper';
const setup = '无法启动听页助手。请运行一次 StartHere.cmd，再在 Chrome 重新加载「听页」。';

// Each player issues one request at a time and reuses its own connection.
// Closing it on cancellation also keeps late frames out of the next session.
export function helperConnection() {
  let port, idle, pending;
  function close() {
    clearTimeout(idle);
    port?.disconnect();
    port = null;
  }
  function connect() {
    const channel = chrome.runtime.connectNative(host);
    channel.onDisconnect.addListener(()=>{
      void chrome.runtime.lastError;
      if (port !== channel) return;
      port = null;
      pending?.fail(new Error(setup));
    });
    channel.onMessage.addListener(data=>{
      if (port === channel) pending?.receive(data);
    });
    return channel;
  }
  function request(message,signal) {
    return new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      if (pending) throw new Error('助手正在处理上一条请求。');
      clearTimeout(idle);
      const parts = [];
      function clear() {
        signal.removeEventListener('abort',abort);
        pending = null;
      }
      function fail(error) {
        clear();
        close();
        reject(error);
      }
      function abort() { fail(signal.reason); }
      function receive(data) {
        if (data.more) {
          try { parts.push(Uint8Array.from(atob(data.audio),c=>c.charCodeAt(0))); }
          catch { fail(new Error('助手返回了无效的音频。')); }
          return;
        }
        clear();
        if (message.kind==='speech' && !data.error) idle = setTimeout(close,45000);
        else close();
        resolve({...data,parts});
      }
      pending = {fail,receive};
      signal.addEventListener('abort',abort,{once:true});
      try {
        port ??= connect();
        port.postMessage(message);
      } catch { fail(new Error(setup)); }
    });
  }
  return {request,close};
}
