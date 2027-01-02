(() => {
  'use strict';
  if (location.origin !== 'https://infinitepixels.studio') return;
  const endpoint = 'https://infinite-pixels-download-events.reflectivefig6.chatgpt.site/event';
  const key = 'supernova.download.day';
  const optedOut = () => navigator.globalPrivacyControl === true ||
    [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack].some(v => /^(1|yes)$/i.test(v));
  let memory;
  function dailyVisitor() {
    // One entry for both editions. Renew at the reporting date boundary, not after 24 hours.
    const day = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Toronto'}).format(new Date());
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && saved.day === day && typeof saved.id === 'string' && /^[a-f0-9]{32}$/.test(saved.id)) {
        memory = {day, id: saved.id};
      }
    } catch { /* Storage may be blocked or contain a malformed value. */ }
    if (memory?.day !== day) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
      memory = {day, id};
      try { localStorage.setItem(key, JSON.stringify(memory)); } catch { /* Use this page's memory only. */ }
    }
    return memory.id;
  }

  function observe(id, platform, suffix, exactUrl) {
    const link = document.getElementById(id);
    if (!link) return;
    function record(event) {
      if (!event.isTrusted || event.defaultPrevented || optedOut()) return;
      if (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0) return;
      if (event.detail > 1 || link.closest('[hidden]') || link.getAttribute('aria-disabled') === 'true') return;
      if (exactUrl ? link.href !== exactUrl :
          !link.href.startsWith('https://github.com/tanshan2/infinite-pixels/releases/download/') ||
          !link.href.endsWith(suffix)) return;
      // This independent request must never intercept, delay or retry the download.
      try {
        fetch(endpoint, {
          method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer',
          keepalive: true, redirect: 'error', headers: {'Content-Type': 'text/plain;charset=UTF-8'},
          body: JSON.stringify({platform, visitor: dailyVisitor()})
        }).catch(() => {});
      } catch { /* The native link works even with networking or storage disabled. */ }
    }
    link.addEventListener('click', record, {passive:true});
    link.addEventListener('auxclick', record, {passive:true});
  }
  observe('setup', 'windows', '-Windows-x64.zip');
  observe('macZip', 'mac', '-Mac.zip');
  observe('windowsCN', 'windows', null, 'https://tanshan2.github.io/supernova-studio-downloads/2.6.3/Supernova-Studio-2.6.3-Windows-x64.zip');
  observe('macCN', 'mac', null, 'https://tanshan2.github.io/supernova-studio-downloads/2.5.9/Supernova-Studio-2.5.9-Mac.zip');
})();
