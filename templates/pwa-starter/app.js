'use strict';
const $ = id => document.getElementById(id);
const VERSION = document.querySelector('meta[name="pwa-version"]').content;
const SETTINGS_KEY = 'my-pwa:' + new URL('./', location.href).pathname + ':settings';
let registration, deferredInstall, busy = false, wasControlled = !!navigator.serviceWorker?.controller;

function getSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; }
  catch { return {}; }
}
function saveSettings(settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); return true; }
  catch { return false; }
}
function greet(name) { $('greeting').textContent = name.trim() ? 'こんにちは、' + name.trim() + 'さん。' : 'こんにちは。'; }
$('name').value = String(getSettings().name || '');
greet($('name').value);
$('name').addEventListener('input', () => {
  const name = $('name').value;
  greet(name);
  $('storage-status').textContent = saveSettings({ ...getSettings(), name }) ? '保存しました。' : '設定を保存できませんでした。';
});
function route() {
  const id = location.hash === '#offline' ? 'offline' : 'home';
  for (const screen of document.querySelectorAll('.screen')) screen.hidden = screen.id !== id;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (id === 'offline') refresh();
}
function status(text) { $('status').textContent = text; }
function workerStatus(worker) {
  return new Promise((resolve, reject) => {
    if (!worker) return reject(new Error('Worker 未制御'));
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error('Worker 応答なし')); }, 5000);
    channel.port1.onmessage = e => { clearTimeout(timer); channel.port1.close(); resolve(e.data); };
    worker.postMessage({ type: 'STATUS' }, [channel.port2]);
  });
}
async function refresh() {
  $('net').textContent = navigator.onLine ? 'オンライン' : 'オフライン';
  $('version').textContent = VERSION;
  $('test').disabled = true;
  if (!('serviceWorker' in navigator)) { $('worker').textContent = '非対応'; status('HTTPS または localhost で開いてください。'); return; }
  const controller = navigator.serviceWorker.controller;
  if (!controller) { $('worker').textContent = '登録・保存待ち'; return; }
  try {
    const s = await workerStatus(controller);
    $('worker').textContent = '登録・制御中（' + s.version + '）';
    $('files').textContent = s.count + ' / ' + s.total;
    $('progress').max = s.total; $('progress').value = s.count;
    const ready = s.ready && s.version === VERSION;
    $('test').disabled = !ready;
    status(s.version !== VERSION ? 'アプリと Worker の版が異なります。最新版を確認してください。' : ready ? '全ファイル保存済み。オフライン起動の準備ができました。' : '保存が不完全です。オンラインで再試行してください。');
    if (new URL(location.href).searchParams.has('cache-test')) $('test-result').textContent = ready ? '保存済み Worker で起動確認' : '未完了';
    if (registration?.waiting) status('新版の保存が完了しています。「最新版を確認・適用」で更新できます。');
  } catch (e) { status('保存状況の確認に失敗：' + e.message); }
}
function watch(worker) {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'redundant') status('保存処理が失敗しました。オンラインで再試行してください。');
    else if (worker.state === 'installed' || worker.state === 'activated') refresh();
  });
}
async function start(retry = false) {
  if (busy || !('serviceWorker' in navigator)) return;
  busy = true;
  const timer = setTimeout(() => {
    if (!navigator.serviceWorker.controller) status('保存が完了していません。通信状態を確認し再試行してください。');
  }, 30000);
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
    registration.addEventListener('updatefound', () => watch(registration.installing), { once: true });
    watch(registration.installing);
    if (retry && navigator.onLine) {
      const s = navigator.serviceWorker.controller ? await workerStatus(navigator.serviceWorker.controller) : null;
      if (s && !s.ready) {
        // Missing browser cache: rebuild this app's cache without touching other apps.
        const ch = new MessageChannel();
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { ch.port1.close(); reject(new Error('再保存タイムアウト')); }, 30000);
          ch.port1.onmessage = e => { clearTimeout(timer); ch.port1.close(); e.data.ok ? resolve() : reject(new Error(e.data.error)); };
          navigator.serviceWorker.controller.postMessage({ type: 'REPAIR' }, [ch.port2]);
        });
      }
      await registration.update();
    }
    await refresh();
  } catch (e) { status('登録・保存に失敗：' + e.message); }
  finally { clearTimeout(timer); busy = false; }
}
async function applyUpdate() {
  if (!navigator.onLine) return status('最新版の確認には通信が必要です。');
  $('update').disabled = true;
  try {
    if (!registration) await start();
    if (!registration) throw new Error('Worker 未登録');
    await registration.update();
    if (registration.installing) {
      const worker = registration.installing;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('新版取得タイムアウト')), 30000);
        function check() {
          if (['installed', 'activated', 'redundant'].includes(worker.state)) {
            clearTimeout(timer); worker.removeEventListener('statechange', check);
            worker.state === 'redundant' ? reject(new Error('新版取得失敗')) : resolve();
          }
        }
        worker.addEventListener('statechange', check); check();
      });
    }
    if (registration.waiting) registration.waiting.postMessage({ type: 'APPLY_UPDATE' });
    else await refresh();
  } catch (e) { status('更新に失敗：' + e.message); }
  finally { $('update').disabled = false; }
}
$('check').onclick = () => start(true);
$('update').onclick = applyUpdate;
$('test').onclick = () => {
  const url = new URL('./', location.href);
  url.searchParams.set('cache-test', Date.now()); url.hash = 'offline'; location.href = url.href;
};
$('install').onclick = async () => {
  if (deferredInstall) { await deferredInstall.prompt(); deferredInstall = null; $('install').hidden = true; }
};
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; $('install').hidden = false; });
window.addEventListener('hashchange', route);
window.addEventListener('online', refresh);
window.addEventListener('offline', refresh);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (wasControlled) location.reload();
    else { wasControlled = true; refresh(); }
  });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'PROGRESS') status(e.data.text);
  });
}
route(); refresh(); start();
