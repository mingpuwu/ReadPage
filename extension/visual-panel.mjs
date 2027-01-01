import {analyze,availability,filePreview,figurePreview} from './vision.mjs';

export function bindVision({getPage,getWindow,pause,change,listen,onlineVoice}) {
  const $ = id => document.getElementById(id);
  const dialog=$('visual'), list=$('pictureList');
  let active, pixels, job, revision=0, modelState='checking';
  const status=text=>{ $('visionState').textContent=text; };

  function cancel() {
    revision++;
    job?.abort();
    job=null;
  }
  function discardPreview() {
    cancel();
    pixels='';
    $('frame').removeAttribute('src');
    $('frame').hidden=true;
    $('noFrame').hidden=false;
    $('noFrame').textContent='选择图片后在此预览';
    $('answer').textContent='';
    status('');
  }
  function reset() {
    if (dialog.open) dialog.close();
    discardPreview();
    active=null;
    list.replaceChildren();
    $('answerBox').hidden=true;
  }

  function draw() {
    const provider=$('provider').value;
    const local=provider==='local';
    const busy=!!job;
    $('pair').hidden=local;
    $('disclosure').textContent = local ?
      modelState==='unavailable' ? '此 Chrome 暂不支持本机读图。可手动选择智谱或 OpenAI。' :
      modelState==='checking' ? '正在检查本机模型…' :
      (modelState==='downloadable' ? '首次使用需下载模型。' : '')+'图片留在本机。缺少本地中译包时，解读以英文显示。' :
      '默认自动启动助手并使用本机环境变量中的密钥。点击发送后，仅将预览图和任务提示发给'+(provider==='glm'?'智谱':'OpenAI')+'，可能产生费用。请确认图中没有敏感内容。';
    for(const id of ['task','provider','code','chooseFile']) $(id).disabled=busy;
    list.disabled=busy || !getPage()?.visuals.length;
    $('analyze').textContent=busy ? '取消解读' : !local ? '发送预览图并解读' :
      modelState==='downloadable' ? '下载模型并解读' : '本机解读';
    $('analyze').disabled=!busy && (!pixels || (local && ['unavailable','checking'].includes(modelState)));
    $('answerBox').hidden=busy || !active?.answer;
    if (active?.answer) {
      $('answerTitle').textContent=active.source;
      $('answer').textContent=active.answer;
      $('includeAnswer').textContent=active.included ? '移出正文' : '加入正文';
      $('speechPrivacy').textContent=onlineVoice() ? '当前在线声音会发送解读文字给语音服务。' : '';
    }
  }
  function populate() {
    list.replaceChildren();
    for (const [i,figure] of getPage().visuals.entries()) {
      const title=figure.label || '正文配图';
      list.add(new Option((figure.answer?'✓ ':'')+'图 '+(i+1)+' · '+title,i));
    }
    if (!list.length) list.add(new Option('未找到正文配图',''));
  }
  async function select(figure) {
    discardPreview();
    const version=revision;
    active=figure;
    draw();
    if (!figure) { $('noFrame').textContent='可选择本地截图或图表。'; return; }
    $('noFrame').textContent='正在生成预览…';
    try {
      const image=figure.file ?
        await filePreview(figure.file) : await figurePreview(getPage(),figure,getWindow());
      if (version!==revision) return;
      $('frame').src=image;
      await $('frame').decode();
      if (version!==revision) return;
      pixels=image;
      $('frame').hidden=false;
      $('noFrame').hidden=true;
    } catch (e) {
      if (version!==revision) return;
      $('noFrame').textContent = /[\u4e00-\u9fff]/.test(e.message) ? e.message :
        '无法读取这张图。请确认原网页已加载并处于前台，或改选本地截图。';
    }
    draw();
  }

  $('pictures').onclick=()=>{
    pause();
    const page=getPage();
    populate();
    if (page.lastFigure < page.visuals.length) list.selectedIndex=page.lastFigure;
    dialog.showModal();
    dialog.scrollTop=0;
    select(page.visuals[list.selectedIndex]);
    availability().then(state=>{modelState=state; if (dialog.open) draw();});
  };
  $('closeVision').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    discardPreview();
    active=null;
  };
  list.onchange=()=>{
    const page=getPage();
    page.lastFigure=list.selectedIndex;
    select(page.visuals[page.lastFigure]);
  };
  $('chooseFile').onclick=()=>$('file').click();
  $('file').onchange=()=>{
    const file=$('file').files[0];
    $('file').value='';
    if (!file || !dialog.open) return;
    if (file.size>15*1024*1024 || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      status('请选择不超过 15 MB 的 JPG、PNG 或 WebP 图片。'); return;
    }
    const page=getPage();
    const figure={after:page.text.split('\n').length,label:file.name,file};
    page.visuals.push(figure);
    page.lastFigure=page.visuals.length-1;
    populate();
    list.selectedIndex=page.lastFigure;
    select(figure);
  };
  $('task').onchange=$('provider').onchange=()=>{status(''); draw();};
  $('analyze').onclick=async()=>{
    if (job) { cancel(); status('已取消。云端请求发出后可能仍会计费。'); draw(); return; }
    if (!active || !pixels) return;
    const request=job=new AbortController();
    const provider=$('provider').value;
    const task=$('task').value;
    draw();
    status('正在解读，请稍候…');
    try {
      const answer=await analyze({provider,task,image:pixels,code:$('code').value.trim(),signal:request.signal});
      if (request!==job) return;
      // Keep results only until a different document is loaded.
      active.answer=answer;
      active.source=$('task').selectedOptions[0].text+' · '+$('provider').selectedOptions[0].text;
      if (active.included) change();
      const index=list.selectedIndex;
      populate();
      list.selectedIndex=index;
      status('');
    } catch (e) {
      if (request===job) status(e.message);
    } finally {
      if (request===job) {
        job=null;
        draw();
        if (active?.answer) $('answerBox').scrollIntoView({block:'nearest'});
      }
    }
  };
  $('readAnswer').onclick=()=>{
    const text=active.answer;
    dialog.close();
    listen(text);
  };
  $('includeAnswer').onclick=()=>{
    active.included=!active.included;
    change();
    dialog.close();
  };
  return {reset};
}
