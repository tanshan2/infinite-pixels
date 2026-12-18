(async()=>{
'use strict';
const gate=document.querySelector('#gate'),secret=location.hash.slice(1);
if(!/^[A-Za-z0-9_-]{43}$/.test(secret))return;
if(!globalThis.crypto?.subtle){gate.textContent='请使用最新的浏览器打开完整链接。 Please open this link in a current browser.';return;}
let key;
async function read(path,signal){
 const r=await fetch('./'+path,{credentials:'omit',referrerPolicy:'no-referrer',signal});
 if(!r.ok)throw Error('unavailable');
 const src=new Uint8Array(await r.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:src.subarray(0,12),additionalData:new TextEncoder().encode(path)},key,src.subarray(12));
}
let page;
try{
 const raw=Uint8Array.from(atob(secret.replace(/-/g,'+').replace(/_/g,'/')+'='),x=>x.charCodeAt(0));
 key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
 page=JSON.parse(new TextDecoder().decode(await read('index.bin')));
}catch(e){if(e.name!=='OperationError')gate.innerText='页面暂时无法载入，请刷新重试。\nUnable to load this page. Please refresh.';return}
const style=document.createElement('style');style.textContent=page.style;document.head.append(style);
document.title=page.title;document.body.innerHTML=page.body;
const films=page.films,el=s=>document.querySelector(s),box=el('#view'),v=el('video'),status=el('#status');
let en=new URLSearchParams(location.search).get('lang')==='en',current=0,job=null,blobURL=null;
function language(){document.documentElement.lang=en?'en':'zh-CN';el('#lang').textContent=en?'中文':'EN'}
const openings=el('a[href="#openings"]');
openings.removeAttribute('href');openings.tabIndex=0;openings.setAttribute('role','button');
openings.onclick=()=>el('#openings').scrollIntoView();
openings.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openings.click()}};
language();el('#lang').onclick=()=>{en=!en;language()};
function stop(){
 if(job)job.abort();job=null;v.pause();v.removeAttribute('src');v.load();
 if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null
}
async function show(i){
 stop();const task=job=new AbortController();current=i;const f=films[i];
 el('#film').textContent=f.title;el('#meta').textContent=f.time+' · '+f.meta[+en];el('#why').textContent=f.note[+en];
 el('#next').textContent=(en?'Next  /  ':'下一支  /  ')+films[i===3?0:(i+1)%3].title+' →';
 status.textContent=en?'Loading video…':'视频加载中…';v.controls=false;
 v.poster=document.querySelector(i===3?'.compare div:last-child img':'[data-id="'+i+'"] img').src;
 if(!box.open)box.showModal();box.scrollTop=0;
 try {
  const bytes=await read(f.src,task.signal);if(job!==task||!box.open)return;
  blobURL=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
  v.controls=true;v.src=blobURL;status.textContent=en?'Press play to watch.':'点击播放键观看';
  v.onplay=()=>{status.textContent=''};
  v.onerror=()=>{if(job===task)status.textContent=en?'Please try another browser.':'请换用其他浏览器观看。'};
 }catch{if(job===task)status.textContent=en?'Could not load. Close and try again.':'加载失败，请关闭后重试。'}
}
document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>show(+b.dataset.id));
el('#next').onclick=()=>show(current===3?0:(current+1)%3);el('.close').onclick=()=>box.close();
box.onclick=e=>{if(e.target===box)box.close()};box.onclose=stop;
document.addEventListener('visibilitychange',()=>{if(document.hidden)v.pause()});window.addEventListener('pagehide',()=>{v.pause()});
window.addEventListener('hashchange',()=>{if(location.hash.slice(1)!==secret)location.reload()});
})();
