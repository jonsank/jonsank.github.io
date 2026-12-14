import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { algorithmTrace, parseAlgorithmInput } from '../src/algorithm-demo.mjs';
import { buildSite, readContent, validateContent } from './build.mjs';

const data=readContent();
const result=buildSite();
for (const file of ['src/client.js','src/covers.mjs','src/algorithm-demo.mjs','scripts/build.mjs']) execFileSync(process.execPath,['--check',file]);
let links=0;
for (const file of result.pages) {
  const html=readFileSync(path.join(result.outputDirectory,file),'utf8');
  assert.equal([...html.matchAll(/<h1(?:\s[^>]*)?>/g)].length,1,`${file} 必须有一个主标题`);
  assert(!html.includes('<dialog'),`${file} 应使用独立正文页`);
  assert(/<meta name="site-revision" content="[a-f0-9]{10}">/.test(html),`${file} 缺少页面版本标记`);
  assert(html.includes('<meta name="site-root"'),`${file} 缺少无刷新导航范围`);
  const mainNav=html.match(/<nav class="main-nav"[^>]*>(.*?)<\/nav>/s)?.[1]||'';
  assert(mainNav.includes('笔记与项目')&&!mainNav.includes('>AI 笔记<')&&!mainNav.includes('>学习报告<')&&!mainNav.includes('>项目实践<'),`${file} 的主导航应只包含父栏目`);
  for (const [,raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url=new URL(raw.replaceAll('&amp;','&'),'https://site.test/project/'+file);
    if (url.origin!=='https://site.test') continue;
    assert(url.pathname.startsWith('/project/'),`${file} 的资源链接逃出了项目路径：${raw}`);
    let target=decodeURIComponent(url.pathname.slice('/project/'.length));
    if (target.endsWith('/')) target+='index.html';
    assert(existsSync(path.join(result.outputDirectory,target)),`${file} 有断链：${raw}`);
    if (url.hash) {
      const targetHTML=readFileSync(path.join(result.outputDirectory,target),'utf8');
      assert(targetHTML.includes(`id="${url.hash.slice(1)}"`),`${file} 的页内锚点不存在：${raw}`);
    }
    links++;
  }
}
const notes = data.entries.filter(entry => entry.type === 'algorithm');
assert(notes.length >= 3, '算法栏目应包含首批笔记');
const archive = readFileSync(path.join(result.outputDirectory,'algorithms/index.html'),'utf8');
assert(archive.includes('<h1>算法学习笔记</h1>'));
assert(archive.includes('aria-current="page">算法笔记</a>'));
for (const note of notes) {
  const file = 'algorithms/' + note.id + '/index.html';
  assert(result.pages.includes(file), '算法笔记缺少独立页面：' + note.id);
  const html = readFileSync(path.join(result.outputDirectory,file),'utf8');
  assert(html.includes('<pre tabindex="0" aria-label="Python 示例"><code>class Solution:'));
  assert(html.includes('&lt;'), '代码比较运算符应正确转义');
  assert(!html.includes('class="entry-demo"'));
  assert(html.includes('href="' + note.problemUrl + '"'));
  assert(html.includes('id="algorithm-demo"') && html.includes('aria-label="图例"'));
  assert(html.includes('data-demo-static') && html.includes('#algorithm-demo'));
  assert(html.includes('data-demo-range') && html.includes('data-demo-form'));
}
const last = (kind, values) => algorithmTrace(kind, values).at(-1);
assert(existsSync(path.join(result.outputDirectory,'algorithm-demo.js')));
assert.deepEqual(parseAlgorithmInput('triplet','[-4， -1, 0 2]'),[-4,-1,0,2]);
for (const invalid of ['', '1', '1,,2', '-2,1', '1.5,2', '<img>,2', '1,100', Array(13).fill(1).join(',')]) assert.throws(() => parseAlgorithmInput('rain',invalid));
assert.equal(last('container',[1,2,4,3]).value,4);
assert.equal(last('rain',[3,1,0,5,4]).value,5);
assert.deepEqual(last('triplet',[-4,-1,-1,0,1,2]).value,[[-1,-1,2],[-1,0,1]]);
assert.deepEqual(last('triplet',[0,0,0,0]).value,[[0,0,0]]);
const unsorted = [-1,0,1,2,-1,-4];
const trace = algorithmTrace('triplet',unsorted);
assert.deepEqual(trace[0].a, unsorted);
assert.deepEqual(trace[1].a, [-4,-1,-1,0,1,2]);
assert.deepEqual(trace.at(-1).value,[[-1,-1,2],[-1,0,1]]);
assert(trace.every(frame=>frame.i===null || frame.i<unsorted.length-2));
assert.equal(last('container',[1,8,6,2,5,4,8,3,7]).value,49);
assert.equal(last('rain',[0,1,0,2,1,0,1,3,2,1,2,1]).value,6);

// Exhaustive short arrays keep every displayed final answer honest.
let traceCases = 0;
for (let n=2;n<=6;n++) {
  for(let seed=0;seed<4**n;seed++) {
    const h=Array.from({length:n},(_,i)=>Math.floor(seed/4**i)%4);
    let best=0, water=0;
    for(let i=0;i<n;i++){
      water+=Math.min(Math.max(...h.slice(0,i+1)),Math.max(...h.slice(i)))-h[i];
      for(let j=i+1;j<n;j++) best=Math.max(best,(j-i)*Math.min(h[i],h[j]));
    }
    assert.equal(last('container',h).value,best);
    const rain = last('rain',h);
    assert.equal(rain.value,water);
    assert.equal(rain.water.reduce((a,b)=>a+b,0),water);
    traceCases+=2;
    if(n<3) continue;
    const a=h.map(v=>v-2), want=new Set();
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
      if(a[i]+a[j]+a[k]===0) want.add([a[i],a[j],a[k]].sort((x,y)=>x-y).join(','));
    }
    const actual = last('triplet',a).value.map(row=>row.join(','));
    assert.equal(actual.length,new Set(actual).size);
    assert.deepEqual(new Set(actual),want);
    traceCases++;
  }
}
console.log('算法演示已与暴力结果比对 ' + traceCases + ' 次。');

const invalidCode=structuredClone(data);
invalidCode.entries.find(entry=>entry.type==='algorithm').sections[0].code=42;
assert.throws(()=>validateContent(invalidCode),/正文配置不完整/);

const extended=structuredClone(data);
extended.sections.push({id:'reading',type:'reading',label:'阅读',title:'阅读记录',description:'测试新增栏目',eyebrow:'READING'});
extended.entries.push({...structuredClone(data.entries[0]),id:'new-reading-note',type:'reading',title:'新增栏目验证'});
const temporary=mkdtempSync(path.join(tmpdir(),'personal-pages-'));
try {
  const output=buildSite({outputDirectory:temporary,data:extended});
  assert(output.pages.includes('reading/index.html'));
  assert(output.pages.includes('reading/new-reading-note/index.html'));
  assert(readFileSync(path.join(temporary,'index.html'),'utf8').includes('阅读'));
  assert(readFileSync(path.join(temporary,'reading/new-reading-note/index.html'),'utf8').includes('新增栏目验证'));
} finally { rmSync(temporary,{recursive:true,force:true}); }
const invalid=structuredClone(data); invalid.sections.push({...data.sections[0]});
assert.throws(()=>validateContent(invalid),/重复/);
assert(!existsSync(path.join(result.outputDirectory,'.openai')));
assert(existsSync(path.join(result.outputDirectory,'.nojekyll')));
console.log(`已验证 ${result.pages.length} 个页面、${links} 处内部链接、GitHub 项目子路径，以及新增栏目与文章自动生成。`);
