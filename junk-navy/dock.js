'use strict';
const el = id => document.getElementById(id);
const en = document.documentElement.lang === 'en';
const tr = (zh, english) => en ? english : zh;
el('back').href = el('home').href = '../?lang=' + (en ? 'en' : 'zh');
if (en) document.title = 'Junk Navy · Infinite Pixels';
const movie = el('movie');
const video = movie.querySelector('video');
for (const [opener, box] of [['watch', movie], ['guide', el('manual')], ['licenses', el('credits')]]) {
  el(opener).onclick = () => {
    box.showModal();
    if (box === movie) video.play().catch(() => {});
  };
  box.querySelector('.close').onclick = () => box.close();
  box.addEventListener('click', event => {
    if (event.target === box) box.close();
  });
}
movie.onclose = () => video.pause();
const canvas = el('canvas');
const meter = document.querySelector('progress');
const statusBox = el('status');
const restart = () => location.reload();
el('reset').onclick = restart;

function loadScript() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = reject;
    script.src = 'voyage.js';
    document.head.append(script);
  });
}

// Pages serves the original release pack as independent, cacheable parts.
// Fill a single preallocated buffer and retry only the part that failed.
async function fetchPack(build, progress) {
  const bytes = new Uint8Array(build.packSize);
  const received = build.parts.map(() => 0);
  let at = 0;
  const queue = build.parts.map((part, index) => {
    const offset = at;
    at += part.size;
    return { ...part, index, offset };
  });
  if (at !== bytes.length) throw new Error('Incorrect release size');
  async function worker() {
    while (queue.length) {
      const part = queue.shift();
      for (let attempt = 0; ; attempt++) {
        received[part.index] = 0;
        try {
          const response = await fetch(part.file + '?v=' + part.version, {
            cache: attempt ? 'reload' : 'default',
            signal: AbortSignal.timeout(180000)
          });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const reader = response.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const n = received[part.index];
            if (n + value.length > part.size) throw new Error('Oversized part');
            bytes.set(value, part.offset + n);
            received[part.index] += value.length;
            progress(received.reduce((a,b) => a + b, 0));
          }
          if (received[part.index] !== part.size) throw new Error('Incomplete download');
          if (crypto.subtle) {
            const digest = await crypto.subtle.digest('SHA-256', bytes.subarray(part.offset, part.offset + part.size));
            const hex = Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, '0')).join('');
            if (!hex.startsWith(part.version)) throw new Error('Mismatched release');
          }
          break;
        } catch (error) {
          if (attempt >= 2) throw error;
          await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 900));
        }
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return bytes;
}

function message(title, hint) {
  el('state').textContent = title;
  el('hint').textContent = hint;
}
async function play() {
  el('play').disabled = true;
  el('landing').hidden = true;
  el('stage').hidden = statusBox.hidden = false;
  el('reset').focus();
  message(tr('准备出海', 'Preparing to launch'), tr('正在检查浏览器…', 'Checking your browser…'));
  try {
    await loadScript();
    if (!window.DecompressionStream || !AbortSignal.timeout || Engine.getMissingFeatures({threads:false}).length) {
      meter.hidden = true;
      message(tr('需要 WebGL 2', 'WebGL 2 required'), tr('请使用新版电脑浏览器并开启硬件加速，也可以返回观看实机录像。', 'Use a current desktop browser with hardware acceleration enabled, or go back to watch the gameplay video.'));
      return;
    }
    const manifest = await fetch('release.json', {cache:'no-cache'});
    if (!manifest.ok) throw new Error('Release unavailable');
    const build = await manifest.json();
    let pack = 0, runtime = 0, last = -1;
    const report = () => {
      const percent = Math.min(100, Math.floor((pack + runtime) * 100 / (build.engineSize + build.packSize)));
      if (last === percent) return;
      last = meter.value = percent;
      message(tr('装载船员和海岛', 'Loading crew and islands') + ' · ' + percent + '%',
        tr('首次加载约 126 MB。启动后选择「开始游戏」→「从零造船」。', '126 MB on first load. Choose 开始游戏 (Start), then 从零造船 (Build from scratch).'));
    };
    report();
    const engine = new Engine({
      executable: 'voyage', canvas, canvasResizePolicy: 0, focusCanvas: true,
      fileSizes: { 'voyage.wasm': build.engineSize },
      onProgress(loaded) { runtime = Math.min(loaded, build.engineSize); report(); },
      onExit: restart
    });
    await Promise.all([
      engine.init('voyage'),
      fetchPack(build, value => { pack = value; report(); }).then(data => engine.preloadFile(data, 'voyage.pck'))
    ]);
    message(tr('正在打开游戏…','Starting game…'), tr('首次进入码头时，浏览器需要一点时间绘制场景。', 'The first visit to the dock can take a moment.'));
    meter.removeAttribute('value');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await engine.start({ args: ['--main-pack','voyage.pck'] });
    statusBox.hidden = true;
    canvas.focus();
  } catch (error) {
    console.error(error);
    meter.hidden = true;
    message(tr('加载未完成','Loading interrupted'), tr('请检查网络，返回后再试。你也可以直接观看实机录像。','Check your connection and try again, or go back to watch the gameplay video.'));
  }
}
el('play').onclick = play;
// Keep browser shortcuts available while the guide and movie are open.
canvas.addEventListener('keydown', event => {
  if (['Tab','F2','F4','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code) && !event.altKey && !event.metaKey && !event.ctrlKey) event.preventDefault();
});
