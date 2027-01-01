const han = /\p{Script=Han}/gu;
const sentenceSplitter = new Intl.Segmenter('zh', {granularity:'sentence'});
const wordSplitter = new Intl.Segmenter('zh', {granularity:'word'});

export function language(text, hint = '') {
  const sample = text.slice(0, 4000);
  if (/[\u3040-\u30ff]/.test(sample)) return 'ja-JP';
  if ((sample.match(han)?.length || 0) > sample.length * 0.08)
    return /^zh/i.test(hint) ? hint : 'zh-CN';
  return /^[a-z]{2,3}(-[\w]+)*$/i.test(hint) && !/^zh/i.test(hint) ? hint : 'en-US';
}

// Bound speech requests to avoid timeouts in long browser utterances.
export function sentences(text, continuous = false) {
  const items = [];
  for (const line of text.split(/\n+/)) {
    for (const {segment} of sentenceSplitter.segment(line)) {
      let rest = segment.trim();
      const limit = /\p{Script=Han}/u.test(rest) ? (continuous ? 115 : 65) : (continuous ? 250 : 170);
      while (rest.length > limit) {
        const head = rest.slice(0, limit);
        const at = Math.max(...['，','；',',',';', '、'].map(mark => head.lastIndexOf(mark)));
        let cut = at > limit * 0.4 ? at + 1 : head.lastIndexOf(' ') + 1;
        if (cut < limit * 0.35) cut = limit;
        if (/[\uD800-\uDBFF]/.test(rest[cut-1])) cut--;
        items.push(rest.slice(0,cut).trim());
        rest = rest.slice(cut).trimStart();
      }
      if (rest) items.push(rest);
    }
  }
  return items.filter(Boolean);
}

export function seconds(text, rate) {
  const chars = text.match(han)?.length || 0;
  const words = text.replace(han, ' ').match(/[\p{L}\p{N}]+/gu)?.length || 0;
  return Math.ceil((chars / 4.2 + words / 2.6) / rate);
}

const stop = new Set(('一个 我们 他们 这个 这些 以及 其中 可以 进行 已经 通过 因为 可能 但是 就是 还是 ' +
  'the is are was were be to as it by on or in an at of and for with from that this its their has have had not ' +
  'can you your these those than they will would about which there what when how also more been into such').split(' '));

function terms(s) {
  const set = new Set();
  for (const {segment,isWordLike} of wordSplitter.segment(s.toLowerCase())) {
    if (isWordLike && segment.length > 1 && !stop.has(segment)) set.add(segment);
  }
  return set;
}

// Rank complete sentences by recurring terms and title overlap. Selecting
// across successive regions preserves conclusions even in very long pages.
export function extractSummary(text, title, count = 5) {
  const unique = new Set();
  const all = [];
  for (const line of text.split(/\n+/)) {
    for (const {segment} of sentenceSplitter.segment(line)) {
      const s = segment.trim();
      if (!s || s === title || unique.has(s) || !/[\p{L}\p{N}]/u.test(s)) continue;
      unique.add(s);
      if (s.length > 480) all.push(...sentences(s));
      else all.push(s);
    }
  }
  const prose = all.filter(s => s.length >= (/\p{Script=Han}/u.test(s) ? 10 : 28));
  const pool = prose.length >= 2 ? prose : all;
  if (pool.length <= 1) return pool[0] || text;
  const topics = terms(title);
  const freq = new Map();
  const rows = pool.map(s => {
    const keys = terms(s);
    for (const k of keys) freq.set(k, (freq.get(k) || 0) + 1);
    return {s, keys};
  });
  const n = Math.min(count, Math.ceil(rows.length * 0.42));
  const used = new Set();
  const result = [];
  for (let region = 0; region < n; region++) {
    let top, best = -Infinity;
    for (let i = Math.floor(region * rows.length / n); i < Math.floor((region+1)*rows.length/n); i++) {
      const row = rows[i];
      let score = 0;
      for (const k of row.keys) {
        const weight = Math.log(freq.get(k)) + (topics.has(k) ? 2 : 0);
        score += used.has(k) ? weight * 0.35 : weight;
      }
      score /= Math.max(1, row.keys.size) ** 0.72;
      if (/结果|表明|发现|因此|总之|结论|总体|研究显示|\b(results?|conclude|found|therefore|overall)\b/i.test(row.s)) score += 1.4;
      if (/\d/.test(row.s)) score += 0.35;
      if (i === 0 || i === rows.length - 1) score += 0.55;
      if (row.s.length > 320) score *= 0.5;
      if (score > best) { best = score; top = row; }
    }
    result.push(top.s);
    for (const k of top.keys) used.add(k);
  }
  return result.join('\n');
}

function group(parts, size) {
  const groups = [];
  let block = '';
  for (const part of parts) {
    if (block && block.length + part.length > size) { groups.push(block); block = ''; }
    block += part + '\n';
  }
  if (block) groups.push(block);
  return groups;
}

export async function summarize(page, count, signal, progress) {
  const lang = page.lang.split('-')[0].toLowerCase();
  const options = { type:'key-points', format:'plain-text',
    length:({3:'short',5:'medium',7:'long'})[count], expectedInputLanguages:[lang], outputLanguage:lang };
  let model;
  try {
    // Never initiate a model download from the reading action.
    if (globalThis.Summarizer && await Summarizer.availability(options) === 'available') {
      signal.throwIfAborted();
      model = await Summarizer.create({...options,signal});
      let blocks = group(sentences(page.text), 4500);
      for (let round = 0; round < 4; round++) {
        const summaries = [];
        for (const [i,block] of blocks.entries()) {
          signal.throwIfAborted();
          progress(i + 1, blocks.length);
          const result = (await model.summarize(block,{signal})).replace(/^\s*[-*•]\s+/gm,'').trim();
          if (!result) throw new Error('Empty summary');
          summaries.push(result);
        }
        if (blocks.length === 1) return {text:summaries[0], label:'Chrome AI 摘要'};
        const next = group(sentences(summaries.join('\n')), 4500);
        if (next.length >= blocks.length) break;
        blocks = next;
      }
    }
  } catch {
    signal.throwIfAborted();
  } finally {
    model?.destroy();
  }
  signal.throwIfAborted();
  const text = extractSummary(page.text, page.title, count);
  return {text, label: text.trim() === page.text.trim() ? '短文原文' : '原文关键句'};
}
