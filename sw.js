var C='wk-v4';
self.addEventListener('install',function(e){self.skipWaiting();e.waitUntil(caches.open(C).then(function(c){return c.addAll(['./','./index.html','./style.css'])}).catch(function(){}))});
self.addEventListener('activate',function(e){e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==C}).map(function(k){return caches.delete(k)}))})]))});
self.addEventListener('fetch',function(e){
  var u=e.request.url;
  if(u.indexOf('fonts.googleapis')>-1||u.indexOf('fonts.gstatic')>-1) return;
  var net=/\.(js|json|css)(\?|$)/.test(u)||e.request.mode==='navigate'||/\.html(\?|$)/.test(u);
  if(net){ e.respondWith(fetch(e.request).then(function(r){var cp=r.clone();caches.open(C).then(function(c){c.put(e.request,cp)});return r}).catch(function(){return caches.match(e.request)})); return; }
  e.respondWith(caches.match(e.request).then(function(r){return r||fetch(e.request)}));
});
