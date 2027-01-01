import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {readFileSync} from 'node:fs';
import {extractPage,readingText} from './extension/extract.mjs';

test('默认只读正文，开启后按顺序插入图片描述，不修改摘要输入',()=>{
  const page={text:'第一段。\n第二段。',lang:'zh-CN',images:[{after:1,text:'图一。'},{after:1,text:'图二。'}]};
  assert.equal(readingText(page,true),'第一段。\n图片说明，图一。\n图片说明，图二。\n第二段。');
  assert.equal(readingText(page,false),'第一段。\n第二段。');
  assert.equal(page.text,'第一段。\n第二段。');
});

test('Chrome 提取正文与图片说明',async t=>{
  const require=createRequire(import.meta.url);
  let chromium;
  try { ({chromium}=require(process.env.WEBVOICE_PLAYWRIGHT || 'playwright-core')); }
  catch { return t.skip('Chrome integration tests require playwright-core'); }
  const located = [process.env.CHROME_PATH, ...['PROGRAMFILES','PROGRAMFILES(X86)','LOCALAPPDATA']
    .map(name=>process.env[name] && process.env[name]+'/Google/Chrome/Application/chrome.exe'),
    chromium.executablePath(), '/usr/lib/chromium/chromium','/opt/google/chrome/chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(file=>file && existsSync(file));
  if (!located) return t.skip('Chrome integration tests require a Chrome binary or CHROME_PATH');
  const browser=await chromium.launch({executablePath:located,headless:true});
  t.after(()=>browser.close());
  const tab=await browser.newPage();
  await tab.route('http://localhost/**',route=>route.fulfill({contentType:'text/html',body:'<html></html>'}));
  await tab.goto('http://localhost/test');
  async function extract(html) {
    await tab.setContent('<html lang="zh-CN"><title>测试页面</title><body>'+html+'</body></html>');
    return tab.evaluate(extractPage);
  }
  await t.test('家庭自检页只保留正文与一张可选图表',async()=>{
    await tab.setContent(readFileSync(new URL('./demo.html',import.meta.url),'utf8'));
    const page=await tab.evaluate(extractPage);
    assert.match(page.text,/^在温度和压力相同/);
    assert.doesNotMatch(page.text,/加载扩展|展开查看|毫秒|怎样确认/);
    assert.equal(page.visuals.length,1);
    assert.equal(page.images.length,1);
  });
  await t.test('题头、作者、侧栏、评论、目录、广告不进入正文',async()=>{
    const p=await extract('<main><nav>首页</nav><article><header><h1>测试标题</h1>作者</header><time>2026</time><div class="article-meta">发布时间</div><h2>小标题</h2><p>第一段的<a href="#">链接文字</a>要保留。</p><p style="display:none">隐藏段落</p><aside>栏</aside><div class="ads">广告</div><p>另一段。</p><div id="comments">评论</div><h3>延伸阅读</h3><p>无关链接。</p></article><footer>尾注</footer></main>');
    assert.equal(p.text,'第一段的链接文字要保留。\n另一段。');
    assert.equal(p.title,'测试标题');
  });
  await t.test('图注优先、替代文字回退、跳过装饰图和重复描述',async()=>{
    const p=await extract('<article><p>正文第一段。</p><figure><img alt="这句话不应读出"><figcaption>随时间变化的温度。</figcaption></figure><p>正文第二段。</p><img alt="另一张配图的说明"><img alt="另一张配图的说明"><img alt="图片"><img alt="abc.png"><img alt="图标" width="16" height="16"><img alt=""><img hidden alt="不可见"><p>结论。</p></article>');
    assert.equal(p.text,'正文第一段。\n正文第二段。\n结论。');
    assert.deepEqual(p.images,[{after:1,text:'随时间变化的温度。'},{after:2,text:'另一张配图的说明'}]);
  });
  await t.test('图片旁图注、无障碍描述与文章顺序',async()=>{
    const p=await extract('<article><p>段落一。</p><p><img alt="替代文字"></p><p>图1：测试曲线。</p><img aria-describedby="ex"><span id="ex">样品外观。</span><p>段落二。</p></article>');
    assert.equal(p.text,'段落一。\n段落二。');
    assert.deepEqual(p.images.map(i=>i.text),['图1：测试曲线。','样品外观。']);
  });
  await t.test('缺少正文时保留可选图注，图片本身不会返回',async()=>{
    const p=await extract('<article><figure><img alt="山中风景"></figure></article>');
    assert.equal(p.text,'');
    assert.equal(readingText(p,true),'图片说明，山中风景');
    assert.equal(readingText(p,false),'');
  });
  await t.test('正文之外的推荐卡片不会替代主文章',async()=>{
    const p=await extract('<main><div class="article-content"><p>真实的文章内容，保留这里的文字。</p></div><article><p>另一篇预告。</p></article></main>');
    assert.equal(p.text,'真实的文章内容，保留这里的文字。');
  });
  await t.test('多个文章区域只选主体，不拼接无关内容',async()=>{
    const p=await extract('<main><article><p>短预告</p></article><article><h1>主文章</h1><p>这里是主文章的正文，有多句可以朗读的内容。</p><p>这是第二段。</p></article></main>');
    assert.equal(p.text,'这里是主文章的正文，有多句可以朗读的内容。\n这是第二段。');
  });
});