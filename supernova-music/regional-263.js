(() => {
  'use strict';
  // Native links stay usable on mobile, in older browsers, or without this script.
  if (!window.fetch || !window.AbortController || !window.crypto?.subtle ||
      !Blob.prototype.arrayBuffer || !window.ReadableStream ||
      /Android|Mobile|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1)) return;
  const en = document.documentElement.lang === 'en';
  const tr = (zh, english) => en ? english : zh;
  const mb = n => (n / 1000000).toFixed(1);
  const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    x => x.toString(16).padStart(2,'0')).join('');
  const opts = {credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'};
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  document.querySelectorAll('.regional').forEach(box => {
    const find = selector => box.querySelector(selector);
    const link = find('.primary'), panel = find('.transfer'), bar = find('progress');
    const pause = find('.pause'), cancel = find('.cancel'), save = find('.save');
    const native = find('.native'), rate = find('.rate'), label = find('strong');
    const total = bar.max;
    let job, info, chunk, parts = [], complete = 0, state = 'idle', blobUrl;
    const verified = () => mb(complete) + ' / ' + mb(total) + ' MB';
    function stop(next) {
      if (job) {
        clearInterval(job.timer);
        job.abort();
        job = null;
      }
      state = next;
      bar.value = complete;
      rate.textContent = verified();
    }
    function interrupt(failure) {
      stop(failure ? 'failed' : 'paused');
      label.textContent = failure === 'invalid' ? tr('文件校验失败，已拦截','Verification failed') :
        failure ? tr('连接中断，可继续下载','Connection interrupted') : tr('已暂停','Paused');
      pause.textContent = tr('继续','Resume');
      native.hidden = failure !== 'network';
    }
    function reset() {
      stop('idle');
      parts = [];
      complete = 0;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = null;
      save.removeAttribute('href');
      panel.hidden = true;
      link.parentElement.hidden = false;
      link.focus({preventScroll:true});
    }
    async function loadInfo(run) {
      const timer = setTimeout(() => { if (job === run) interrupt('network'); },15000);
      try {
        const res = await fetch('zip-hashes-263.json',{...opts,signal:run.signal});
        if (!res.ok) throw Error('network');
        const data = await res.json();
        const meta = data.builds[box.dataset.edition];
        if (job !== run) return;
        if (meta.url !== link.href || meta.name !== link.download || meta.bytes !== total ||
            data.chunk !== 4194304 || meta.parts.length !== Math.ceil(total / data.chunk) ||
            ![meta.hash,...meta.parts].every(h => /^[0-9a-f]{64}$/.test(h))) throw Error('invalid');
        chunk = data.chunk;
        info = meta;
      } finally { clearTimeout(timer); }
    }
    async function receive(i, run) {
      const start = i * chunk, length = Math.min(total - start,chunk);
      let invalid = false;
      for (let attempt = 0; attempt < 3 && job === run; attempt++) {
        const ctrl = new AbortController(), abort = () => ctrl.abort();
        run.signal.addEventListener('abort', abort, {once:true});
        let timer;
        function touch() { clearTimeout(timer); timer = setTimeout(abort,45000); }
        try {
          touch();
          const res = await fetch(info.url, {...opts, signal:ctrl.signal,
            cache:attempt ? 'reload' : 'default', headers:{Range:'bytes='+start+'-'+(start+length-1)}});
          if (res.status !== 206 || !res.body) throw Error('network');
          const bytes = new Uint8Array(length), reader = res.body.getReader();
          let count = 0;
          while (true) {
            const {done,value} = await reader.read();
            if (done) break;
            touch();
            if (count + value.length > length) throw Error('invalid');
            bytes.set(value,count);
            run.pending[i] = count += value.length;
          }
          if (count !== length) throw Error('network');
          if (await digest(bytes) !== info.parts[i]) throw Error('invalid');
          if (job !== run) return;
          parts[i] = new Blob([bytes]);
          complete += length;
          return;
        } catch (err) {
          if (err.message === 'invalid') invalid = true;
          if (attempt === 2) throw Error(invalid ? 'invalid' : 'network');
        } finally {
          abort();
          clearTimeout(timer);
          run.signal.removeEventListener('abort',abort);
          delete run.pending[i];
        }
        await wait(500 * (attempt + 1));
      }
    }
    async function begin() {
      const run = job = new AbortController();
      state = 'working';
      link.parentElement.hidden = true;
      panel.hidden = pause.hidden = false;
      native.hidden = save.hidden = true;
      cancel.textContent = tr('取消','Cancel');
      pause.textContent = tr('暂停','Pause');
      label.textContent = tr('正在连接…','Connecting…');
      run.pending = {};
      const started = performance.now(), initial = complete;
      function render() {
        const n = complete + Object.values(run.pending).reduce((sum,v) => sum+v,0);
        bar.value = n;
        if (n > initial) label.textContent = Math.min(99,Math.floor(100*n/total))+tr('% · 请保持页面打开','% · Keep this page open');
        const speed = (n-initial)/Math.max(1,(performance.now()-started)/1000);
        rate.textContent = mb(n)+' / '+mb(total)+' MB'+(speed > 0 ? ' · '+mb(speed)+' MB/s' : '');
      }
      render();
      run.timer = setInterval(render,350);
      try {
        if (!info) await loadInfo(run);
        if (job !== run) return;
        const queue = info.parts.map((_,i) => i).filter(i => !parts[i]);
        async function worker() {
          while (job === run && queue.length) await receive(queue.shift(),run);
        }
        await Promise.all(Array.from({length:4},worker));
        if (job !== run) return;
        clearInterval(run.timer);
        bar.value = total;
        pause.hidden = true;
        rate.textContent = verified();
        label.textContent = tr('正在校验安装包…','Verifying ZIP…');
        const zip = new Blob(parts,{type:'application/zip'});
        if (zip.size !== total || await digest(await zip.arrayBuffer()) !== info.hash) {
          if (job === run) { parts = []; complete = 0; }
          throw Error('invalid');
        }
        if (job !== run) return;
        blobUrl = URL.createObjectURL(zip);
        parts = [];
        stop('done');
        label.textContent = tr('校验通过，请查看浏览器下载','Verified · Check Downloads');
        cancel.textContent = tr('完成','Done');
        save.href = blobUrl;
        save.download = info.name;
        save.hidden = false;
        save.click();
      } catch (err) {
        if (job !== run) return;
        pause.hidden = false;
        interrupt(err.message === 'invalid' ? 'invalid' : 'network');
      }
    }
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.altKey || event.shiftKey || link.closest('[hidden]')) return;
      event.preventDefault();
      if (state === 'idle') begin();
    });
    pause.addEventListener('click', () => state === 'working' ? interrupt() : begin());
    cancel.addEventListener('click', reset);
  });
})();

