const VERSION='football-guide-v1.0.1';
const FILES=['./','style-v100.css','engine-v023.js','plays-v101.js','app-v101.js','content.json','manifest.webmanifest','icon-192.png','icon-512.png'];
const base=self.registration.scope;
// GitHub Pages may host multiple project sites on the same origin.
const CACHE_PREFIX='football-guide:'+new URL(base).pathname+':';
const CACHE_NAME=CACHE_PREFIX+VERSION;
const urls=FILES.map(x=>new URL(x,base).href);
const index=urls[0];
async function report(text,error=false){
 try {for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))client.postMessage({type:'INSTALL_PROGRESS',text,error,version:VERSION})}catch(_){}
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  let current='';
  try {
   for(let i=0;i<urls.length;i++){
    const url=urls[i];current=FILES[i];await report('取得中 '+(i+1)+'/'+urls.length+' '+current);
    const response=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'follow'});
    if(!response.ok)throw new Error('HTTP '+response.status);
    if(new URL(response.url||url).origin!==new URL(base).origin)throw new Error('認証などによる別サイトへの転送');
    const ct=response.headers.get('content-type')||'';
    if(i===0){
     if(!(await response.clone().text()).includes('name="football-guide" content="v1.0.1"'))throw new Error('アプリ本体ではない応答（認証画面等）');
    }else if(ct.includes('text/html'))throw new Error('教材ではなくHTMLが返されました');
    await cache.put(url,response);
   }
   await report('保存完了 '+urls.length+'/'+urls.length);
   await self.skipWaiting();
  }catch(error){
   await report(current+': '+error.message,true);
   await caches.delete(CACHE_NAME);throw error;
  }
 })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME)await caches.delete(name);
 await self.clients.claim();await report('Service Worker 制御開始');
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==new URL(base).origin)return;
 if(request.mode==='navigate'&&(url.pathname===new URL(base).pathname||url.pathname===new URL('index.html',base).pathname)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return (await cache.match(index))||fetch(request)})());return;
 }
 if(urls.includes(url.href))event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return (await cache.match(url.href))||fetch(request)})());
});
self.addEventListener('message',event=>{
 if(event.data?.type==='STATUS')event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME),entries=await Promise.all(urls.map(url=>cache.match(url)));
  event.ports[0]?.postMessage({version:VERSION,count:entries.filter(Boolean).length,total:urls.length,ready:entries.every(Boolean)});
 })());
});
