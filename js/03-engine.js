
  /* ===================== 将棋エンジン（盤面・指し手生成・探索） ===================== */
  const ROW = new Uint8Array(81), COL = new Uint8Array(81);
  for (let i = 0; i < 81; i++) { ROW[i] = (i / 9) | 0; COL[i] = i % 9; }
  // 駒: 1歩 2香 3桂 4銀 5金 6角 7飛 8玉 / 成り = +8 (9と 10杏 11圭 12全 14馬 15龍)。先手は正、後手は負。
  const VAL = [0,100,300,350,450,500,800,1000,0,600,550,550,550,0,1050,1250];
  const HV  = [0,115,330,380,490,540,900,1120,0,0,0,0,0,0,0,0];
  const CANP = [0,1,1,1,1,0,1,1,0,0,0,0,0,0,0,0];
  const GOLD = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,0]];
  const DIAG = [[-1,-1],[-1,1],[1,-1],[1,1]], ORTH = [[-1,0],[1,0],[0,-1],[0,1]];
  const STEPS = [], SLIDES = [];
  for (let i = 0; i < 16; i++) { STEPS[i] = []; SLIDES[i] = []; }
  STEPS[1] = [[-1,0]];
  SLIDES[2] = [[-1,0]];
  STEPS[3] = [[-2,-1],[-2,1]];
  STEPS[4] = [[-1,-1],[-1,0],[-1,1],[1,-1],[1,1]];
  [5,9,10,11,12].forEach(t => STEPS[t] = GOLD);
  SLIDES[6] = DIAG; SLIDES[7] = ORTH;
  STEPS[8] = DIAG.concat(ORTH);
  SLIDES[14] = DIAG; STEPS[14] = ORTH;
  SLIDES[15] = ORTH; STEPS[15] = DIAG;
  const ASTEP = [], ASL = [];
  for (let t = 0; t < 16; t++) {
    ASTEP[t] = new Uint8Array(9); ASL[t] = new Uint8Array(9);
    if (t !== 3) STEPS[t].forEach(d => ASTEP[t][(d[0]+1)*3 + d[1]+1] = 1);
    SLIDES[t].forEach(d => ASL[t][(d[0]+1)*3 + d[1]+1] = 1);
  }
  const DIRS8 = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];

  function Pos() {
    this.board = new Int8Array(81);
    this.hand = [new Int8Array(8), new Int8Array(8)];
    this.side = 0; this.ksq = [0, 0]; this.mat = 0;
  }
  function recalc(p) {
    p.mat = 0;
    for (let sq = 0; sq < 81; sq++) {
      const pc = p.board[sq]; if (!pc) continue;
      const t = pc > 0 ? pc : -pc;
      if (t === 8) p.ksq[pc > 0 ? 0 : 1] = sq;
      p.mat += (pc > 0 ? 1 : -1) * VAL[t];
    }
    for (let s = 0; s < 2; s++) for (let t = 1; t <= 7; t++) p.mat += (s === 0 ? 1 : -1) * HV[t] * p.hand[s][t];
  }
  function clonePos(p) {
    const q = new Pos();
    q.board.set(p.board); q.hand[0].set(p.hand[0]); q.hand[1].set(p.hand[1]);
    q.side = p.side; q.ksq[0] = p.ksq[0]; q.ksq[1] = p.ksq[1]; q.mat = p.mat;
    return q;
  }
  function ser(p) { return { b: Array.from(p.board), h: [Array.from(p.hand[0]), Array.from(p.hand[1])], s: p.side }; }
  function deser(o) {
    const p = new Pos(); p.board.set(o.b); p.hand[0].set(o.h[0]); p.hand[1].set(o.h[1]); p.side = o.s; recalc(p); return p;
  }
  const BACK = [2,3,4,5,8,5,4,3,2];
  function startPos(removed) {
    const p = new Pos();
    for (let c = 0; c < 9; c++) { p.board[c] = -BACK[c]; p.board[72 + c] = BACK[c]; p.board[18 + c] = -1; p.board[54 + c] = 1; }
    p.board[10] = -7; p.board[16] = -6; p.board[64] = 6; p.board[70] = 7;
    for (const rc of removed) p.board[rc[0] * 9 + rc[1]] = 0;
    p.side = removed.length ? 1 : 0;
    recalc(p);
    return p;
  }

  function make(p, m) {
    const from = m & 127, to = (m >> 7) & 127, s = p.side, sg = s === 0 ? 1 : -1;
    let cap = 0;
    if (from > 80) {
      const t = from - 80;
      p.hand[s][t]--; p.board[to] = sg * t;
      p.mat += sg * (VAL[t] - HV[t]);
    } else {
      const pc = p.board[from]; cap = p.board[to];
      p.board[from] = 0;
      let np = pc;
      if ((m >> 14) & 1) { np = pc > 0 ? pc + 8 : pc - 8; p.mat += sg * (VAL[np > 0 ? np : -np] - VAL[pc > 0 ? pc : -pc]); }
      p.board[to] = np;
      if ((pc > 0 ? pc : -pc) === 8) p.ksq[s] = to;
      if (cap) {
        const ct = cap > 0 ? cap : -cap, base = ct > 8 ? ct - 8 : ct;
        p.hand[s][base]++;
        p.mat += sg * (VAL[ct] + HV[base]);
      }
    }
    p.side ^= 1;
    return cap;
  }
  function unmake(p, m, cap) {
    p.side ^= 1;
    const s = p.side, sg = s === 0 ? 1 : -1, from = m & 127, to = (m >> 7) & 127;
    if (from > 80) {
      const t = from - 80;
      p.board[to] = 0; p.hand[s][t]++;
      p.mat -= sg * (VAL[t] - HV[t]);
    } else {
      let pc = p.board[to];
      if ((m >> 14) & 1) {
        const orig = pc > 0 ? pc - 8 : pc + 8;
        p.mat -= sg * (VAL[pc > 0 ? pc : -pc] - VAL[orig > 0 ? orig : -orig]);
        pc = orig;
      }
      p.board[from] = pc; p.board[to] = cap;
      if ((pc > 0 ? pc : -pc) === 8) p.ksq[s] = from;
      if (cap) {
        const ct = cap > 0 ? cap : -cap, base = ct > 8 ? ct - 8 : ct;
        p.hand[s][base]--;
        p.mat -= sg * (VAL[ct] + HV[base]);
      }
    }
  }

  function isAttacked(p, sq, by) {
    const b = p.board, r = ROW[sq], c = COL[sq], m = by === 0 ? 1 : -1, kn = by === 0 ? 3 : -3;
    const kr = r + 2 * m;
    if (kr >= 0 && kr < 9) {
      if (c > 0 && b[kr * 9 + c - 1] === kn) return true;
      if (c < 8 && b[kr * 9 + c + 1] === kn) return true;
    }
    for (let i = 0; i < 8; i++) {
      const a = DIRS8[i][0], bb = DIRS8[i][1];
      const d = ((-a * m) + 1) * 3 + (-bb + 1);
      let rr = r + a, cc = c + bb, k = 1;
      while (rr >= 0 && rr < 9 && cc >= 0 && cc < 9) {
        const pc = b[rr * 9 + cc];
        if (pc !== 0) {
          if ((pc > 0) === (by === 0)) {
            const t = pc > 0 ? pc : -pc;
            if (ASL[t][d] || (k === 1 && ASTEP[t][d])) return true;
          }
          break;
        }
        rr += a; cc += bb; k++;
      }
    }
    return false;
  }

  function addMove(mv, n, from, to, t, s, tr, fr, full) {
    if (CANP[t]) {
      const inZone = s === 0 ? (tr <= 2 || fr <= 2) : (tr >= 6 || fr >= 6);
      if (inZone) {
        mv[n++] = from | (to << 7) | (1 << 14);
        let forced = false;
        if (t === 1 || t === 2) forced = s === 0 ? tr === 0 : tr === 8;
        else if (t === 3) forced = s === 0 ? tr <= 1 : tr >= 7;
        if (!forced && (full || !(t === 1 || t === 6 || t === 7))) mv[n++] = from | (to << 7);
        return n;
      }
    }
    mv[n++] = from | (to << 7);
    return n;
  }
  function gen(p, mv, caps, full) {
    const b = p.board, s = p.side, m = s === 0 ? 1 : -1;
    let n = 0;
    for (let sq = 0; sq < 81; sq++) {
      const pc = b[sq];
      if (pc === 0 || (pc > 0) !== (s === 0)) continue;
      const t = pc > 0 ? pc : -pc, r = ROW[sq], c = COL[sq];
      const st = STEPS[t];
      for (let i = 0; i < st.length; i++) {
        const rr = r + st[i][0] * m, cc = c + st[i][1];
        if (rr < 0 || rr > 8 || cc < 0 || cc > 8) continue;
        const to = rr * 9 + cc, tp = b[to];
        if (tp !== 0 && (tp > 0) === (s === 0)) continue;
        if (caps && tp === 0) continue;
        n = addMove(mv, n, sq, to, t, s, rr, r, full);
      }
      const sl = SLIDES[t];
      for (let i = 0; i < sl.length; i++) {
        const dr = sl[i][0] * m, dc = sl[i][1];
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 9 && cc >= 0 && cc < 9) {
          const to = rr * 9 + cc, tp = b[to];
          if (tp !== 0 && (tp > 0) === (s === 0)) break;
          if (tp === 0) { if (!caps) n = addMove(mv, n, sq, to, t, s, rr, r, full); }
          else { n = addMove(mv, n, sq, to, t, s, rr, r, full); break; }
          rr += dr; cc += dc;
        }
      }
    }
    if (!caps) {
      const h = p.hand[s];
      let any = false;
      for (let t = 1; t <= 7; t++) if (h[t]) any = true;
      if (any) {
        let pawnMask = 0;
        const own = s === 0 ? 1 : -1;
        if (h[1]) for (let sq = 0; sq < 81; sq++) if (b[sq] === own) pawnMask |= 1 << COL[sq];
        for (let sq = 0; sq < 81; sq++) {
          if (b[sq] !== 0) continue;
          const r = ROW[sq];
          for (let t = 1; t <= 7; t++) {
            if (!h[t]) continue;
            if (t === 1) { if (pawnMask & (1 << COL[sq])) continue; if (s === 0 ? r === 0 : r === 8) continue; }
            else if (t === 2) { if (s === 0 ? r === 0 : r === 8) continue; }
            else if (t === 3) { if (s === 0 ? r <= 1 : r >= 7) continue; }
            mv[n++] = (80 + t) | (sq << 7);
          }
        }
      }
    }
    return n;
  }
  function hasLegal(p) {
    const buf = new Int32Array(1000), n = gen(p, buf, false, true), s = p.side;
    for (let i = 0; i < n; i++) {
      const m = buf[i], cap = make(p, m), ok = !isAttacked(p, p.ksq[s], s ^ 1);
      unmake(p, m, cap);
      if (ok) return true;
    }
    return false;
  }
  // 合法手（王手放置・二歩・打ち歩詰め・行き所のない駒を除く）
  function legalMoves(p, full) {
    const buf = new Int32Array(1000), n = gen(p, buf, false, full), out = [], s = p.side;
    for (let i = 0; i < n; i++) {
      const m = buf[i], cap = make(p, m);
      let ok = !isAttacked(p, p.ksq[s], s ^ 1);
      if (ok && (m & 127) === 81 && isAttacked(p, p.ksq[s ^ 1], s) && !hasLegal(p)) ok = false;
      unmake(p, m, cap);
      if (ok) out.push(m);
    }
    return out;
  }

  function evaluate(p) {
    const b = p.board, kb = p.ksq[0], kw = p.ksq[1];
    const kbr = ROW[kb], kbc = COL[kb], kwr = ROW[kw], kwc = COL[kw];
    let sc = p.mat;
    for (let sq = 0; sq < 81; sq++) {
      const pc = b[sq]; if (!pc) continue;
      const r = ROW[sq], c = COL[sq];
      if (pc > 0) {
        if (pc === 1) sc += 4 * (6 - r);
        else if (pc === 8) { if (r < 6) sc -= 30 * (6 - r); }
        else {
          if (pc === 4 || pc === 5 || (pc >= 9 && pc <= 12)) {
            const d = Math.max(Math.abs(r - kbr), Math.abs(c - kbc));
            if (d <= 2) sc += 18;
          }
          if (pc !== 5) { const d = Math.max(Math.abs(r - kwr), Math.abs(c - kwc)); if (d < 6) sc += (6 - d) * 4; }
        }
      } else {
        if (pc === -1) sc -= 4 * (r - 2);
        else if (pc === -8) { if (r > 2) sc += 30 * (r - 2); }
        else {
          if (pc === -4 || pc === -5 || (pc <= -9 && pc >= -12)) {
            const d = Math.max(Math.abs(r - kwr), Math.abs(c - kwc));
            if (d <= 2) sc -= 18;
          }
          if (pc !== -5) { const d = Math.max(Math.abs(r - kbr), Math.abs(c - kbc)); if (d < 6) sc += (6 - d) * 4; }
        }
      }
    }
    return p.side === 0 ? sc : -sc;
  }

  const MATE = 100000, INF = 1000000, MAXBUF = 96;
  const MVB = [], SCB = [], killers = [];
  for (let i = 0; i < MAXBUF; i++) { MVB.push(new Int32Array(1000)); SCB.push(new Int32Array(1000)); killers.push([0, 0]); }
  let nodes = 0, deadline = 0, stopped = false, maxPly = 8;

  function scoreMoves(p, mv, sc, n, ply) {
    const b = p.board, k = killers[ply];
    for (let i = 0; i < n; i++) {
      const m = mv[i], from = m & 127, to = (m >> 7) & 127, cap = b[to];
      let v = 0;
      if (cap !== 0) {
        const ct = cap > 0 ? cap : -cap;
        const at = from > 80 ? 0 : (b[from] > 0 ? b[from] : -b[from]);
        v = 100000 + VAL[ct] * 16 - VAL[at];
      } else if (m === k[0]) v = 90000;
      else if (m === k[1]) v = 80000;
      if ((m >> 14) & 1) v += 5000;
      sc[i] = v;
    }
  }
  function qsearch(p, alpha, beta, ply, qd) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) stopped = true;
    if (stopped) return 0;
    const stand = evaluate(p);
    if (stand >= beta) return stand;
    if (qd >= 8) return stand;
    if (stand > alpha) alpha = stand;
    const mv = MVB[ply], sc = SCB[ply], s = p.side;
    const n = gen(p, mv, true, false);
    scoreMoves(p, mv, sc, n, ply);
    for (let i = 0; i < n; i++) {
      let bi = i, bv = sc[i];
      for (let j = i + 1; j < n; j++) if (sc[j] > bv) { bv = sc[j]; bi = j; }
      if (bi !== i) { const tm = mv[i]; mv[i] = mv[bi]; mv[bi] = tm; const ts = sc[i]; sc[i] = sc[bi]; sc[bi] = ts; }
      const m = mv[i], cap = make(p, m);
      if (isAttacked(p, p.ksq[s], s ^ 1)) { unmake(p, m, cap); continue; }
      const v = -qsearch(p, -beta, -alpha, ply + 1, qd + 1);
      unmake(p, m, cap);
      if (stopped) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function negamax(p, depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) stopped = true;
    if (stopped) return 0;
    const s = p.side, chk = isAttacked(p, p.ksq[s], s ^ 1);
    if (depth <= 0) {
      if (chk && ply < maxPly) depth = 1;
      else return qsearch(p, alpha, beta, ply, 0);
    }
    const mv = MVB[ply], sc = SCB[ply];
    const n = gen(p, mv, false, false);
    scoreMoves(p, mv, sc, n, ply);
    let best = -INF, legal = 0;
    for (let i = 0; i < n; i++) {
      let bi = i, bv = sc[i];
      for (let j = i + 1; j < n; j++) if (sc[j] > bv) { bv = sc[j]; bi = j; }
      if (bi !== i) { const tm = mv[i]; mv[i] = mv[bi]; mv[bi] = tm; const ts = sc[i]; sc[i] = sc[bi]; sc[bi] = ts; }
      const m = mv[i], cap = make(p, m);
      if (isAttacked(p, p.ksq[s], s ^ 1)) { unmake(p, m, cap); continue; }
      legal++;
      const v = -negamax(p, depth - 1, -beta, -alpha, ply + 1);
      unmake(p, m, cap);
      if (stopped) return 0;
      if (v > best) {
        best = v;
        if (v > alpha) {
          alpha = v;
          if (alpha >= beta) {
            if (cap === 0) { const k = killers[ply]; if (k[0] !== m) { k[1] = k[0]; k[0] = m; } }
            break;
          }
        }
      }
    }
    if (legal === 0) return -MATE + ply;
    return best;
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  const LEVELS = {
    1: { depth: 1, time: 250,  noise: 380, rand: 0.12 },
    2: { depth: 2, time: 600,  noise: 80,  rand: 0 },
    3: { depth: 7, time: 1600, noise: 0,   rand: 0 },
    4: { depth: 9, time: 4500, noise: 0,   rand: 0 }
  };
  LEVELS[100] = { depth: 1, time: 200, noise: 1200, rand: .55 };
  for(let k=1;k<=100;k++){LEVELS[100+k]={depth:k<8?1:k<22?2:k<38?3:k<54?4:k<70?5:k<85?7:9,time:Math.round(200+k*40),noise:k<60?Math.round(420*(1-k/60)):0,rand:k<20?.3*(1-k/20):0}}
  function think(p, cfg) {
    const t0 = Date.now();
    deadline = t0 + cfg.time; nodes = 0; stopped = false;
    for (let i = 0; i < killers.length; i++) { killers[i][0] = 0; killers[i][1] = 0; }
    const s = p.side, sg = s === 0 ? 1 : -1;
    const root = legalMoves(p, false);
    if (!root.length) return { move: 0, score: -MATE * sg, depth: 0, nodes: 0 };
    if (root.length === 1) return { move: root[0], score: evaluate(p) * sg, depth: 0, nodes: 0 };
    shuffle(root);
    if (cfg.rand && Math.random() < cfg.rand) return { move: root[0], score: evaluate(p) * sg, depth: 0, nodes: 0 };
    let order = root.slice(), best = order[0], bestScore = 0, reached = 0, lastRes = null;
    for (let d = 1; d <= cfg.depth; d++) {
      maxPly = d + 6;
      const res = []; let alpha = -INF, curBest = 0, curScore = -INF, aborted = false;
      for (let i = 0; i < order.length; i++) {
        const m = order[i], cap = make(p, m);
        const v = cfg.noise > 0 ? -negamax(p, d - 1, -INF, INF, 1) : -negamax(p, d - 1, -INF, -alpha, 1);
        unmake(p, m, cap);
        if (stopped) { aborted = true; break; }
        res.push([m, v]);
        if (v > curScore) { curScore = v; curBest = m; if (v > alpha) alpha = v; }
      }
      if (aborted) { if (curBest && !cfg.noise) { best = curBest; bestScore = curScore; } break; }
      best = curBest; bestScore = curScore; reached = d; lastRes = res;
      res.sort((a, b) => b[1] - a[1]);
      order = res.map(x => x[0]);
      if (Math.abs(curScore) > MATE - 300) break;
      if (Date.now() - t0 > cfg.time * 0.45) break;
    }
    if (cfg.noise > 0 && lastRes) {
      let bv = -INF;
      for (const r of lastRes) {
        const v = r[1] + (Math.random() * 2 - 1) * cfg.noise;
        if (v > bv) { bv = v; best = r[0]; bestScore = r[1]; }
      }
    }
    return { move: best, score: bestScore * sg, depth: reached, nodes: nodes };
  }
  