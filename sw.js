// White Board moved to https://whiteboard.borealpd.com/. This replaces the old offline worker on PCs that
// installed the app: it deletes White Board's saved copy, reloads any open window onto the moved page, and
// removes itself. Keep this file here, or installed copies could go on opening the old board offline.
// Other apps share this address, so only caches named whiteboard-* are deleted.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('whiteboard-'))await caches.delete(k);
  await self.clients.claim();
  const open=await self.clients.matchAll({type:'window'});
  await self.registration.unregister();
  for(const c of open)c.navigate(c.url).catch(()=>{});
})())});
