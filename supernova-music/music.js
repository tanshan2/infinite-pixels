(() => {
  'use strict';
  const macAvailable = true;
  const english = document.documentElement.lang === 'en';
  if (english) {
    document.getElementById('macHelp').href = 'https://support.apple.com/en-us/102445';
    document.title = 'Supernova Music · aespa Silver Wing | Infinite Pixels';
    document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
    document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', el.dataset.label));
    document.querySelectorAll('[data-home]').forEach(el => { el.href = '../?lang=en'; });
    document.querySelector('.runtime').href = 'https://developer.microsoft.com/en-us/microsoft-edge/webview2/';
  }
  document.querySelector('.switch a[lang="' + document.documentElement.lang + '"]').setAttribute('aria-current','page');
  // Choose the desktop build locally. iPadOS can report a Mac platform.
  const platforms = Array.from(document.querySelectorAll('[data-platform]'));
  const panels = document.querySelectorAll('[data-system]');
  const device = navigator.userAgentData?.platform || navigator.platform || '';
  const mobile = navigator.userAgentData?.mobile || /Android|Mobile|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (/Mac/i.test(device) && navigator.maxTouchPoints > 1);
  const preferMac = !mobile && /Mac/i.test(device);
  const requested = new URLSearchParams(location.search).get('platform');
  function choosePlatform(choice) {
    const current = macAvailable && choice === 'mac' ? 'mac' : 'windows';
    const release = 'https://github.com/tanshan2/infinite-pixels/releases/';
    const tag = current === 'mac' ? 'supernova-music-mac-v1.1.0' : 'supernova-music-v1.1.0';
    document.querySelector('.hash').href = release + 'download/' + tag + '/SHA256SUMS.txt';
    document.querySelector('footer a').href = release + 'tag/' + tag;
    platforms.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.platform === current)));
    panels.forEach(panel => { panel.hidden = panel.dataset.system !== current; });
    document.querySelectorAll('.switch a').forEach(link => {
      const language = link.lang === 'en' ? 'en' : 'zh';
      link.href = '?lang=' + language + (macAvailable ? '&platform=' + current : '');
    });
  }
  if (macAvailable) {
    document.querySelector('.platforms').hidden = false;
    platforms.forEach(button => button.addEventListener('click', () => {
      choosePlatform(button.dataset.platform);
      const page = new URL(location.href);
      page.searchParams.set('platform', button.dataset.platform);
      history.replaceState(history.state, '', page);
    }));
  } else {
    document.getElementById('macZip').removeAttribute('href');
  }
  choosePlatform(['mac', 'windows'].includes(requested) ? requested : preferMac ? 'mac' : 'windows');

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
  const zoom = document.getElementById('zoom');
  const movie = document.getElementById('movie');
  const demo = document.getElementById('demo');
  const start = document.getElementById('start');
  const chapter = document.getElementById('chapter');
  const jump = chapter.parentElement;
  const tracks = Array.from(chapter.options).slice(1);
  const openVideo = document.getElementById('openVideo');
  const filmTitle = caption.textContent;
  let pendingTime = null;
  let failed = false;

  function updateTitle() {
    if (movie.hidden) return;
    const track = tracks.reduce((prev,opt) => Number(opt.value) <= demo.currentTime + .001 ? opt : prev, null);
    const text = failed ? (english ? 'Video unavailable' : '视频加载失败') :
      !start.hidden || demo.ended || !track ? filmTitle : track.text;
    if (caption.textContent !== text) caption.textContent = text;
  }
  function showFallback() {
    failed = true;
    demo.controls = true;
    start.hidden = true;
    jump.hidden = true;
    openVideo.hidden = movie.hidden;
    openVideo.href = demo.currentSrc || 'silver-wing.mp4';
    updateTitle();
  }
  function seekToChapter() {
    if (pendingTime !== null && demo.readyState >= 1) {
      demo.currentTime = pendingTime;
      pendingTime = null;
    }
  }
  function playMovie(time = null) {
    if (failed) return;
    start.hidden = true;
    demo.controls = true;
    if (time !== null) pendingTime = time;
    seekToChapter();
    const playing = demo.play();
    if (playing) playing.catch(error => {
      if (error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        demo.controls = true;
      } else showFallback();
    });
  }
  demo.addEventListener('loadedmetadata', seekToChapter);
  demo.addEventListener('timeupdate', updateTitle);
  demo.addEventListener('ended', updateTitle);
  demo.addEventListener('error', showFallback);
  demo.querySelector('source:last-of-type').addEventListener('error', showFallback);
  start.addEventListener('click', () => {
    playMovie();
    demo.focus({preventScroll: true});
  });
  chapter.addEventListener('change', () => {
    if (!chapter.value) return;
    playMovie(Number(chapter.value));
    chapter.selectedIndex = 0;
  });
  demo.controls = false;
  start.hidden = false;
  jump.hidden = false;
  document.querySelector('.tracks').hidden = false;
  function select(index) {
    const isMovie = index === 0;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(index === i)));
    document.body.dataset.track = String(Math.max(0,index - 1));
    movie.hidden = !isMovie;
    zoom.hidden = isMovie;
    jump.hidden = !isMovie || failed;
    openVideo.hidden = !isMovie || !failed;
    if (isMovie) {
      updateTitle();
      return;
    }
    demo.pause();
    const label = previews[index - 1][english ? 1 : 0];
    const file = tabs[index].dataset.file + '.webp';
    if (preview.getAttribute('src') !== file) preview.src = file;
    preview.alt = (index === 1 ? 'Supernova · ' : '') + label;
    caption.textContent = label;
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      select(i);
      if (i === 0 && demo.paused) playMovie();
    });
    tab.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
      select(next);
    });
  });
  select(0);
  zoom.addEventListener('click', () => {
    large.src = preview.src;
    large.alt = preview.alt;
    if (viewer.showModal) viewer.showModal();
    else window.location.assign(preview.src);
  });
  viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
})();
