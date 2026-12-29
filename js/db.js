// Storage on this device only: IndexedDB with one store per kind, photos as bytes ({id, type, buf}).
// Not as Blobs: WebKit in-app browsers lose Blobs kept in IndexedDB.
(function () {
  'use strict';
  const STORES = ['boxes', 'items', 'photos', 'meta'];
  let db = null;
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('home-stash', 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); ok(); };
    r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  // One transaction: every write in it succeeds or none does
  const write = fn => new Promise((ok, no) => {
    const t = db.transaction(STORES, 'readwrite'), s = Object.fromEntries(STORES.map(n => [n, t.objectStore(n)]));
    t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error('abort'));
    fn(s);
  });
  const ask = (store, f) => new Promise((ok, no) => { const r = f(db.transaction(store).objectStore(store)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  window.DB = { open, write, all: s => ask(s, o => o.getAll()), keys: s => ask(s, o => o.getAllKeys()), get: (s, id) => ask(s, o => o.get(id)) };
})();
