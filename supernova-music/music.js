(() => {
  'use strict';
  const english = document.documentElement.lang === 'en';
  if (english) {
    document.title = 'Supernova Music · aespa Silver Wing | Infinite Pixels';
    document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
    document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', el.dataset.label));
    document.querySelectorAll('[data-home]').forEach(el => { el.href = '../?lang=en'; });
    document.querySelector('.runtime').href = 'https://developer.microsoft.com/en-us/microsoft-edge/webview2/';
  }
  document.querySelector('.switch a[lang="' + document.documentElement.lang + '"]').setAttribute('aria-current','page');
  const previews = [
    ['正在播放 · 专辑合照与银色 æ', 'Now playing · Album photo and silver æ'],
    ['Whiplash · 金属飘带与专辑合照', 'Whiplash · Chrome ribbon and group portrait'],
    ['LEMONADE · Winter 个人照', 'LEMONADE · Winter’s portrait'],
    ['Savage · 同步歌词与高亮', 'Savage · Synced lyrics and line highlights']
  ];
  const tabs = [...document.querySelectorAll('.tracks button')];
  const preview = document.getElementById('preview');
  const caption = document.getElementById('caption');
  const viewer = document.getElementById('viewer');
  const large = document.getElementById('large');
  function select(index) {
    const label = previews[index][english ? 1 : 0];
    const file = tabs[index].dataset.file + '.webp';
    if (preview.getAttribute('src') !== file) preview.src = file;
    preview.alt = (index === 0 ? 'Supernova · ' : '') + label;
    caption.textContent = label;
    document.body.dataset.track = String(index);
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(index === i)));
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
      select(next);
    });
  });
  select(0);
  document.getElementById('zoom').addEventListener('click', () => {
    large.src = preview.src;
    large.alt = preview.alt;
    if (viewer.showModal) viewer.showModal();
    else window.location.assign(preview.src);
  });
  viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
})();
