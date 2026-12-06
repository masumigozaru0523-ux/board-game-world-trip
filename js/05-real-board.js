
/* ===================== 本物らしい盤・駒・駒台（将棋道場3）=====================
   ・盤：榧（かや）の柾目を模した木地テクスチャ／漆の盤線／厚みのある側面／くちなしの脚
   ・駒：柘植（つげ）の木地・面取りの立体感・彫り埋めの漆文字（成駒は朱）・駒の厚み
   ・駒台：濃い木地の盆に縁と深さ
   すべてブラウザ内（canvas / SVG）で描き、外部画像は使わない */
(function () {
  /* ---- 木地テクスチャを描く ---- */
  function wood(W, H, o) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    let s = o.seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const gr = g.createLinearGradient(0, 0, W, H); o.base.forEach((col, i) => gr.addColorStop(i / (o.base.length - 1), col)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    /* 年輪の帯（柾目の濃淡） */
    for (let i = 0; i < o.bands; i++) {
      const x = r() * W, w = W * (.01 + r() * .05), bg = g.createLinearGradient(x - w, 0, x + w, 0), a = .05 + r() * .1, light = r() < .4;
      bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(.5, light ? 'rgba(' + o.light + ',' + a + ')' : 'rgba(' + o.dark + ',' + a + ')'); bg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = bg; g.fillRect(x - w, 0, w * 2, H);
    }
    /* 細かな木目線（わずかに揺らぐ） */
    for (let i = 0; i < o.lines; i++) {
      const x0 = r() * W, a = .03 + r() * .13, amp = .4 + r() * 2.2, f = .004 + r() * .01, ph = r() * 6.28, dark = r() < .78;
      g.strokeStyle = dark ? 'rgba(' + o.dark + ',' + a + ')' : 'rgba(' + o.light + ',' + (a * 1.3) + ')'; g.lineWidth = .4 + r() * (dark ? 1.3 : .9);
      g.beginPath(); for (let y = 0; y <= H; y += 16) { const x = x0 + Math.sin(y * f + ph) * amp + Math.sin(y * f * 3.7 + ph) * amp * .3; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    /* 導管・小さな斑 */
    for (let i = 0; i < o.pores; i++) { g.fillStyle = 'rgba(' + o.dark + ',' + (.08 + r() * .18) + ')'; g.fillRect(r() * W, r() * H, .8 + r() * .8, 2 + r() * 5); }
    /* 艶（磨き上げた面の照り） */
    const sh = g.createRadialGradient(W * .3, H * .22, 0, W * .3, H * .22, W * .8); sh.addColorStop(0, 'rgba(255,250,225,' + o.sheen + ')'); sh.addColorStop(1, 'rgba(255,250,225,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
    return c.toDataURL('image/jpeg', .88);
  }
  const KAYA = wood(1100, 1100, { seed: 7, base: ['#f3c97c', '#e8b867', '#dca756', '#e4b261'], light: '255,238,190', dark: '150,92,28', bands: 46, lines: 900, pores: 2200, sheen: .22 });
  const DAI = wood(700, 260, { seed: 31, base: ['#b9813e', '#a56f31', '#8c5c26', '#9e6a2f'], light: '255,215,150', dark: '60,32,8', bands: 26, lines: 420, pores: 900, sheen: .16 });
  const TSUGE = wood(256, 256, { seed: 13, base: ['#fae3a6', '#f1d18a', '#e7c376'], light: '255,248,220', dark: '170,118,40', bands: 18, lines: 260, pores: 260, sheen: .1 });
  const root = document.documentElement;
  root.style.setProperty('--kaya-img', 'url(' + KAYA + ')'); root.style.setProperty('--dai-img', 'url(' + DAI + ')');

  /* ---- 駒の共通定義（グラデーション・木地パターン・切り抜き）---- */
  const SHAPE = 'M50 3Q53 3 56 4.6L83 17Q86.4 18.6 86.8 22L95 103.5Q95.4 108 91 108L9 108Q4.6 108 5 103.5L13.2 22Q13.6 18.6 17 17L44 4.6Q47 3 50 3Z';
  /* 後手の駒：形だけを上下反転（光の当たり方は同じ左上から）*/
  const SHAPE_R = SHAPE.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => (+(100 - x).toFixed(2)) + ' ' + (+(111 - y).toFixed(2)));
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.setAttribute('aria-hidden', 'true');
  defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  const PT = [[0, 0, 0], [37, 11, 4], [71, 53, 9], [19, 87, -6], [103, 29, 3], [55, 101, -3]];
  defs.innerHTML = '<defs>' +
    PT.map((p, i) => '<pattern id="pkG' + i + '" patternUnits="userSpaceOnUse" width="150" height="150" patternTransform="translate(' + (-p[0]) + ' ' + (-p[1]) + ') rotate(' + p[2] + ')"><image href="' + TSUGE + '" width="150" height="150" preserveAspectRatio="none"/></pattern>').join('') +
    '<linearGradient id="pkSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c49248"/><stop offset=".55" stop-color="#9a6a2c"/><stop offset="1" stop-color="#5e3c12"/></linearGradient>' +
    '<linearGradient id="pkShade" x1=".1" y1="0" x2=".45" y2="1"><stop offset="0" stop-color="#fffbe8" stop-opacity=".42"/><stop offset=".32" stop-color="#fffbe8" stop-opacity="0"/><stop offset=".72" stop-color="#7a4a12" stop-opacity="0"/><stop offset="1" stop-color="#6a3e0c" stop-opacity=".3"/></linearGradient>' +
    '<radialGradient id="pkHi" cx=".32" cy=".2" r=".55"><stop offset="0" stop-color="#ffffff" stop-opacity=".45"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="pkEdge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8dc"/><stop offset=".45" stop-color="#f0cc84" stop-opacity=".2"/><stop offset=".6" stop-color="#a87430" stop-opacity=".2"/><stop offset="1" stop-color="#7a4e18"/></linearGradient>' +
    '<linearGradient id="pkInk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c2814"/><stop offset=".42" stop-color="#1a0f06"/><stop offset="1" stop-color="#050201"/></linearGradient>' +
    '<linearGradient id="pkInkR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2523a"/><stop offset=".5" stop-color="#b4241a"/><stop offset="1" stop-color="#6e0e08"/></linearGradient>' +
    '<clipPath id="pkClip"><path d="' + SHAPE + '"/></clipPath><clipPath id="pkClipR"><path d="' + SHAPE_R + '"/></clipPath></defs>';
  (document.body || root).appendChild(defs);

  /* ---- 駒の描画（従来の pieceHTML を置き換え。外側の .pc は同じなので既存の配置・演出はそのまま）---- */
  const FACE = { 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛', 8: '玉', 9: 'と', 10: '杏', 11: '圭', 12: '全', 14: '馬', 15: '龍' };
  const PSZ = { 1: .84, 2: .88, 3: .9, 4: .92, 5: .92, 6: .96, 7: .96, 8: 1, 9: .84, 10: .88, 11: .9, 12: .92, 14: .96, 15: .96 };
  window.pieceHTML = function (t, rot, extra) {
    const ch = t === 8 ? (rot ? '玉' : '王') : FACE[t] || '';
    const pro = t > 8, gi = (t * 3 + (rot ? 1 : 0) + (pro ? 2 : 0)) % PT.length;
    const S0 = rot ? SHAPE_R : SHAPE, cy = rot ? 111 - (t === 8 ? 69 : 71) : (t === 8 ? 69 : 71), hi = rot ? -1.9 : 1.9, lo = rot ? .5 : -.5;
    return '<span class="pc rp' + (rot ? ' rot' : '') + (pro ? ' pro' : '') + (extra || '') + '" style="--k:' + (PSZ[t] || .9) + '"><svg viewBox="0 0 100 112" aria-hidden="true">' +
      '<path d="' + S0 + '" transform="translate(1.5 5.5)" fill="url(#pkSide)"/>' +
      '<path d="' + S0 + '" fill="url(#pkG' + gi + ')"/>' +
      '<path d="' + S0 + '" fill="url(#pkShade)"/><path d="' + S0 + '" fill="url(#pkHi)"/>' +
      '<path d="' + S0 + '" fill="none" stroke="url(#pkEdge)" stroke-width="7" clip-path="url(#' + (rot ? 'pkClipR' : 'pkClip') + ')"/>' +
      '<path d="' + S0 + '" fill="none" stroke="rgba(92,56,16,.55)" stroke-width="1.1"/>' +
      '<g transform="translate(50 ' + cy + ')' + (rot ? ' rotate(180)' : '') + ' scale(1 1.13)"><text class="pkt" y="' + hi + '" fill="rgba(255,246,218,.85)">' + ch + '</text>' +
      '<text class="pkt" y="' + lo + '" fill="rgba(0,0,0,.35)">' + ch + '</text><text class="pkt" fill="url(#' + (pro ? 'pkInkR' : 'pkInk') + ')">' + ch + '</text></g></svg></span>';
  };

  /* ---- 盤の側面と脚・駒台を飾る ---- */
  const LEG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 70" preserveAspectRatio="none"><defs><radialGradient id="a" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#f2c27a"/><stop offset=".55" stop-color="#b57b34"/><stop offset="1" stop-color="#5a3510"/></radialGradient></defs><path d="M8 0H92Q99 0 97 14Q92 48 66 62Q58 68 50 68Q42 68 34 62Q8 48 3 14Q1 0 8 0Z" fill="url(#a)"/><path d="M8 0H92Q98 1 97 8H3Q2 1 8 0Z" fill="rgba(60,30,6,.55)"/><path d="M30 18Q34 44 50 56M50 12V58M70 18Q66 44 50 56" stroke="rgba(70,38,8,.35)" stroke-width="2" fill="none"/><ellipse cx="34" cy="26" rx="12" ry="8" fill="rgba(255,240,200,.35)"/></svg>');
  function dress(f) {
    if (!f || f.classList.contains('dressed')) return; f.classList.add('dressed');
    const sd = document.createElement('div'); sd.className = 'bside'; sd.setAttribute('aria-hidden', 'true');
    const lg = document.createElement('div'); lg.className = 'blegs'; lg.setAttribute('aria-hidden', 'true'); lg.innerHTML = '<i></i><i></i><b></b>';
    f.appendChild(sd); f.appendChild(lg);
  }
  const css = document.createElement('style');
  css.textContent = `
  /* 駒（SVG） */
  .pc.rp{width:calc(var(--cell)*.8*var(--k))!important;height:calc(var(--cell)*.9*var(--k))!important;filter:drop-shadow(0 calc(var(--cell)*.03) calc(var(--cell)*.025) rgba(28,14,0,.55)) drop-shadow(0 0 1px rgba(40,20,0,.35))!important}
  .pc.rp.rot{transform:none!important}
  .cell.last .pc.rp.rot{animation-name:drop!important}
  .pc.rp>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block}
  .pc.rp .pkt{font-family:"HGS行書体","HG行書体","HGP行書体","Yuji Syuku","Klee One","Hiragino Mincho ProN","Yu Mincho",serif;font-size:50px;font-weight:700;text-anchor:middle;dominant-baseline:central}
  .pc.rp.pro .pkt{font-size:47px}
  .hp .pc.rp{filter:drop-shadow(0 2px 2px rgba(20,10,0,.6))!important}
  /* 盤（榧） */
  .frame:not([data-xskin]):not([data-skin=kuro]):not([data-skin=sakura]):not([data-skin=gold]){
    background:linear-gradient(180deg,rgba(255,250,230,.16),rgba(255,250,230,0) 30%,rgba(90,50,10,0) 75%,rgba(90,50,10,.12)),var(--kaya-img,linear-gradient(135deg,#e9c37a,#d9aa5c 45%,#c99444)) center/cover!important;
    --grid:#1e1207;--coord:#4a2c10;
    box-shadow:0 1px 0 rgba(255,255,255,.55) inset,0 -1px 0 rgba(90,50,10,.35) inset,0 0 0 1px rgba(110,70,20,.45)!important}
  .frame .board{background:none!important}
  .frame:not([data-xskin]):not([data-skin=kuro]):not([data-skin=sakura]):not([data-skin=gold]) .cell{border-right-color:rgba(26,14,4,.82);border-bottom-color:rgba(26,14,4,.82)}
  .frame:not([data-xskin]):not([data-skin=kuro]):not([data-skin=sakura]):not([data-skin=gold]) .board{border-top-color:#1a0f05;border-left-color:#1a0f05}
  .cell.star::after{box-shadow:0 0 0 1px rgba(255,235,190,.25)}
  .files span,.ranks span{font-family:var(--jp-display);text-shadow:0 1px 0 rgba(255,240,200,.5)}
  /* 盤の厚み（側面）と脚 */
  .frame.dressed{margin-bottom:calc(var(--cell,56px)*.9)}
  .frame .bside{position:absolute;left:0;right:0;top:calc(100% - 3px);height:calc(var(--cell,56px)*.36);border-radius:0 0 5px 5px;pointer-events:none;z-index:0;
    background:linear-gradient(180deg,rgba(0,0,0,.28),rgba(0,0,0,0) 22%,rgba(0,0,0,0) 70%,rgba(0,0,0,.3)),repeating-linear-gradient(90deg,rgba(70,38,8,.13) 0 1px,transparent 1px 5px,rgba(255,220,160,.06) 5px 6px,transparent 6px 11px),linear-gradient(180deg,#c48a40,#a26c2a 55%,#7c4f1a)}
  .frame[data-skin=kuro] .bside{background:linear-gradient(180deg,#2a1e18,#120c09)}
  .frame[data-skin=sakura] .bside{background:linear-gradient(180deg,#d9a0a8,#a8707a)}
  .frame[data-skin=gold] .bside{background:linear-gradient(180deg,#d9b04a,#8a6418)}
  .frame .blegs{position:absolute;left:0;right:0;top:calc(100% - 3px + var(--cell,56px)*.36);height:calc(var(--cell,56px)*.5);pointer-events:none;z-index:-1}
  .frame .blegs i{position:absolute;top:0;width:15%;height:100%;background:url("${LEG}") center/100% 100% no-repeat;filter:drop-shadow(0 3px 3px rgba(0,0,0,.45))}
  .frame .blegs i:first-child{left:7%}.frame .blegs i:nth-child(2){right:7%}
  .frame .blegs b{position:absolute;left:2%;right:2%;bottom:-8px;height:16px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.42),rgba(0,0,0,0));z-index:-1}
  /* 駒台（持ち駒） */
  .hand{background:linear-gradient(180deg,rgba(255,240,200,.12),rgba(0,0,0,.08)),var(--dai-img,#9a6a2e) center/cover!important;color:#fff4dc!important;border-radius:7px!important;padding:7px 10px!important;
    box-shadow:inset 0 0 0 2px rgba(70,38,10,.75),inset 0 0 0 4px rgba(230,180,110,.35),inset 0 7px 12px rgba(0,0,0,.42),0 3px 0 #6a4416,0 5px 0 #4a2c0c,0 9px 14px rgba(0,0,0,.35)!important}
  .hand .none,#tsume .thand .none,#tsume .thand .lb{text-shadow:0 1px 2px rgba(0,0,0,.7);color:#fff4dc}
  .hp .n{background:linear-gradient(180deg,#2a1a0c,#0e0804)!important;color:#ffe9b8!important;box-shadow:0 1px 2px rgba(0,0,0,.6),0 0 0 1px rgba(255,220,160,.4)}
  #tsume .thand{background:linear-gradient(180deg,rgba(255,240,200,.12),rgba(0,0,0,.08)),var(--dai-img,#9a6a2e) center/cover!important;box-shadow:inset 0 0 0 2px rgba(70,38,10,.75),inset 0 7px 12px rgba(0,0,0,.42),0 3px 0 #6a4416,0 7px 12px rgba(0,0,0,.35)!important}
  #ls .mb{background:var(--kaya-img,#e0b56c) center/cover!important;border-color:#6a4416!important}
  #ls .mc{border-color:rgba(26,14,4,.75)!important}`;
  document.head.appendChild(css);
  const scan = () => document.querySelectorAll('.frame:not(.dressed)').forEach(dress);
  scan(); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  try { if (typeof render === 'function') render(); } catch (e) {}
})();
  