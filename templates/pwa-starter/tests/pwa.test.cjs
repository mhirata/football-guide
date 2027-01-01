const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const source = read('sw.js');
const BASE = 'https://example.github.io/my-app/';
const version = read('index.html').match(/name="pwa-version" content="([^"]+)"/)[1];

function harness({ fail, mismatch = false } = {}) {
  const cachesMap = new Map(), handlers = {};
  const caches = {
    async open(name) {
      if (!cachesMap.has(name)) cachesMap.set(name, new Map());
      const entries = cachesMap.get(name);
      return { async put(key, value) { entries.set(key, value.clone()); }, async match(key) { return entries.get(key)?.clone(); } };
    },
    async keys() { return [...cachesMap.keys()]; },
    async delete(name) { return cachesMap.delete(name); }
  };
  const self = {
    registration: { scope: BASE }, clients: { async matchAll(){return [];}, async claim(){} },
    addEventListener(name, fn){ handlers[name]=fn; }, async skipWaiting(){ self.skipped = true; }
  };
  const fetch = async input => {
    const url = typeof input === 'string' ? input : input.url;
    if (url.endsWith('/'+fail)) return new Response('missing', {status:404});
    const file = new URL(url).pathname.slice(new URL(BASE).pathname.length) || 'index.html';
    const body = fs.readFileSync(path.join(root,file));
    const html = file === 'index.html';
    return new Response(html && mismatch ? '<html>wrong version</html>' : body, {headers:{'content-type':html?'text/html':'application/octet-stream'}});
  };
  const context = vm.createContext({self,caches,URL,fetch});
  vm.runInContext(source,context);
  const cfg = JSON.parse(vm.runInContext('JSON.stringify({VERSION,FILES,CACHE,PREFIX,urls})',context));
  async function event(name, params={}) {
    let promise;
    handlers[name]({...params,waitUntil(p){promise=p;},respondWith(p){promise=p;}});
    return await promise;
  }
  return {cachesMap,caches,self,cfg,event};
}
test('manifest, app version, cache list and deployment artifact agree', () => {
  const { cfg }=harness();
  const m=JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.id,'./'); assert.equal(m.start_url,'./'); assert.equal(m.scope,'./');
  assert.equal(m.display,'standalone');
  assert.equal(version,cfg.VERSION);
  const fileNames=cfg.FILES.map(p=>p==='./'?'index.html':p);
  const expected = ['index.html','app.js','style.css','manifest.webmanifest','icon-192.png','icon-512.png'];
  assert.deepEqual(fileNames.sort(), expected.sort());
  for (const file of expected) assert.ok(fs.statSync(path.join(root,file)).size);
  assert.equal(new Set(cfg.urls).size, cfg.FILES.length);
  for (const icon of m.icons) assert.ok(cfg.FILES.includes(icon.src.replace(/^\.\//,'')));
  const staged=read('.github/workflows/pages.yml').match(/^\s+cp (.+) _site\/$/m)[1].split(' ').sort();
  assert.deepEqual(staged,[...expected,'sw.js'].sort());
  for(const match of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)){
    const value=match[1]; if(value.startsWith('#')) continue;
    assert.ok(value.startsWith('./'), 'relative URL: '+value);
    assert.ok(cfg.FILES.includes(value.slice(2)), 'precache: '+value);
  }
});
test('install saves complete version; activate removes only own old caches',async()=>{
  const h=harness();
  const old=h.cfg.PREFIX+'0.9.0', other='static-pwa:/other/:1.0.0';
  await h.caches.open(old); await h.caches.open(other);
  await h.event('install');
  assert.equal(h.cachesMap.get(h.cfg.CACHE).size,h.cfg.FILES.length);
  assert.ok(h.cachesMap.has(old)); assert.ok(!h.self.skipped);
  await h.event('activate');
  assert.ok(!h.cachesMap.has(old)); assert.ok(h.cachesMap.has(other));
  let status;
  await h.event('message',{data:{type:'STATUS'},ports:[{postMessage(s){status=s;}}]});
  assert.equal(status.ready,true); assert.equal(status.count,h.cfg.FILES.length);
});
test('404 or wrong HTML version does not remove previous complete cache',async()=>{
  for(const options of [{fail:'style.css'},{mismatch:true}]){
    const h=harness(options), old=h.cfg.PREFIX+'0.9.0';
    await h.caches.open(old);
    await assert.rejects(h.event('install'));
    assert.ok(h.cachesMap.has(old)); assert.ok(!h.cachesMap.has(h.cfg.CACHE));
  }
});
test('cache-first nav with query string and subpath scope',async()=>{
  const h=harness();
  await h.event('install');
  const html=await h.event('fetch',{request:{url:BASE+'?cache-test=123',method:'GET',mode:'navigate'}});
  assert.ok((await html.text()).includes('pwa-version'));
  const js=await h.event('fetch',{request:{url:BASE+'app.js',method:'GET',mode:'cors'}});
  assert.equal(await js.text(),read('app.js'));
  assert.equal(await h.event('fetch',{request:{url:'https://example.github.io/other/',method:'GET',mode:'navigate'}}),undefined);
});
test('repair restores missing files; explicit update activates waiting worker',async()=>{
  const h=harness(); await h.event('install');
  h.cachesMap.get(h.cfg.CACHE).delete(BASE+'app.js');
  let s; await h.event('message',{data:{type:'STATUS'},ports:[{postMessage(v){s=v;}}]});
  assert.equal(s.ready,false);
  await h.event('message',{data:{type:'REPAIR'},ports:[{postMessage(v){assert.equal(v.ok,true);}}]});
  await h.event('message',{data:{type:'STATUS'},ports:[{postMessage(v){s=v;}}]});
  assert.equal(s.ready,true);
  await h.event('message',{data:{type:'APPLY_UPDATE'},ports:[]});
  assert.equal(h.self.skipped,true);
});
