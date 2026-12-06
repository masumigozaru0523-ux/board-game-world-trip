
/* ===================== 3D道場：アバター作成・みんなで歩ける道場・畳に座ってオンライン対局 ===================== */
(function () {
  const AVK = 'shogi-avatar-v1';
  const GS = window.GameServer;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const t = document.createElement('div'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;top:60px;transform:translateX(-50%);background:rgba(0,0,0,.85);color:#fff;padding:9px 16px;border-radius:22px;z-index:10500;font-size:14px;max-width:90vw'; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); };

  /* ---------- 色の管理（sRGB→リニア）：本物らしい光の当たり方にするため ---------- */
  const linMat = m => {
    if (!m || m.userData.lin) return m; m.userData.lin = 1;
    if (m.isMeshStandardMaterial) m.envMapIntensity = .3;
    return m;
  };
  const linTree = root => { root.traverse(o => { if (o.material) [].concat(o.material).forEach(linMat); if (o.isLight && !o.userData.lin) { o.userData.lin = 1; } }); return root; };
  const sRGB = t => t;
  function fineRenderer(R) { R.toneMapping = THREE.NoToneMapping; R.toneMappingExposure = 1; R.physicallyCorrectLights = false; }

  /* ---------- アバター設定 ---------- */
  const PRESETS = [
    { n: '着流しの侍', c1: '#3b5ea8', c2: '#c9a24f', c3: '#1a1410' },
    { n: '袴の棋士', c1: '#f2efe6', c2: '#2b3a63', c3: '#2a1b0c' },
    { n: '羽織の師匠', c1: '#6b6f80', c2: '#1f2a44', c3: '#cfcfd6' },
    { n: '着物の姫', c1: '#d9467a', c2: '#f3d27a', c3: '#2a1b0c' },
    { n: 'ふだん着', c1: '#4a8a5a', c2: '#2a3a4a', c3: '#7a4a1a' }
  ];
  const SKINS = ['#f6d5b8', '#f1c9a0', '#e0a878', '#c68a5e', '#8d5a3a'];
  const defLook = () => ({ p: 0, c1: PRESETS[0].c1, c2: PRESETS[0].c2, c3: PRESETS[0].c3, sk: SKINS[1] });
  let AV = null;
  try { AV = JSON.parse(localStorage.getItem(AVK) || 'null'); } catch (e) { AV = null; }
  if (AV && (!AV.look || typeof AV.n !== 'string')) AV = null;
  const saveAV = () => { try { localStorage.setItem(AVK, JSON.stringify(AV)); } catch (e) {} };
  const defName = () => { try { const o = JSON.parse(localStorage.getItem('yk-accounts-v2') || '{}'), a = (o.list || []).find(x => x.id === o.cur) || (o.list || [])[0]; return a && a.n ? String(a.n).slice(0, 10) : ''; } catch (e) { return ''; } };
  const rankText = () => { try { return window.RK_S ? String(RK_S.label()) : ''; } catch (e) { return ''; } };

  /* ---------- スタイル ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #dj3{position:fixed;inset:0;z-index:9200;background:#14100c;color:#fff;font-family:var(--jp-ui);user-select:none;-webkit-user-select:none;touch-action:none}
  #dj3 canvas{width:100%;height:100%;display:block;touch-action:none}
  #dj3 .top{position:absolute;left:0;right:0;top:0;display:flex;gap:8px;align-items:center;padding:max(8px,env(safe-area-inset-top)) 10px 8px;background:linear-gradient(180deg,rgba(0,0,0,.65),transparent);font-size:14px}
  #dj3 .top b{font-family:var(--jp-display);font-weight:400;letter-spacing:.18em;font-size:18px;color:#ffd98a}
  #dj3 .top .sp{flex:1}
  #dj3 button,#dj3cr button{font:inherit;cursor:pointer;border-radius:10px;border:1px solid #c9a24f;background:rgba(30,22,14,.85);color:#fff;padding:7px 12px}
  #dj3 button.p,#dj3cr button.p{background:#a8322d;border-color:#d4574f;font-weight:700}
  #dj3 .msg{position:absolute;left:0;right:0;top:56px;text-align:center;pointer-events:none;font-size:14px;text-shadow:0 2px 6px #000;padding:0 12px}
  #dj3 .msg span{background:rgba(0,0,0,.55);padding:6px 14px;border-radius:16px;display:inline-block}
  #dj3 .act{position:absolute;left:0;right:0;bottom:max(70px,calc(env(safe-area-inset-bottom) + 60px));display:flex;justify-content:center;pointer-events:none}
  #dj3 .act button{pointer-events:auto;font-size:18px;padding:12px 26px;border-radius:26px;background:#a8322d;border-color:#ffd98a;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.5)}
  #dj3 .chat{position:absolute;left:10px;bottom:max(12px,env(safe-area-inset-bottom))}
  #dj3 .chat .cm{position:absolute;left:0;bottom:46px;display:flex;flex-direction:column;gap:6px;min-width:190px}
  #dj3 .help{position:absolute;right:10px;bottom:max(14px,env(safe-area-inset-bottom));font-size:12px;opacity:.75;text-align:right;text-shadow:0 1px 4px #000;pointer-events:none;max-width:60vw}
  #dj3 .joy{position:absolute;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);pointer-events:none}
  #dj3 .joy i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.4)}
  #dj3 [hidden]{display:none!important}
  #dj3back{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9100;padding:9px 16px;border-radius:20px;background:rgba(20,16,12,.85);color:#fff;border:1px solid #c9a24f;font:700 14px var(--jp-ui);cursor:pointer}
  #dj3cr{position:fixed;inset:0;z-index:9300;background:rgba(8,6,4,.9);display:grid;place-items:center;padding:12px;overflow:auto;color:#fff;font-family:var(--jp-ui)}
  #dj3cr .box{width:min(560px,100%);background:#241a10;border:2px solid #c9a24f;border-radius:14px;padding:16px}
  #dj3cr h2{margin:0 0 10px;font-family:var(--jp-display);font-weight:400;letter-spacing:.2em;color:#ffd98a;text-align:center}
  #dj3cr .row{display:flex;gap:14px;flex-wrap:wrap;justify-content:center}
  #dj3cr canvas{width:220px;height:300px;border-radius:10px;background:#2a1d12;touch-action:none}
  #dj3cr .ctl{flex:1;min-width:230px;display:flex;flex-direction:column;gap:8px}
  #dj3cr .ctl label{display:flex;align-items:center;gap:8px;font-size:14px}
  #dj3cr input[type=text]{flex:1;font:inherit;font-size:16px;padding:8px;border-radius:8px;border:1px solid #c9a24f;background:#120d08;color:#fff;min-width:0}
  #dj3cr input[type=color]{width:42px;height:30px;border:1px solid #c9a24f;border-radius:6px;background:none;padding:0}
  #dj3cr .lb{font-size:12px;color:#c9b98e;margin-top:2px}
  #dj3cr .pr{display:flex;flex-wrap:wrap;gap:6px}
  #dj3cr .pr button.on,#dj3cr .sk button.on{background:#a8322d;border-color:#ffd98a}
  #dj3cr .cl{display:flex;gap:12px;flex-wrap:wrap}
  #dj3cr .sk{display:flex;gap:8px}
  #dj3cr .sk button{width:34px;height:34px;border-radius:50%;padding:0;border:2px solid #6b5636}
  #dj3cr .sk button.on{border-color:#ffd98a;box-shadow:0 0 0 2px #a8322d}
  #dj3cr .act{display:flex;gap:10px;justify-content:center;margin-top:12px}
  #dj3rkModal{position:fixed;inset:0;z-index:9400;background:rgba(8,6,4,.85);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:12px;color:#fff;font-family:var(--jp-ui)}
  #dj3rkModal[hidden]{display:none!important}
  #dj3rkModal .box{width:min(720px,100%);max-height:90vh;display:flex;flex-direction:column;background:linear-gradient(180deg,#241a12,#1a120b);border:2px solid #c9a24f;border-radius:16px;box-shadow:0 16px 48px rgba(0,0,0,.85);overflow:hidden;position:relative}
  #dj3rkModal .hd{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid rgba(201,162,79,.35);background:linear-gradient(90deg,rgba(168,50,45,.4),rgba(201,162,79,.15))}
  #dj3rkModal .hd h2{margin:0;font-family:var(--jp-display);font-size:21px;color:#ffd98a;letter-spacing:.15em;display:flex;align-items:center;gap:8px}
  #dj3rkModal .hd .sub{font-size:12px;color:#c8cfda;margin-left:8px;font-family:var(--jp-ui);letter-spacing:0}
  #dj3rkModal .xbtn{background:transparent;border:0;color:#c9a24f;font-size:24px;cursor:pointer;line-height:1;padding:4px 8px;border-radius:8px}
  #dj3rkModal .mycard{background:rgba(201,162,79,.12);border:1px solid rgba(201,162,79,.4);border-radius:12px;margin:10px 16px 4px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:13px}
  #dj3rkModal .tabs{display:flex;gap:6px;padding:6px 16px 0;border-bottom:1px solid rgba(255,255,255,.1)}
  #dj3rkModal .tab{padding:8px 14px;border-radius:10px 10px 0 0;background:rgba(255,255,255,.05);color:#cfd6e0;border:1px solid transparent;border-bottom:none;cursor:pointer;font-size:13px;font-weight:700}
  #dj3rkModal .tab.act{background:#3a2718;color:#ffd98a;border-color:rgba(201,162,79,.6)}
  #dj3rkModal .body{flex:1;overflow-y:auto;padding:10px 16px 14px}
  #dj3rkModal .list{display:flex;flex-direction:column;gap:8px}
  #dj3rkModal .item{display:flex;align-items:center;gap:12px;padding:10px 14px;background:rgba(255,255,255,.04);border:1px solid rgba(201,162,79,.2);border-radius:12px;transition:background .2s}
  #dj3rkModal .item.me{background:rgba(44,76,143,.25);border-color:#8fb0f0}
  #dj3rkModal .rk{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:14px;background:rgba(255,255,255,.08);flex-shrink:0}
  #dj3rkModal .rk.g1{background:linear-gradient(135deg,#ffd700,#b8860b);color:#1a1005;box-shadow:0 0 10px rgba(255,215,0,.6)}
  #dj3rkModal .rk.g2{background:linear-gradient(135deg,#e0e0e0,#9e9e9e);color:#1a1005}
  #dj3rkModal .rk.g3{background:linear-gradient(135deg,#cd7f32,#8b4513);color:#fff}
  #dj3rkModal .info{flex:1;min-width:0}
  #dj3rkModal .info .n{font-size:15px;font-weight:700;color:#fff;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  #dj3rkModal .info .t{font-size:12px;color:#f0b27a;margin-top:2px}
  #dj3rkModal .stats{text-align:right;flex-shrink:0}
  #dj3rkModal .rate{font-size:17px;font-weight:700;color:#ffd98a;font-family:monospace}
  #dj3rkModal .wl{font-size:12px;color:#a0aec0}
  #dj3rkModal .streak{font-size:11px;color:#ff6b6b;font-weight:700}
  #dj3rkModal .onbadge{font-size:11px;padding:2px 8px;border-radius:12px;background:#1e7e34;color:#fff;font-weight:400}
  #dj3rkModal .offbadge{font-size:11px;padding:2px 8px;border-radius:12px;background:rgba(255,255,255,.12);color:#a0aec0;font-weight:400}
  #dj3rkModal .ft{display:flex;align-items:center;justify-content:space-between;padding:10px 16px;border-top:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.3)}`;
  document.head.appendChild(css);

  /* ---------- THREE.js 読み込み ---------- */
  function load(cb, fail) {
    window.load3D(cb, () => {
      if (!window.__no3dTold) { window.__no3dTold = 1; toast('3D表示を読み込めないため、通常のメニューで遊びます'); }
      if (fail) fail();
    });
  }

  /* ---------- アバターのモデル（細密版：顔・髪・衣装・関節・まばたき・正座） ---------- */
  const GC = {}, MC = {}, TXC = {};
  const FINEK = new Set('eyew iris hi brow cheek nose mouth ear toe hana fing thumb cuff cuff4 eri himo2 himoh glb gl knotr ponyt pin flw zip pkt'.split(' '));
  const geo = (k, f) => GC[k] || (GC[k] = f(), FINEK.has(k) && (GC[k].__fine = true), GC[k]);
  function cloth(kind, c1, c2, rx, ry) {
    const k = kind + c1 + c2 + '|' + rx + '|' + ry; if (TXC[k]) return TXC[k];
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = c1; g.fillRect(0, 0, 128, 128);
    if (kind === 'stripe') { g.fillStyle = 'rgba(255,255,255,.10)'; for (let x = 0; x < 128; x += 8) g.fillRect(x, 0, 2, 128); g.fillStyle = 'rgba(0,0,0,.10)'; for (let x = 4; x < 128; x += 8) g.fillRect(x, 0, 1, 128); }
    else if (kind === 'pleat') { for (let x = 0; x < 128; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(.5, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(x, 0, 16, 128); } }
    else if (kind === 'dots') { g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) { g.beginPath(); g.arc(x + ((y / 16) % 2 ? 8 : 0), y + 4, 1.6, 0, 7); g.fill(); } }
    else if (kind === 'sakura') {
      for (let i = 0; i < 14; i++) { const x = (i * 53) % 128, y = (i * 37) % 128; g.fillStyle = i % 3 ? 'rgba(255,230,238,.85)' : 'rgba(255,255,255,.7)'; for (let a = 0; a < 5; a++) { g.beginPath(); g.ellipse(x + Math.cos(a * 1.257) * 4.5, y + Math.sin(a * 1.257) * 4.5, 3.4, 2.1, a * 1.257, 0, 7); g.fill(); } g.fillStyle = c2; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.10)'; for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 128, 1);
    }
    else if (kind === 'seigaiha') {
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.2;
      for (let y = 0; y < 144; y += 8) for (let x = -8; x < 140; x += 16) for (let r = 3; r <= 8; r += 2.5) { g.beginPath(); g.arc(x + ((y / 8) % 2 ? 8 : 0), y, r, Math.PI, 0); g.stroke(); }
    }
    else if (kind === 'weave') { g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < 128; y += 3) g.fillRect(0, y, 128, 1); g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 0; x < 128; x += 3) g.fillRect(x, 0, 1, 128); }
    const t = sRGB(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return (TXC[k] = t);
  }
  function mat(c, o) {
    o = o || {}; const k = c + '|' + (o.r == null ? .85 : o.r) + '|' + (o.m || 0) + '|' + (o.e || '') + '|' + (o.tex || '') + (o.ds ? '|d' : '') + (o.rx || '');
    if (MC[k]) return MC[k];
    const p = { color: c, roughness: o.r == null ? .85 : o.r, metalness: o.m || 0 };
    if (o.e) p.emissive = new THREE.Color(o.e);
    if (o.tex) { p.map = cloth(o.tex, c, o.c2 || '#ffffff', o.rx || 2, o.ry || 2); p.color = 0xffffff; }
    if (o.ds) p.side = THREE.DoubleSide;
    return (MC[k] = linMat(new THREE.MeshStandardMaterial(p)));
  }
  function buildAvatar(look) {
    const T = THREE, p = look.p | 0;
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const hips = new T.Group(), torso = new T.Group(); body.add(hips); torso.position.y = 1.0; body.add(torso);
    const skm = mat(look.sk, { r: .55 }), hrm = mat(look.c3, { r: .42 }), wh = mat('#f4f0e6', { r: .8 }), dk = mat('#17120e', { r: .6 });
    const kind = ['stripe', 'weave', 'dots', 'sakura', 'weave'][p];
    const top = mat(look.c1, { tex: kind, c2: look.c2, rx: p === 3 ? 1 : 2, ry: 2 }), acc = mat(look.c2, { r: .7 }), pants = mat(p === 4 ? look.c2 : look.c1, { tex: p === 4 ? 'weave' : (p === 1 || p === 2 ? 'pleat' : 'seigaiha'), c2: look.c2, rx: p === 3 ? 2 : 4, ry: 1 });
    const hakama = mat(p === 1 ? look.c2 : p === 2 ? look.c2 : look.c1, { tex: 'pleat', rx: 3, ry: 1 });
    const add = (par, geom, m, x, y, z, cast) => { const me = new T.Mesh(geom, m); if (geom.__fine) av.fine.push(me); me.position.set(x, y, z); if (cast) me.castShadow = true; par.add(me); return me; };
    const av = { g, body, torso, fine: [], legs: [], shins: [], arms: [], forearms: [], eyes: [], skirt: null, fold: new T.Group(), p, ph: Math.random() };

    /* 脚（太もも＋ひざ＋すね＋足袋＋草履） */
    [-1, 1].forEach(s => {
      const lg = new T.Group(); lg.position.set(s * .1, .86, 0); hips.add(lg);
      add(lg, geo('thigh', () => new T.CylinderGeometry(.08, .066, .42, 10)), p === 4 ? pants : wh, 0, -.21, 0, true);
      const sh = new T.Group(); sh.position.y = -.42; lg.add(sh);
      add(sh, geo('shin', () => new T.CylinderGeometry(.064, .048, .4, 10)), p === 4 ? pants : wh, 0, -.2, 0, true);
      add(sh, geo('knee', () => new T.SphereGeometry(.066, 10, 8)), p === 4 ? pants : wh, 0, 0, 0);
      if (p === 4) {
        add(sh, geo('shoe', () => new T.BoxGeometry(.1, .07, .27)), wh, 0, -.405, .06, true);
        add(sh, geo('sole', () => new T.BoxGeometry(.105, .025, .28)), mat('#2a2a2a', { r: .9 }), 0, -.445, .06);
      } else {
        add(sh, geo('tabi', () => new T.BoxGeometry(.09, .055, .22)), wh, 0, -.41, .055, true);
        add(sh, geo('toe', () => new T.SphereGeometry(.045, 8, 6)), wh, 0, -.405, .165).scale.set(1, .6, 1);
        add(sh, geo('zori', () => new T.BoxGeometry(.105, .02, .27)), mat('#3a2616', { r: .7 }), 0, -.445, .055);
        add(sh, geo('hana', () => new T.BoxGeometry(.015, .03, .02)), mat('#a8322d', { r: .6 }), 0, -.42, .13);
      }
      av.legs.push(lg); av.shins.push(sh);
    });
    add(hips, geo('pelvis', () => new T.CylinderGeometry(.17, .18, .2, 14)), p === 4 ? pants : (p === 3 ? top : hakama), 0, .92, 0);

    /* 袴・着物のすそ */
    if (p < 4) {
      const sp = new T.Group(); sp.position.y = 1.0; hips.add(sp);
      const rb = [.27, .34, .33, .28][p], rt = .2;
      const skm2 = (p === 0 || p === 3) ? mat(look.c1, { tex: kind, c2: look.c2, rx: p === 3 ? 1 : 2, ry: 2, ds: 1 }) : mat(look.c2, { tex: 'pleat', rx: 3, ry: 1, ds: 1 }); add(sp, geo('skirt' + p, () => new T.CylinderGeometry(rt, rb, .9, 24, 1, true)), skm2, 0, -.45, 0, true);
      if (p === 3) add(sp, geo('hem', () => new T.TorusGeometry(.275, .015, 6, 24)), acc, 0, -.88, 0).rotation.x = Math.PI / 2;
      if (p === 1 || p === 2) { add(sp, geo('hkh', () => new T.TorusGeometry(.33, .012, 6, 24)), wh, 0, -.86, 0).rotation.x = Math.PI / 2; }
      av.skirt = sp;
    }

    /* 胴・衿・帯 */
    add(torso, geo('chest', () => new T.CylinderGeometry(.165, .15, .5, 16)), top, 0, .13, 0, true).scale.set(1.1, 1, .82);
    add(torso, geo('hipb', () => new T.CylinderGeometry(.15, .17, .2, 16)), p === 4 ? acc : (p === 3 || p === 0 ? top : hakama), 0, -.08, 0).scale.set(1.1, 1, .85);
    const collarM = p === 4 ? acc : wh, cl = add(torso, geo('collar', () => new T.BoxGeometry(.05, .3, .022)), collarM, -.045, .22, .13);
    cl.rotation.z = -.32; const cr = add(torso, geo('collar', () => new T.BoxGeometry(.05, .3, .022)), collarM, .045, .22, .13); cr.rotation.z = .32;
    if (p !== 4) { const ec = add(torso, geo('eri', () => new T.BoxGeometry(.05, .26, .02)), p === 3 ? acc : top, -.02, .22, .142); ec.rotation.z = -.32; }
    if (p === 0) { add(torso, geo('obi0', () => new T.CylinderGeometry(.176, .182, .1, 18)), acc, 0, -.02, 0).scale.set(1.1, 1, .88); add(torso, geo('knot0', () => new T.BoxGeometry(.12, .07, .05)), acc, 0, -.02, -.16); }
    if (p === 1) { add(torso, geo('koshi', () => new T.BoxGeometry(.2, .12, .03)), wh, 0, -.02, -.17); add(torso, geo('himo', () => new T.CylinderGeometry(.18, .18, .03, 18)), wh, 0, 0, 0).scale.set(1.1, 1, .88); add(torso, geo('mon', () => new T.CircleGeometry(.035, 12)), dk, 0, .16, -.141).rotation.y = Math.PI; add(torso, geo('mon', () => new T.CircleGeometry(.035, 12)), dk, -.1, .2, .139); }
    if (p === 2) {
      add(torso, geo('haori', () => new T.CylinderGeometry(.19, .25, .8, 22, 1, true, .38, Math.PI * 2 - .76)), mat(look.c2, { tex: 'dots', c2: '#ffffff', ds: 1, rx: 3, ry: 2 }), 0, -.02, 0, true).scale.set(1.08, 1, .9);
      add(torso, geo('himo2', () => new T.BoxGeometry(.012, .1, .012)), wh, -.12, .15, .145); add(torso, geo('himo2', () => new T.BoxGeometry(.012, .1, .012)), wh, .12, .15, .145);
      add(torso, geo('himoh', () => new T.TorusGeometry(.05, .006, 5, 12, Math.PI)), wh, 0, .17, .15);
      add(torso, geo('obi2', () => new T.CylinderGeometry(.17, .175, .08, 18)), mat('#2b2b34'), 0, -.04, 0).scale.set(1.1, 1, .85);
    }
    if (p === 3) {
      add(torso, geo('obi3', () => new T.CylinderGeometry(.172, .18, .2, 18)), acc, 0, .0, 0, true).scale.set(1.1, 1, .88);
      add(torso, geo('obij', () => new T.CylinderGeometry(.176, .176, .02, 18)), mat('#c7355c'), 0, .02, 0).scale.set(1.1, 1, .88);
      const bw = [[-.14, .02, -.19, .3], [.14, .02, -.19, -.3]]; bw.forEach(b => { const m = add(torso, geo('bow', () => new T.BoxGeometry(.2, .22, .06)), acc, b[0], b[1], b[2]); m.rotation.z = b[3]; });
      add(torso, geo('bowc', () => new T.BoxGeometry(.07, .12, .08)), mat('#c7355c'), 0, .02, -.2);
      add(torso, geo('bowt', () => new T.BoxGeometry(.07, .3, .02)), acc, -.05, -.22, -.22).rotation.z = .1; add(torso, geo('bowt', () => new T.BoxGeometry(.07, .3, .02)), acc, .06, -.22, -.22).rotation.z = -.1;
    }
    if (p === 4) {
      add(torso, geo('hood', () => new T.TorusGeometry(.085, .035, 8, 14)), acc, 0, .33, -.07).rotation.x = Math.PI / 2 - .5;
      add(torso, geo('zip', () => new T.BoxGeometry(.012, .42, .006)), wh, 0, .12, .138);
      add(torso, geo('pkt', () => new T.BoxGeometry(.2, .1, .02)), acc, 0, -.07, .136);
    }

    /* 首・頭 */
    add(torso, geo('neck', () => new T.CylinderGeometry(.05, .058, .12, 10)), skm, 0, .42, 0);
    const head = new T.Group(); head.position.y = .5; torso.add(head);
    add(head, geo('cranium', () => new T.SphereGeometry(.14, 24, 18)), skm, 0, .11, 0, true).scale.set(.93, 1.06, 1);
    add(head, geo('jaw', () => new T.SphereGeometry(.098, 18, 14)), skm, 0, .03, .035).scale.set(.98, 1.0, .95);
    [-1, 1].forEach(s => {
      add(head, geo('ear', () => new T.SphereGeometry(.03, 8, 6)), skm, s * .128, .1, -.005).scale.set(.45, 1.1, .8);
      const eye = new T.Group(); eye.position.set(s * .05, .115, .125); head.add(eye);
      add(eye, geo('eyew', () => new T.SphereGeometry(.021, 10, 8)), wh, 0, 0, 0).scale.set(1, .85, .5);
      add(eye, geo('iris', () => new T.SphereGeometry(.0135, 10, 8)), mat('#2a1a12', { r: .3 }), 0, 0, .006).scale.set(1, 1, .5);
      add(eye, geo('hi', () => new T.SphereGeometry(.004, 6, 4)), wh, .004, .005, .012);
      av.eyes.push(eye);
      const br = add(head, geo('brow', () => new T.BoxGeometry(.05, .009, .01)), p === 2 ? mat('#cfcfd6') : hrm, s * .05, .152, .128); br.rotation.z = -s * .12;
      add(head, geo('cheek', () => new T.SphereGeometry(.02, 8, 6)), mat('#e9857f', { r: .8, e: '#3a1a18' }), s * .075, .07, .12).scale.set(1.2, .6, .3);
    });
    add(head, geo('nose', () => new T.SphereGeometry(.017, 8, 6)), skm, 0, .092, .142).scale.set(.9, 1.2, 1.2);
    add(head, geo('mouth', () => new T.BoxGeometry(.04, .006, .006)), mat('#a8504a', { r: .5 }), 0, .056, .137);

    /* 髪 */
    add(head, geo('cap', () => new T.SphereGeometry(.152, 24, 12, 0, Math.PI * 2, 0, Math.PI * .4)), hrm, 0, .115, -.006, true).scale.set(.95, 1.08, 1.04);
    add(head, geo('hback', () => new T.SphereGeometry(.152, 22, 14, Math.PI - .25, Math.PI + .5, 0, Math.PI * .62)), hrm, 0, .115, -.012, true).scale.set(.95, 1.08, 1.04);
    [-1, 1].forEach(s => add(head, geo('sb', () => new T.BoxGeometry(.016, .07, .03)), hrm, s * .134, .115, .045));
    const bang = (x, y, rz, w) => { const m = add(head, geo('bang' + w, () => new T.BoxGeometry(w, .03, .022)), hrm, x, y, .13); m.rotation.z = rz; return m; };
    const hp = look.hs == null ? p : look.hs | 0;
    if (hp === 0) { bang(-.07, .2, .3, .05); bang(0, .205, 0, .06); bang(.07, .2, -.3, .05); add(head, geo('knotb', () => new T.CylinderGeometry(.022, .028, .1, 8)), hrm, 0, .27, -.06).rotation.x = -.7; add(head, geo('knotr', () => new T.TorusGeometry(.027, .006, 5, 10)), wh, 0, .245, -.045).rotation.x = Math.PI / 2 - .7; }
    else if (hp === 1) { bang(-.075, .195, .45, .06); bang(-.01, .205, .15, .06); bang(.06, .2, -.2, .06); add(head, geo('swoop', () => new T.BoxGeometry(.11, .035, .03)), hrm, -.06, .21, .115).rotation.z = .35; }
    else if (hp === 2) {
      bang(-.06, .2, .2, .06); bang(.05, .2, -.2, .06);
      add(head, geo('pony', () => new T.CylinderGeometry(.035, .015, .32, 8)), hrm, 0, .0, -.19).rotation.x = .35; add(head, geo('ponyt', () => new T.TorusGeometry(.032, .007, 5, 10)), mat('#a8322d'), 0, .14, -.18).rotation.x = Math.PI / 2 - .2;
      add(head, geo('stache', () => new T.BoxGeometry(.07, .014, .014)), hrm, 0, .074, .14); add(head, geo('goat', () => new T.ConeGeometry(.026, .09, 8)), hrm, 0, .0, .115).rotation.x = Math.PI;
    }
    else if (hp === 3) {
      bang(-.07, .2, .35, .055); bang(0, .205, 0, .06); bang(.07, .2, -.35, .055);
      add(head, geo('long', () => new T.CylinderGeometry(.122, .082, .62, 16)), hrm, 0, -.17, -.075, true);
      [-1, 1].forEach(s => add(head, geo('lock', () => new T.BoxGeometry(.034, .32, .05)), hrm, s * .136, -.0, .04));
      add(head, geo('bun', () => new T.SphereGeometry(.07, 12, 10)), hrm, 0, .275, -.04);
      add(head, geo('pin', () => new T.CylinderGeometry(.004, .004, .16, 5)), mat('#e6c25a', { m: .6, r: .35 }), .07, .27, -.02).rotation.z = 1.2;
      const fl = add(head, geo('flw', () => new T.SphereGeometry(.026, 8, 6)), mat('#ff9fb8', { r: .6 }), .125, .31, -.02); fl.scale.set(1, .8, 1);
    }
    else if (hp === 5) {
      /* ショートのくせ毛（さわやか） */
      bang(-.08, .2, .55, .05); bang(-.02, .21, .25, .055); bang(.05, .208, -.15, .055); bang(.1, .195, -.5, .045);
      for (let i = 0; i < 9; i++) { const a2 = i / 9 * Math.PI * 2, c = add(head, geo('tuft', () => new T.ConeGeometry(.03, .08, 6)), hrm, Math.cos(a2) * .09, .245, Math.sin(a2) * .09 - .03); c.rotation.set(Math.sin(a2) * .7, 0, -Math.cos(a2) * .7); }
    }
    else if (hp === 6) {
      /* ツインテール */
      bang(-.07, .2, .35, .055); bang(0, .205, 0, .06); bang(.07, .2, -.35, .055);
      [-1, 1].forEach(s2 => { const tl = add(head, geo('twin', () => new T.CylinderGeometry(.042, .014, .36, 10)), hrm, s2 * .16, -.02, -.07); tl.rotation.z = s2 * .25; tl.rotation.x = .2; add(head, geo('twinr', () => new T.SphereGeometry(.03, 8, 6)), mat('#e85a7a', { r: .5 }), s2 * .145, .14, -.07); });
    }
    else {
      bang(-.075, .195, .5, .055); bang(-.01, .205, .1, .05); bang(.06, .2, -.3, .06);
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, c = add(head, geo('spk', () => new T.ConeGeometry(.04, .12, 6)), hrm, Math.cos(a) * .075, .265, Math.sin(a) * .075 - .02); c.rotation.z = -Math.cos(a) * .55; c.rotation.x = Math.sin(a) * .55; }
      [-1, 1].forEach(s => add(head, geo('gl', () => new T.TorusGeometry(.036, .0045, 6, 16)), mat('#222831', { m: .5, r: .4 }), s * .05, .115, .14));
      add(head, geo('glb', () => new T.BoxGeometry(.03, .004, .004)), mat('#222831'), 0, .12, .14);
    }

    /* クリスマス：サンタ帽（交換所で入手） */
    if (look.hat) {
      const red = mat('#c4161f', { r: .62 }), furm = mat('#f8f8f2', { r: 1 }), hg = new T.Group(); hg.position.set(0, .2, -.012); hg.rotation.x = -.2; head.add(hg);
      add(hg, geo('hatband', () => new T.TorusGeometry(.152, .036, 10, 26)), furm, 0, 0, 0, true).rotation.x = Math.PI / 2;
      add(hg, geo('hatcone', () => new T.ConeGeometry(.155, .26, 22, 3)), red, 0, .13, 0, true);
      const tip = new T.Group(); tip.position.set(0, .2, 0); tip.rotation.x = -1.05; hg.add(tip);
      add(tip, geo('hattip', () => new T.ConeGeometry(.045, .18, 12)), red, 0, .09, 0, true);
      add(tip, geo('hatpom', () => new T.SphereGeometry(.042, 12, 10)), furm, 0, .19, 0, true);
    }

    /* 旅の小物（アクセサリー） */
    const accs = look.acc | 0;
    if (accs & 2 && !look.hat) { /* キャップ */
      const cm = mat(look.c2, { r: .7 }), cg = new T.Group(); cg.position.set(0, .2, -.01); head.add(cg);
      add(cg, geo('capdome', () => new T.SphereGeometry(.158, 22, 12, 0, Math.PI * 2, 0, Math.PI * .5)), cm, 0, -.02, 0, true).scale.set(1, .82, 1.04);
      const br = add(cg, geo('capbrim', () => new T.CylinderGeometry(.11, .11, .012, 20, 1, false, -Math.PI / 2, Math.PI)), cm, 0, -.03, .1, true); br.rotation.y = Math.PI / 2; br.scale.set(1, 1, 1.3); br.rotation.x = .12;
      add(cg, geo('capbtn', () => new T.SphereGeometry(.014, 8, 6)), cm, 0, .11, 0);
    }
    if (accs & 4 && hp !== 4) { [-1, 1].forEach(s2 => add(head, geo('gl', () => new T.TorusGeometry(.036, .0045, 6, 16)), mat('#3a2a1a', { m: .4, r: .4 }), s2 * .05, .115, .14)); add(head, geo('glb', () => new T.BoxGeometry(.03, .004, .004)), mat('#3a2a1a'), 0, .12, .14); }
    if (accs & 8) { /* マフラー */
      const sm = mat(look.c2, { tex: 'stripe', c2: '#ffffff', rx: 4, ry: 1 }); add(torso, geo('scarf', () => new T.TorusGeometry(.115, .045, 10, 22)), sm, 0, .43, .01, true).rotation.x = Math.PI / 2 - .15;
      const tail = add(torso, geo('scarft', () => new T.BoxGeometry(.07, .24, .03)), sm, .06, .3, .14, true); tail.rotation.z = .12;
    }
    if (accs & 1) { /* リュック */
      const bm = mat('#5a4a3a', { r: .85 }), bm2 = mat('#3a2e24', { r: .8 });
      add(torso, geo('pack', () => new T.BoxGeometry(.3, .36, .15)), bm, 0, .2, -.2, true); add(torso, geo('packp', () => new T.BoxGeometry(.24, .14, .06)), bm2, 0, .1, -.29, true);
      add(torso, geo('packt', () => new T.CylinderGeometry(.075, .075, .3, 12)), bm2, 0, .42, -.2, true).rotation.z = Math.PI / 2;
      [-1, 1].forEach(s2 => add(torso, geo('strap', () => new T.BoxGeometry(.035, .36, .02)), bm2, s2 * .09, .25, .135));
    }
    if (accs & 16) { /* カメラ */
      add(torso, geo('camb', () => new T.BoxGeometry(.11, .07, .05)), mat('#1a1a1e', { r: .4, m: .3 }), .04, .16, .16, true); add(torso, geo('caml', () => new T.CylinderGeometry(.025, .025, .04, 12)), mat('#222', { r: .2, m: .6 }), .04, .16, .2).rotation.x = Math.PI / 2;
      add(torso, geo('cams', () => new T.BoxGeometry(.015, .34, .012)), mat('#2a2a2a'), -.06, .32, .12).rotation.z = -.5;
    }

    /* 腕（肩＋上腕＋ひじ＋前腕＋大きな袖＋手） */
    const sleeveM = p === 2 ? mat(look.c2, { tex: 'dots', c2: '#ffffff', rx: 2, ry: 1 }) : top;
    [-1, 1].forEach(s => {
      const arm = new T.Group(); arm.position.set(s * .225, .4, 0); torso.add(arm);
      add(arm, geo('shld', () => new T.SphereGeometry(.07, 10, 8)), p === 4 ? top : sleeveM, 0, 0, 0, true);
      add(arm, geo('uarm', () => new T.CylinderGeometry(.062, .054, .28, 10)), p === 4 ? top : sleeveM, 0, -.14, 0, true);
      const fa = new T.Group(); fa.position.y = -.28; arm.add(fa);
      add(fa, geo('elb', () => new T.SphereGeometry(.054, 10, 8)), p === 4 ? top : sleeveM, 0, 0, 0);
      if (p < 4) {
        add(fa, geo('sleeve', () => new T.CylinderGeometry(.075, .115, .3, 12, 1, true)), mat(p === 2 ? look.c2 : look.c1, { tex: kind, c2: look.c2, ds: 1, rx: 1, ry: 1 }), 0, -.15, 0, true);
        add(fa, geo('cuff', () => new T.CylinderGeometry(.052, .048, .06, 10)), wh, 0, -.27, 0);
        add(fa, geo('farm', () => new T.CylinderGeometry(.046, .04, .3, 8)), skm, 0, -.2, 0);
        if (p === 3) add(fa, geo('furi', () => new T.BoxGeometry(.03, .34, .26)), mat(look.c1, { tex: 'sakura', c2: look.c2, ds: 1 }), s * .09, -.2, 0, true);
      } else {
        add(fa, geo('farm4', () => new T.CylinderGeometry(.052, .048, .3, 10)), top, 0, -.15, 0, true);
        add(fa, geo('cuff4', () => new T.CylinderGeometry(.05, .05, .04, 10)), acc, 0, -.29, 0);
      }
      const hand = new T.Group(); hand.position.y = -.33; fa.add(hand);
      add(hand, geo('palm', () => new T.SphereGeometry(.04, 10, 8)), skm, 0, -.015, 0).scale.set(1, 1.1, .6);
      add(hand, geo('fing', () => new T.BoxGeometry(.05, .055, .02)), skm, 0, -.07, .004);
      const th = add(hand, geo('thumb', () => new T.CylinderGeometry(.011, .009, .05, 6)), skm, -s * .03, -.03, .012); th.rotation.z = s * .5;
      if (p === 1 || p === 2) if (s === 1) { const fan = new T.Group(); fan.position.set(0, -.05, .03); hand.add(fan); fan.rotation.x = 1.2; add(fan, geo('fanb', () => new T.BoxGeometry(.028, .03, .26)), wh, 0, 0, .02); add(fan, geo('fanc', () => new T.BoxGeometry(.03, .032, .05)), mat('#2b2b34'), 0, 0, .16); add(fan, geo('fanh', () => new T.BoxGeometry(.03, .032, .02)), mat('#a8322d'), 0, 0, -.1); av.fan = fan; }
      av.arms.push(arm); av.forearms.push(fa);
    });
    av.head = head;

    /* 足元の丸影（影が無効のとき用） */
    const bs = new T.Mesh(geo('blob', () => new T.CircleGeometry(.5, 16)), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false }));
    bs.rotation.x = -Math.PI / 2; bs.position.y = .012; g.add(bs); av.blob = bs; bs.material.opacity = AV_SHADOW ? .16 : .28;
    return av;
  }
  let AV_SHADOW = false;
  function setAvShadow(on, avs) { AV_SHADOW = on; avs.forEach(a => { if (a.blob) { a.blob.visible = true; a.blob.material.opacity = on ? .16 : .28; } }); }
  function pose(av, sit, spd, t) {
    const ph = av.ph, k = t * 9, br = Math.sin(t * 1.7 + ph * 6.28) * .5 + .5;
    av.torso.scale.set(1 + .012 * br, 1 + .008 * br, 1 + .016 * br);
    const bt = (t * .31 + ph) % 1, bl = bt > .965 ? .1 : 1; av.eyes[0].scale.y = bl; av.eyes[1].scale.y = bl;
    if (sit) {
      av.body.position.y = -.74; av.body.rotation.z = 0; av.body.position.x = 0;
      av.legs.forEach(l => { l.rotation.set(-1.4, 0, 0); }); av.shins.forEach(s => { s.rotation.set(2.95, 0, 0); });
      if (av.skirt) { av.skirt.scale.set(1.3, .24, 1.3); av.skirt.rotation.x = 0; }
      av.torso.rotation.x = .07 + Math.sin(t * .6 + ph * 6.28) * .015;
      av.arms[0].rotation.set(-.1, 0, .18); av.arms[1].rotation.set(-.1, 0, -.18);
      av.forearms[0].rotation.set(-.93, 0, 0); av.forearms[1].rotation.set(-.93, 0, 0);
      av.head.rotation.set(.3 + Math.sin(t * .5 + ph * 6.28) * .04, Math.sin(t * .35 + ph * 9) * .12, 0);
    } else {
      av.legs.forEach((l, i) => { const w = Math.sin(k + i * Math.PI); l.rotation.set(w * .7 * spd, 0, 0); av.shins[i].rotation.set(Math.max(0, Math.sin(k + i * Math.PI + 1.3)) * .95 * spd, 0, 0); });
      if (av.skirt) { av.skirt.scale.set(1, 1, 1); av.skirt.rotation.x = Math.sin(k) * .05 * spd; }
      av.torso.rotation.x = .08 * spd;
      const sw = Math.sin(k) * .6 * spd;
      av.arms[0].rotation.set(sw, 0, .08); av.arms[1].rotation.set(-sw, 0, -.08);
      av.forearms[0].rotation.set(-.12 - .45 * spd * (1 - Math.max(0, sw)), 0, 0); av.forearms[1].rotation.set(-.12 - .45 * spd * (1 + Math.min(0, sw)), 0, 0);
      av.body.position.y = Math.abs(Math.sin(k)) * .035 * spd; av.body.position.x = 0; av.body.rotation.z = Math.sin(k) * .02 * spd;
      av.head.rotation.set(-.03 * spd, spd < .1 ? Math.sin(t * .4 + ph * 6.28) * .28 : 0, 0);
    }
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function makeLabel(wpx, hpx, sx, sy) {
    const c = document.createElement('canvas'); c.width = wpx; c.height = hpx; const g = c.getContext('2d');
    const tx = sRGB(new THREE.CanvasTexture(c)), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, toneMapped: false })); sp.material.userData.lin = 1;
    sp.scale.set(sx, sy, 1); sp.renderOrder = 20; sp.visible = false;
    sp.userData.set = (lines, bg, fg) => {
      const key = lines.join('|') + bg; if (sp.userData.key === key) return; sp.userData.key = key;
      g.clearRect(0, 0, wpx, hpx);
      if (!lines.length || !lines[0]) { sp.visible = false; tx.needsUpdate = true; return; }
      sp.visible = true; g.fillStyle = bg || 'rgba(0,0,0,.6)'; rr(g, 4, 4, wpx - 8, hpx - 8, 16); g.fill();
      g.fillStyle = fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const n = lines.length;
      lines.forEach((t, i) => { g.font = (i === 0 ? 'bold ' : '') + Math.floor(hpx / (n + .8) * (i === 0 ? .95 : .78)) + 'px sans-serif'; g.fillText(t, wpx / 2, hpx * (i + .5) / n); });
      tx.needsUpdate = true;
    };
    return sp;
  }

  /* ---------- アバター作成画面 ---------- */
  function openCreator(done) {
    load(() => {
      const T = THREE, L = Object.assign(defLook(), AV ? AV.look : {});
      const ov = document.createElement('div'); ov.id = 'dj3cr';
      ov.innerHTML = '<div class="box"><h2>旅人をつくる</h2><div class="row"><canvas id="dj3pv" width="440" height="600"></canvas><div class="ctl">' +
        '<label>名前 <input type="text" id="dj3n" maxlength="10" placeholder="10文字まで"></label>' +
        '<div class="lb">スタイル</div><div class="pr">' + PRESETS.map((x, i) => '<button data-p="' + i + '">' + x.n + '</button>').join('') + '</div>' +
        '<div class="lb">髪型</div><div class="pr">' + ['おだんご', '流し前髪', 'ポニー', 'ロング', 'ツンツン', 'ショート', 'ツインテール'].map((x, i) => '<button data-h="' + i + '">' + x + '</button>').join('') + '</div>' +
        '<div class="lb">旅の小物</div><div class="pr">' + [['リュック', 1], ['キャップ', 2], ['メガネ', 4], ['マフラー', 8], ['カメラ', 16]].map(x => '<button data-a="' + x[1] + '">' + x[0] + '</button>').join('') + '</div>' +
        '<div class="lb">色</div><div class="cl"><label>服<input type="color" id="dj3c1"></label><label>帯・上着<input type="color" id="dj3c2"></label><label>髪<input type="color" id="dj3c3"></label></div>' +
        '<div class="lb">肌</div><div class="sk">' + SKINS.map((c, i) => '<button data-s="' + i + '" style="background:' + c + '"></button>').join('') + '</div>' +
        '</div></div><div class="act"><button class="p" id="dj3ok">決定</button><button id="dj3cn">キャンセル</button></div></div>';
      document.body.appendChild(ov);
      const cv = ov.querySelector('#dj3pv'), R = new T.WebGLRenderer({ canvas: cv, antialias: true });
      R.setSize(220, 300, false); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); fineRenderer(R, 1.6);
      const sc = new T.Scene(); sc.background = new T.Color(0x2a1d12);
      const cam = new T.PerspectiveCamera(35, 220 / 300, .1, 50); cam.position.set(0, 1.15, 4.1); cam.lookAt(0, .95, 0);
      sc.add(new T.HemisphereLight(0xfff0d8, 0x6a4a2a, .9)); const dl = new T.DirectionalLight(0xffffff, .5); dl.position.set(2, 4, 4); sc.add(dl);
      const floor = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshLambertMaterial({ color: 0xc4c283 })); floor.rotation.x = -Math.PI / 2; sc.add(floor); linTree(sc);
      try { if (window.XM3D) sc.environment = XM3D.env(R, T, 0x6a4a30, 0x8a7a4a, [[2, 3, 3, 3, 3, 0xfff0d8, 1.6]]); } catch (e) {}
      let av = null, rot = .5, drag = null, raf = 0, alive = true;
      const rebuild = () => { if (av) sc.remove(av.g); L.hat = !!(window.xmHat && xmHat()); av = buildAvatar(L); linTree(av.g); sc.add(av.g); pose(av, false, 0, 0); };
      const sync = () => {
        ov.querySelector('#dj3c1').value = L.c1; ov.querySelector('#dj3c2').value = L.c2; ov.querySelector('#dj3c3').value = L.c3;
        ov.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', +b.dataset.p === L.p));
        ov.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', SKINS[+b.dataset.s] === L.sk));
        ov.querySelectorAll('[data-h]').forEach(b => b.classList.toggle('on', +b.dataset.h === (L.hs == null ? L.p : L.hs)));
        ov.querySelectorAll('[data-a]').forEach(b => b.classList.toggle('on', !!((L.acc | 0) & +b.dataset.a)));
      };
      ov.querySelector('#dj3n').value = AV ? AV.n : defName();
      ov.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.p != null) { const i = +b.dataset.p; L.p = i; L.c1 = PRESETS[i].c1; L.c2 = PRESETS[i].c2; L.c3 = PRESETS[i].c3; rebuild(); sync(); }
        else if (b.dataset.s != null) { L.sk = SKINS[+b.dataset.s]; rebuild(); sync(); }
        else if (b.dataset.h != null) { L.hs = +b.dataset.h; rebuild(); sync(); }
        else if (b.dataset.a != null) { L.acc = (L.acc | 0) ^ +b.dataset.a; rebuild(); sync(); }
      };
      ['c1', 'c2', 'c3'].forEach(k => { ov.querySelector('#dj3' + k).oninput = e => { L[k] = e.target.value; rebuild(); }; });
      cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (drag == null) return; rot += (e.clientX - drag) * .012; drag = e.clientX; };
      cv.onpointerup = cv.onpointercancel = () => { drag = null; };
      const close = ok => { alive = false; cancelAnimationFrame(raf); try { R.dispose(); } catch (e) {} ov.remove(); done(ok); };
      ov.querySelector('#dj3ok').onclick = () => { const n = ov.querySelector('#dj3n').value.trim().slice(0, 10) || '名無し'; AV = { n, look: Object.assign({}, L) }; saveAV(); close(true); };
      ov.querySelector('#dj3cn').onclick = () => close(false);
      rebuild(); sync();
      (function loop(t) { if (!alive) return; if (drag == null) rot += .008; av.g.rotation.y = rot; pose(av, false, 0, t / 1000); R.render(sc, cam); raf = requestAnimationFrame(loop); })(0);
    });
  }

  /* ---------- 部屋の定義（ドアで移動／ステーションで各機能を開く） ---------- */
  const ROOMS = {
    hall: {
      name: '大広間', bg: 0x14100c,
      boards: [{ x: -7.5, z: -4.5 }, { x: -2.5, z: -4.5 }, { x: 2.5, z: -4.5 }, { x: 7.5, z: -4.5 }],
      doors: [{ x: -11.3, z: 0, to: 'study', label: '📚 稽古の間' }, { x: 11.3, z: 0, to: 'xmas', label: '🎄 クリスマスの間' }],
      stations: [{ x: -7, z: 7.2, key: 'ranking', label: '🏆 オンライン番付看板' }], spawn: { x: 0, z: 7.5, ry: Math.PI }, floorY: z => (z < 3 ? .06 : 0)
    },
    study: {
      name: '稽古の間', bg: 0x14100c, boards: [],
      doors: [{ x: 11.3, z: 0, to: 'hall', label: '🏯 大広間' }],
      stations: [
        { x: -8, z: -7.3, key: 'pr', label: '🤖 AI対局' }, { x: -4, z: -7.3, key: 'rk', label: '🏆 ランク戦' }, { x: 0, z: -7.3, key: 'st', label: '📖 ストーリー' },
        { x: 4, z: -7.3, key: 'ts', label: '🧩 詰将棋' }, { x: 8, z: -7.3, key: 'ru', label: '📜 ルール説明' }, { x: -4, z: -2.2, key: 'ranking', label: '🏆 オンライン番付看板' }, { x: 0, z: -2.2, key: 'on', label: '🔑 部屋コード対戦' }
      ],
      spawn: { x: 9.5, z: 0, ry: -Math.PI / 2 }, floorY: () => .06
    },
    xmas: {
      name: 'クリスマスの間', bg: 0x0e1b33,
      boards: [{ x: -5, z: -1.5 }, { x: 5, z: -1.5 }],
      doors: [{ x: -11.3, z: 0, to: 'hall', label: '🏯 大広間' }],
      stations: [{ x: 0, z: -4.6, key: 'xm', label: '🎁 クリスマス祭' }],
      spawn: { x: -9.5, z: 0, ry: Math.PI / 2 }, floorY: () => 0
    }
  };
  const RM = {};
  const cur = () => RM[D.room];
  const seatPos = i => { const bd = cur().def.boards[i >> 1], s = i & 1; return { x: bd.x, z: bd.z + (s ? -.85 : .85), ry: s ? 0 : Math.PI }; };
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

  /* ---------- 状態 ---------- */
  const D = { built: false, active: false, mode: 'off', room: 'hall', online: false, lastState: 0, id: '', seat: -1, x: 0, z: 7.5, ry: Math.PI, y: 0, yaw: 0, pitch: .45, dist: 5.2, remotes: new Map(), seatOcc: Array(8).fill(null), boardCode: [], keys: {}, joyV: { x: 0, y: 0 }, joyId: null, raf: 0, lastSend: 0, sx: 0, sz: 0, sry: 0, lastJoin: 0, bubbleUntil: 0, watchSeen: false, watchT: 0 };
  let ov, R, sc, cam, myAv, myName, myBubble, netInit = false, last = 0;

  /* ---------- 画質・明るさ ---------- */
  const QK = 'shogi-dojo-q-v2', BK = 'shogi-dojo-b-v3';
  const QN = ['軽量', '標準', '高画質'], BRIS = [.85, 1, 1.2, 1.45], BN = ['暗め', '普通', '明るめ', 'とても明るい'];
  let QL = (() => { try { const v = localStorage.getItem(QK); if (v != null && +v >= 0 && +v <= 2) return +v; } catch (e) {} return (matchMedia && matchMedia('(pointer:coarse)').matches) ? 1 : 2; })();
  let BI = (() => { try { const v = localStorage.getItem(BK); if (v != null && +v >= 0 && +v < BRIS.length) return +v; } catch (e) {} return 1; })();
  let ANISO = 1, HL = null, SUN = null;
  const LP = {
    hall: { sky: 0xfff0d8, gnd: 0x7a5a38, hi: .62, sun: 0xffe2b8, si: .85, fog: 0x1a140e },
    study: { sky: 0xf4f0e0, gnd: 0x6a5a40, hi: .62, sun: 0xffeccc, si: .8, fog: 0x1a140e },
    xmas: { sky: 0x7f98d8, gnd: 0x3a2a34, hi: .5, sun: 0x9ab4f0, si: .4, fog: 0x0e1b33 }
  };

  /* ---------- テクスチャ（キャンバス描画） ---------- */
  function seeded(n) { let s = n * 9301 + 49297; return () => (s = (s * 16807 + 12345) % 2147483647) / 2147483647; }
  function cvTex(w, h, draw, rx, ry, linear) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = ANISO; return t;
  }
  /* 畳：1.8×0.9mの畳を市松にせず「T字」に並べた 3.6×1.8m のタイル（縁の黒い畳縁・い草の目・継ぎ目の影） */
  function tatamiDraw(bump) {
    return (g, W, H) => {
      const k = W / 1024, r = seeded(bump ? 3 : 11);
      const mat = (x, y, w, h) => {
        x *= k; y *= k; w *= k; h *= k;
        g.fillStyle = bump ? '#9a9a9a' : 'rgb(' + (196 + r() * 8 | 0) + ',' + (194 + r() * 8 | 0) + ',' + (130 + r() * 10 | 0) + ')'; g.fillRect(x, y, w, h);
        for (let i = 0; i < h; i += 2 * k) { const a = .04 + r() * .09; g.fillStyle = bump ? 'rgba(' + (r() < .5 ? '255,255,255' : '0,0,0') + ',' + a + ')' : (r() < .5 ? 'rgba(255,255,215,' + a + ')' : 'rgba(80,88,40,' + a + ')'); g.fillRect(x, y + i, w, (1 + (r() < .3 ? 1 : 0)) * k); }
        for (let i = 0; i < 260; i++) { g.fillStyle = bump ? 'rgba(0,0,0,.12)' : 'rgba(90,95,50,' + (.05 + r() * .1) + ')'; g.fillRect(x + r() * w, y + r() * h, (3 + r() * 9) * k, 1 * k); }
        const hh = 13 * k; g.fillStyle = bump ? '#707070' : '#222c1d'; g.fillRect(x, y, w, hh); g.fillRect(x, y + h - hh, w, hh);
        g.fillStyle = bump ? '#b0b0b0' : 'rgba(255,255,255,.10)'; g.fillRect(x, y + 3 * k, w, 2 * k); g.fillRect(x, y + h - 10 * k, w, 2 * k);
        g.fillStyle = bump ? '#202020' : 'rgba(25,25,8,.6)'; g.fillRect(x, y, w, 2 * k); g.fillRect(x, y + h - 2 * k, w, 2 * k); g.fillRect(x, y, 2 * k, h); g.fillRect(x + w - 2 * k, y, 2 * k, h);
      };
      mat(0, 0, 512, 256); mat(512, 0, 512, 256); mat(-256, 256, 512, 256); mat(256, 256, 512, 256); mat(768, 256, 512, 256);
    };
  }
  const tatamiTex = (rx, ry) => cvTex(1024, 512, tatamiDraw(false), rx, ry);
  const tatamiBump = (rx, ry) => cvTex(512, 256, tatamiDraw(true), rx, ry, true);
  /* 板張り：13枚の板・木目・継ぎ手 */
  function woodDraw(bump, dark) {
    return (g, w, h) => {
      const r = seeded(bump ? 5 : 9), n = 13, pw = w / n, pal = dark ? ['#4a2c16', '#53321a', '#432913', '#5a3a1f', '#4d2f18', '#573720'] : ['#936437', '#8a5c33', '#9c6d40', '#855830', '#976a3c', '#8f6035'];
      for (let i = 0; i < n; i++) {
        const x = i * pw; g.fillStyle = bump ? '#8a8a8a' : pal[i % 6]; g.fillRect(x, 0, pw, h);
        for (let k = 0; k < 26; k++) { const gx = x + r() * pw, a = .07 + r() * .16; g.strokeStyle = bump ? 'rgba(' + (r() < .5 ? '0,0,0' : '255,255,255') + ',' + a + ')' : 'rgba(45,24,8,' + a + ')'; g.lineWidth = .5 + r() * 1.4; g.beginPath(); g.moveTo(gx, 0); g.bezierCurveTo(gx + (r() - .5) * 10, h * .3, gx + (r() - .5) * 10, h * .6, gx + (r() - .5) * 8, h); g.stroke(); }
        if (!bump) { const ky = r() * h, kx = x + pw * (.3 + r() * .4); g.fillStyle = 'rgba(40,20,6,.35)'; g.beginPath(); g.ellipse(kx, ky, 2.2, 5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,20,6,.2)'; g.beginPath(); g.ellipse(kx, ky, 4.5, 9, 0, 0, 7); g.stroke(); }
        const jy = r() * h; g.fillStyle = bump ? '#202020' : 'rgba(25,12,4,.8)'; g.fillRect(x, jy, pw, 2);
        g.fillStyle = bump ? '#181818' : '#2a1608'; g.fillRect(x + pw - 2, 0, 2, h);
        g.fillStyle = bump ? '#b8b8b8' : 'rgba(255,230,190,.10)'; g.fillRect(x, 0, 2, h);
      }
    };
  }
  const woodTex = (rx, ry, dark) => cvTex(512, 512, woodDraw(false, dark), rx, ry);
  const woodBump = (rx, ry) => cvTex(512, 512, woodDraw(true), rx, ry, true);
  /* 漆喰の壁：色むら */
  const plasterTex = (rx, ry, bump) => cvTex(256, 256, (g, w, h) => {
    const r = seeded(bump ? 21 : 17); g.fillStyle = bump ? '#808080' : '#f1ebdd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const a = .02 + r() * .05; g.fillStyle = r() < .5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')'; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 14, 0, 7); g.fill(); }
    if (!bump) for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(120,90,50,.035)'; g.fillRect(r() * w, 0, 1 + r() * 3, h); }
  }, rx, ry, bump);
  /* 障子（和紙のにじみ・組子・框） */
  const shojiTex = () => cvTex(256, 256, (g, w, h) => {
    const r = seeded(31); g.fillStyle = '#fff4d8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { g.strokeStyle = 'rgba(190,160,100,' + (.04 + r() * .06) + ')'; g.lineWidth = 1; const x = r() * w, y = r() * h, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); g.stroke(); }
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .75); gr.addColorStop(0, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const bar = (x, y, bw, bh) => { g.fillStyle = '#4b2f16'; g.fillRect(x, y, bw, bh); g.fillStyle = 'rgba(255,220,160,.35)'; g.fillRect(x, y, bw > bh ? bw : 1, bw > bh ? 1 : bh); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bw > bh ? x : x + bw, bw > bh ? y + bh : y, bw > bh ? bw : 2, bw > bh ? 2 : bh); };
    for (let i = 1; i < 4; i++) bar(i * w / 4 - 2, 0, 4, h); for (let j = 1; j < 7; j++) bar(0, j * h / 7 - 1.5, w, 3);
    bar(0, 0, w, 10); bar(0, h - 10, w, 10); bar(0, 0, 10, h); bar(w - 10, 0, 10, h);
  });
  const nightTex = () => cvTex(256, 256, (g, w, h) => {
    const r = seeded(41), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1230'); gr.addColorStop(1, '#27427f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(255,255,255,' + (.4 + r() * .6) + ')'; g.beginPath(); g.arc(r() * w, r() * h * .7, .6 + r() * 1.4, 0, 7); g.fill(); }
    g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(190, 62, 22, 0, 7); g.fill(); g.fillStyle = '#12204a'; g.beginPath(); g.arc(198, 56, 20, 0, 7); g.fill();
    g.fillStyle = '#07101f'; [[30, 256, 40, 120], [90, 256, 34, 90], [150, 256, 44, 140], [220, 256, 36, 100]].forEach(t => { for (let l = 0; l < 4; l++) { g.beginPath(); g.moveTo(t[0], t[1] - t[3] + l * 26); g.lineTo(t[0] - t[2] + l * 4, t[1] - t[3] + l * 26 + 44); g.lineTo(t[0] + t[2] - l * 4, t[1] - t[3] + l * 26 + 44); g.fill(); } });
    g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(r() * w, r() * h, .8 + r() * 1.8, 0, 7); g.fill(); }
    g.strokeStyle = '#c9a24f'; g.lineWidth = 9; g.strokeRect(4, 4, w - 8, h - 8); g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  });
  /* 襖絵（山水）／クリスマスは雪景色 */
  const fusumaTex = xm => cvTex(512, 512, (g, w, h) => {
    const r = seeded(51);
    if (!xm) {
      let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f1e7cb'); gr.addColorStop(1, '#e4d3a8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(214,178,90,' + (.15 + r() * .35) + ')'; g.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 3); }
      g.fillStyle = '#c0392b'; g.beginPath(); g.arc(370, 120, 40, 0, 7); g.fill();
      const ridge = (col, y0, amp, seed) => { const rr = seeded(seed); gr = g.createLinearGradient(0, y0 - amp, 0, h); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(240,230,200,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, h); let y = y0; for (let x = 0; x <= w; x += 32) { y = y0 + (rr() - .5) * amp; g.lineTo(x, y); } g.lineTo(w, h); g.fill(); };
      ridge('#9fb39b', 300, 90, 5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 300, w, 22); ridge('#728c78', 360, 80, 8); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 390, w, 16); ridge('#3f5e4b', 440, 70, 12);
      g.fillStyle = '#243a2c'; [[90, 500], [150, 510], [60, 515]].forEach(t => { g.fillRect(t[0] - 3, t[1] - 70, 6, 70); for (let l = 0; l < 3; l++) { g.beginPath(); g.ellipse(t[0], t[1] - 70 + l * 12, 32 - l * 5, 9, 0, 0, 7); g.fill(); } });
    } else {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#13214a'); gr.addColorStop(1, '#2a4482'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,' + (.3 + r() * .7) + ')'; g.beginPath(); g.arc(r() * w, r() * h * .6, .8 + r() * 1.8, 0, 7); g.fill(); }
      g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(120, 110, 34, 0, 7); g.fill(); g.fillStyle = '#17285a'; g.beginPath(); g.arc(134, 100, 32, 0, 7); g.fill();
      g.fillStyle = '#e9f0ff'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 40) g.lineTo(x, 430 + Math.sin(x * .03) * 24); g.lineTo(w, h); g.fill();
      [[300, 440, 80], [400, 450, 110], [450, 440, 70], [220, 460, 60]].forEach(t => { for (let l = 0; l < 4; l++) { g.fillStyle = '#10361f'; g.beginPath(); g.moveTo(t[0], t[1] - t[2] + l * t[2] * .22); g.lineTo(t[0] - t[2] * .4 + l * 6, t[1] - t[2] + l * t[2] * .22 + t[2] * .4); g.lineTo(t[0] + t[2] * .4 - l * 6, t[1] - t[2] + l * t[2] * .22 + t[2] * .4); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(t[0], t[1] - t[2] + l * t[2] * .22); g.lineTo(t[0] - t[2] * .2, t[1] - t[2] + l * t[2] * .22 + t[2] * .2); g.lineTo(t[0] + t[2] * .2, t[1] - t[2] + l * t[2] * .22 + t[2] * .2); g.fill(); } });
    }
    g.strokeStyle = '#2b1a0c'; g.lineWidth = 16; g.strokeRect(0, 0, w, h); g.lineWidth = 3; g.strokeStyle = '#c9a24f'; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#b89a52'; g.beginPath(); g.arc(w - 40, h * .56, 13, 0, 7); g.fill(); g.fillStyle = '#6b5420'; g.beginPath(); g.arc(w - 40, h * .56, 7, 0, 7); g.fill();
  });
  /* 掛け軸 */
  const scrollTex = txt => cvTex(256, 640, (g, w, h) => {
    const r = seeded(61); g.fillStyle = '#243b66'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) for (let x = 0; x < w; x += 14) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, y, 6, 6); }
    g.fillStyle = '#e9dfbd'; g.fillRect(24, 70, w - 48, h - 150);
    for (let i = 0; i < 400; i++) { g.strokeStyle = 'rgba(160,130,70,' + (.05 + r() * .07) + ')'; g.beginPath(); const x = 24 + r() * (w - 48), y = 70 + r() * (h - 150); g.moveTo(x, y); g.lineTo(x + r() * 8 - 4, y + r() * 10); g.stroke(); }
    g.fillStyle = '#7a1f1f'; g.fillRect(24, 64, w - 48, 8); g.fillRect(24, h - 84, w - 48, 8);
    g.fillStyle = '#16100a'; g.textAlign = 'center'; g.font = 'bold 104px serif';
    txt.split('').forEach((ch, i) => { const y = 190 + i * 112; g.globalAlpha = .35; g.fillText(ch, w / 2 + 2, y + 2); g.globalAlpha = 1; g.fillText(ch, w / 2, y); });
    g.fillStyle = '#b3202e'; g.fillRect(w - 78, h - 156, 40, 40); g.fillStyle = '#f3e6c4'; g.font = 'bold 28px serif'; g.fillText('道', w - 58, h - 126);
  });
  /* ============ オンライン番付看板・ランキング ============ */
  window.onlineRankings = [];
  let dojoRankingTex = null, dojoRankingCanvas = null, dojoRankingCtx = null;
  let rankingModalEl = null;
  let curRankTab = 'rating';

  function getRankingBoardTex() {
    if (dojoRankingTex) return dojoRankingTex;
    dojoRankingCanvas = document.createElement('canvas');
    dojoRankingCanvas.width = 1024;
    dojoRankingCanvas.height = 512;
    dojoRankingCtx = dojoRankingCanvas.getContext('2d');
    drawRankingCanvas(dojoRankingCtx, 1024, 512);
    dojoRankingTex = sRGB(new THREE.CanvasTexture(dojoRankingCanvas));
    if (R && R.capabilities && R.capabilities.getMaxAnisotropy) {
      dojoRankingTex.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
    }
    return dojoRankingTex;
  }

  function updateRankingBoardTex() {
    if (!dojoRankingCtx || !dojoRankingTex) return;
    drawRankingCanvas(dojoRankingCtx, 1024, 512);
    dojoRankingTex.needsUpdate = true;
  }

  function drawRankingCanvas(g, w, h) {
    const list = (window.onlineRankings && window.onlineRankings.length) ? window.onlineRankings : [
      { name: '天海 師範', rank: '名人', rating: 2450, wins: 168, streak: 12, isOnline: true },
      { name: '蒼竜', rank: '竜王', rating: 2390, wins: 142, streak: 8, isOnline: false },
      { name: '駒の翁', rank: '九段', rating: 2320, wins: 115, streak: 5, isOnline: false },
      { name: '香車斬りの疾風', rank: '八段', rating: 2210, wins: 96, streak: 4, isOnline: false },
      { name: '美濃囲いの守護神', rank: '七段', rating: 2120, wins: 84, streak: 3, isOnline: false },
      { name: '飛車角道', rank: '六段', rating: 2010, wins: 71, streak: 4, isOnline: false },
      { name: '詰将棋小町', rank: '五段', rating: 1930, wins: 62, streak: 6, isOnline: false },
      { name: '桂馬跳びの健太', rank: '四段', rating: 1840, wins: 53, streak: 2, isOnline: false },
      { name: '銀冠の旅人', rank: '三段', rating: 1750, wins: 46, streak: 2, isOnline: false },
      { name: '居飛車魂', rank: '二段', rating: 1660, wins: 39, streak: 1, isOnline: false },
    ];

    const r = seeded(71);
    g.fillStyle = '#3a2010';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = 'rgba(18,8,2,' + (.12 + r() * .18) + ')';
      g.beginPath();
      const x = r() * w;
      g.moveTo(x, 0);
      g.lineTo(x + r() * 20 - 10, h);
      g.stroke();
    }

    // 金縁フレーム
    g.strokeStyle = '#c9a24f';
    g.lineWidth = 10;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.strokeStyle = 'rgba(255,225,130,.4)';
    g.lineWidth = 2;
    g.strokeRect(14, 14, w - 28, h - 28);

    // タイトル欄
    const gr = g.createLinearGradient(0, 20, 0, 88);
    gr.addColorStop(0, '#5a1f18');
    gr.addColorStop(1, '#34100c');
    g.fillStyle = gr;
    g.fillRect(20, 20, w - 40, 68);
    g.strokeStyle = '#c9a24f';
    g.lineWidth = 4;
    g.strokeRect(20, 20, w - 40, 68);

    g.fillStyle = '#ffd98a';
    g.font = 'bold 36px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🏯  道 場 番 付 看 板  （全国オンライン順位）', w / 2, 54);

    // 木札 10枚 (5列×2行)
    const top10 = list.slice(0, 10);
    const cols = 5;
    const tagW = 184, tagH = 180;
    const startX = 36, startY = 104, gapX = 10, gapY = 16;

    top10.forEach((p, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (tagW + gapX);
      const y = startY + row * (tagH + gapY);

      // 影
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillRect(x + 5, y + 6, tagW, tagH);

      // 木札
      const isTop3 = idx < 3;
      g.fillStyle = isTop3 ? '#f7ecd0' : '#efe2c1';
      g.fillRect(x, y, tagW, tagH);

      // 木札枠
      g.fillStyle = 'rgba(160,120,60,.18)';
      g.fillRect(x, y, tagW, 8);
      g.fillRect(x, y + tagH - 6, tagW, 6);

      // 順位バッジ
      const badgeCol = idx === 0 ? '#b8860b' : idx === 1 ? '#7f8c8d' : idx === 2 ? '#a0522d' : '#4a3519';
      g.fillStyle = badgeCol;
      g.fillRect(x + 8, y + 8, tagW - 16, 26);
      g.fillStyle = '#fff';
      g.font = 'bold 15px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const rankBadge = idx === 0 ? '🥇 第1位' : idx === 1 ? '🥈 第2位' : idx === 2 ? '🥉 第3位' : ('第' + (idx + 1) + '位');
      g.fillText(rankBadge + ' [' + (p.rank || '初段') + ']', x + tagW / 2, y + 21);

      // 棋士名
      g.fillStyle = '#16100a';
      g.font = 'bold 22px serif';
      g.textAlign = 'center';
      g.fillText((p.name || '棋士').slice(0, 8), x + tagW / 2, y + 66);

      // レーティング
      g.fillStyle = '#8a2b20';
      g.font = 'bold 20px monospace';
      g.fillText('R ' + (p.rating || 1500), x + tagW / 2, y + 102);

      // 勝敗・連勝
      g.fillStyle = '#566274';
      g.font = '13px sans-serif';
      g.fillText((p.wins || 0) + '勝 ' + (p.streak ? ('(' + p.streak + '連勝🔥)') : ''), x + tagW / 2, y + 130);

      // オンライン状態
      if (p.isOnline) {
        g.fillStyle = '#1e7e34';
        g.beginPath();
        g.arc(x + tagW / 2 - 32, y + 158, 5, 0, 7);
        g.fill();
        g.fillStyle = '#1e7e34';
        g.font = 'bold 12px sans-serif';
        g.fillText('オンライン', x + tagW / 2 + 8, y + 158);
      } else {
        g.fillStyle = '#888';
        g.font = '12px sans-serif';
        g.fillText('離席中', x + tagW / 2, y + 158);
      }
    });
  }

  function createRankingModal() {
    if (rankingModalEl) return;
    rankingModalEl = document.createElement('div');
    rankingModalEl.id = 'dj3rkModal';
    rankingModalEl.hidden = true;
    rankingModalEl.innerHTML =
      '<div class="box">' +
        '<div class="hd">' +
          '<h2>🏆 道場オンライン番付看板 <span class="sub">全国棋士格付け・連勝記録</span></h2>' +
          '<button class="xbtn" id="rkClose" title="閉じる">✕</button>' +
        '</div>' +
        '<div class="mycard" id="rkMyCard"></div>' +
        '<div class="tabs">' +
          '<button class="tab act" data-tab="rating">🏆 総合レーティング番付</button>' +
          '<button class="tab" data-tab="streak">🔥 連勝・勝星番付</button>' +
          '<button class="tab" data-tab="dan">📜 段級位別番付</button>' +
        '</div>' +
        '<div class="body"><div class="list" id="rkList"></div></div>' +
        '<div class="ft">' +
          '<button id="rkRefresh" style="border:1px solid #c9a24f;background:#3a2010;color:#ffd98a;padding:8px 16px;border-radius:10px;cursor:pointer;font-weight:700">🔄 最新の番付を取得</button>' +
          '<button id="rkCloseBtn" class="p" style="padding:8px 20px;border-radius:10px;cursor:pointer;font-weight:700;background:#a8322d;border:1px solid #ffd98a;color:#fff">🏯 道場へ戻る</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(rankingModalEl);

    rankingModalEl.querySelector('#rkClose').onclick = closeRankingModal;
    rankingModalEl.querySelector('#rkCloseBtn').onclick = closeRankingModal;
    rankingModalEl.querySelector('#rkRefresh').onclick = () => {
      if (GS) GS.send({ type: 'get_ranking' });
      toast('最新の番付を照会中…');
    };
    rankingModalEl.querySelectorAll('.tab').forEach(b => {
      b.onclick = () => {
        rankingModalEl.querySelectorAll('.tab').forEach(t => t.classList.remove('act'));
        b.classList.add('act');
        curRankTab = b.dataset.tab;
        renderRankingModal();
      };
    });
  }

  function closeRankingModal() {
    if (rankingModalEl) rankingModalEl.hidden = true;
  }

  function openRankingModal() {
    if (GS) GS.send({ type: 'get_ranking' });
    createRankingModal();
    rankingModalEl.hidden = false;
    renderRankingModal();
  }
  window.openRankingModal = openRankingModal;

  function renderRankingModal() {
    if (!rankingModalEl) return;
    const list = (window.onlineRankings && window.onlineRankings.length) ? window.onlineRankings.slice() : [
      { token: 'npc_tenkai', name: '天海 師範', rank: '名人', rating: 2450, wins: 168, losses: 14, streak: 12, maxStreak: 21, title: '道場主・永世名人', isOnline: true, location: '大広間' },
      { token: 'npc_soryu', name: '蒼竜', rank: '竜王', rating: 2390, wins: 142, losses: 19, streak: 8, maxStreak: 16, title: '第34期 竜王', isOnline: false },
      { token: 'npc_komanookina', name: '駒の翁', rank: '九段', rating: 2320, wins: 115, losses: 25, streak: 5, maxStreak: 14, title: '名誉師範', isOnline: false },
      { token: 'npc_hayate', name: '香車斬りの疾風', rank: '八段', rating: 2210, wins: 96, losses: 28, streak: 4, maxStreak: 11, title: '急戦猛禽', isOnline: false },
      { token: 'npc_mino', name: '美濃囲いの守護神', rank: '七段', rating: 2120, wins: 84, losses: 31, streak: 3, maxStreak: 9, title: '鉄壁の要塞', isOnline: false },
      { token: 'npc_hishakaku', name: '飛車角道', rank: '六段', rating: 2010, wins: 71, losses: 33, streak: 4, maxStreak: 8, title: '新進気鋭', isOnline: false },
      { token: 'npc_komachi', name: '詰将棋小町', rank: '五段', rating: 1930, wins: 62, losses: 29, streak: 6, maxStreak: 10, title: '手筋の魔術師', isOnline: false },
      { token: 'npc_kenta', name: '桂馬跳びの健太', rank: '四段', rating: 1840, wins: 53, losses: 34, streak: 2, maxStreak: 7, title: '奇襲名人', isOnline: false },
      { token: 'npc_tabibito', name: '銀冠の旅人', rank: '三段', rating: 1750, wins: 46, losses: 36, streak: 2, maxStreak: 6, title: '振り飛車党', isOnline: false },
      { token: 'npc_ibisha', name: '居飛車魂', rank: '二段', rating: 1660, wins: 39, losses: 38, streak: 1, maxStreak: 5, title: '矢倉の極み', isOnline: false },
      { token: 'npc_reiwa', name: '令和の若武者', rank: '初段', rating: 1550, wins: 30, losses: 25, streak: 3, maxStreak: 5, title: '期待の新星', isOnline: false },
    ];

    if (curRankTab === 'streak') {
      list.sort((a, b) => (b.streak || 0) - (a.streak || 0) || (b.wins || 0) - (a.wins || 0));
    } else if (curRankTab === 'dan') {
      const danOrder = { '名人': 100, '竜王': 99, '十段': 95, '九段': 90, '八段': 80, '七段': 70, '六段': 60, '五段': 50, '四段': 40, '三段': 30, '二段': 20, '初段': 10 };
      list.sort((a, b) => (danOrder[b.rank] || 0) - (danOrder[a.rank] || 0) || (b.rating || 0) - (a.rating || 0));
    } else {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.wins || 0) - (a.wins || 0));
    }

    const myTok = tokenOf();
    const myIdx = list.findIndex(p => p.token === myTok || (AV && p.name === AV.n));
    const me = myIdx >= 0 ? list[myIdx] : null;
    const myName = (AV && AV.n) || 'あなた';
    const myRk = rankText() || '初段';
    const myCard = rankingModalEl.querySelector('#rkMyCard');
    const myRate = me ? me.rating : 1500;
    const myWins = me ? me.wins : 0;
    const myLosses = me ? me.losses : 0;
    const myStreak = me ? me.streak : 0;
    const myTot = myWins + myLosses;
    const myWinRate = myTot > 0 ? ((myWins / myTot) * 100).toFixed(1) : '—';

    myCard.innerHTML =
      '<div>' +
        '<span>👤 あなたの番付：<b>' + esc(myName) + '</b> <span style="color:#ffd98a;border:1px solid rgba(201,162,79,.6);padding:2px 8px;border-radius:12px;font-size:11px">[' + esc(myRk) + ']</span></span>' +
        '<span style="margin-left:12px;color:#c9a24f">順位：<b>' + (myIdx >= 0 ? ('第' + (myIdx + 1) + '位') : '番付外（対局で掲載）') + '</b></span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
        '<span>R <b style="color:#ffd98a;font-family:monospace;font-size:16px">' + myRate + '</b></span>' +
        '<span>' + myWins + '勝 ' + myLosses + '敗 (' + myWinRate + '%)</span>' +
        '<span style="color:#ff6b6b;font-weight:700">' + (myStreak > 0 ? (myStreak + '連勝中 🔥') : '連勝なし') + '</span>' +
      '</div>';

    const rkList = rankingModalEl.querySelector('#rkList');
    rkList.innerHTML = list.map((p, idx) => {
      const isMe = (p.token && p.token === myTok) || (AV && p.name === AV.n);
      const isG1 = idx === 0, isG2 = idx === 1, isG3 = idx === 2;
      const rkCls = isG1 ? 'rk g1' : isG2 ? 'rk g2' : isG3 ? 'rk g3' : 'rk';
      const rkText = isG1 ? '🥇' : isG2 ? '🥈' : isG3 ? '🥉' : String(idx + 1);
      const tot = (p.wins || 0) + (p.losses || 0);
      const wr = tot > 0 ? (((p.wins || 0) / tot) * 100).toFixed(1) + '%' : '—';
      const onHtml = p.isOnline
        ? '<span class="onbadge">🟢 オンライン' + (p.location ? ('（' + esc(p.location) + '）') : '') + '</span>'
        : '<span class="offbadge">⚪ 離席中</span>';

      return '<div class="item' + (isMe ? ' me' : '') + '">' +
        '<div class="' + rkCls + '">' + rkText + '</div>' +
        '<div class="info">' +
          '<div class="n">' +
            esc(p.name || '棋士') +
            (isMe ? ' <b style="color:#8fb0f0;font-size:12px">(あなた)</b>' : '') +
            '<span style="font-size:11px;padding:2px 8px;border-radius:10px;background:rgba(201,162,79,.25);color:#ffd98a;border:1px solid rgba(201,162,79,.4)">[' + esc(p.rank || '初段') + ']</span>' +
            onHtml +
          '</div>' +
          '<div class="t">' + esc(p.title || '道場門下生') + (p.maxStreak ? (' · 最高' + p.maxStreak + '連勝') : '') + '</div>' +
        '</div>' +
        '<div class="stats">' +
          '<div class="rate">R ' + (p.rating || 1500) + '</div>' +
          '<div class="wl">' + (p.wins || 0) + '勝 ' + (p.losses || 0) + '敗 (' + wr + ')</div>' +
          ((p.streak && p.streak > 0) ? ('<div class="streak">' + p.streak + '連勝中 🔥</div>') : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  const clockTex = () => cvTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6b4a2a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#f3ead2'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill();
    g.strokeStyle = '#2a1b0c'; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, l = i % 5 ? 6 : 16; g.lineWidth = i % 5 ? 1.5 : 4; g.beginPath(); g.moveTo(128 + Math.sin(a) * (108 - l), 128 - Math.cos(a) * (108 - l)); g.lineTo(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108); g.stroke(); }
    g.fillStyle = '#2a1b0c'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['十二', 0], ['三', 90], ['六', 180], ['九', 270]].forEach(t => { const a = t[1] / 180 * Math.PI; g.fillText(t[0], 128 + Math.sin(a) * 74, 128 - Math.cos(a) * 74); });
  });
  const booksTex = () => cvTex(1024, 512, (g, w, h) => {
    const r = seeded(81); g.fillStyle = '#2c1a0c'; g.fillRect(0, 0, w, h);
    const pal = ['#8a2b2b', '#2b4f7a', '#2f6b4a', '#c9a24f', '#5a3a6b', '#d8cfae', '#7a4a1f', '#3b3b46', '#a8603a', '#46787a'], rows = 4, rh = h / rows;
    for (let rI = 0; rI < rows; rI++) {
      let x = 10; const by = (rI + 1) * rh - 10;
      while (x < w - 30) {
        if (r() < .06) { g.fillStyle = '#d9c9a0'; g.beginPath(); g.ellipse(x + 20, by - 18, 16, 18, 0, 0, 7); g.fill(); g.fillStyle = '#7a1f1f'; g.fillRect(x + 8, by - 36, 24, 6); x += 46; continue; }
        const bw = 18 + r() * 24 | 0, bh = rh * (.62 + r() * .3), c = pal[r() * pal.length | 0]; g.save(); g.translate(x, by); if (r() < .04) { g.rotate(-.18); }
        g.fillStyle = c; g.fillRect(0, -bh, bw, bh); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(bw - 4, -bh, 4, bh); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, -bh, 3, bh);
        g.fillStyle = 'rgba(240,220,150,.8)'; g.fillRect(3, -bh + 10, bw - 8, 3); g.fillRect(3, -bh + 18, bw - 8, 2); g.fillStyle = 'rgba(245,240,225,.85)'; g.fillRect(5, -bh * .55, bw - 12, bh * .22); g.restore(); x += bw + 1;
      }
      g.fillStyle = '#5a3a1c'; g.fillRect(0, (rI + 1) * rh - 8, w, 8); g.fillStyle = 'rgba(255,220,160,.25)'; g.fillRect(0, (rI + 1) * rh - 8, w, 2);
    }
    g.fillStyle = '#4a2c16'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  });
  const stoneTex = () => cvTex(512, 512, (g, w, h) => {
    const r = seeded(91); g.fillStyle = '#4a4038'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 44) for (let x = -((y / 44 | 0) % 2) * 60; x < w; x += 120) { const c = 100 + r() * 50 | 0; g.fillStyle = 'rgb(' + (c + 18) + ',' + (c - 8) + ',' + (c - 22) + ')'; g.fillRect(x + 3, y + 3, 114, 38); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 3, y + 33, 114, 8); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 3, y + 3, 114, 3); for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 6 + r() * 100, y + 6 + r() * 30, 2 + r() * 4, 1 + r() * 2); } }
  });
  const glowTex = () => cvTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const beamTex = () => cvTex(64, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,240,200,.55)'); v.addColorStop(.6, 'rgba(255,236,190,.2)'); v.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; const hz = g.createLinearGradient(0, 0, w, 0); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(.3, 'rgba(0,0,0,1)'); hz.addColorStop(.7, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hz; g.fillRect(0, 0, w, h);
  });
  /* 将棋盤（高解像度・木目・星・影つきの駒） */
  function boardTex() {
    return cvTex(1024, 1024, (g, W, H) => {
      const k = W / 300, r = seeded(101);
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#e8bd6c'); gr.addColorStop(1, '#d9a85b'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 120; i++) { g.strokeStyle = 'rgba(' + (r() < .5 ? '120,75,25' : '255,235,170') + ',' + (.06 + r() * .12) + ')'; g.lineWidth = .6 + r() * 1.6; g.beginPath(); const y = r() * H; g.moveTo(0, y); g.bezierCurveTo(W * .3, y + (r() - .5) * 14, W * .7, y + (r() - .5) * 14, W, y + (r() - .5) * 10); g.stroke(); }
      const x0 = 33 * k, y0 = 33 * k, c = 26 * k; g.strokeStyle = '#2a1b0c'; g.lineWidth = 1.5 * k * .55;
      for (let i = 0; i <= 9; i++) { g.beginPath(); g.moveTo(x0 + i * c, y0); g.lineTo(x0 + i * c, y0 + 9 * c); g.stroke(); g.beginPath(); g.moveTo(x0, y0 + i * c); g.lineTo(x0 + 9 * c, y0 + i * c); g.stroke(); }
      g.lineWidth = 3 * k * .6; g.strokeRect(x0, y0, 9 * c, 9 * c);
      g.fillStyle = '#2a1b0c'; [3, 6].forEach(a => [3, 6].forEach(b => { g.beginPath(); g.arc(x0 + a * c, y0 + b * c, 2.2 * k * .6, 0, 7); g.fill(); }));
      const piece = (col, row, ch, gote) => {
        const cx = x0 + col * c + c / 2, cy = y0 + row * c + c / 2; g.save(); g.translate(cx, cy); if (gote) g.rotate(Math.PI);
        const s = k * .9; g.fillStyle = 'rgba(40,20,5,.38)'; g.beginPath(); g.moveTo(1.5 * s, -10 * s); g.lineTo(9.5 * s, -6 * s); g.lineTo(11.5 * s, 12 * s); g.lineTo(-8.5 * s, 12 * s); g.lineTo(-6.5 * s, -6 * s); g.closePath(); g.fill();
        const pg = g.createLinearGradient(-10 * s, -11 * s, 10 * s, 11 * s); pg.addColorStop(0, '#f8dd9c'); pg.addColorStop(1, '#e0b863'); g.fillStyle = pg; g.strokeStyle = '#6b4a1f'; g.lineWidth = .9 * s * .8;
        g.beginPath(); g.moveTo(0, -11 * s); g.lineTo(8 * s, -7 * s); g.lineTo(10 * s, 11 * s); g.lineTo(-10 * s, 11 * s); g.lineTo(-8 * s, -7 * s); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(-8 * s, -6 * s); g.lineTo(0, -10 * s); g.stroke();
        g.fillStyle = '#1a1208'; g.font = 'bold ' + 14 * s + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 0, 2 * s); g.restore();
      };
      '香桂銀金玉金銀桂香'.split('').forEach((ch, i) => { piece(i, 8, ch, false); piece(i, 0, i === 4 ? '王' : ch, true); piece(i, 6, '歩', false); piece(i, 2, '歩', true); });
      piece(1, 7, '角', false); piece(7, 7, '飛', false); piece(1, 1, '飛', true); piece(7, 1, '角', true);
    });
  }
  let BT = null;

  /* ---------- 本物らしい盤・駒・駒台・座布団（3D）----------
     盤：榧の柾目と漆の盤線、厚みのある胴、くちなしの脚
     駒：柘植の五角形を面取りして押し出し、上面に彫り文字。40枚を1つの形状にまとめて軽く描く
     座布団：ふっくら膨らんだ綿入り、駒台：脚つきの小さな盆、足元には接地の影 */
  let REAL = null;
  function realParts() {
    if (REAL) return REAL;
    const T = THREE;
    const woodPaint = (g, W, H, o) => {
      const r = seeded(o.seed), gr = g.createLinearGradient(0, 0, W, H); o.base.forEach((c, i) => gr.addColorStop(i / (o.base.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < o.bands; i++) { const x = r() * W, w = W * (.01 + r() * .05), b = g.createLinearGradient(x - w, 0, x + w, 0), a = .05 + r() * .1; b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(.5, r() < .4 ? 'rgba(' + o.light + ',' + a + ')' : 'rgba(' + o.dark + ',' + a + ')'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(x - w, 0, w * 2, H); }
      for (let i = 0; i < o.lines; i++) { const x0 = r() * W, a = .03 + r() * .13, amp = .4 + r() * 2, f = .004 + r() * .01, ph = r() * 6.28, dk = r() < .78; g.strokeStyle = dk ? 'rgba(' + o.dark + ',' + a + ')' : 'rgba(' + o.light + ',' + a * 1.3 + ')'; g.lineWidth = .4 + r() * (dk ? 1.3 : .9); g.beginPath(); for (let y = 0; y <= H; y += 16) { const x = x0 + Math.sin(y * f + ph) * amp; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      for (let i = 0; i < o.pores; i++) { g.fillStyle = 'rgba(' + o.dark + ',' + (.08 + r() * .18) + ')'; g.fillRect(r() * W, r() * H, .8 + r() * .8, 2 + r() * 5); }
    };
    const KAYA = { seed: 7, base: ['#f3c97c', '#e8b867', '#dca756', '#e4b261'], light: '255,238,190', dark: '150,92,28', bands: 40, lines: 760, pores: 1800 };
    /* 盤面：榧＋漆の盤線＋星 */
    const topMap = cvTex(1024, 1126, (g, W, H) => {
      woodPaint(g, W, H, KAYA);
      const x0 = W * .06, x1 = W * .94, y0 = H * .0727, y1 = H * .9273, cw = (x1 - x0) / 9, ch = (y1 - y0) / 9;
      g.strokeStyle = 'rgba(22,12,4,.88)'; g.lineCap = 'round';
      for (let i = 0; i <= 9; i++) { g.lineWidth = i === 0 || i === 9 ? 6 : 2.6; g.beginPath(); g.moveTo(x0 + i * cw, y0); g.lineTo(x0 + i * cw, y1); g.stroke(); g.beginPath(); g.moveTo(x0, y0 + i * ch); g.lineTo(x1, y0 + i * ch); g.stroke(); }
      g.fillStyle = 'rgba(22,12,4,.92)'; [[3, 3], [6, 3], [3, 6], [6, 6]].forEach(q => { g.beginPath(); g.arc(x0 + q[0] * cw, y0 + q[1] * ch, 7, 0, 7); g.fill(); });
      const sh = g.createRadialGradient(W * .3, H * .25, 0, W * .3, H * .25, W * .8); sh.addColorStop(0, 'rgba(255,250,225,.18)'); sh.addColorStop(1, 'rgba(255,250,225,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
    });
    const sideMap = cvTex(512, 128, (g, W, H) => { woodPaint(g, W, H, { seed: 19, base: ['#d29a4e', '#bf8640', '#a8722f'], light: '255,225,170', dark: '110,62,18', bands: 20, lines: 260, pores: 300 }); const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(255,240,200,.25)'); v.addColorStop(.12, 'rgba(0,0,0,0)'); v.addColorStop(.85, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,20,5,.35)'); g.fillStyle = v; g.fillRect(0, 0, W, H); });
    const topM = new T.MeshStandardMaterial({ map: topMap, roughness: .32, metalness: 0 }), sideM = new T.MeshStandardMaterial({ map: sideMap, roughness: .4, metalness: 0 });
    const bodyGeo = new T.BoxGeometry(.5, .11, .55);
    /* くちなしの脚（旋盤で挽いた形） */
    const lp = []; for (let i = 0; i <= 14; i++) { const u = i / 14, rr = u < .12 ? .018 : u > .9 ? .02 + (1 - u) * .05 : .02 + Math.sin((u - .12) / .78 * Math.PI) * .027; lp.push(new T.Vector2(rr, u * .07)); }
    const legGeo = new T.LatheGeometry(lp, 18), legM = new T.MeshStandardMaterial({ map: sideMap, roughness: .38, metalness: 0 });
    /* 駒の地図（柘植の木地に彫り文字） */
    const CH = ['歩', '香', '桂', '銀', '金', '角', '飛', '王', '玉', ''];
    const atlas = cvTex(1280, 640, (g, W, H) => {
      const cw = W / 5, ch = H / 2;
      CH.forEach((c, i) => {
        const x = (i % 5) * cw, y = (i / 5 | 0) * ch; g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        g.translate(x, y); woodPaint(g, cw, ch, { seed: 31 + i, base: ['#fae3a6', '#f1d18a', '#e6c274'], light: '255,248,220', dark: '170,118,40', bands: 10, lines: 120, pores: 90 });
        const hi = g.createRadialGradient(cw * .3, ch * .2, 0, cw * .3, ch * .2, cw); hi.addColorStop(0, 'rgba(255,255,240,.35)'); hi.addColorStop(1, 'rgba(255,255,240,0)'); g.fillStyle = hi; g.fillRect(0, 0, cw, ch);
        if (c) {
          g.translate(cw / 2, ch * .58); g.scale(1, 1.12); g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = '700 ' + (cw * .6 | 0) + 'px "HGS行書体","HG行書体","Yuji Syuku","Hiragino Mincho ProN","Yu Mincho",serif';
          g.fillStyle = 'rgba(255,244,214,.85)'; g.fillText(c, 0, 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(c, 0, -1.5);
          const ink = g.createLinearGradient(0, -cw * .3, 0, cw * .3); ink.addColorStop(0, '#3c2814'); ink.addColorStop(1, '#070302'); g.fillStyle = ink; g.fillText(c, 0, 0);
        }
        g.restore();
      });
    });
    const pieceM = new T.MeshStandardMaterial({ map: atlas, roughness: .42, metalness: 0 });
    const SZ = { 1: [.034, .039], 2: [.035, .04], 3: [.036, .041], 4: [.037, .042], 5: [.037, .042], 6: [.039, .044], 7: [.039, .044], 8: [.041, .046], 9: [.041, .046] };
    const pgeo = {};
    const pieceGeo = k => {
      if (pgeo[k]) return pgeo[k];
      const w = SZ[k][0], L = SZ[k][1], th = .0105, s = new T.Shape();
      s.moveTo(0, L / 2); s.lineTo(w * .41, L * .29); s.lineTo(w * .5, -L / 2); s.lineTo(-w * .5, -L / 2); s.lineTo(-w * .41, L * .29); s.closePath();
      let geo = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: th * .2, bevelSize: w * .045, bevelSegments: 2, curveSegments: 1 });
      if (geo.index) geo = geo.toNonIndexed();
      const p = geo.attributes.position, uv = geo.attributes.uv, ci = k - 1, col = ci % 5, row = ci / 5 | 0;
      for (let i = 0; i < p.count; i++) { const u = Math.min(.999, Math.max(.001, p.getX(i) / (w * 1.12) + .5)), v = Math.min(.999, Math.max(.001, p.getY(i) / (L * 1.12) + .5)); uv.setXY(i, (col + u) / 5, 1 - (row + 1 - v) / 2); }
      geo.rotateX(-Math.PI / 2); geo.translate(0, th * .2, 0); geo.computeVertexNormals();
      return (pgeo[k] = geo);
    };
    /* 初形の40枚を1つに */
    const list = [], m4 = new T.Matrix4(), q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S1 = new T.Vector3(1, 1, 1), rs = seeded(222);
    const cw = .44 / 9, cd = .47 / 9, cx = c => -.22 + (c + .5) * cw, cz = rr => -.235 + (rr + .5) * cd;
    const put = (k, c, rr, gote) => { E.set(0, (gote ? Math.PI : 0) + (rs() - .5) * .07, 0); q.setFromEuler(E); V.set(cx(c) + (rs() - .5) * .003, .11 + .07, cz(rr) + (rs() - .5) * .003); m4.compose(V, q, S1); list.push({ g: pieceGeo(k), m: m4.clone() }); };
    const back = [2, 3, 4, 5, 0, 5, 4, 3, 2];
    back.forEach((k, c) => { put(k || 8, c, 8, false); put(k || 9, c, 0, true); });
    for (let c = 0; c < 9; c++) { put(1, c, 6, false); put(1, c, 2, true); }
    put(6, 1, 7, false); put(7, 7, 7, false); put(7, 1, 1, true); put(6, 7, 1, true);
    let n = 0; list.forEach(o => { n += o.g.attributes.position.count; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let off = 0;
    list.forEach(o => { const gg = o.g.clone(); gg.applyMatrix4(o.m); P.set(gg.attributes.position.array, off * 3); N.set(gg.attributes.normal.array, off * 3); U.set(gg.attributes.uv.array, off * 2); off += gg.attributes.position.count; gg.dispose(); });
    const setGeo = new T.BufferGeometry(); setGeo.setAttribute('position', new T.BufferAttribute(P, 3)); setGeo.setAttribute('normal', new T.BufferAttribute(N, 3)); setGeo.setAttribute('uv', new T.BufferAttribute(U, 2)); setGeo.computeBoundingSphere();
    /* ふっくらした座布団 */
    const zg = new T.BoxGeometry(.64, .1, .64, 10, 2, 10), zp = zg.attributes.position;
    for (let i = 0; i < zp.count; i++) { const x = zp.getX(i), y = zp.getY(i), z = zp.getZ(i), ex = Math.abs(x) / .32, ez = Math.abs(z) / .32, puff = Math.cos(Math.min(1, ex) * Math.PI / 2) * Math.cos(Math.min(1, ez) * Math.PI / 2); const k = .55 + .45 * Math.sqrt(Math.max(0, puff)); zp.setY(i, y * k + (y > 0 ? .012 * puff : 0)); const pinch = 1 - .05 * Math.max(0, Math.abs(y) / .05) * (1 - puff); zp.setX(i, x * (1 - .04 * Math.pow(ez, 6)) * (y === 0 ? 1.01 : pinch)); zp.setZ(i, z * (1 - .04 * Math.pow(ex, 6)) * (y === 0 ? 1.01 : pinch)); }
    zg.computeVertexNormals();
    const fabric = (c1, c2) => cvTex(256, 256, (g, W, H) => { g.fillStyle = c1; g.fillRect(0, 0, W, H); const r = seeded(9); for (let y = 0; y < H; y += 2) { g.fillStyle = 'rgba(255,255,255,' + (.03 + r() * .04) + ')'; g.fillRect(0, y, W, 1); } for (let x = 0; x < W; x += 2) { g.fillStyle = 'rgba(0,0,0,' + (.04 + r() * .04) + ')'; g.fillRect(x, 0, 1, H); } g.strokeStyle = c2; g.globalAlpha = .35; g.lineWidth = 1.2; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(r() * W, r() * H, 6 + r() * 10, 0, Math.PI); g.stroke(); } g.globalAlpha = 1; });
    /* 接地の影（やわらかい暗がり） */
    const aoMap = cvTex(128, 128, (g, W, H) => { const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
    const aoM = new T.MeshBasicMaterial({ map: aoMap, transparent: true, depthWrite: false, color: 0x000000, toneMapped: false }); aoM.userData.lin = 1; aoM.color.set(0xffffff);
    const aoGeo = new T.PlaneGeometry(1, 1); aoGeo.rotateX(-Math.PI / 2);
    REAL = { topM, sideM, bodyGeo, legGeo, legM, setGeo, pieceM, zg, fabric, aoM, aoGeo };
    return REAL;
  }
  function realBoard(T, bg, isX, M) {
    const R2 = realParts(), add = (geo, mat, x, y, z, cast, rcv) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (cast) m.castShadow = true; if (rcv) m.receiveShadow = true; bg.add(m); return m; };
    const ao = (w, d, x, z, op) => { const m = new T.Mesh(R2.aoGeo, op == null ? R2.aoM : R2.aoM.clone()); m.scale.set(w, 1, d); m.position.set(x, .004, z); m.renderOrder = 1; if (op != null) m.material.opacity = op; bg.add(m); return m; };
    ao(.95, 1.0, 0, 0);
    add(R2.bodyGeo, [R2.sideM, R2.sideM, R2.topM, R2.sideM, R2.sideM, R2.sideM], 0, .07 + .055, 0, true, true);
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => add(R2.legGeo, R2.legM, sx * .19, 0, sz * .2, true)));
    const pcs = add(R2.setGeo, R2.pieceM, 0, 0, 0, true, true); pcs.userData.pieces = 1;
    const cush = R2.fabric(isX ? '#1f5a3a' : '#7a1f2b', isX ? '#d9b24a' : '#f0c8a0'), zm = new T.MeshStandardMaterial({ map: cush, roughness: 1 });
    const out = { zabuton: [] };
    [0, 1].forEach(s => {
      const zz = s ? -.85 : .85, cs = s ? -1 : 1;
      ao(.95, .95, 0, zz, .8);
      const zb = add(R2.zg, zm, 0, .05, zz, true, true); out.zabuton.push(zb);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => { const t = new T.Mesh(new T.SphereGeometry(.024, 10, 8), M(0xd9b24a, { roughness: .6 })); t.position.set(q[0] * .31, .05, zz + q[1] * .31); t.scale.set(1, .7, 1); bg.add(t); const ts = new T.Mesh(new T.ConeGeometry(.018, .05, 8), M(0xd9b24a, { roughness: .8 })); ts.position.set(q[0] * .335, .04, zz + q[1] * .335); ts.rotation.z = -q[0] * .9; bg.add(ts); });
      const tuft = new T.Mesh(new T.SphereGeometry(.022, 10, 8), M(0xd9b24a, { roughness: .6 })); tuft.position.set(0, .118, zz); tuft.scale.set(1, .5, 1); bg.add(tuft);
      /* 駒台：脚つきの盆 */
      const kx = cs * .46, kz = cs * .3; ao(.36, .3, kx, kz, .7);
      add(new T.BoxGeometry(.21, .018, .16), [R2.sideM, R2.sideM, R2.sideM, R2.sideM, R2.sideM, R2.sideM], kx, .085, kz, true, true);
      add(new T.BoxGeometry(.18, .006, .13), M(0x9a6630, { roughness: .45 }), kx, .095, kz, false, true);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(qq => add(new T.CylinderGeometry(.008, .011, .076, 10), R2.legM, kx + qq[0] * .085, .038, kz + qq[1] * .06, true));
    });
    return out;
  }

  /* ---------- 部屋を作る ---------- */
  function ensureRoom(id) {
    if (RM[id]) return RM[id];
    const T = THREE, def = ROOMS[id], g = new T.Group(); g.visible = false; sc.add(g);
    const fx = new T.Group(); g.add(fx);
    const M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .85, metalness: 0 }, o || {}));
    const B = (w, h, d, mat, x, y, z, par, cast) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (cast) m.castShadow = true; (par || g).add(m); return m; };
    const PL = (w, h, mat, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); return m; };
    const SP = (geom, mat, x, y, z, par, cast) => { const m = new T.Mesh(geom, mat); m.position.set(x, y, z); if (cast) m.castShadow = true; (par || g).add(m); return m; };
    const r = RM[id] = { def, group: g, fx, boards: [], doors: [], stations: [], anim: [], bulbs: [], solids: [] };
    const X3 = window.XM3D, season = (() => { const n = new Date(), m = n.getMonth(), dd = n.getDate(); return m === 10 || (m === 11 && dd <= 26) || document.body.classList.contains('xm'); })();
    const dark = M(0x3a2414, { roughness: .6 }), isX = id === 'xmas', polished = M(0x2a1a0e, { roughness: .35, metalness: .05 });
    const doorZ = side => { const d = def.doors.find(x => Math.sign(x.x) === side); return d ? d.z : null; };
    const glowT = glowTex();
    const glow = (x, y, z, s, col, op) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: glowT, color: col, transparent: true, opacity: op == null ? .6 : op, blending: T.AdditiveBlending, depthWrite: false })); sp.position.set(x, y, z); sp.scale.set(s, s, 1); fx.add(sp); return sp; };

    /* 床 */
    const rcv = m => { m.receiveShadow = true; return m; };
    if (id === 'hall') {
      const edge = M(0x222c1d), tat = new T.Mesh(new T.BoxGeometry(24, .06, 12), [edge, edge, M(0xffffff, { map: tatamiTex(24 / 3.6, 12 / 1.8), bumpMap: tatamiBump(24 / 3.6, 12 / 1.8), bumpScale: .6, roughness: 1 }), edge, edge, edge]); tat.position.set(0, .03, -3); g.add(rcv(tat));
      const wf = new T.Mesh(new T.PlaneGeometry(24, 6), M(0xffffff, { map: woodTex(12, 3), bumpMap: woodBump(12, 3), bumpScale: .5, roughness: .55 })); wf.rotation.x = -Math.PI / 2; wf.position.set(0, 0, 6); g.add(rcv(wf));
      B(24, .08, .16, polished, 0, .035, 3.0);
    } else if (id === 'study') {
      const edge = M(0x222c1d), tat = new T.Mesh(new T.BoxGeometry(24, .06, 18), [edge, edge, M(0xffffff, { map: tatamiTex(24 / 3.6, 18 / 1.8), bumpMap: tatamiBump(24 / 3.6, 18 / 1.8), bumpScale: .6, roughness: 1 }), edge, edge, edge]); tat.position.set(0, .03, 0); g.add(rcv(tat));
    } else {
      const wf = new T.Mesh(new T.PlaneGeometry(24, 18), M(0xffffff, { map: woodTex(12, 9, true), bumpMap: woodBump(12, 9), bumpScale: .5, roughness: .5 })); wf.rotation.x = -Math.PI / 2; g.add(rcv(wf));
      const rug = M(0xffffff, { roughness: 1, map: cvTex(256, 1024, (c, w, h) => { const rr = seeded(5); c.fillStyle = '#a01c2a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { c.fillStyle = 'rgba(' + (rr() < .5 ? '255,200,200' : '60,0,10') + ',' + (.05 + rr() * .1) + ')'; c.fillRect(rr() * w, rr() * h, 2, 3 + rr() * 5); } c.strokeStyle = '#d9b24a'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24); c.lineWidth = 3; c.strokeRect(30, 30, w - 60, h - 60); c.fillStyle = '#d9b24a'; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(w / 2, 90 + i * 70); c.lineTo(w / 2 + 14, 118 + i * 70); c.lineTo(w / 2, 146 + i * 70); c.lineTo(w / 2 - 14, 118 + i * 70); c.fill(); } }) });
      B(6, .02, 15, rug, 0, .012, .5); B(6.3, .01, 15.3, M(0x6b0f1a), 0, .008, .5);
    }

    /* 壁・柱・梁・天井（漆喰の質感、腰板、鴨居・長押、窓枠） */
    const plasterMat = c => M(c, { map: plasterTex(8, 1.4), bumpMap: plasterTex(8, 1.4, true), bumpScale: .35, roughness: 1 });
    const plaster = plasterMat(isX ? 0x2f6a46 : 0xeadfc6), wain = M(isX ? 0x7a1f2b : 0x4a2f18, { roughness: .5 });
    B(24, 4.2, .2, plaster, 0, 2.1, -9.1); B(24, .9, .22, wain, 0, .45, -9.0);
    B(.2, 4.2, 18, plaster, -12.1, 2.1, 0); B(.2, 4.2, 18, plaster, 12.1, 2.1, 0); B(24, 4.2, .2, plaster, 0, 2.1, 9.1);
    B(.22, .9, 18, wain, -12.0, .45, 0); B(.22, .9, 18, wain, 12.0, .45, 0); B(24, .9, .22, wain, 0, .45, 9.0);
    B(24, .12, .26, dark, 0, .93, -9.0); B(.26, .12, 18, dark, -12.0, .93, 0); B(.26, .12, 18, dark, 12.0, .93, 0); B(24, .12, .26, dark, 0, .93, 9.0);
    B(24, .16, .3, dark, 0, 3.55, -9.0); B(.3, .16, 18, dark, -12.0, 3.55, 0); B(.3, .16, 18, dark, 12.0, 3.55, 0); B(24, .16, .3, dark, 0, 3.55, 9.0);
    const win = isX ? new T.MeshBasicMaterial({ map: nightTex() }) : new T.MeshBasicMaterial({ map: shojiTex(), color: 0xfff0cc });
    const frame = (cx, cy, cz, w, h, alongX) => {
      const t = .12, d = .13;
      if (alongX) { B(w + .3, t, d, dark, cx, cy + h / 2 + t / 2, cz); B(w + .3, t, d + .08, dark, cx, cy - h / 2 - t / 2, cz); B(t, h, d, dark, cx - w / 2 - t / 2, cy, cz); B(t, h, d, dark, cx + w / 2 + t / 2, cy, cz); if (isX) B(w + .3, .07, d + .12, M(0xf4f8ff, { roughness: 1 }), cx, cy - h / 2 - t - .02, cz); }
      else { B(d, t, w + .3, dark, cx, cy + h / 2 + t / 2, cz); B(d + .08, t, w + .3, dark, cx, cy - h / 2 - t / 2, cz); B(d, h, t, dark, cx, cy, cz - w / 2 - t / 2); B(d, h, t, dark, cx, cy, cz + w / 2 + t / 2); if (isX) B(d + .12, .07, w + .3, M(0xf4f8ff, { roughness: 1 }), cx, cy - h / 2 - t - .02, cz); }
    };
    const beamMat = new T.MeshBasicMaterial({ map: beamTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, opacity: isX ? .45 : .85 });
    const beamAt = (wx, wz, dirx) => {
      const bg = new T.Group(); bg.position.set(wx - dirx * 2.4, 1.15, wz); bg.rotation.z = -dirx * 1.17; fx.add(bg);
      [0, 1].forEach(i => { const b = new T.Mesh(new T.PlaneGeometry(1.5, 5.8), beamMat); b.rotation.y = i * Math.PI / 2; bg.add(b); });
    };
    [-10, -6, 6, 10].forEach(x => { PL(3, 2.2, win, x, 2.2, -8.97, 0); frame(x, 2.2, -8.95, 3, 2.2, true); });
    for (let k = -2; k <= 2; k++) {
      const z = k * 3.4, hasDoorR = doorZ(1) !== null && Math.abs(z - doorZ(1)) <= 2.2, fire = isX && k === 0;
      if (!hasDoorR && !fire) { PL(3.2, 2.2, win, 11.97, 2.2, z, -Math.PI / 2); frame(11.95, 2.2, z, 3.2, 2.2, false); beamAt(11.9, z, 1); }
    }
    const fus = M(0xffffff, { map: fusumaTex(isX), roughness: .9 });
    for (let k = -2; k <= 2; k++) { const z = k * 3.5; if (doorZ(-1) === null || Math.abs(z - doorZ(-1)) > 2.2) { PL(3.4, 2.6, fus, -11.97, 1.5, z, Math.PI / 2); B(.12, .1, 3.5, dark, -11.93, .2, z); B(.12, .1, 3.5, dark, -11.93, 2.85, z); } }
    [-11.8, 11.8].forEach(x => [-8.8, -3, 3, 8.8].forEach(z => B(.4, 4.2, .4, dark, x, 2.1, z)));
    [-11.8, 11.8].forEach(x => [-8.8, 8.8].forEach(z => { [-1.5, 1.5].forEach(zz => B(.4, 4.2, .4, dark, x, 2.1, z)); }));
    const ceilM = M(isX ? 0xe8dcc2 : 0x7a5638, { map: woodTex(12, 9, true), roughness: .8 });
    const ceil = new T.Mesh(new T.PlaneGeometry(24, 18), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.2; g.add(ceil);
    for (let x = -9; x <= 9; x += 3) B(.3, .35, 18, dark, x, 4.0, 0);
    [-6, 0, 6].forEach(z => B(24, .3, .3, dark, 0, 3.8, z));
    for (let x = -10.5; x <= 10.5; x += 1.5) B(.07, .14, 18, dark, x, 4.1, 0);

    /* 提灯（紙のふくらみ・骨・光のにじみ・ゆらぎ） */
    const lant = [[-7, -1], [7, -1], [-7, 5], [7, 5], [0, -6.5]];
    const lpts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; lpts.push(new T.Vector2(.1 + Math.sin(u * Math.PI) * .2 + .04, (u - .5) * .6)); }
    const lantG = new T.LatheGeometry(lpts, 16);
    lant.forEach((p, i) => {
      const col = isX ? (i % 2 ? 0xff6a5a : 0x7aff9a) : 0xffc77a;
      const L = new T.Mesh(lantG, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })); L.position.set(p[0], 3.2, p[1]); g.add(L);
      [-.22, -.11, 0, .11, .22].forEach(dy => { const u = (dy / .6) + .5, rd = .1 + Math.sin(u * Math.PI) * .2 + .04; const rg = new T.Mesh(new T.TorusGeometry(rd, .006, 4, 16), M(0x3a2414)); rg.rotation.x = Math.PI / 2; rg.position.set(p[0], 3.2 + dy, p[1]); g.add(rg); });
      B(.3, .05, .3, dark, p[0], 3.52, p[1]); B(.3, .05, .3, dark, p[0], 2.88, p[1]); B(.015, .7, .015, dark, p[0], 3.9, p[1]);
      const gl = glow(p[0], 3.2, p[1], 2.6, col, .5);
      if (i < 4) { const pl = new T.PointLight(isX ? 0xffd9a0 : 0xffb060, .9, 15); pl.position.set(p[0], 3, p[1]); g.add(pl); r.anim.push((t) => { pl.intensity = (.85 + Math.sin(t * 7 + i * 2.1) * .04 + Math.sin(t * 13 + i) * .03) * (QL ? 1 : .9); gl.material.opacity = .45 + Math.sin(t * 5 + i) * .04; }); }
    });
    /* 行灯（隅の明かり） */
    [[-11, -8], [11, -8], [-11, 8], [11, 8]].forEach((p, i) => {
      if (isX && i > 1) return;
      B(.5, .08, .5, dark, p[0], .04, p[1], g, true); [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]].forEach(q => B(.04, .9, .04, dark, p[0] + q[0], .5, p[1] + q[1]));
      B(.4, .8, .4, new T.MeshBasicMaterial({ color: isX ? 0xff9a6a : 0xffd9a0 }), p[0], .52, p[1]); B(.56, .06, .56, dark, p[0], 1.0, p[1]); glow(p[0], .55, p[1], 1.9, isX ? 0xff8a50 : 0xffc070, .45);
    });

    /* 部屋ごとの飾り */
    const tokonoma = (txt) => {
      B(5.4, .34, 1.5, M(0x6a4528, { roughness: .4 }), 0, .17, -8.3, g, true); PL(5, 3.1, M(0xb89462, { roughness: 1, map: plasterTex(2, 1) }), 0, 1.9, -8.88, 0);
      [-2.6, 2.6].forEach(x => SP(new T.CylinderGeometry(.11, .12, 3.5, 12), polished, x, 1.85, -8.0, g, true));
      B(5.6, .22, .3, polished, 0, 3.55, -8.0); B(5.4, .1, 1.5, dark, 0, 3.42, -8.3);
      const sm = new T.MeshStandardMaterial({ map: scrollTex(txt), roughness: .9 }); PL(1.0, 2.5, sm, 0, 2.15, -8.84, 0);
      SP(new T.CylinderGeometry(.03, .03, 1.1, 8), polished, 0, 3.42, -8.82).rotation.z = Math.PI / 2; SP(new T.CylinderGeometry(.04, .04, 1.1, 8), polished, 0, .86, -8.82).rotation.z = Math.PI / 2;
      const vp = []; for (let i = 0; i <= 8; i++) { const u = i / 8; vp.push(new T.Vector2(.07 + Math.sin(u * Math.PI * .95 + .2) * .12, u * .5)); }
      const vase = SP(new T.LatheGeometry(vp, 14), M(0x2f4f6f, { roughness: .25, metalness: .1 }), 1.7, .34, -8.3, g, true);
      const br = M(0x4a3020); [[-.12, .6, .3, .5], [.05, .65, -.25, .8], [0, .6, 0, 1.0]].forEach((b, i) => { const m = SP(new T.CylinderGeometry(.008, .014, b[3], 5), br, 1.7 + b[0], .34 + .5 + b[3] / 2 - .25, -8.3, g); m.rotation.z = b[2]; });
      const fl = [0xff9fb8, 0xffd0dc, 0xffffff, 0xff7a9a]; for (let i = 0; i < 12; i++) { const a = i * 2.4; SP(new T.SphereGeometry(.05 + (i % 3) * .01, 8, 6), M(fl[i % 4], { roughness: .7 }), 1.7 + Math.cos(a) * .28 + (i % 3) * .05, .95 + (i % 5) * .1 + Math.sin(a) * .1, -8.3 + Math.sin(a) * .12, g);
      }
    };
    if (id === 'hall') {
      tokonoma('一手入魂');
      const sgn = cvTex(512, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#4a2c16'); gr.addColorStop(.5, '#6a4222'); gr.addColorStop(1, '#4a2c16'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a24f'; c.lineWidth = 6; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#f3e6c4'; c.font = 'bold 78px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('将 棋 道 場', w / 2, h / 2 + 4); });
      const sg = new T.Mesh(new T.PlaneGeometry(3.4, .85), new T.MeshStandardMaterial({ map: sgn, roughness: .5 })); sg.position.set(0, 3.2, 8.97); sg.rotation.y = Math.PI; g.add(sg); B(3.6, .1, .12, dark, 0, 3.67, 8.95); B(3.6, .1, .12, dark, 0, 2.73, 8.95);
      const nb = new T.Mesh(new T.PlaneGeometry(4.4, 2.1), new T.MeshStandardMaterial({ map: getRankingBoardTex(), roughness: .5 }));
      nb.position.set(-7, 2.05, 8.96); nb.rotation.y = Math.PI; g.add(nb);
      B(4.6, .12, .14, dark, -7, 3.12, 8.93); B(4.6, .12, .14, dark, -7, .98, 8.93);
      B(.12, 2.2, .14, dark, -9.25, 2.05, 8.93); B(.12, 2.2, .14, dark, -4.75, 2.05, 8.93);
      // 瓦庇・屋根
      B(4.8, .14, .45, dark, -7, 3.22, 8.82);
      B(4.9, .06, .48, polished, -7, 3.28, 8.82);
      // 両脇の提灯照明
      [-9.35, -4.65].forEach(lx => {
        B(.05, .5, .05, dark, lx, 2.9, 8.85);
        SP(new T.CylinderGeometry(.12, .12, .38, 10), new T.MeshBasicMaterial({ color: 0xffd080 }), lx, 2.65, 8.85, g);
        glow(lx, 2.65, 8.85, 1.8, 0xffb050, .45);
      });
      // 頭上の立体ラベル
      const rkLabel = makeLabel(440, 100, 2.3, .55);
      rkLabel.position.set(-7, 3.65, 8.88); g.add(rkLabel);
      rkLabel.userData.set(['🏆 オンライン番付看板', '調べる [E] キー'], 'rgba(168,50,45,.88)');
      const ck = new T.Group(); ck.position.set(7, 2.6, 8.9); ck.rotation.y = Math.PI; g.add(ck);
      SP(new T.CircleGeometry(.5, 32), new T.MeshStandardMaterial({ map: clockTex(), roughness: .5 }), 0, 0, .0, ck);
      const hh = SP(new T.BoxGeometry(.035, .26, .01), dark, 0, 0, .012, ck), mh = SP(new T.BoxGeometry(.025, .38, .01), dark, 0, 0, .02, ck); hh.geometry.translate(0, .1, 0); mh.geometry.translate(0, .16, 0);
      let lastS = -1; r.anim.push(() => { const d = new Date(), s = d.getMinutes(); if (s === lastS) return; lastS = s; mh.rotation.z = -s / 60 * Math.PI * 2; hh.rotation.z = -((d.getHours() % 12) + s / 60) / 12 * Math.PI * 2; });
      /* 座布団の山・茶卓・盆栽・トロフィー棚 */
      [[-10.3, 7.4], [10.3, -7.2]].forEach((p, j) => { [0xa8322d, 0x2b4f7a, 0x2f6b4a, 0x7a4a1f].forEach((c, i) => B(.6, .09, .6, M(c, { roughness: 1 }), p[0] + (i % 2) * .02, .05 + i * .095, p[1] + (i % 2) * .02, g, true)); });
      const tb = B(1.3, .38, .9, M(0x5a3a1f, { roughness: .4 }), 9.6, .19, 7.0, g, true); B(1.4, .05, 1.0, polished, 9.6, .4, 7.0);
      SP(new T.SphereGeometry(.12, 12, 10), M(0x2a2a30, { roughness: .35 }), 9.4, .55, 7.0, g, true).scale.set(1, .85, 1); SP(new T.CylinderGeometry(.02, .02, .12, 6), M(0x2a2a30), 9.55, .56, 7.0, g).rotation.z = 1.2;
      [-.2, .1].forEach((dz, i) => SP(new T.CylinderGeometry(.045, .035, .06, 10), M(0xefeadc, { roughness: .3 }), 9.85, .45, 6.85 + i * .3, g, true));
      const bz = new T.Group(); bz.position.set(-9.8, 0, -7.9); g.add(bz);
      B(.7, .45, .55, M(0x5a3a1f, { roughness: .4 }), 0, .225, 0, bz, true);
      SP(new T.CylinderGeometry(.04, .06, .5, 8), M(0x4a3020), 0, .72, 0, bz, true).rotation.z = .2; [[-.12, .96, 0, .22], [.1, .88, .05, .18], [0, 1.06, -.04, .2]].forEach(f => { const m = SP(new T.SphereGeometry(f[3], 10, 8), M(0x2f7a46, { roughness: 1 }), f[0], f[1], f[2], bz, true); m.scale.set(1.3, .55, 1.1); });
      B(2.0, .06, .35, dark, 10.0, 1.4, 8.8, g); B(.05, 1.4, .35, dark, 9.02, .7, 8.8); B(.05, 1.4, .35, dark, 10.98, .7, 8.8); B(2.0, .06, .35, dark, 10.0, .75, 8.8);
      [[9.5, 1.43], [10.0, 1.43], [10.5, 1.43]].forEach((q, i) => { const gp = []; for (let k = 0; k <= 6; k++) { const u = k / 6; gp.push(new T.Vector2(.02 + Math.sin(u * 3) * .06 * (u < .5 ? 1 : .6) + .02, u * .22)); } SP(new T.LatheGeometry(gp, 10), M(0xe6c25a, { metalness: .8, roughness: .25 }), q[0], q[1], 8.8, g, true); });
      [[9.6, .78], [10.2, .78]].forEach(q => SP(new T.BoxGeometry(.4, .28, .02), M(0xefe6c8, { roughness: .8 }), q[0], 1.15 + (q[0] > 10 ? .02 : 0), 8.96, g).rotation.y = Math.PI);
      /* 季節の飾り：クリスマスの間への扉の横に小さなツリー */
      if (season && X3) {
        const sx = 9.9, sz = -2.4, ft = X3.fir(T, { h: 2.7, r: 1.0, tiers: 5, seed: 21, snow: .3, segs: QL >= 2 ? 26 : 18 }); ft.position.set(sx, 0, sz); g.add(ft);
        const sm = M(0xffd24a, { emissive: 0xffa818, emissiveIntensity: 1.3, metalness: .6, roughness: .25 }), s2 = X3.star(T, .16, sm); s2.position.set(sx, 2.7, sz); g.add(s2); glow(sx, 2.7, sz, 1.4, 0xffe08a, .7);
        const bl = [], cc = [0xff4040, 0xffd24a, 0x4fd1ff, 0xff8ad8, 0x6bff9b];
        for (let i = 0; i < 36; i++) { const u = i / 36, a = u * 15, y = .5 + u * 2.0, rr = .95 * (1 - (y - .25) / 2.6) + .05, m = new T.MeshBasicMaterial({ color: cc[i % 5], transparent: true }), b = new T.Mesh(new T.SphereGeometry(.035, 6, 5), m); b.position.set(sx + Math.cos(a) * rr, y, sz + Math.sin(a) * rr); g.add(b); bl.push(m); }
        for (let i = 0; i < 3; i++) { const gf = X3.gift(T, .34 + i * .06, .28 + (i % 2) * .1, .34, i + 1); gf.position.set(sx - .9 + i * .45, (.28 + (i % 2) * .1) / 2, sz + .8 - (i % 2) * .3); gf.rotation.y = i * .7; g.add(gf); }
        r.anim.push(t => { bl.forEach((m, i) => { m.opacity = .45 + (Math.sin(t * 3 + i * 1.7) * .5 + .5) * .55; }); s2.rotation.y = t * .8; });
        r.solids.push({ x: sx, z: sz, rr: .9 });
      }
    } else if (id === 'study') {
      tokonoma('稽古照今');
      const bk = new T.MeshStandardMaterial({ map: booksTex(), roughness: .8 });
      [-6, 0, 6].forEach(x => { const p = new T.Mesh(new T.PlaneGeometry(4.6, 2.3), bk); p.position.set(x, 1.7, 8.84); p.rotation.y = Math.PI; g.add(p); B(4.9, .14, .4, dark, x, 2.88, 8.78); B(4.9, .14, .4, dark, x, .5, 8.78); B(.14, 2.5, .4, dark, x - 2.38, 1.7, 8.78); B(.14, 2.5, .4, dark, x + 2.38, 1.7, 8.78); });
      const lb = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), new T.MeshStandardMaterial({ map: (BT = BT || boardTex()), roughness: .6 })); lb.position.set(-11.88, 2.0, -4.5); lb.rotation.y = Math.PI / 2; g.add(lb); B(.12, 3.4, 3.4, M(0x3a2414, { roughness: .5 }), -11.93, 2.0, -4.5);
      [-3, 3].forEach(z => { B(1.4, .06, .8, M(0x5a3a1f, { roughness: .4 }), 10.5, .34, z, g, true); [[-.6, -.32], [.6, -.32], [-.6, .32], [.6, .32]].forEach(q => B(.06, .32, .06, dark, 10.5 + q[0], .16, z + q[1])); SP(new T.CylinderGeometry(.1, .08, .13, 12), M(0x2f4f6f, { roughness: .3 }), 10.5, .43, z, g, true); });
    } else {
      /* クリスマス：ツリー（段・飾り・点滅電飾）・暖炉・プレゼント・雪だるま・雪 */
      const tx = 0, tz = -7.4, cone = [[1.7, 1.5, 1.0], [1.4, 1.4, 1.9], [1.1, 1.2, 2.7], [.75, 1.0, 3.45]];
      const pine = M(0x1f8a52, { roughness: 1 });
      /* 本物らしいモミの木（段の裾が波打ち、先端ほど明るい葉・雪化粧）＋金のガーランド＋ツリースカート */
      const FT = { h: 4.25, r: 1.9, tiers: 6 };
      const envR = y => { let m = .12; for (let i = 0; i < FT.tiers; i++) { const u = i / (FT.tiers - 1), ri = FT.r * (1 - u * .78), hi = FT.h * (.36 - u * .1), yc = FT.h * .2 + u * FT.h * .62, y0 = yc - hi / 2; if (y >= y0 && y <= y0 + hi) m = Math.max(m, ri * (1 - (y - y0) / hi)); } return m; };
      if (X3) {
        const fr = X3.fir(T, { h: FT.h, r: FT.r, tiers: FT.tiers, seed: 7, snow: .35, segs: QL >= 2 ? 34 : 24 }); fr.position.set(tx, 0, tz); g.add(fr);
        const gp = []; for (let i = 0; i <= 150; i++) { const u = i / 150, a = u * Math.PI * 2 * 3.6, y = .7 + u * 3.25; gp.push(new T.Vector3(tx + Math.cos(a) * (envR(y) * .9 + .06), y, tz + Math.sin(a) * (envR(y) * .9 + .06))); }
        SP(new T.TubeGeometry(new T.CatmullRomCurve3(gp), 360, .028, 6, false), M(0xe6c25a, { metalness: 1, roughness: .28, emissive: 0x2a1c00 }), 0, 0, 0, g);
      } else {
        SP(new T.CylinderGeometry(.25, .32, .7, 10), M(0x5a3a1a, { roughness: .9 }), tx, .35, tz, g, true);
        cone.forEach(c => { SP(new T.ConeGeometry(c[0], c[1], 20), pine, tx, c[2], tz, g, true); SP(new T.ConeGeometry(c[0] * .96, c[1] * .3, 20, 1, true), M(0xf4f8ff, { roughness: 1, side: T.DoubleSide }), tx, c[2] + c[1] * .22, tz, g).scale.set(1.02, 1, 1.02); });
      }
      SP(new T.CylinderGeometry(1.45, 1.6, .06, 40), M(0x8e121c, { roughness: .9 }), tx, .03, tz, g); SP(new T.TorusGeometry(1.56, .07, 8, 40), M(0xf8f8f2, { roughness: 1 }), tx, .07, tz, g).rotation.x = Math.PI / 2;
      const starM = M(0xffd24a, { emissive: 0xffa818, emissiveIntensity: 1.3, metalness: .6, roughness: .25 });
      const star = X3 ? X3.star(T, .27, starM) : new T.Mesh(new T.OctahedronGeometry(.24), new T.MeshBasicMaterial({ color: 0xffe36b })); star.position.set(tx, 4.22, tz); g.add(star); glow(tx, 4.22, tz, 2.4, 0xffe08a, .8);
      const tl = new T.PointLight(0xffd890, .9, 9); tl.position.set(tx, 2.4, tz + 1.6); g.add(tl);
      const bc = [0xff4040, 0xffd24a, 0x4fd1ff, 0xff8ad8, 0x6bff9b], ob = [];
      const capM = M(0xe6c25a, { metalness: .9, roughness: .3 }), capG = new T.CylinderGeometry(.025, .025, .04, 8), bG = new T.SphereGeometry(.095, 16, 12);
      for (let i = 0; i < 46; i++) { const a = i * 2.39996, y = .55 + ((i * 37) % 46) / 46 * 3.2, rr = envR(y) * .93, b = new T.Mesh(bG, new T.MeshStandardMaterial({ color: bc[i % 5], roughness: .14, metalness: .85 })); b.position.set(tx + Math.cos(a) * rr, y, tz + Math.sin(a) * rr); b.castShadow = QL >= 2; g.add(b); const cp = new T.Mesh(capG, capM); cp.position.y = .1; b.add(cp); }
      for (let i = 0; i < 70; i++) { const u = i / 70, a = u * 22, y = .8 + u * 3.1, rr = envR(y) * .97 + .04, m = new T.MeshBasicMaterial({ color: bc[i % 5], transparent: true }), b = new T.Mesh(new T.SphereGeometry(.045, 6, 5), m); b.position.set(tx + Math.cos(a) * rr, y, tz + Math.sin(a) * rr); g.add(b); ob.push([m, i % 2]); if (i % 7 === 0) glow(tx + Math.cos(a) * rr, y, tz + Math.sin(a) * rr, .55, bc[i % 5], .5); }
      r.solids.push({ x: tx, z: tz, rr: 1.7 });
      r.anim.push(t => { ob.forEach(o => { o[0].opacity = .45 + (Math.sin(t * 3 + o[1] * 3.14) * .5 + .5) * .55; }); star.rotation.y = t; tl.intensity = .75 + Math.sin(t * 3) * .08; });
      const gc = [0xe23b3b, 0x2fa05a, 0x3a7bd5, 0xffd24a];
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = 2.1 + (i % 2) * .3, col = gc[i % 4], gx = tx + Math.cos(a) * rr, gz = tz + Math.sin(a) * rr * .6 + .4, hh = .36 + (i % 3) * .08; B(.5, hh, .5, M(col, { roughness: .4 }), gx, hh / 2, gz, g, true); B(.54, .07, .12, M(0xffffff, { roughness: .4 }), gx, hh / 2, gz); B(.12, hh + .04, .54, M(0xffffff, { roughness: .4 }), gx, hh / 2, gz); SP(new T.TorusGeometry(.07, .02, 6, 10), M(col, { roughness: .4 }), gx, hh + .07, gz, g).rotation.y = i; }
      [[-9, -7.6], [9, -7.6], [-9, 7.4], [9, 7.4]].forEach(p => { const sm = M(0xffffff, { roughness: .95 }); SP(new T.SphereGeometry(.58, 18, 14), sm, p[0], .55, p[1], g, true); SP(new T.SphereGeometry(.42, 18, 14), sm, p[0], 1.38, p[1], g, true); SP(new T.SphereGeometry(.3, 16, 12), sm, p[0], 1.95, p[1], g, true); SP(new T.ConeGeometry(.05, .3, 8), M(0xff7a10, { roughness: .7 }), p[0], 1.95, p[1] + .32, g).rotation.x = Math.PI / 2; [-1, 1].forEach(s => SP(new T.SphereGeometry(.035, 6, 6), M(0x111111), p[0] + s * .1, 2.02, p[1] + .26, g)); [0, 1, 2].forEach(k => SP(new T.SphereGeometry(.04, 6, 6), M(0x111111), p[0], 1.5 - k * .16, p[1] + .4 - k * .02, g)); SP(new T.CylinderGeometry(.2, .2, .22, 14), M(0x1a1a22, { roughness: .8 }), p[0], 2.3, p[1], g); SP(new T.CylinderGeometry(.3, .3, .03, 14), M(0x1a1a22, { roughness: .8 }), p[0], 2.2, p[1], g); SP(new T.TorusGeometry(.33, .05, 6, 16), M(0xc0262d, { roughness: .9 }), p[0], 1.72, p[1], g).rotation.x = Math.PI / 2; });
      for (let i = 0; i < 24; i++) { const x = -11.7 + i, m = new T.MeshBasicMaterial({ color: bc[i % 5], transparent: true }), b = new T.Mesh(new T.SphereGeometry(.07, 6, 6), m); b.position.set(x, 3.6 + Math.sin(i) * .08, -8.88); g.add(b); ob.push([m, i % 2]); }
      for (let i = 0; i < 18; i++) { const z = -8.5 + i, m = new T.MeshBasicMaterial({ color: bc[(i + 2) % 5], transparent: true }), b = new T.Mesh(new T.SphereGeometry(.07, 6, 6), m); b.position.set(-11.85, 3.6 + Math.sin(i) * .08, z); g.add(b); ob.push([m, i % 2]); }
      /* 暖炉 */
      const st = M(0xffffff, { map: stoneTex(), roughness: 1 }), fp = new T.Group(); fp.position.set(11.5, 0, 0); g.add(fp);
      B(1.0, 3.0, .5, st, 0, 1.5, -1.5, fp, true); B(1.0, 3.0, .5, st, 0, 1.5, 1.5, fp, true); B(1.0, .9, 3.5, st, 0, 2.55, 0, fp, true); B(1.3, .12, 3.8, polished, -.05, 3.05, 0, fp, true); B(.9, .1, 2.6, M(0x151210, { roughness: 1 }), .04, .05, 0, fp);
      B(.5, 2.0, 2.6, M(0x100c0a, { roughness: 1 }), .45, 1.1, 0, fp);
      const fireG = new T.Group(); fireG.position.set(-.1, .1, 0); fp.add(fireG); const flames = [];
      [[0, 0, .7, 0xff5a10], [.0, .05, .55, 0xff8a20], [0, 0, .4, 0xffc040]].forEach((f, k) => [-.7, 0, .7].forEach((dz, j) => { const m = new T.Mesh(new T.ConeGeometry(.2 - k * .04, f[2] + (j === 1 ? .25 : 0), 8), new T.MeshBasicMaterial({ color: f[3], transparent: true, opacity: .85 })); m.position.set(0, (f[2] + (j === 1 ? .25 : 0)) / 2, dz); fireG.add(m); flames.push([m, j + k * 3]); }));
      [-.7, 0, .7].forEach(dz => SP(new T.CylinderGeometry(.09, .09, 1.0, 8), M(0x4a2c16, { roughness: 1 }), .02, .1, dz, fp, true).rotation.x = Math.PI / 2 + (dz ? .2 : 0));
      const fl = new T.PointLight(0xff8a30, 1.4, 12); fl.position.set(10.3, 1.0, 0); g.add(fl); const fgl = glow(10.9, .8, 0, 3.0, 0xff7a20, .6);
      r.anim.push(t => { flames.forEach(f => { f[0].scale.set(1 + Math.sin(t * 9 + f[1]) * .12, 1 + Math.sin(t * 11 + f[1] * 1.7) * .22, 1 + Math.sin(t * 8 + f[1]) * .12); }); fl.intensity = 1.3 + Math.sin(t * 13) * .12 + Math.sin(t * 7.3) * .1; fgl.material.opacity = .55 + Math.sin(t * 12) * .08; });
      const sk = [[0xc0262d, -1.1], [0x2fa05a, -.4], [0xc0262d, .3], [0x2fa05a, 1.0]];
      sk.forEach(s => { SP(new T.BoxGeometry(.05, .5, .22), M(s[0], { roughness: .9 }), 11.0, 2.78, s[1] + .1, g); SP(new T.BoxGeometry(.06, .13, .26), M(0xffffff, { roughness: 1 }), 11.0, 3.0, s[1] + .1, g); SP(new T.BoxGeometry(.06, .12, .12), M(s[0], { roughness: .9 }), 11.0, 2.55, s[1] + .2, g); });
      for (let i = 0; i < 28; i++) { const z = -1.8 + i * .13; SP(new T.SphereGeometry(.09, 8, 6), pine, 10.95, 3.17 + Math.sin(i * 1.3) * .04, z, g); if (i % 4 === 0) SP(new T.SphereGeometry(.05, 8, 6), new T.MeshStandardMaterial({ color: 0xe23b3b, roughness: .3, metalness: .5 }), 10.9, 3.12, z, g); }
      [[10.2, -2.6], [10.2, 2.6]].forEach(p => { SP(new T.CylinderGeometry(.18, .22, 1.2, 10), M(0xefeadc, { roughness: .6 }), p[0], .6, p[1], g, true); [0, 1, 2, 3, 4].forEach(k => SP(new T.ConeGeometry(.3 - k * .04, .5, 8), pine, p[0], 1.3 + k * .3, p[1], g)); });
      /* 降る雪（室内にもやさしく） */
      const N = 260, pos = new Float32Array(N * 3), vel = []; const rs = seeded(111);
      for (let i = 0; i < N; i++) { pos[i * 3] = (rs() - .5) * 23; pos[i * 3 + 1] = rs() * 4; pos[i * 3 + 2] = (rs() - .5) * 17; vel.push(.25 + rs() * .35); }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3)); const snow = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .09, map: glowT, transparent: true, opacity: .9, depthWrite: false, blending: T.AdditiveBlending })); snow.frustumCulled = false; fx.add(snow);
      r.anim.push((t, dt) => { if (!fx.visible) return; for (let i = 0; i < N; i++) { pos[i * 3 + 1] -= vel[i] * dt; pos[i * 3] += Math.sin(t * .6 + i) * dt * .12; if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 4.1; } sg.attributes.position.needsUpdate = true; });
    }
    /* 空気中の埃（光の筋の中できらきら） */
    if (!isX) {
      const N = 150, pos = new Float32Array(N * 3), ph = [], rs = seeded(121);
      for (let i = 0; i < N; i++) { pos[i * 3] = 2 + rs() * 9; pos[i * 3 + 1] = .3 + rs() * 3.4; pos[i * 3 + 2] = (rs() - .5) * 16; ph.push(rs() * 6.28); }
      const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(pos, 3)); const dust = new T.Points(dg, new T.PointsMaterial({ color: 0xffeccc, size: .05, map: glowT, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); dust.frustumCulled = false; fx.add(dust);
      r.anim.push(t => { if (!fx.visible) return; for (let i = 0; i < N; i++) { pos[i * 3 + 1] += Math.sin(t * .5 + ph[i]) * .0012; pos[i * 3] += Math.cos(t * .3 + ph[i]) * .0015; } dg.attributes.position.needsUpdate = true; });
    }

    /* 盤・座布団・座席リング・駒台 */
    def.boards.forEach(bd => {
      const bg = new T.Group(); bg.position.set(bd.x, id === 'hall' ? .06 : 0, bd.z); g.add(bg);
      realBoard(T, bg, isX, M);
      const rings = [];
      [0, 1].forEach(s => {
        const zz = s ? -.85 : .85;
        const rg = new T.Mesh(new T.RingGeometry(.4, .47, 40), new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.set(0, .135, zz); bg.add(rg); rings.push(rg);
      });
      const lb = makeLabel(384, 110, 2.2, .63); lb.position.set(bd.x, 1.9, bd.z); g.add(lb);
      r.boards.push({ x: bd.x, z: bd.z, rings, lb });
    });

    /* ドア（別の部屋へ） */
    def.doors.forEach(d => {
      const sgn = Math.sign(d.x), wx = sgn * 11.95, ry = -sgn * Math.PI / 2, to = ROOMS[d.to];
      B(.28, 2.8, .28, dark, wx, 1.4, d.z - 1.06, g, true); B(.28, 2.8, .28, dark, wx, 1.4, d.z + 1.06, g, true); B(.3, .28, 2.5, dark, wx, 2.78, d.z); B(.34, .08, 2.6, dark, wx, 2.95, d.z);
      const col = d.to === 'xmas' ? 0xb3202e : d.to === 'study' ? 0x4a7a55 : 0x7a5230;
      const dm = M(col, { roughness: .5, side: T.DoubleSide, map: cvTex(128, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); const rr = seeded(8); for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(0,0,0,' + (.06 + rr() * .08) + ')'; c.beginPath(); const x = rr() * w; c.moveTo(x, 0); c.lineTo(x + rr() * 8 - 4, h); c.stroke(); } c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(10, 12, w - 20, h * .42); c.strokeRect(10, h * .5, w - 20, h * .45); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; c.strokeRect(13, 15, w - 26, h * .42 - 6); c.strokeRect(13, h * .5 + 3, w - 26, h * .45 - 6); }) });
      PL(1.85, 2.55, dm, wx - sgn * .02, 1.3, d.z, ry);
      PL(.06, 2.55, M(0x2a1b0c), wx - sgn * .035, 1.3, d.z, ry);
      [-1, 1].forEach(s => SP(new T.SphereGeometry(.05, 10, 8), M(0xe6c25a, { metalness: .8, roughness: .25 }), wx - sgn * .09, 1.15, d.z + s * .13, g));
      if (d.to === 'xmas') { const w = new T.Mesh(new T.TorusGeometry(.38, .09, 8, 22), M(0x1f8a52, { roughness: 1 })); w.position.set(wx - sgn * .06, 1.85, d.z); w.rotation.y = ry; g.add(w); const bw = SP(new T.SphereGeometry(.07, 8, 6), M(0xe23b3b, { roughness: .4 }), wx - sgn * .12, 1.47, d.z, g); }
      const lb = makeLabel(384, 100, 2.3, .6); lb.position.set(wx - sgn * .4, 3.3, d.z); g.add(lb); lb.userData.set([d.label], d.to === 'xmas' ? 'rgba(168,32,46,.85)' : 'rgba(0,0,0,.65)');
      r.doors.push({ x: d.x, z: d.z, to: d.to, label: d.label });
    });

    /* ステーション（各機能の入口：見台・浮かぶ宝珠・脈打つ光輪） */
    def.stations.forEach((st, si) => {
      B(1.0, .1, 1.0, dark, st.x, .05, st.z, g, true); B(.74, .62, .74, M(isX ? 0x7a1f2b : 0x6b4a2a, { roughness: .4 }), st.x, .41, st.z, g, true); B(1.04, .06, 1.04, M(0xc9a24f, { metalness: .6, roughness: .35 }), st.x, .75, st.z, g, true);
      const orb = SP(new T.IcosahedronGeometry(.17, 0), new T.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffa020, emissiveIntensity: .9, roughness: .3, metalness: .4 }), st.x, 1.3, st.z, g, true); glow(st.x, 1.3, st.z, 1.3, 0xffc060, .55);
      const rg = new T.Mesh(new T.RingGeometry(.78, .92, 28), new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .8, side: T.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.set(st.x, .09, st.z); g.add(rg);
      r.anim.push((t, dt) => { orb.rotation.y += dt * 1.2; orb.rotation.x += dt * .6; orb.position.y = 1.3 + Math.sin(t * 2 + si) * .06; rg.material.opacity = .6 + Math.sin(t * 3 + si) * .25; });
      const lb = makeLabel(360, 100, 2.1, .58); lb.position.set(st.x, 1.9, st.z); g.add(lb); lb.userData.set([st.label], 'rgba(168,50,45,.88)');
      r.stations.push({ x: st.x, z: st.z, key: st.key, label: st.label });
    });
    g.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial && (o.geometry.type === 'BoxGeometry' || o.geometry.type === 'PlaneGeometry') && o.position.y < .2 && o.castShadow !== true) o.receiveShadow = true; });
    fx.visible = QL >= 1;
    linTree(g);
    return r;
  }

  function applyRoomLight() {
    const p = LP[D.room] || LP.hall, k = BRIS[BI];
    HL.color.setHex(p.sky); HL.groundColor.setHex(p.gnd); HL.intensity = p.hi * k; SUN.color.setHex(p.sun); SUN.intensity = p.si * k;
  }
  /* 部屋ごとの見た目：背景・霧・映り込み（環境マップ）・光 */
  const ENVP = {
    hall: [0x5a3c24, 0xa59a62, [[7, 1.6, 0, 1.6, 4, 0xfff0d0, 2.4], [-5, 3, -1, 1, 1, 0xffc77a, 3], [5, 3, 4, 1, 1, 0xffc77a, 3], [0, 2, -7, 3, 2, 0xf1e7cb, 1.2]]],
    study: [0x5a3c24, 0xa59a62, [[7, 1.6, 0, 1.6, 4, 0xfff0d0, 2.2], [-5, 3, -1, 1, 1, 0xffc77a, 3], [0, 2, -7, 3, 2, 0xf1e7cb, 1.2]]],
    xmas: [0x1a2650, 0x3a2420, [[7, .8, 0, 2, 2, 0xff8a30, 3.2], [0, 2.5, -7, 2, 3, 0xffd890, 1.8], [-7, 2, 0, 3, 2, 0x6a8ad8, 1.2]]]
  };
  function roomLook(id) {
    const r = RM[id]; if (!r) return;
    sc.background = new THREE.Color(r.def.bg); sc.fog = new THREE.Fog(r.def.bg, 24, 52);
    try { if (!r.env && window.XM3D) { const e = ENVP[id] || ENVP.hall; r.env = XM3D.env(R, THREE, e[0], e[1], e[2]); } sc.environment = r.env || null; } catch (e) { sc.environment = null; }
    applyRoomLight();
  }
  function applyQuality(recompile) {
    const on = QL >= 2; R.shadowMap.enabled = on; SUN.castShadow = on; R.setPixelRatio(Math.min(QL === 0 ? 1 : QL === 1 ? 1.5 : 2, devicePixelRatio || 1));
    if (D.fit) D.fit();
    Object.keys(RM).forEach(k => { RM[k].fx.visible = QL >= 1; });
    const avs = [myAv]; D.remotes.forEach(r => avs.push(r.av)); setAvShadow(on, avs.filter(Boolean));
    if (recompile) sc.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  }
  /* ---------- 舞台（レンダラー・入力・HUD）を作る ---------- */
  function build() {
    const T = THREE;
    ov = document.createElement('div'); ov.id = 'dj3';
    ov.innerHTML = '<canvas></canvas><div class="top"><b>🏯 将棋道場3</b><span id="dj3rn"></span><span id="dj3on">接続中…</span><span class="sp"></span><button id="dj3rk">🏆 番付</button><button id="dj3q">画質</button><button id="dj3br">明るさ</button><button id="dj3av">アバター</button><button id="dj3ex">メニュー</button></div>' +
      '<div class="msg" id="dj3msg"></div><div class="act"><button id="dj3act" hidden></button></div>' +
      '<div class="chat"><button id="dj3ch">💬 あいさつ</button><div class="cm" id="dj3cm" hidden></div></div>' +
      '<div class="help">移動：WASD / 矢印（Shiftで走る）・視点：ドラッグ・ズーム：ホイール・E：決定</div><div class="joy" id="dj3joy" hidden><i></i></div>';
    document.body.appendChild(ov);
    const cv = ov.querySelector('canvas');
    R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); ANISO = Math.min(8, R.capabilities.getMaxAnisotropy ? R.capabilities.getMaxAnisotropy() : 1); R.shadowMap.type = T.PCFSoftShadowMap; fineRenderer(R, 1.55);
    sc = new T.Scene(); sc.background = new T.Color(0x14100c); sc.fog = new T.Fog(0x14100c, 24, 52);
    cam = new T.PerspectiveCamera(60, 1, .1, 80);
    HL = new T.HemisphereLight(0xfff0d8, 0x6a4a2a, .62); sc.add(HL);
    SUN = new T.DirectionalLight(0xffe2b8, .85); SUN.position.set(10, 13, 5); SUN.castShadow = true; SUN.shadow.mapSize.set(2048, 2048);
    const sh = SUN.shadow.camera; sh.left = -16; sh.right = 16; sh.top = 14; sh.bottom = -14; sh.near = 1; sh.far = 45; SUN.shadow.bias = -.0004; SUN.shadow.normalBias = .015; sc.add(SUN); sc.add(SUN.target);
    makeMine();
    const fit = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
    D.fit = fit;
    const ptr = new Map(), joy = ov.querySelector('#dj3joy');
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && D.joyId == null) { D.joyId = e.pointerId; D.j0 = { x: e.clientX, y: e.clientY }; joy.hidden = false; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.firstElementChild.style.transform = ''; }
      else ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId === D.joyId) { const dx = e.clientX - D.j0.x, dy = e.clientY - D.j0.y, l = Math.hypot(dx, dy), k = Math.min(1, l / 50); D.joyV = l > 6 ? { x: dx / l * k, y: dy / l * k } : { x: 0, y: 0 }; joy.firstElementChild.style.transform = 'translate(' + D.joyV.x * 40 + 'px,' + D.joyV.y * 40 + 'px)'; return; }
      const p = ptr.get(e.pointerId); if (!p) return;
      D.yaw -= (e.clientX - p.x) * .006; D.pitch = Math.max(.05, Math.min(1.3, D.pitch + (e.clientY - p.y) * .004)); p.x = e.clientX; p.y = e.clientY;
    });
    const up = e => { if (e.pointerId === D.joyId) { D.joyId = null; D.joyV = { x: 0, y: 0 }; joy.hidden = true; } ptr.delete(e.pointerId); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); D.dist = Math.max(2.2, Math.min(9, D.dist + e.deltaY * .003)); }, { passive: false });
    D.kd = e => {
      if (!D.active || D.mode !== 'dojo') return; if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      D.keys[e.code] = 1; if (e.code === 'KeyE') doAct(); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    };
    D.ku = e => { D.keys[e.code] = 0; };
    ov.querySelector('#dj3rk').onclick = openRankingModal;
    ov.querySelector('#dj3q').onclick = () => { QL = (QL + 1) % 3; try { localStorage.setItem(QK, QL); } catch (e) {} applyQuality(true); toast('画質：' + QN[QL]); };
    ov.querySelector('#dj3br').onclick = () => { BI = (BI + 1) % BRIS.length; try { localStorage.setItem(BK, BI); } catch (e) {} applyRoomLight(); toast('明るさ：' + BN[BI] + '（' + Math.round(BRIS[BI] * 100) + '%）'); };
    ov.querySelector('#dj3act').onclick = doAct;
    ov.querySelector('#dj3ex').onclick = openMenu;
    ov.querySelector('#dj3av').onclick = () => {
      if (D.seat >= 0) { toast('席を立ってから変更してください'); return; }
      pause(); openCreator(ok => { if (ok) { makeMine(); if (D.online) join(); } resume(); });
    };
    const PH = ['こんにちは！', '一局お願いします！', '向かいの席どうぞ', 'いい勝負でした！', 'ありがとうございました'];
    const cm = ov.querySelector('#dj3cm'); cm.innerHTML = PH.map(t => '<button data-t="' + t + '">' + t + '</button>').join('');
    ov.querySelector('#dj3ch').onclick = () => { cm.hidden = !cm.hidden; };
    cm.onclick = e => { const b = e.target.closest('button'); if (!b) return; say(b.dataset.t); cm.hidden = true; };
    D.built = true; applyQuality(false);
  }
  function makeMine() {
    if (myAv) sc.remove(myAv.g);
    AV.look.hat = !!(window.xmHat && xmHat());
    myAv = buildAvatar(AV.look); sc.add(myAv.g);
    myName = makeLabel(256, 80, 1.5, .47); myName.position.y = 2.05; myAv.g.add(myName);
    myBubble = makeLabel(320, 90, 1.9, .53); myBubble.position.y = 2.55; myAv.g.add(myBubble);
    myName.userData.set([AV.n, rankText()].filter(Boolean), 'rgba(168,50,45,.8)');
  }
  function say(t) {
    D.bubbleUntil = performance.now() + 5000; myBubble.userData.set([t], 'rgba(255,255,255,.92)', '#2a1b0c');
    if (D.online) GS.send({ type: 'dojo_say', text: t });
  }

  /* ---------- ネットワーク ---------- */
  const tokenOf = () => { try { return sessionStorage.getItem('gc-token') || ''; } catch (e) { return ''; } };
  function join() { if (!GS) return; D.lastJoin = performance.now(); GS.send({ type: 'dojo_join', name: AV.n, look: AV.look, rk: rankText(), token: tokenOf(), room: D.room }); }
  function initNet() {
    if (netInit || !GS) return; netInit = true;
    GS.on('dojo_welcome', d => { D.id = d.id; D.online = true; D.lastState = performance.now(); if (GS) GS.send({ type: 'get_ranking' }); });
    GS.on('dojo_need_join', () => { if (D.active) join(); });
    GS.on('dojo_notice', d => { if (D.active) toast(d.message || ''); });
    GS.on('dojo_state', onState);
    GS.on('ranking_data', d => {
      window.onlineRankings = d.list || [];
      updateRankingBoardTex();
      if (rankingModalEl && !rankingModalEl.hidden) renderRankingModal();
    });
    GS.on('game_start', d => { if (D.active && D.mode === 'dojo' && (D.seat >= 0 || performance.now() - (D.sitAt || 0) < 5000) && (!d.game || d.game === 'shogi')) enterGame(); });
    GS.on('spectate_start', () => { if (D.active && D.mode === 'dojo') enterWatch(); });
  }
  function onState(d) {
    if (d.room !== D.room) return;
    D.lastState = performance.now(); D.online = true;
    const ids = new Set(); D.seatOcc.fill(null);
    for (const p of d.players) {
      ids.add(p.id);
      if (p.seat >= 0) D.seatOcc[p.seat] = p.id;
      if (p.id === D.id) {
        if (p.seat !== D.seat) { const was = D.seat; D.seat = p.seat; if (p.seat >= 0) { const s = seatPos(p.seat); D.x = s.x; D.z = s.z; D.ry = s.ry; } else if (was >= 0) { const s = seatPos(was); D.x = s.x; D.z = s.z + (was & 1 ? -.9 : .9); } }
        continue;
      }
      let r = D.remotes.get(p.id);
      if (!r) {
        if (!p.look) continue;
        const av = buildAvatar(p.look), nm = makeLabel(256, 80, 1.5, .47), bb = makeLabel(320, 90, 1.9, .53);
        nm.position.y = 2.05; bb.position.y = 2.55; av.g.add(nm); av.g.add(bb); sc.add(av.g);
        r = { av, nm, bb, x: p.x, z: p.z, ry: p.ry, tx: p.x, tz: p.z, try_: p.ry, seat: p.seat, spd: 0, say: '', name: '' }; D.remotes.set(p.id, r);
      }
      r.tx = p.x; r.tz = p.z; r.try_ = p.ry; r.seat = p.seat;
      if (p.n != null) { r.name = p.n; r.nm.userData.set([p.n, p.rk].filter(Boolean), 'rgba(0,0,0,.6)'); }
      if (p.say !== r.say) { r.say = p.say; r.bb.userData.set(p.say ? [p.say] : [], 'rgba(255,255,255,.92)', '#2a1b0c'); }
    }
    for (const [id, r] of D.remotes) if (!ids.has(id)) { sc.remove(r.av.g); D.remotes.delete(id); }
    D.boardCode = d.boards.slice();
    const el = $('dj3on'); if (el) el.textContent = 'オンライン ' + d.players.length + '人（この部屋）';
    updateBoards();
  }
  function nameOf(id) { if (id === D.id || id === 'me') return AV.n; const r = D.remotes.get(id); return r ? r.name : '対局者'; }
  function updateBoards() {
    const bs = cur().boards;
    for (let b = 0; b < bs.length; b++) {
      const a = D.seatOcc[b * 2], c = D.seatOcc[b * 2 + 1], o = bs[b];
      o.rings[0].visible = !a; o.rings[1].visible = !c;
      if (D.boardCode[b] && a && c) o.lb.userData.set(['対局中', '▲' + nameOf(a) + '  △' + nameOf(c)], 'rgba(168,50,45,.85)');
      else if (a || c) o.lb.userData.set(['対局者募集中', nameOf(a || c) + ' さんが待っています'], 'rgba(40,110,60,.85)');
      else o.lb.userData.set([]);
    }
  }

  /* ---------- 部屋の移動 ---------- */
  function changeRoom(to) {
    if (D.seat >= 0 || !ROOMS[to]) return;
    const from = D.room, prev = cur(), nx = ensureRoom(to);
    prev.group.visible = false; D.room = to; nx.group.visible = true;
    D.remotes.forEach(r => sc.remove(r.av.g)); D.remotes.clear(); D.seatOcc.fill(null); D.boardCode = [];
    const dr = nx.def.doors.find(x => x.to === from), sp = dr ? { x: dr.x - Math.sign(dr.x) * 1.9, z: dr.z, ry: dr.x < 0 ? Math.PI / 2 : -Math.PI / 2 } : nx.def.spawn;
    D.x = sp.x; D.z = sp.z; D.ry = sp.ry; D.yaw = sp.ry + Math.PI; D.y = nx.def.floorY(sp.z);
    roomLook(to);
    const rn = $('dj3rn'); if (rn) rn.textContent = '— ' + nx.def.name;
    updateBoards(); toast(nx.def.name + 'へ');
    if (D.online) GS.send({ type: 'dojo_room', room: to, x: D.x, z: D.z, ry: D.ry });
  }

  /* ---------- 操作（座る・立つ・観戦・ドア・ステーション） ---------- */
  function nearAct() {
    const r = cur();
    if (D.seat >= 0) return D.boardCode[D.seat >> 1] ? null : { k: 'stand' };
    let best = null, bd = 1.5;
    for (let i = 0; i < r.boards.length * 2; i++) { if (D.seatOcc[i]) continue; const s = seatPos(i), d = Math.hypot(D.x - s.x, D.z - s.z); if (d < bd) { bd = d; best = { k: 'sit', i }; } }
    if (best) return best;
    for (const d of r.doors) if (Math.hypot(D.x - d.x, D.z - d.z) < 1.9) return { k: 'door', d };
    for (const s of r.stations) {
      const md = s.key === 'ranking' ? 2.4 : 1.7;
      if (Math.hypot(D.x - s.x, D.z - s.z) < md) return { k: 'station', s };
    }
    for (let b = 0; b < r.boards.length; b++) if (D.boardCode[b] && Math.hypot(D.x - r.boards[b].x, D.z - r.boards[b].z) < 2.8) return { k: 'watch', b };
    return null;
  }
  function doAct() {
    const a = nearAct(); if (!a) return;
    if (a.k === 'sit') {
      if (D.online) { D.sitAt = performance.now(); GS.send({ type: 'dojo_sit', seat: a.i }); }
      else { D.seat = a.i; D.seatOcc[a.i] = 'me'; const s = seatPos(a.i); D.x = s.x; D.z = s.z; D.ry = s.ry; updateBoards(); }
    } else if (a.k === 'stand') {
      if (D.online) GS.send({ type: 'dojo_stand' });
      else { const was = D.seat; D.seatOcc[was] = null; D.seat = -1; const s = seatPos(was); D.z = s.z + (was & 1 ? -.9 : .9); updateBoards(); }
    } else if (a.k === 'door') changeRoom(a.d.to);
    else if (a.k === 'station') {
      if (a.s.key === 'ranking') openRankingModal();
      else launch(a.s.key);
    } else if (a.k === 'watch') {
      const code = D.boardCode[a.b];
      if (window.ykWatch) window.ykWatch(code); else toast('観戦機能が見つかりません');
    }
  }
  function updateHud() {
    const a = nearAct(), btn = $('dj3act'), msg = $('dj3msg');
    if (a) {
      btn.hidden = false;
      btn.textContent = a.k === 'sit' ? '🪑 座る（E）' : a.k === 'stand' ? '🧎 席を立つ（E）' : a.k === 'watch' ? '👀 観戦する（E）' : a.k === 'door' ? '🚪 ' + a.d.label + 'へ行く（E）' : a.s.label + '（E）';
    } else btn.hidden = true;
    let m = '';
    if (!D.online && performance.now() - D.lastState > 3500) m = 'オフライン（ひとりで見学中）。サーバーに接続すると、ほかの人と会えます';
    else if (D.seat >= 0 && !D.boardCode[D.seat >> 1]) m = '向かいの席に誰かが座ると対局が始まります';
    msg.innerHTML = m ? '<span>' + m + '</span>' : '';
  }

  /* ---------- モード切替 ---------- */
  function pause() { D.mode = 'pause'; cancelAnimationFrame(D.raf); }
  function showBack(label, fn) {
    const old = $('dj3back'); if (old) old.remove();
    const b = document.createElement('button'); b.id = 'dj3back'; b.textContent = label; document.body.appendChild(b); b.onclick = fn;
  }
  function resume() {
    D.active = true; D.mode = 'dojo'; ov.style.display = ''; D.fit(); last = performance.now();
    removeEventListener('keydown', D.kd); removeEventListener('keyup', D.ku); removeEventListener('resize', D.fit);
    addEventListener('keydown', D.kd); addEventListener('keyup', D.ku); addEventListener('resize', D.fit);
    const bk = $('dj3back'); if (bk) bk.remove();
    const hm = $('home'); if (hm) hm.hidden = true;
    cancelAnimationFrame(D.raf); D.raf = requestAnimationFrame(tick);
  }
  function hideOverlay() { cancelAnimationFrame(D.raf); ov.style.display = 'none'; removeEventListener('keydown', D.kd); removeEventListener('keyup', D.ku); removeEventListener('resize', D.fit); D.keys = {}; D.joyV = { x: 0, y: 0 }; }
  function backFromGame() {
    const S = window.__shogiS, over = S && S.over;
    if (!over && !confirm('対局を途中でやめて道場へ戻ります。投了扱いになります。よろしいですか？')) return;
    try { window.NET.on = false; if (!over) GS.sendResign(); GS.leave(); newGame({ mode: 'ai', level: 2, human: 0, handicap: 'hirate' }); } catch (e) {}
    resume();
  }
  function enterGame() { D.mode = 'game'; hideOverlay(); showBack('🏯 道場へ戻る', backFromGame); }
  function enterWatch() {
    D.mode = 'watch'; hideOverlay(); D.watchSeen = false; D.watchT = Date.now();
    const iv = setInterval(() => {
      if (D.mode !== 'watch') { clearInterval(iv); return; }
      const has = !!$('ykbk'); if (has) D.watchSeen = true;
      if ((D.watchSeen && !has) || (Date.now() - D.watchT > 20000 && !has)) { clearInterval(iv); resume(); }
    }, 400);
  }
  /* 各機能（AI対局・ランク戦・ストーリー・詰将棋・ルール・クリスマス祭）を開く。閉じると道場に戻る */
  function launch(key) {
    if (key === 'ranking') { openRankingModal(); return; }
    D.mode = 'away'; hideOverlay(); showBack('🏯 道場へ戻る', resume);
    try { if (window.shogiMenu) window.shogiMenu(); } catch (e) {}
    const hm = $('home'), b = hm && hm.querySelector('[data-h="' + key + '"]');
    if (b) { b.click(); if (key === 'ru') hm.hidden = true; } else { toast('開けませんでした'); resume(); }
  }
  function openMenu() {
    if (D.seat >= 0 && D.boardCode[D.seat >> 1]) { toast('対局中は開けません'); return; }
    D.mode = 'away'; hideOverlay(); showBack('🏯 道場へ戻る', resume);
    if (window.shogiMenu) window.shogiMenu();
  }

  /* ---------- メインループ ---------- */
  function tick(now) {
    if (!D.active || D.mode !== 'dojo') return; D.raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000, rm = cur();
    let spd = 0;
    if (D.seat < 0) {
      const K = D.keys; let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + D.joyV.x, iy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - D.joyV.y;
      const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
      if (l > .05) {
        const fx = -Math.sin(D.yaw), fz = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = -Math.sin(D.yaw);
        const vx = fx * iy + rx * ix, vz = fz * iy + rz * ix, run = K.ShiftLeft || K.ShiftRight, sp = run ? 5 : 3.2;
        D.x = Math.max(-11.4, Math.min(11.4, D.x + vx * sp * dt)); D.z = Math.max(-8.4, Math.min(8.4, D.z + vz * sp * dt));
        D.ry += angDiff(D.ry, Math.atan2(vx, vz)) * Math.min(1, dt * 12); spd = Math.min(1, Math.hypot(ix, iy)) * (run ? 1.4 : 1);
        for (const bd of rm.boards) { const dx = D.x - bd.x, dz = D.z - bd.z, hx = .62, hz = .67; if (Math.abs(dx) < hx && Math.abs(dz) < hz) { if (hx - Math.abs(dx) < hz - Math.abs(dz)) D.x = bd.x + Math.sign(dx || 1) * hx; else D.z = bd.z + Math.sign(dz || 1) * hz; } }
        for (const s of rm.stations) { const dx = D.x - s.x, dz = D.z - s.z; if (Math.abs(dx) < .6 && Math.abs(dz) < .6) { if (.6 - Math.abs(dx) < .6 - Math.abs(dz)) D.x = s.x + Math.sign(dx || 1) * .6; else D.z = s.z + Math.sign(dz || 1) * .6; } }
        for (const s of rm.solids || []) { const dx = D.x - s.x, dz = D.z - s.z, dd = Math.hypot(dx, dz), m = s.rr + .3; if (dd < m && dd > 1e-4) { D.x = s.x + dx / dd * m; D.z = s.z + dz / dd * m; } }
      }
    }
    const gy = rm.def.floorY(D.z); D.y += (gy - D.y) * Math.min(1, dt * 14);
    myAv.g.position.set(D.x, D.seat >= 0 ? .1 : D.y, D.z); myAv.g.rotation.y = D.ry;
    pose(myAv, D.seat >= 0, spd, t); myName.position.y = D.seat >= 0 ? 1.45 : 2.05; myBubble.position.y = D.seat >= 0 ? 1.95 : 2.55;
    if (performance.now() > D.bubbleUntil) myBubble.userData.set([]);
    D.remotes.forEach(r => {
      const dx = r.tx - r.x, dz = r.tz - r.z, k = Math.min(1, dt * 8); r.x += dx * k; r.z += dz * k; r.ry += angDiff(r.ry, r.try_) * k;
      const sp = Math.min(1, Math.hypot(dx, dz) * 3); r.spd += (sp - r.spd) * Math.min(1, dt * 8);
      const seated = r.seat >= 0; r.av.g.position.set(r.x, seated ? .1 : rm.def.floorY(r.z), r.z); r.av.g.rotation.y = r.ry;
      const far = Math.hypot(r.x - cam.position.x, r.z - cam.position.z) > 9; if (r.av.farF !== far) { r.av.farF = far; r.av.fine.forEach(m => { m.visible = !far; }); }
      pose(r.av, seated, r.spd, t); r.nm.position.y = seated ? 1.45 : 2.05; r.bb.position.y = seated ? 1.95 : 2.55;
    });
    const ty = D.seat >= 0 ? 1.0 : 1.35, cp = Math.cos(D.pitch), dist = D.seat >= 0 ? Math.min(D.dist, 4.2) : D.dist;
    let cx = D.x + Math.sin(D.yaw) * cp * dist, cy = ty + Math.sin(D.pitch) * dist, cz = D.z + Math.cos(D.yaw) * cp * dist;
    cx = Math.max(-11.6, Math.min(11.6, cx)); cz = Math.max(-8.7, Math.min(8.7, cz)); cy = Math.max(.35, Math.min(3.9, cy));
    cam.position.set(cx, cy, cz); cam.lookAt(D.x, ty, D.z);
    if (D.online || now - D.lastJoin > 3000) {
      if (!D.online) { if (GS) join(); }
      else if (D.seat < 0 && (now - D.lastSend > 125) && (Math.abs(D.x - D.sx) + Math.abs(D.z - D.sz) + Math.abs(D.ry - D.sry) > .02 || now - D.lastSend > 1000)) { D.lastSend = now; D.sx = D.x; D.sz = D.z; D.sry = D.ry; GS.send({ type: 'dojo_move', x: D.x, z: D.z, ry: D.ry }); }
    }
    if (D.online && now - D.lastState > 4000) D.online = false;
    rm.anim.forEach(f => f(t, dt));
    updateHud(); R.render(sc, cam);
  }

  /* ---------- 入口：将棋道場の「ホーム」は3D道場になる ---------- */
  const origHome = window.shogiHome;
  window.shogiMenu = origHome;
  function start() {
    if (D.built && D.active) { resume(); return; }
    if (!D.built) build();
    initNet(); D.active = true;
    const r = ensureRoom(D.room); r.group.visible = true; roomLook(D.room);
    D.seat = -1; D.x = r.def.spawn.x + (Math.random() - .5) * 3; D.z = r.def.spawn.z; D.ry = r.def.spawn.ry; D.yaw = r.def.spawn.ry + Math.PI; D.pitch = .4;
    const rn = $('dj3rn'); if (rn) rn.textContent = '— ' + r.def.name;
    updateBoards(); resume();
    try { if (window.BGM) BGM.start(.3); } catch (e) {}
    if (GS) join();
  }
  window.DOJO_API = { load, buildAvatar, pose, openCreator, getAV: () => AV, saveAV, setAV: v => { AV = v; saveAV(); } };
  window.addEventListener('xm-hat', () => { try { if (!AV) return; AV.look.hat = !!(window.xmHat && xmHat()); saveAV(); if (D.built && sc) { makeMine(); if (D.online) join(); } } catch (e) {} });
  window.openDojo3D = function () {
    if (D.active && D.mode === 'dojo') return;
    if (D.built && D.active) { resume(); return; }
    load(() => {
      if (!AV) openCreator(ok => { if (ok) start(); else if (origHome) origHome(); });
      else start();
    }, () => { if (origHome) origHome(); });
  };
  window.shogiHome = function () {
    const hm = $('home'); if (hm) hm.hidden = true;
    if (D.mode === 'game') { backFromGame(); return; }
    window.openDojo3D();
  };
})();

