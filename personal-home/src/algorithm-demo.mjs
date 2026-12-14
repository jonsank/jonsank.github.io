export function parseAlgorithmInput(kind, raw) {
  const isTriplet = kind === 'triplet';
  const cleaned = raw.trim().replace(/^\[([\s\S]*)\]$/, '$1').trim();
  const parts = cleaned.split(/\s*[,，]\s*|\s+/);
  if (raw.length > 96 || parts.length < (isTriplet ? 3 : 2) || parts.length > 12 ||
      parts.some(t => !/^-?\d{1,2}$/.test(t) || (!isTriplet && Number(t) < 0))) {
    throw new Error(isTriplet ? '请输入 3–12 个 −99 到 99 的整数。' : '请输入 2–12 个 0 到 99 的整数。');
  }
  return parts.map(Number);
}

export function algorithmTrace(kind, values) {
  const a = [...values], n = a.length, steps = [], water = a.map(() => 0);
  let l = 0, r = n - 1, i = null, value = 0;
  const push = (label, why, extra = {}) => steps.push({
    a: a.slice(), l, r, i, water: water.slice(), value: Array.isArray(value) ? value.slice() : value, label, why, ...extra
  });
  if (kind === 'container') {
    while (l < r) {
      const h = Math.min(a[l], a[r]), area = h * (r - l);
      value = Math.max(value, area);
      const moveRight = a[r] <= a[l], side = moveRight ? '右' : '左';
      push('面积 = ' + (r - l) + ' × ' + h + ' = ' + area,
        (a[l] === a[r] ? '两端等高，本轮选右端。' : '') +
        '保留' + side + '端，水位最多是 ' + h + '，宽度却只会缩小。下一步移动' + side + '端。', {h, area});
      if (moveRight) r--; else l++;
    }
    push('最大面积是 ' + value, '两端已经相遇，不再有可检查的组合。');
  } else if (kind === 'rain') {
    let L = a[l], R = a[r];
    push('从两端开始', '比较两边已知最高点，处理较低的一侧。相等时选右侧。', {L, R});
    while (l < r) {
      const onLeft = L < R, old = onLeft ? L : R, other = onLeft ? R : L;
      const index = onLeft ? ++l : --r, top = Math.max(old, a[index]);
      if (onLeft) L = top; else R = top;
      const add = top - a[index];
      if (add > 0) water[index] += add;
      value += add;
      push((onLeft ? '左' : '右') + '侧第 ' + index + ' 格：' + top + ' − ' + a[index] + ' = ' + add,
        add ? '对侧已见到高度 ' + other + '，足以挡住高度 ' + old + ' 的水，本格可以结算。' :
          '这一格不低于本侧原来的最高点 ' + old + '，因此水量为零。', {L, R, index});
    }
    push('总水量是 ' + value, '各格的水量都已结算完毕。', {L, R});
  } else if (kind === 'triplet') {
    value = []; l = r = null;
    push('原始数组', '第一步是从小到大排序，让后面的指针移动有依据。');
    a.sort((x, y) => x - y);
    push('排序完成', '固定一个数，在有序后缀中寻找另外两个数。');
    for (i = 0; i < n - 2; i++) {
      l = r = null;
      if (a[i] > 0) { push('提前结束', '固定值已经是正数，后缀也都是正数。'); break; }
      if (i && a[i] === a[i - 1]) { push('跳过重复固定值 ' + a[i], '上一次固定同一个值时，已经检查过当前后缀。'); continue; }
      l = i + 1; r = n - 1;
      while (l < r) {
        const sum = a[i] + a[l] + a[r];
        const eq = [a[i], a[l], a[r]].map(x => x < 0 ? '(' + x + ')' : x).join(' + ') + ' = ' + sum;
        if (sum < 0) { push(eq, '右端已经最大，和仍然偏小，因此排除左端。'); l++; }
        else if (sum > 0) { push(eq, '左端已经最小，和仍然偏大，因此排除右端。'); r--; }
        else {
          value.push([a[i], a[l], a[r]]);
          push(eq, '记下这一组。跳过重复值后，即使两边没有重复，也要各向内移动一次。');
          while (l < r && a[l] === a[l + 1]) l++;
          while (l < r && a[r] === a[r - 1]) r--;
          l++; r--;
        }
      }
    }
    i = l = r = null;
    push('共找到 ' + value.length + ' 组', '每个不同的三元组只记录一次。');
  } else throw new Error('未知的演示类型');
  return steps;
}

const SVG = 'http://www.w3.org/2000/svg';
function drawChart(host, kind, frame) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', kind === 'triplet' ? '0 0 600 139' : '0 0 600 222');
  svg.setAttribute('role', 'img');
  const {a, i, l, r, h, water} = frame;
  const marks = [['i', i, 'fixed'], ['L', l, 'left'], ['R', r, 'right']];
  svg.setAttribute('aria-label', '数组：' + a.join('，') + '。' +
    marks.filter(([,index]) => index !== null).map(([name,index]) => name + ' 在第 ' + index + ' 格。').join('') +
    (kind === 'rain' ? '各格已结算水量：' + water.join('，') + '。' : ''));
  function node(name, attr, content) {
    const el = document.createElementNS(SVG, name);
    for (const [key, val] of Object.entries(attr)) el.setAttribute(key, String(val));
    if (content !== undefined) el.textContent = String(content);
    svg.append(el);
  }
  function rect(x, y, width, height, css, rx = 5) {
    if (width > 0 && height > 0) node('rect',{x,y,width,height,rx,class:css});
  }
  function text(x, y, value, css = 'chart-value') {
    node('text',{x,y,class:css,'text-anchor':'middle'},value);
  }
  function line(x1,y1,x2,y2,css) { node('line',{x1,y1,x2,y2,class:css}); }
  const pitch = 552 / a.length, x = j => 24 + (j + .5) * pitch;
  if (kind === 'triplet') {
    a.forEach((n, j) => {
      const active = j === i ? 'fixed' : j === l ? 'left' : j === r ? 'right' : '';
      const w = Math.min(pitch - 5, 63);
      rect(x(j) - w/2, 40, w, 60, 'chart-cell' + (active ? ' chart-outline-' + active : ''));
      text(x(j), 77, n);
      text(x(j), 123, j, 'chart-index');
    });
  } else {
    const base = 178, scale = 111/Math.max(1,...a);
    for(let tick = 0;tick <= 3;tick++){
      const y = base - tick*37;
      line(18,y,582,y,tick ? 'chart-grid' : 'chart-baseline');
    }
    if (kind === 'container' && h !== undefined && l < r) {
      rect(x(l),base-h*scale,x(r)-x(l),h*scale,'chart-water',0);
      if(h > 0) line(x(l),base-h*scale,x(r),base-h*scale,'chart-water-line');
    }
    a.forEach((height,j) => {
      const width = Math.min(29,pitch*.54), top = base - height*scale;
      const active = l === j ? 'left' : r === j ? 'right' : '';
      if (kind === 'rain' && water[j] > 0) {
        rect(x(j)-width/2,top-water[j]*scale,width,water[j]*scale,'chart-water',2);
        line(x(j)-width/2,top-water[j]*scale,x(j)+width/2,top-water[j]*scale,'chart-water-line');
      }
      rect(x(j)-width/2,Math.min(top,base-2),width,Math.max(2,height*scale),'chart-bar'+(active?' chart-solid-'+active:''),3);
      text(x(j), Math.min(top - 9, base - 11), height);
      text(x(j), 202, j, 'chart-index');
    });
  }
  marks.forEach(([label,index,side]) => {
    if (index === null || index < 0 || index >= a.length) return;
    let offset = 0;
    if (l === r) offset = side === 'left' ? -11 : side === 'right' ? 11 : 0;
    text(x(index) + offset, 26, label, 'chart-pointer chart-pointer-'+side);
  });
  const dense = a.length > 8;
  host.classList.toggle('demo-chart-dense',dense);
  if (dense) {
    host.tabIndex = 0;
    host.setAttribute('aria-label','长数组图表，可横向滚动');
    host.setAttribute('role','region');
  } else {
    host.removeAttribute('tabindex');
    host.removeAttribute('aria-label');
    host.removeAttribute('role');
  }
  host.replaceChildren(svg);
}

export function mountAlgorithmDemo(root, signal) {
  const $ = name => root.querySelector('[data-demo-' + name + ']');
  const kind = root.dataset.algorithm;
  const example = parseAlgorithmInput(kind, root.dataset.example);
  let cursor = 0, frames = algorithmTrace(kind,example), timer;
  const range = $('range'), previous = $('prev'), next = $('next'), play = $('play');
  const input = $('input'), error = $('error'), status = $('status');
  const on = (element, event, fn) => element.addEventListener(event,fn,{signal});
  function setPlayback(active) {
    play.textContent = active ? '暂停' : '播放';
    play.setAttribute('aria-pressed',String(active));
    status.setAttribute('aria-live',active ? 'off' : 'polite');
  }
  function stop() { clearTimeout(timer); timer = undefined; setPlayback(false); }
  function render() {
    const frame = frames[cursor], atEnd = cursor === frames.length - 1;
    range.value = String(cursor);
    range.setAttribute('aria-valuetext', '第 ' + (cursor+1) + ' 步，共 ' + frames.length + ' 步');
    previous.disabled = cursor === 0; next.disabled = atEnd;
    $('step').textContent = (cursor+1) + ' / ' + frames.length;
    $('label').textContent = frame.label;
    $('why').textContent = frame.why;
    $('value').textContent = kind === 'triplet' ? (frame.value.length ?
      '已找到：' + frame.value.map(row => '[' + row.join(', ') + ']').join('、') : '还未找到三元组') :
      kind === 'container' ? '当前最大面积：' + frame.value :
        '累计水量：' + frame.value + '　·　左侧最高：' + frame.L + '　·　右侧最高：' + frame.R;
    drawChart($('chart'),kind,frame);
  }
  function reset(values) {
    stop();
    frames = algorithmTrace(kind, values);
    cursor = 0;
    range.max = String(frames.length - 1);
    input.value = values.join(', ');
    input.removeAttribute('aria-invalid');
    error.hidden = true;
    error.textContent = '';
    render();
  }
  function go(position) { stop(); cursor = Math.min(Math.max(position,0),frames.length-1); render(); }
  function tick() {
    cursor++;
    if (cursor === frames.length - 1) { stop(); render(); return; }
    render(); timer = setTimeout(tick, 1000);
  }
  on(previous,'click',() => go(cursor - 1));
  on(next,'click',() => go(cursor + 1));
  on(range,'input',() => go(Number(range.value)));
  on($('reset'),'click',() => go(0));
  on($('example'),'click',() => reset(example));
  on(play,'click',() => {
    if (timer !== undefined) { stop(); return; }
    if (cursor === frames.length - 1) { cursor = 0; render(); }
    setPlayback(true); timer = setTimeout(tick,1000);
  });
  on($('form'),'submit',event => {
    event.preventDefault(); stop();
    try { reset(parseAlgorithmInput(kind,input.value)); }
    catch (err) { error.textContent = err.message; error.hidden = false; input.setAttribute('aria-invalid','true'); input.focus(); }
  });
  signal.addEventListener('abort', () => clearTimeout(timer), {once:true});
  reset(example);
  $('static').hidden = true;
  for (const name of ['chart','status','tools']) $(name).hidden = false;
}
