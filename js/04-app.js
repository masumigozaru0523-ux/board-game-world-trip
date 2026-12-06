
  /* ===================== 画面と対局の進行 ===================== */
  const $ = id => document.getElementById(id);
  const FWD = ['０','１','２','３','４','５','６','７','８','９'];
  const KR = ['','一','二','三','四','五','六','七','八','九'];
  const NAME = {1:'歩',2:'香',3:'桂',4:'銀',5:'金',6:'角',7:'飛',8:'玉',9:'と',10:'成香',11:'成桂',12:'成銀',14:'馬',15:'龍'};
  const FACE = {1:'歩',2:'香',3:'桂',4:'銀',5:'金',6:'角',7:'飛',8:'玉',9:'と',10:'杏',11:'圭',12:'全',14:'馬',15:'龍'};
  const PSZ = {1:.84,2:.88,3:.9,4:.92,5:.92,6:.96,7:.96,8:1,9:.84,10:.88,11:.9,12:.92,14:.96,15:.96};
  const HAND_ORDER = [7,6,5,4,3,2,1];
  const HANDI = [
    { id:'hirate', name:'平手', rm:[], desc:'駒を落とさない通常の対局です。先手が先に指します。' },
    { id:'kyo',    name:'香落ち', rm:[[0,0]], desc:'上手（後手）の左香（９一）を除きます。上手が先に指します。' },
    { id:'rkyo',   name:'右香落ち', rm:[[0,8]], desc:'上手の右香（１一）を除きます。上手が先に指します。' },
    { id:'kaku',   name:'角落ち', rm:[[1,7]], desc:'上手の角を除きます。上手が先に指します。' },
    { id:'hisha',  name:'飛車落ち', rm:[[1,1]], desc:'上手の飛車を除きます。上手が先に指します。' },
    { id:'hikyo',  name:'飛香落ち', rm:[[1,1],[0,0]], desc:'上手の飛車と左香を除きます。上手が先に指します。' },
    { id:'ni',     name:'二枚落ち', rm:[[1,1],[1,7]], desc:'上手の飛車と角を除きます。上手が先に指します。' },
    { id:'yon',    name:'四枚落ち', rm:[[1,1],[1,7],[0,0],[0,8]], desc:'上手の飛車・角・両香を除きます。上手が先に指します。' },
    { id:'roku',   name:'六枚落ち', rm:[[1,1],[1,7],[0,0],[0,8],[0,1],[0,7]], desc:'上手の飛車・角・両香・両桂を除きます。上手が先に指します。' },
    { id:'hachi',  name:'八枚落ち', rm:[[1,1],[1,7],[0,0],[0,8],[0,1],[0,7],[0,2],[0,6]], desc:'上手の飛車・角・両香・両桂・両銀を除きます。上手が先に指します。' },
    { id:'jyu',    name:'十枚落ち', rm:[[1,1],[1,7],[0,0],[0,8],[0,1],[0,7],[0,2],[0,6],[0,3],[0,5]], desc:'上手の玉と歩以外をすべて除きます。上手が先に指します。' }
  ];
  const LEVEL_NAME = {1:'入門',2:'初級',3:'中級',4:'上級'};
  const LEVEL_NOTE = {
    1:'ときどき悪手を指します。はじめての方向けです。',
    2:'駒の取り合いは読みます。落ち着いて指せば勝てます。',
    3:'数手先まで読みます（約2秒）。',
    4:'最大で約4.5秒かけて深く読みます。'
  };

  for(let k=1;k<=100;k++){LEVEL_NAME[100+k]='ストーリー';LEVEL_NOTE[100+k]='ストーリーモードのAIです。';}
  const S = {
    cfg: { mode:'ai', level:2, human:0, handicap:'hirate' },
    start: null, snaps: [], recs: [], legal: [], over: null, view: null,
    flipped: false, sel: null, promo: null, hint: null, hintBusy: false, thinking: false,
    eval: null, sound: true, paused: false, times: [0,0], tickAt: Date.now(), tab: 'moves',
    endHidden: false, resignArm: false
  };
  window.NET = { on: false, me: 0, code: '', opponentName: '' };
  window.__shogiS = S;
  const NET = window.NET;
  const cur = () => S.snaps[S.snaps.length - 1];
  const viewPos = () => S.view === null ? cur() : S.snaps[S.view];
  const handi = () => HANDI.find(h => h.id === S.cfg.handicap) || HANDI[0];
  const isHandi = () => S.cfg.handicap !== 'hirate';
  const sideWord = s => isHandi() ? (s === 0 ? '下手' : '上手') : (s === 0 ? '先手' : '後手');
  const sideMark = s => s === 0 ? '▲' : '△';
  function humanTurn() {
    if (NET && NET.on) return !S.over && cur().side === NET.me;
    if (S.cfg.mode === 'online') return !S.over && cur().side === NET.me;
    if (S.cfg.mode === 'pvp') return true;
    if (S.cfg.mode === 'ai') return cur().side === S.cfg.human;
    return false;
  }
  function whoName(s) {
    if (NET && NET.on) return s === NET.me ? 'あなた' : (NET.opponentName || '対戦相手');
    if (S.cfg.mode === 'online') return s === NET.me ? 'あなた' : (NET.opponentName || '対戦相手');
    if (S.cfg.mode === 'pvp') return '';
    if (S.cfg.mode === 'ai' && S.cfg.ranked && window.RK_OPP) return s === S.cfg.human ? 'あなた' : window.RK_OPP.name + '（' + window.RK_OPP.label + '）';
    if (S.cfg.mode === 'ai') return s === S.cfg.human ? 'あなた' : 'AI（' + LEVEL_NAME[S.cfg.level] + '）';
    return 'AI（' + LEVEL_NAME[S.cfg.level] + '）';
  }

  /* ---------- 棋譜表記 ---------- */
  const sqName = sq => FWD[9 - COL[sq]] + KR[ROW[sq] + 1];
  function describeMove(p, m, prevTo, legal) {
    const s = p.side, from = m & 127, to = (m >> 7) & 127, pr = (m >> 14) & 1, drop = from > 80;
    const t = drop ? from - 80 : Math.abs(p.board[from]);
    let suf = '';
    if (drop) {
      if (legal.some(x => (x & 127) <= 80 && ((x >> 7) & 127) === to && Math.abs(p.board[x & 127]) === t)) suf = '打';
    } else {
      const others = [...new Set(legal.filter(x => (x & 127) <= 80 && (x & 127) !== from && ((x >> 7) & 127) === to && Math.abs(p.board[x & 127]) === t).map(x => x & 127))];
      if (others.length) {
        const dir = s === 0 ? 1 : -1, fr = ROW[from], fc = COL[from], tr = ROW[to], tc = COL[to];
        const fwd = (fr - tr) * dir;
        const gold = (t === 4 || t === 5 || (t >= 9 && t <= 12));
        if (gold && fc === tc && fwd > 0) suf = '直';
        else if (others.every(o => COL[o] * dir < fc * dir)) suf = '右';
        else if (others.every(o => COL[o] * dir > fc * dir)) suf = '左';
        else suf = tr === fr ? '寄' : (fwd > 0 ? '上' : '引');
      }
      const canP = CANP[t] && (s === 0 ? (ROW[to] <= 2 || ROW[from] <= 2) : (ROW[to] >= 6 || ROW[from] >= 6));
      if (pr) suf += '成'; else if (canP) suf += '不成';
    }
    const same = prevTo === to;
    const text = sideMark(s) + (same ? '同' : sqName(to)) + NAME[t] + suf;
    const kif = (same ? '同　' : sqName(to)) + NAME[t] + (pr ? '成' : '') + (drop ? '打' : '(' + (9 - COL[from]) + (ROW[from] + 1) + ')');
    return { text, kif, piece: t, from: drop ? 81 : from, to, drop };
  }
  function posKey(p) {
    let k = String(p.side);
    for (let i = 0; i < 81; i++) k += String.fromCharCode(64 + p.board[i] + 16);
    for (let s = 0; s < 2; s++) for (let t = 1; t <= 7; t++) k += String.fromCharCode(48 + p.hand[s][t]);
    return k;
  }

  /* ---------- 進行 ---------- */
  function play(m, silent) {
    const p = cur();
    const prevTo = S.recs.length ? S.recs[S.recs.length - 1].to : -1;
    const d = describeMove(p, m, prevTo, S.legal);
    const np = clonePos(p);
    const cap = make(np, m);
    const gaveCheck = isAttacked(np, np.ksq[np.side], 1 - np.side);
    S.snaps.push(np);
    S.recs.push({ m, text: d.text, kif: d.kif, from: d.from, to: d.to, mover: p.side, cap, check: gaveCheck, piece: d.piece });
    S.sel = null; S.hint = null; S.promo = null; S.endHidden = false;
    S.legal = legalMoves(np, true);
    if (!S.legal.length) S.over = { winner: p.side, kind: 'mate' };
    else checkRepetition();
    if (!silent && window.clack) window.clack();
  }
  function checkRepetition() {
    if (S.cfg.mode === 'ai' || S.cfg.mode === 'aivai') return; // AI戦では千日手で終局させない
    const keys = S.snaps.map(posKey), last = keys[keys.length - 1];
    const idx = []; keys.forEach((k, i) => { if (k === last) idx.push(i); });
    if (idx.length < 4) return;
    const i0 = idx[idx.length - 4], end = keys.length - 1;
    const chk = [true, true];
    for (let i = i0; i < end; i++) { const r = S.recs[i]; if (!r.check) chk[r.mover] = false; }
    if (chk[0] && !chk[1]) S.over = { winner: 1, kind: 'perpetual', loser: 0 };
    else if (chk[1] && !chk[0]) S.over = { winner: 0, kind: 'perpetual', loser: 1 };
    else S.over = { winner: null, kind: 'repeat' };
  }
  function newGame(cfg) {
    cancelAI();
    if (cfg && cfg.mode !== 'online') {
      if (window.NET && window.NET.on) {
        window.NET.on = false;
        if (window.GameServer) GameServer.leave();
      }
    }
    S.cfg = cfg;
    S.start = startPos(handi().rm);
    S.snaps = [S.start]; S.recs = []; S.over = null; S.view = null; S.sel = null; S.promo = null; S.hint = null;
    S.eval = null; S.times = [0, 0]; S.tickAt = Date.now(); S.paused = false; S.endHidden = false; S.resignArm = false;
    S.flipped = (NET && NET.on) ? NET.me === 1 : (cfg.mode === 'ai' && cfg.human === 1);
    S.legal = legalMoves(cur(), true);
    render();
    if (!NET || !NET.on) save();
    if ((!NET || !NET.on) && (cfg.mode === 'ai' || cfg.mode === 'aivai')) maybeAI();
  }
  function popPly() { S.snaps.pop(); S.recs.pop(); }
  function undo() {
    if ((NET && NET.on) || S.cfg.mode === 'online' || S.cfg.mode === 'aivai' || !S.recs.length) return;
    cancelAI(); S.view = null;
    popPly();
    if (S.cfg.mode === 'ai') while (S.recs.length && cur().side !== S.cfg.human) popPly();
    S.over = null; S.sel = null; S.hint = null; S.promo = null; S.eval = null;
    S.legal = legalMoves(cur(), true);
    render(); save(); maybeAI();
  }
  function resign() {
    if (S.over || S.view !== null) return;
    if (NET && NET.on) {
      cancelAI();
      S.over = { winner: 1 - NET.me, kind: 'resign', loser: NET.me };
      S.endHidden = false; S.sel = null; S.promo = null;
      render();
      if (window.GameServer) GameServer.sendResign();
      return;
    }
    const loser = S.cfg.mode === 'ai' ? S.cfg.human : cur().side;
    cancelAI();
    S.over = { winner: 1 - loser, kind: 'resign', loser };
    S.endHidden = false; S.sel = null; S.promo = null;
    render(); save();
  }

  /* ---------- AI（Web Worker。使えない環境では本体スレッドで実行） ---------- */
  let worker = null, jobSeq = 0, useMain = false;
  const jobs = new Map();
  function mkWorker() {
    const el = $('engine');
    const code = el ? el.textContent : '';
    const src = code + '\nself.onmessage=function(e){var d=e.data;var r=think(deser(d.pos),LEVELS[d.level]);r.id=d.id;self.postMessage(r);};';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = e => { const cb = jobs.get(e.data.id); if (cb) { jobs.delete(e.data.id); cb(e.data); } };
    w.onerror = () => {
      useMain = true; worker = null;
      const rest = Array.from(jobs.entries()); jobs.clear();
      rest.forEach(([id, j]) => runMain(j.job, j.cb, id));
    };
    return w;
  }
  function runMain(job, cb, id) {
    setTimeout(() => { const r = think(deser(job.pos), LEVELS[job.level]); r.id = id; cb(r); }, 40);
  }
  function run(job, cb) {
    const id = ++jobSeq;
    if (!useMain) {
      try {
        if (!worker) worker = mkWorker();
        jobs.set(id, Object.assign(function (r) { cb(r); }, { job, cb }));
        worker.postMessage({ id, pos: job.pos, level: job.level });
        return id;
      } catch (e) { useMain = true; worker = null; }
    }
    runMain(job, cb, id);
    return id;
  }
  let aiToken = 0;
  function cancelAI() {
    aiToken++; S.thinking = false; S.hintBusy = false;
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    jobs.clear();
  }
  function repCount(m) { const np = clonePos(cur()); make(np, m); const k = posKey(np); let c = 0; for (const s of S.snaps) if (posKey(s) === k) c++; return c; }
  function avoidRepeat(m) {
    if ((S.cfg.mode !== 'ai' && S.cfg.mode !== 'aivai') || repCount(m) < 1) return m;
    const alts = S.legal.filter(x => repCount(x) < 1);
    return alts.length ? alts[(Math.random() * alts.length) | 0] : m;
  }
  function maybeAI() {
    if ((NET && NET.on) || S.cfg.mode === 'online' || (S.cfg.mode !== 'ai' && S.cfg.mode !== 'aivai') || S.over || S.view !== null || S.paused || humanTurn()) return;
    const token = ++aiToken, t0 = Date.now(), n = S.recs.length;
    S.thinking = true; renderStatus(); renderControls();
    run({ pos: ser(cur()), level: S.cfg.level }, res => {
      if (token !== aiToken || n !== S.recs.length) return;
      const wait = Math.max(0, (S.cfg.mode === 'aivai' ? 700 : 450) - (Date.now() - t0));
      setTimeout(() => {
        if (token !== aiToken || n !== S.recs.length || (NET && NET.on) || (S.cfg.mode !== 'ai' && S.cfg.mode !== 'aivai')) return;
        S.thinking = false;
        let m = res.move;
        if (!S.legal.includes(m)) m = S.legal[(Math.random() * S.legal.length) | 0];
        m = avoidRepeat(m);
        S.eval = res.score;
        play(m);
        render(); save();
        if ((!NET || !NET.on) && (S.cfg.mode === 'ai' || S.cfg.mode === 'aivai')) maybeAI();
      }, wait);
    });
  }
  function hint() {
    if ((NET && NET.on) || S.cfg.mode === 'online' || S.over || S.view !== null || !humanTurn() || S.hintBusy) return;
    const n = S.recs.length;
    S.hintBusy = true; S.hint = null; renderControls(); renderStatus();
    run({ pos: ser(cur()), level: 3 }, res => {
      S.hintBusy = false;
      if (n !== S.recs.length || S.over) { renderControls(); return; }
      if (res.move && S.legal.includes(res.move)) {
        const p = cur();
        const prevTo = S.recs.length ? S.recs[S.recs.length - 1].to : -1;
        const d = describeMove(p, res.move, prevTo, S.legal);
        S.hint = { from: res.move & 127, to: (res.move >> 7) & 127, text: d.text };
        S.eval = res.score;
      }
      render();
    });
  }

  /* ---------- 盤の描画 ---------- */
  function pieceHTML(t, rot, extra) {
    const ch = t === 8 ? (rot ? '玉' : '王') : FACE[t]; // 先手(下)は王将、後手(上)は玉将
    return '<span class="pc' + (rot ? ' rot' : '') + (t > 8 ? ' pro' : '') + (extra || '') + '" style="--k:' + PSZ[t] + '"><span class="pe"></span><span class="pf"><span class="ch">' + ch + '</span></span></span>';
  }
  function matchSel(m) {
    if (!S.sel) return false;
    return S.sel.drop ? (m & 127) === 80 + S.sel.drop : (m & 127) === S.sel.from;
  }
  function renderBoard() {
    const p = viewPos(), fl = S.flipped;
    const n = S.view === null ? S.recs.length : S.view, lr = n ? S.recs[n - 1] : null;
    const live = S.view === null && !S.over;
    const dests = new Map();
    if (S.sel && live) for (const m of S.legal) if (matchSel(m)) dests.set((m >> 7) & 127, p.board[(m >> 7) & 127] !== 0);
    let chkSq = -1;
    if (isAttacked(p, p.ksq[p.side], 1 - p.side)) chkSq = p.ksq[p.side];
    const canTouch = live && humanTurn() && !S.promo;
    let html = '';
    for (let dr = 0; dr < 9; dr++) for (let dc = 0; dc < 9; dc++) {
      const r = fl ? 8 - dr : dr, c = fl ? 8 - dc : dc, sq = r * 9 + c, pc = p.board[sq];
      let cls = 'cell';
      if (dc === 8) cls += ' ec';
      if (dr === 8) cls += ' er';
      if ((dr === 2 || dr === 5) && (dc === 2 || dc === 5)) cls += ' star';
      if (lr && lr.to === sq) cls += ' last';
      else if (lr && lr.from === sq) cls += ' last';
      if (live && S.hint && S.hint.from === sq) cls += ' hintf';
      if (live && S.hint && S.hint.to === sq) cls += ' hintt';
      if (S.sel && S.sel.from === sq && live) cls += ' sel';
      if (chkSq === sq) cls += ' chk';
      if (dests.has(sq)) cls += ' dest' + (dests.get(sq) ? ' cap' : '');
      const own = pc !== 0 && ((pc > 0) === (p.side === 0));
      if (canTouch && (dests.has(sq) || (own && !S.sel) || own)) cls += ' clickable';
      let label = sqName(sq);
      if (pc) label += ' ' + sideWord(pc > 0 ? 0 : 1) + 'の' + NAME[Math.abs(pc)];
      html += '<button type="button" class="' + cls + '" data-sq="' + sq + '" aria-label="' + label + '">' +
        (pc ? pieceHTML(Math.abs(pc), (pc < 0) !== fl) : '') + '<i class="mk"></i></button>';
    }
    $('board').innerHTML = html;
    let f = '', rk = '';
    for (let i = 0; i < 9; i++) { f += '<span>' + FWD[fl ? i + 1 : 9 - i] + '</span>'; rk += '<span>' + KR[fl ? 9 - i : i + 1] + '</span>'; }
    $('files').innerHTML = f; $('ranks').innerHTML = rk;
  }
  function renderHand(el, side) {
    const p = viewPos(), live = S.view === null && !S.over;
    const can = live && humanTurn() && p.side === side && !S.promo;
    let html = '';
    for (const t of HAND_ORDER) {
      const n = p.hand[side][t]; if (!n) continue;
      const sel = S.sel && S.sel.drop === t && p.side === side && live;
      html += '<button type="button" class="hp' + (sel ? ' sel' : '') + (can ? '' : ' idle') + '" data-t="' + t + '" data-side="' + side + '" aria-label="' + sideWord(side) + 'の持ち駒 ' + NAME[t] + ' ' + n + '枚">' +
        pieceHTML(t, false) + (n > 1 ? '<b class="n">' + n + '</b>' : '') + '</button>';
    }
    el.innerHTML = html || '<span class="none">持ち駒なし</span>';
  }
  function fmtTime(ms) { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function renderClocks() {
    const top = S.flipped ? 0 : 1, bot = 1 - top;
    $('clockTop').textContent = fmtTime(S.times[top]); $('clockBottom').textContent = fmtTime(S.times[bot]);
  }
  function renderSeats() {
    const p = viewPos(), top = S.flipped ? 0 : 1, bot = 1 - top;
    [['Top', top], ['Bottom', bot]].forEach(([k, s]) => {
      $('mark' + k).textContent = sideMark(s); $('role' + k).textContent = sideWord(s); $('who' + k).textContent = whoName(s);
      $('seat' + k).classList.toggle('active', !S.over && p.side === s);
    });
    renderHand($('handTop'), top); renderHand($('handBottom'), bot);
    renderClocks();
  }
  function gaugeInfo() {
    if (S.eval === null) return { pct: 50, txt: 'AIの読み' };
    const pct = 100 / (1 + Math.exp(-S.eval / 700));
    let txt;
    if (Math.abs(S.eval) > 90000) txt = (S.eval > 0 ? sideWord(0) : sideWord(1)) + 'の詰み筋';
    else txt = (Math.abs(S.eval) < 60 ? '互角' : (S.eval > 0 ? sideWord(0) : sideWord(1)) + 'が有利') ;
    return { pct, txt };
  }
  function renderStatus() {
    const p = viewPos(), inChk = isAttacked(p, p.ksq[p.side], 1 - p.side);
    let t = '', sub = '';
    if (S.view !== null) { t = S.view + '手目の局面'; sub = '棋譜をたどっています。盤は操作できません。'; }
    else if (S.over) {
      const o = S.over;
      if (o.kind === 'repeat') { t = '千日手（引き分け）'; sub = '同じ局面が4回現れました。'; }
      else if (o.kind === 'perpetual') { t = sideWord(o.winner) + 'の勝ち'; sub = '連続王手の千日手で' + sideWord(o.loser) + 'の反則負けです。'; }
      else if (o.kind === 'resign') { t = sideWord(o.winner) + 'の勝ち'; sub = sideWord(o.loser) + 'が投了しました。'; }
      else { t = sideWord(o.winner) + 'の勝ち'; sub = '詰みです。' + S.recs.length + '手で終局しました。'; }
    } else {
      t = sideMark(p.side) + ' ' + sideWord(p.side) + 'の手番';
      if (S.thinking) sub = 'AIが考えています<span class="dots"><i>.</i><i>.</i><i>.</i></span>';
      else if (S.hintBusy) sub = 'ヒントを考えています<span class="dots"><i>.</i><i>.</i><i>.</i></span>';
      else if (S.hint) sub = 'ヒント: ' + S.hint.text;
      else if (S.paused) sub = '一時停止中です。';
      else if (humanTurn()) sub = S.sel ? '動かす先を選んでください。' : '動かす駒、または持ち駒を選んでください。';
      else if (NET && NET.on) sub = '相手の手番です。指し手を待っています<span class="dots"><i>.</i><i>.</i><i>.</i></span>';
      else sub = '';
    }
    $('turnText').innerHTML = '<span>' + t + '</span>' + (inChk && !S.over && S.view === null ? '<span class="tag">王手</span>' : '');
    $('subText').innerHTML = sub;
    const g = gaugeInfo();
    $('gBar').style.width = g.pct.toFixed(1) + '%';
    $('gL').textContent = sideWord(0); $('gR').textContent = sideWord(1); $('gM').textContent = g.txt;
    // 終局カード
    const showEnd = S.over && !S.endHidden && S.view === null;
    $('endcard').hidden = !showEnd;
    if (showEnd) {
      const o = S.over;
      $('endTitle').textContent = o.winner === null ? '引き分け' : sideWord(o.winner) + 'の勝ち';
      $('endSub').textContent = $('subText').textContent;
    }
  }
  function renderMoves() {
    const box = $('moves');
    if (!S.recs.length) { box.innerHTML = '<div class="empty">まだ指し手がありません。</div>'; }
    else {
      const on = S.view === null ? S.recs.length : S.view;
      box.innerHTML = S.recs.map((r, i) => '<button type="button" class="mv' + (i + 1 === on ? ' on' : '') + '" data-i="' + i + '"><small>' + (i + 1) + '</small><span>' + r.text + '</span></button>').join('');
      if (S.view === null) box.scrollTop = box.scrollHeight;
      else { const el = box.querySelector('.on'); if (el) el.scrollIntoView({ block: 'nearest' }); }
    }
    const viewing = S.view !== null;
    $('viewbar').hidden = !viewing;
    if (viewing) $('viewText').textContent = S.view + '手目を表示中';
    const total = S.snaps.length - 1, pos = S.view === null ? total : S.view;
    $('nFirst').disabled = pos <= 0; $('nPrev').disabled = pos <= 0;
    $('nNext').disabled = pos >= total; $('nLast').disabled = pos >= total;
  }
  function renderControls() {
    const live = S.view === null, mode = S.cfg.mode;
    $('bUndo').disabled = (NET && NET.on) || mode === 'online' || mode === 'aivai' || !S.recs.length;
    $('bHint').disabled = (NET && NET.on) || mode === 'online' || S.over || !live || !humanTurn() || S.hintBusy;
    $('bResign').disabled = S.over || !live || mode === 'aivai';
    $('bResign').textContent = S.resignArm ? '本当に投了する' : '投了';
    $('bResign').classList.toggle('arm', S.resignArm);
    $('bPause').hidden = (NET && NET.on) || mode === 'online' || mode !== 'aivai';
    $('bPause').textContent = S.paused ? '再開' : '一時停止';
    $('bPause').disabled = !!S.over;
    $('bSound').textContent = S.sound ? '音 ON' : '音 OFF';
    $('bCopy').disabled = !S.recs.length;
  }
  function renderPromo() {
    const el = $('promo');
    if (!S.promo) { el.hidden = true; el.innerHTML = ''; return; }
    const t = S.promo.t;
    el.innerHTML = '<div class="dlg" role="dialog" aria-label="成りますか"><p style="margin-bottom:8px">成りますか？</p><div class="choices">' +
      '<button type="button" class="choice" data-pro="1">' + pieceHTML(t + 8, false) + '<b>成る</b></button>' +
      '<button type="button" class="choice" data-pro="0">' + pieceHTML(t, false) + '<b>成らない</b></button></div></div>';
    el.hidden = false;
    const first = el.querySelector('.choice'); if (first) first.focus();
  }
  function fitBoard() {
    const w = $('board').clientWidth;
    if (w > 0) $('frame').style.setProperty('--cell', (w / 9).toFixed(2) + 'px');
  }
  function render() {
    renderBoard(); fitBoard(); renderSeats(); renderStatus(); renderMoves(); renderControls(); renderPromo();
  }

  /* ---------- 操作 ---------- */
  function onCell(sq) {
    if (S.view !== null || S.over || !humanTurn() || S.promo) return;
    const p = cur(), pc = p.board[sq], own = pc !== 0 && ((pc > 0) === (p.side === 0));
    if (S.sel) {
      const targets = S.legal.filter(m => matchSel(m) && ((m >> 7) & 127) === sq);
      if (targets.length === 1) { finishMove(targets[0]); return; }
      if (targets.length > 1) {
        const t = S.sel.drop ? S.sel.drop : Math.abs(p.board[S.sel.from]);
        S.promo = { t, moves: targets }; render(); return;
      }
      if (own && !(S.sel.from === sq)) { S.sel = { from: sq }; S.hint = null; render(); return; }
      S.sel = null; render(); return;
    }
    if (own) { S.sel = { from: sq }; S.hint = null; render(); }
  }
  function finishMove(m) {
    play(m);
    render();
    if (NET && NET.on) {
      if (window.GameServer) GameServer.sendMove(m, { ply: S.recs.length });
    } else {
      save();
      if (S.cfg.mode === 'ai') maybeAI();
    }
  }
  function onHand(side, t) {
    if (S.view !== null || S.over || !humanTurn() || S.promo) return;
    const p = cur();
    if (p.side !== side || !p.hand[side][t]) return;
    if (S.sel && S.sel.drop === t) S.sel = null; else { S.sel = { drop: t }; S.hint = null; }
    render();
  }
  $('board').addEventListener('click', e => {
    const b = e.target.closest('.cell'); if (b) onCell(+b.dataset.sq);
  });
  ['handTop', 'handBottom'].forEach(id => $(id).addEventListener('click', e => {
    const b = e.target.closest('.hp'); if (b) onHand(+b.dataset.side, +b.dataset.t);
  }));
  $('promo').addEventListener('click', e => {
    const b = e.target.closest('.choice'); if (!b || !S.promo) return;
    const wantPro = b.dataset.pro === '1', mv = S.promo.moves.find(m => !!((m >> 14) & 1) === wantPro);
    S.promo = null; if (mv !== undefined) finishMove(mv); else render();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (S.promo) { S.promo = null; render(); }
      else if (S.sel) { S.sel = null; render(); }
    }
  });
  $('bUndo').addEventListener('click', () => window.undo());
  $('bHint').addEventListener('click', () => window.hint());
  $('bFlip').addEventListener('click', () => { S.flipped = !S.flipped; render(); save(); });
  let resignTimer = null;
  $('bResign').addEventListener('click', () => {
    if (!S.resignArm) {
      S.resignArm = true; renderControls();
      clearTimeout(resignTimer); resignTimer = setTimeout(() => { S.resignArm = false; renderControls(); }, 4000);
    } else { clearTimeout(resignTimer); S.resignArm = false; resign(); }
  });
  $('bPause').addEventListener('click', () => {
    S.paused = !S.paused;
    if (S.paused) { cancelAI(); } else maybeAI();
    render();
  });
  $('bSound').addEventListener('click', () => { S.sound = !S.sound; renderControls(); if (S.sound && window.clack) window.clack(); save(); });
  $('bCopy').addEventListener('click', copyKifu);
  $('endCopy').addEventListener('click', copyKifu);
  $('endX').addEventListener('click', () => { S.endHidden = true; renderStatus(); });
  $('endNew').addEventListener('click', () => { S.endHidden = true; renderStatus(); setTab('set'); $('paneSet').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  $('moves').addEventListener('click', e => {
    const b = e.target.closest('.mv'); if (!b) return;
    goView(+b.dataset.i + 1);
  });
  function goView(i) {
    const total = S.snaps.length - 1;
    if (i >= total) { S.view = null; } else { S.view = Math.max(0, i); }
    S.sel = null; S.promo = null; render();
  }
  $('nFirst').addEventListener('click', () => goView(0));
  $('nPrev').addEventListener('click', () => goView((S.view === null ? S.snaps.length - 1 : S.view) - 1));
  $('nNext').addEventListener('click', () => goView((S.view === null ? S.snaps.length - 1 : S.view) + 1));
  $('nLast').addEventListener('click', () => goView(S.snaps.length));
  $('bResume').addEventListener('click', () => {
    if (S.view === null) return;
    cancelAI();
    const keep = S.view;
    S.snaps = S.snaps.slice(0, keep + 1); S.recs = S.recs.slice(0, keep);
    S.view = null; S.over = null; S.sel = null; S.hint = null;
    S.legal = legalMoves(cur(), true);
    render(); save(); maybeAI();
  });

  /* ---------- 棋譜テキスト ---------- */
  function kifuText() {
    const L = ['# 将棋道場 の棋譜', '手合割：' + handi().name, sideWord(0) + '：' + (whoName(0) || '対局者'), sideWord(1) + '：' + (whoName(1) || '対局者'), '手数----指手---------消費時間--'];
    S.recs.forEach((r, i) => L.push(String(i + 1).padStart(4, ' ') + ' ' + r.kif));
    if (S.over) {
      const o = S.over;
      L.push(String(S.recs.length + 1).padStart(4, ' ') + ' ' + (o.kind === 'mate' ? '詰み' : o.kind === 'resign' ? '投了' : o.kind === 'repeat' ? '千日手' : '反則負け'));
    }
    return L.join('\n');
  }
  function copyKifu() {
    if (!S.recs.length) return;
    const text = kifuText(), ta = $('kifuTa');
    ta.value = text;
    const fallback = () => { ta.hidden = false; ta.focus(); ta.select(); toast('棋譜を選択しました。コピーしてください'); };
    try {
      navigator.clipboard.writeText(text).then(() => { ta.hidden = true; toast('棋譜をコピーしました'); }, fallback);
    } catch (e) { fallback(); }
  }
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2300);
  }

  /* ---------- 音 ---------- */
  let actx = null;
  function clack() {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(85, t + .07);
      g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .13);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .14);
      const nb = actx.createBuffer(1, 900, actx.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 140);
      const ns = actx.createBufferSource(), ng = actx.createGain(); ng.gain.value = .45;
      ns.buffer = nb; ns.connect(ng); ng.connect(actx.destination); ns.start(t);
    } catch (e) {}
  }

  /* ---------- タブと設定 ---------- */
  function setTab(name) {
    S.tab = name;
    $('tabMoves').setAttribute('aria-selected', name === 'moves'); $('tabSet').setAttribute('aria-selected', name === 'set');
    $('paneMoves').hidden = name !== 'moves'; $('paneSet').hidden = name !== 'set';
  }
  $('tabMoves').addEventListener('click', () => setTab('moves'));
  $('tabSet').addEventListener('click', () => setTab('set'));
  $('handi').innerHTML = HANDI.map(h => '<option value="' + h.id + '">' + h.name + '</option>').join('');
  function readForm() {
    const f = $('setForm');
    return {
      mode: f.mode.value, human: +f.human.value, level: +f.level.value, handicap: $('handi').value
    };
  }
  function syncForm() {
    const c = readForm(), hd = HANDI.find(h => h.id === c.handicap), hc = c.handicap !== 'hirate';
    $('sideLab0').textContent = hc ? '下手（先に指さない）' : '先手（先に指す）';
    $('sideLab1').textContent = hc ? '上手（先に指す）' : '後手';
    $('fSide').hidden = c.mode !== 'ai';
    $('fLevel').hidden = c.mode === 'pvp';
    $('levelNote').textContent = LEVEL_NOTE[c.level];
    $('handiNote').textContent = hd.desc;
  }
  $('setForm').addEventListener('change', syncForm);
  $('setForm').addEventListener('submit', e => {
    e.preventDefault();
    newGame(readForm()); setTab('moves');
    toast('対局を始めました');
  });
  function applyCfgToForm(c) {
    const f = $('setForm');
    f.mode.value = c.mode; f.human.value = String(c.human); f.level.value = String(c.level); $('handi').value = c.handicap;
    syncForm();
  }

  /* ---------- 保存と復元 ---------- */
  const SAVE_KEY = 'shogi-dojo-v1';
  function save() {
    if ((window.NET && window.NET.on) || (S.cfg && S.cfg.mode === 'online')) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        cfg: S.cfg, moves: S.recs.map(r => r.m), flipped: S.flipped, sound: S.sound, times: S.times,
        over: S.over && S.over.kind === 'resign' ? S.over : null
      }));
    } catch (e) {}
  }
  function restore() {
    try {
      const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || !d.cfg || d.cfg.mode === 'online' || !Array.isArray(d.moves) || !HANDI.some(h => h.id === d.cfg.handicap)) return false;
      S.cfg = d.cfg; S.sound = d.sound !== false;
      S.start = startPos(handi().rm); S.snaps = [S.start]; S.recs = []; S.over = null; S.view = null;
      S.legal = legalMoves(cur(), true);
      for (const m of d.moves) {
        if (!S.legal.includes(m)) { S.snaps = [S.start]; S.recs = []; S.over = null; S.legal = legalMoves(cur(), true); return false; }
        play(m, true);
      }
      if (!S.over && d.over && d.over.kind === 'resign') S.over = d.over;
      S.flipped = !!d.flipped; S.times = Array.isArray(d.times) ? d.times : [0, 0];
      return true;
    } catch (e) { return false; }
  }

  /* ---------- 持ち時間表示 ---------- */
  setInterval(() => {
    const now = Date.now(), dt = now - S.tickAt; S.tickAt = now;
    if (!S.over && S.view === null && !S.paused && S.recs.length + 1 > 0 && dt < 2000) { S.times[cur().side] += dt; renderClocks(); }
  }, 500);

  /* ---------- 起動 ---------- */
  if (typeof ResizeObserver !== 'undefined') { try { new ResizeObserver(fitBoard).observe($('board')); } catch (e) {} }
  window.addEventListener('resize', fitBoard);
  if (!restore()) {
    S.start = startPos([]); S.snaps = [S.start]; S.recs = []; S.legal = legalMoves(cur(), true);
  }
  applyCfgToForm(S.cfg);
  render();
  maybeAI();
  