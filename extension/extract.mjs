// Injected by chrome.scripting. Keep this function self-contained.
export function extractPage() {
  if (!document.body || !['http:', 'https:', 'file:'].includes(location.protocol) ||
      document.contentType === 'application/pdf') return null;

  const skip = [
    'script,style,noscript,template,video,audio,iframe,header,nav,aside,footer',
    'button,input,select,textarea,dialog,form,[contenteditable="true"],[hidden],[inert]',
    '[aria-hidden="true"],[role="navigation"],[role="banner"],[role="contentinfo"]',
    '[role="dialog"],[role="toolbar"],[role="complementary"],[role="menu"],[role="button"]',
    'h1,h2,h3,h4,h5,h6,[role="heading"],[role="doc-bibliography"],[role="doc-noteref"]',
    'table,pre,[rel="author"],[itemprop~="author"],[itemprop~="headline"],[itemprop^="date"]',
    '.article-info,.post-info,.article-title,.post-title,.entry-title,.rich_media_meta_list',
    '.wp-block-post-author,.article-source,.publish-time,.screen-reader-text,.sr-only'
  ].join(',');
  const junk = /(?:^|[\s_-])(?:ads?|advert(?:ising|isement)?|sponsored|promotion|comments?|commentary-list|disqus|repl(?:y|ies)|sidebar|breadcrumb[s]?|share|sharing|social|related|recommend(?:ation)?s?|recommended|newsletter|subscribe|cookie|copyright|author|byline|metadata|meta|pagination|pager|toolbar|tags?|toc|footnotes?|references|outbrain|taboola|actions|avatar|logo|icon|emoji|qr-?code|watermark)(?:$|[\s_-])/i;
  const captionSelector = 'figcaption,.caption,.wp-caption-text,.image-caption,.img-caption,.photo-caption,.figure-caption,[itemprop="caption"]';
  const media = 'img,svg,canvas,[role="img"]';
  const clean = str => (str || '').replace(/\s+/g,' ').trim();
  const omit = el => el.matches(skip) || junk.test(el.id+' '+(el.getAttribute('class')||''));
  const shown = el => el.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true}) ?? true;
  const eligible = el => {
    if (!shown(el)) return false;
    for (let p=el; p && p!==document.body; p=p.parentElement) if (omit(p)) return false;
    return true;
  };
  const bodySelector = '[itemprop~="articleBody"],#js_content,#article_content,#article-content,.article-body,.article-content,.post-content,.entry-content,.story-body,.rich_media_content,.article-detail-content,.markdown-body';
  // A feed can contain many articles. Pick one primary article, never join the feed.
  const candidates = [...document.querySelectorAll(bodySelector+',article,[role="article"],main,[role="main"]')]
    .filter(eligible);
  function score(el) {
    const prose = [...el.querySelectorAll('p')].filter(p=>!p.closest(skip+',figure,'+captionSelector)
      && !p.closest('nav,aside') && !p.closest('a') && !p.querySelector('a:only-child'));
    const size = prose.reduce((sum,p)=>sum+clean(p.textContent).length,0);
    return size || clean(el.innerText).length;
  }
  const best = list => list.map(el=>({el,score:score(el)})).sort((a,b)=>b.score-a.score)[0]?.el;
  const primary = best(candidates.filter(el=>el.matches('article,[role="article"]')));
  const bodies = candidates.filter(el=>el.matches(bodySelector));
  const main = best(candidates.filter(el=>el.matches('main,[role="main"]'))) || document.body;
  const body = best(bodies.filter(el=>main.contains(el)));
  const scope = primary && (!body || primary.contains(body) || score(primary)>score(body)) ? primary : main;
  const root = best(bodies.filter(el=>scope.contains(el))) || scope;
  const title = clean(root.querySelector('h1')?.innerText) || clean(scope.querySelector('h1')?.innerText)
    || clean(document.querySelector('main h1,body > h1')?.innerText) || clean(document.title) || location.hostname;
  const lang = root.closest('[lang]')?.lang || '';
  const lines = [], images = [], seen = new Set();
  // The isolated extension world retains weak references, never page URLs or pixels.
  const visuals = [], nodes = [];
  const token = crypto.getRandomValues(new Uint32Array(4)).join('-');
  globalThis.__webVoiceImages = {token, nodes};
  const captions = new Set();
  let buffer = '';
  const flush = () => {
    const value = clean(buffer);
    buffer = '';
    if (!value || value===title || value===lines.at(-1) || !/[\p{L}\p{N}]/u.test(value)) return;
    if (/^(?:作者|来源|发布时间|责任编辑|编辑|摄影|图片来源|图源|撰文|发布日期|更新于|文章来源|本文来自|by|published|last updated|photo credit|image source)\s*[:：]\s*.{0,100}$/iu.test(value)) return;
    if (/^(?:\d{4}[-年./]\d{1,2}[-月./]\d{1,2}日?(?:\s+\d{1,2}:\d{2})?|阅读原文|展开全文|阅读全文|返回顶部|点击查看大图|分享|收藏|点赞|关注|登录|注册|Read more|Sign in|Subscribe)$/i.test(value)) return;
    // Without a recognized body, require paragraph-like content.
    if (root===document.body && value.length<20 && !/[。！？.!?]/.test(value)) return;
    lines.push(value);
  };
  const meaningful = str => {
    const s = clean(str);
    if (!s || !/\p{L}/u.test(s) || s===title || /^(?:https?:|data:|blob:|www\.)/i.test(s)) return '';
    if (/\.(?:jpe?g|png|webp|gif|svg|bmp|avif)(?:[?#].*)?$/i.test(s)) return '';
    if (/^(?:图(?:片|表|示)?|配图|插图|照片|头像|封面|二维码|点击查看大图|image|img|photo|fig(?:ure)?\.?|icon|logo|banner|chart|screenshot|untitled)[\s_#.\d-]*$/i.test(s)) return '';
    return s;
  };
  const addDescription = raw => {
    const text = meaningful(raw);
    if (!text || seen.has(text)) return;
    seen.add(text);
    images.push({after:lines.length + (clean(buffer)?1:0), text});
  };
  function picture(el) {
    const figure = el.matches('figure,.wp-caption,[role="figure"]');
    const imgs = figure ? [...el.querySelectorAll(media)].filter(img=>!omit(img) && shown(img)) : [el];
    const start = visuals.length;
    for (const img of imgs) {
      if (!img.matches('img,canvas,svg') || img.closest('[role="presentation"],[role="none"]')) continue;
      const rect = img.getBoundingClientRect();
      const w = img.naturalWidth || rect.width, h = img.naturalHeight || rect.height;
      if (rect.width < 45 || rect.height < 35 || w*h < 5000) continue;
      const id = nodes.length;
      nodes.push(new WeakRef(img));
      visuals.push({id,after:lines.length + (clean(buffer)?1:0),
        label: meaningful(img.getAttribute('alt') || img.getAttribute('aria-label')).slice(0,110)});
    }
    const container = el.closest('picture') || el;
    const wrapper = container.parentElement;
    const adjacent = wrapper && wrapper.matches('a,p,div') && !clean(wrapper.innerText) &&
      wrapper.querySelectorAll(media).length===1 ? wrapper.nextElementSibling : container.nextElementSibling;
    const caption = figure ? el.querySelector(captionSelector) :
      container.nextElementSibling?.matches(captionSelector) ? container.nextElementSibling : adjacent;
    if (caption && root.contains(caption) && shown(caption) && !omit(caption) &&
        (caption.matches(captionSelector) || (caption.matches('p,span,small') &&
        /^(?:图\s*\d+|Fig(?:ure)?\.?\s*\d+)[：:.\s、]/i.test(clean(caption.innerText))))) {
      captions.add(caption);
      const label = meaningful(caption.innerText);
      if (label) {
        for (const v of visuals.slice(start)) { v.label=label.slice(0,110); v.caption=label; }
        addDescription(label);
        return;
      }
    }
    for (const img of imgs) {
      if (img.matches('[role="presentation"],[role="none"],img[alt=""]')) continue;
      const width = Number(img.getAttribute('width')), height = Number(img.getAttribute('height'));
      if (width>0 && width<=32 && height>0 && height<=32) continue;
      const desc = (img.getAttribute('aria-describedby') || '').split(/\s+/)
        .map(id=>id && document.getElementById(id)).filter(node=>node && root.contains(node) && shown(node) &&
          !node.contains(img) && node.matches('p,span,small,'+captionSelector));
      for (const node of desc) captions.add(node);
      const label = [desc.map(node=>node.innerText).join(' '), img.getAttribute('alt'),
        img.getAttribute('aria-label'), img.querySelector('title')?.textContent, img.getAttribute('title')]
        .map(meaningful).find(Boolean);
      if (label) {
        const v = visuals.slice(start).find(v=>nodes[v.id].deref()===img);
        if (v) { v.caption=label; v.label=label.slice(0,110); }
        addDescription(label);
      }
    }
  }
  function visit(el) {
    if (omit(el) || el.matches(captionSelector) || captions.has(el)) return;
    if (el!==root && el.matches('article,[role="article"]') && root.matches('article,[role="article"]')) return;
    const style = getComputedStyle(el);
    if (style.display==='none' || style.visibility==='hidden' || style.opacity==='0') return;
    if (el.matches(media) || (el.matches('figure,.wp-caption,[role="figure"]') && el.querySelector(media))) {
      picture(el);
      return;
    }
    // Retain inline links, but skip standalone link cards and menus.
    if (el.matches('a[href]') && !el.querySelector(media) &&
        (!el.closest('p,li,blockquote') || clean(el.parentElement.innerText)===clean(el.innerText))) return;
    if (el.matches('time') && !el.closest('p,li,blockquote')) return;
    if (el.matches('sup') && /^\[?[\d,\s–-]+\]?$/.test(clean(el.innerText)) && el.querySelector('a[href^="#"]')) return;
    const block = !/^(inline|contents|ruby)/.test(style.display);
    if (block || el.tagName==='BR') flush();
    for (const child of el.childNodes) {
      if (child.nodeType===Node.TEXT_NODE) buffer+=child.data;
      else if (child.nodeType===Node.ELEMENT_NODE) {
        if (el.tagName==='DETAILS' && !el.open && child.tagName!=='SUMMARY') continue;
        if (child.matches('h2,h3,h4,h5,h6,[role="heading"]') &&
          /^(?:相关阅读|延伸阅读|推荐阅读|相关推荐|参考文献|热门推荐|评论区|更多文章|猜你喜欢|related (?:articles|stories|posts)|references|comments|you may also like)\s*[：:]?$/i.test(clean(child.innerText))) break;
        visit(child);
      }
    }
    if (block) flush();
  }
  visit(root);
  flush();
  const bodyLines = new Set(lines);
  return {visuals,token,title,host:location.hostname || '本地文件',lang,text:lines.join('\n'),
    images:images.filter(img=>!bodyLines.has(img.text))};
}

// Summaries always use page.text. Only the spoken transcript may contain captions.
export function readingText(page, includeImages) {
  const selected = (page.visuals || []).filter(v=>v.included && v.answer);
  const replaced = new Set(selected.map(v=>v.caption).filter(Boolean));
  const inserts = includeImages ? (page.images || []).filter(i=>!replaced.has(i.text)) : [];
  for (const v of selected) inserts.push({after:v.after,text:v.answer,ai:true});
  if (!inserts.length) return page.text;
  inserts.sort((a,b)=>a.after-b.after);
  const lines = page.text ? page.text.split('\n') : [];
  const prefix = /^zh/i.test(page.lang) ? '图片说明，' : 'Image description. ';
  const out = [];
  let i=0;
  for (const image of inserts) {
    while (i<image.after && i<lines.length) out.push(lines[i++]);
    out.push((image.ai ? 'AI 读图，' : prefix)+image.text);
  }
  return out.concat(lines.slice(i)).join('\n');
}