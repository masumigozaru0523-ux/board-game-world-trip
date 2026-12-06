
/* 3D表示ライブラリ（three.js r128）の読み込み：複数の配信元を順に試し、だめなら fail を呼ぶ */
window.load3D = function (cb, fail) {
  if (window.THREE) return cb && cb();
  if (window.__no3d) return fail && fail();
  const q = window.__q3 || (window.__q3 = []); q.push([cb, fail]); if (q.length > 1) return;
  const src = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js'];
  const done = ok => { const l = window.__q3.splice(0); if (!ok) window.__no3d = true; l.forEach(x => { try { ok ? x[0] && x[0]() : x[1] && x[1](); } catch (e) { console.error(e); } }); };
  const next = i => {
    if (i >= src.length) return done(false);
    const s = document.createElement('script'); s.src = src[i]; let to = setTimeout(() => { to = 0; s.onload = s.onerror = null; next(i + 1); }, 12000);
    s.onload = () => { if (!to) return; clearTimeout(to); window.THREE ? done(true) : next(i + 1); };
    s.onerror = () => { if (!to) return; clearTimeout(to); next(i + 1); };
    document.head.appendChild(s);
  };
  next(0);
};
