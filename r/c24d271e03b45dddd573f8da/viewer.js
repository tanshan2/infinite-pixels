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

async function getMovie(k){let bytes=await read(k+'.bin');return URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}))}
const sel=s=>document.querySelector(s),v=sel('video'),btn=sel('#play'),label=sel('#label'),lang=sel('#lang'),snd=sel('#sound');
let en=new URLSearchParams(location.search).get('lang')==='en',cut='B',req=0,busy=false;
function tr(){document.documentElement.lang=en?'en':'zh-CN';lang.textContent=en?'中文':'EN';snd.textContent=v.muted?(en?'Sound on':'打开声音'):(en?'Mute':'静音');label.textContent=busy?(en?'Loading…':'正在加载…'):'▶　'+cut+'　00:30'}
lang.onclick=()=>{en=!en;tr()};snd.onclick=()=>{v.muted=!v.muted;tr()};tr()
let urls={};const choices=[...document.querySelectorAll('[data-cut]')];
choices.forEach(b=>b.onclick=()=>{if(cut===b.dataset.cut)return;++req;cut=b.dataset.cut;v.pause();v.controls=false;v.removeAttribute('src');v.poster=b.querySelector('img').src;v.load();btn.hidden=false;busy=false;btn.disabled=false;choices.forEach(q=>q.setAttribute('aria-pressed',q===b?'true':'false'));tr()})
btn.onclick=async()=>{const i=++req,k=cut;busy=true;btn.disabled=true;tr();try{if(!urls[k])urls[k]=await getMovie(k);if(i!==req)return;v.src=urls[k];v.controls=true;btn.hidden=true;busy=false;tr();await v.play().catch(()=>{})}catch(e){if(i===req){btn.disabled=false;busy=false;label.textContent=en?'Retry':'重新加载'}}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)v.pause()})
window.addEventListener('pagehide',()=>v.pause())
document.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'})

window.addEventListener('hashchange',()=>{if(location.hash.slice(1)!==secret)location.reload()});
})();