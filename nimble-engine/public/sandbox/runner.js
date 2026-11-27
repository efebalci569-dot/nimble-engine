// Nimble kum havuzu çalıştırıcısı — yalnızca üst pencereden gelen mesajlara yanıt verir.
(function () {
  'use strict';
  var MAX_LOG = 300;
  var handle = null;
  var canvas = document.getElementById('game');

  function send(msg) {
    // Opak kökenden üst pencereye hedef köken belirlenemez; mesajlar hassas veri içermez.
    try { window.parent.postMessage(msg, '*'); } catch { /* yok say */ }
  }

  function isProject(p) {
    return p && typeof p === 'object' && Array.isArray(p.scenes) && p.scenes.length > 0 && p.assets && typeof p.assets === 'object';
  }

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    var msg = e.data;
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

    if (msg.type === 'nimble:hello') {
      // Üst sayfa geç hazır olduysa el sıkışmayı tekrarla
      send({ type: 'nimble:loaded' });
      return;
    }
    if (msg.type === 'nimble:boot') {
      if (!isProject(msg.project)) { send({ type: 'nimble:error', message: 'Geçersiz proje' }); return; }
      try {
        if (handle) handle.stop();
        handle = window.NimbleRuntime.boot(msg.project, {
          canvas: canvas,
          scene: typeof msg.scene === 'string' ? msg.scene : undefined,
          onLog: function (level, text) { send({ type: 'nimble:log', level: String(level), message: String(text).slice(0, MAX_LOG) }); },
        });
        send({ type: 'nimble:ready' });
      } catch (err) {
        send({ type: 'nimble:error', message: String((err && err.message) || err).slice(0, MAX_LOG) });
      }
    } else if (msg.type === 'nimble:stop') {
      if (handle) { handle.stop(); handle = null; }
    } else if (msg.type === 'nimble:restart') {
      if (handle) handle.restart();
    }
  });

  // Esc: odağı üst sayfaya geri ver
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') send({ type: 'nimble:escape' });
  });
  window.addEventListener('pointerdown', function () { canvas.focus(); });

  send({ type: 'nimble:loaded' });
})();
