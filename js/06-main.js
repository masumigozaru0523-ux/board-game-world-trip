
  (function(){
  /* ============ 音：駒音・和楽BGM（すべてWebAudioで生成） ============ */
  let ac,sfx,bgm,rev;const BG={on:true,run:false,t:0,step:0};
  function AC(){if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();sfx=ac.createGain();sfx.gain.value=.9;sfx.connect(ac.destination);
   bgm=ac.createGain();bgm.gain.value=.5;rev=ac.createConvolver();const n=ac.sampleRate*2.6,b=ac.createBuffer(2,n,ac.sampleRate);
   for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3)}
   rev.buffer=b;const rg=ac.createGain();rg.gain.value=.5;bgm.connect(ac.destination);bgm.connect(rev);rev.connect(rg);rg.connect(ac.destination)}
   if(ac.state==='suspended')ac.resume();return ac}
  function noise(t,dur,f,q,vol,dest){const n=Math.max(1,ac.sampleRate*dur|0),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
   for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/n*7);const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();
   s.buffer=b;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;g.gain.value=vol;s.connect(fl);fl.connect(g);g.connect(dest);s.start(t)}
  function tone(t,f0,f1,dur,vol,dest,type){const o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur*.6);
   g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(dest);o.start(t);o.stop(t+dur+.02)}
  /* 駒を打つ「パチッ」：高い木の衝撃＋盤（榧）の胴鳴り */
  window.clack=function(strong){if(!S.sound)return;try{AC();const t=ac.currentTime,v=.85+Math.random()*.3,r=S.recs[S.recs.length-1];
   noise(t,.03,2600*v,1.4,.9,sfx);noise(t,.09,1500*v,3,.55,sfx);
   tone(t,520*v,300*v,.12,.35,sfx,'triangle');tone(t,190*v,95,.28,.5,sfx);tone(t+.004,90,60,.35,.45,sfx);
   if(r&&r.cap){noise(t+.11,.05,2000,2,.45,sfx);tone(t+.11,380,240,.1,.2,sfx,'triangle')}}catch(e){}};
  function tick(){if(!S.sound)return;try{AC();const t=ac.currentTime;noise(t,.025,3200,2,.35,sfx);tone(t,700,500,.05,.1,sfx,'triangle')}catch(e){}}
  function taiko(t,vol){tone(t,150,48,.9,vol||.9,bgm,'sine');tone(t,95,42,1.2,(vol||.9)*.7,bgm);noise(t,.12,600,.8,(vol||.9)*.5,bgm)}
  window.__taiko=()=>{AC();taiko(ac.currentTime,.9)};
  const kc={};function koto(f){if(kc[f])return kc[f];const sr=ac.sampleRate,n=sr*2.4|0,b=ac.createBuffer(1,n,sr),d=b.getChannelData(0),N=Math.round(sr/f),a=new Float32Array(N);
   for(let i=0;i<N;i++)a[i]=Math.random()*2-1;let p=0;for(let i=0;i<n;i++){const q=(p+1)%N;d[i]=a[p];a[p]=(a[p]+a[q])*.4985;p=q}return kc[f]=b}
  function pluck(t,f,vol){const s=ac.createBufferSource(),g=ac.createGain();s.buffer=koto(f);g.gain.value=vol;s.connect(g);g.connect(bgm);s.start(t)}
  function shaku(t,f,dur,vol){const o=ac.createOscillator(),o2=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();
   o.type='sine';o2.type='triangle';o.frequency.setValueAtTime(f*.97,t);o.frequency.linearRampToValueAtTime(f,t+.25);o2.frequency.value=f*2;l.frequency.value=5;lg.gain.value=f*.012;l.connect(lg);lg.connect(o.frequency);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);g.gain.linearRampToValueAtTime(0,t+dur);const g2=ac.createGain();g2.gain.value=.12;o2.connect(g2);g2.connect(g);o.connect(g);g.connect(bgm);
   [o,o2,l].forEach(x=>{x.start(t);x.stop(t+dur+.05)});noise(t,dur,f*3,2,vol*.25,bgm)}
  /* 都節音階（D E♭ G A B♭）。琴のアルペジオ＋尺八＋低い鼓動 */
  const SC=[0,1,5,7,8],F=m=>293.66*Math.pow(2,m/12);const deg=i=>F(SC[((i%5)+5)%5]+12*Math.floor(i/5));
  let mel=5;function sched(){if(!BG.run||!ac)return;if(BG.t<ac.currentTime)BG.t=ac.currentTime;while(BG.t<ac.currentTime+1.2){const t=BG.t,s=BG.step++,beat=.62;
   if(s%8===0){pluck(t,deg(-5),.5);pluck(t,deg(-3),.3);if(s%16===0)shaku(t+.1,deg(Math.random()<.5?5:7),5,.07)}
   if(Math.random()<.78){mel+=[-2,-1,-1,1,1,2][Math.random()*6|0];mel=Math.max(2,Math.min(11,mel));pluck(t,deg(mel),.28+Math.random()*.15)}
   if(s%8===4&&Math.random()<.6){pluck(t+beat*.5,deg(mel+2),.2)}
   if(s%32===16)taiko(t,.35);BG.t+=beat*(s%4===3?1.4:1)}}
  setInterval(sched,300);
  window.BGM={start(v){if(!BG.on)return;AC();bgm.gain.value=v==null?.5:v;if(!BG.run){BG.run=true;BG.t=ac.currentTime+.1}},stop(){BG.run=false},vol(v){if(bgm)bgm.gain.value=v}};
  /* ============ 盤面連携 ============ */
  const _r=render;let lastSel='';window.render=function(){const k=S.sel?JSON.stringify(S.sel):'';if(k&&k!==lastSel)tick();lastSel=k;return _r.apply(this,arguments)};
  const sb=$('bSound'),bb=sb.cloneNode();bb.id='bBgm';bb.textContent='BGM ON';sb.after(bb);
  bb.onclick=()=>{BG.on=!BG.on;bb.textContent=BG.on?'BGM ON':'BGM OFF';BG.on?BGM.start(.3):BGM.stop()};
  /* ============ サーバー経由オンライン対戦 (WebSocket) ============ */
  window.GameServer = (function(){
    let ws = null, handlers = {}, room = null, oppSeen = 0, queue = [], retry = 0, rt = null, rejoining = false, lostAt = 0, lastRx = Date.now();
    const TOKEN = (function(){
      try { let t = sessionStorage.getItem('gc-token'); if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('gc-token', t); } return t; }
      catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
    })();
    let leftTimer = null;
    function note(msg) {
      const t = document.createElement('div'); t.textContent = msg;
      t.style.cssText = 'position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top,0px));transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;padding:9px 16px;border-radius:22px;font-size:14px;z-index:10400;max-width:90vw;text-align:center;pointer-events:none';
      document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
    }
    function emit(d) {
      const list = handlers[d.type];
      if (Array.isArray(list)) list.forEach(fn => { try { fn(d); } catch(err){ console.error(err); } });
      else if (typeof list === 'function') list(d);
    }
    function raw(msg) { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); }
    function flush() { const q = queue; queue = []; q.forEach(raw); }

    function connect(onOpen) {
      if (location.protocol === 'file:' || !location.host) {
        /* HTMLを直接開いたとき：サーバーが無いので接続しない。利用者が操作したときだけ一度だけ案内する */
        if (!connect.told && performance.now() > 5000) { connect.told = 1; emit({ type: 'error', message: 'このHTML単体ではオンライン機能（対戦・番付・3D道場で会う）は使えません。AI対局・ストーリー・詰将棋・クリスマス祭は遊べます。' }); }
        return null;
      }
      if (ws && ws.readyState === WebSocket.OPEN) { onOpen && onOpen(ws); return ws; }
      if (ws && ws.readyState === WebSocket.CONNECTING) {
        const oldOpen = ws.onopen;
        ws.onopen = (e) => { oldOpen && oldOpen(e); onOpen && onOpen(ws); };
        return ws;
      }
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const sock = new WebSocket(`${proto}//${location.host}/ws`);
      ws = sock;
      sock.onopen = () => { lastRx = Date.now(); onOpen && onOpen(sock); };
      sock.onclose = () => {
        if (ws === sock) ws = null;
        if (room) scheduleReconnect();
      };
      sock.onmessage = (e) => {
        lastRx = Date.now();
        try {
          const d = JSON.parse(e.data);
          if (d.type === 'pong') return;
          if (d.type === 'game_start') { room = { code: d.code }; oppSeen = 0; queue = []; rejoining = false; retry = 0; }
          else if (d.type === 'opponent_move') { oppSeen++; if (leftTimer) { clearTimeout(leftTimer); leftTimer = null; } }
          else if (d.type === 'rejoined') { rejoining = false; retry = 0; lostAt = 0; flush(); note('接続が回復しました'); return; }
          else if (d.type === 'rejoin_failed') { rejoining = false; room = null; queue = []; note('対局に復帰できませんでした'); return; }
          else if (d.type === 'opponent_disconnected') { note('相手の接続が切れました。復帰を待っています…'); return; }
          else if (d.type === 'opponent_back') { if (leftTimer) { clearTimeout(leftTimer); leftTimer = null; } note('相手が復帰しました'); return; }
          else if (d.type === 'opponent_left') {
            if (d.final) {
              if (leftTimer) { clearTimeout(leftTimer); leftTimer = null; }
              room = null;
              emit(d);
              return;
            }
            if (leftTimer) return;
            note('相手の接続が切れました。30秒待ちます…');
            leftTimer = setTimeout(() => { leftTimer = null; room = null; emit(d); }, 30000);
            return;
          }
          else if (d.type === 'opponent_resign' || d.type === 'left_room') room = null;
          emit(d);
        } catch(err) { console.error('WS parse error:', err); }
      };
      sock.onerror = () => {
        if (room) return; // 対局中は自動再接続に任せる
        emit({ type: 'error', message: 'サーバーに接続できませんでした。' });
      };
      return sock;
    }
    function scheduleReconnect(now) {
      if (rt && now) { clearTimeout(rt); rt = null; }
      if (rt || !room) return;
      if (!lostAt) lostAt = Date.now();
      if (Date.now() - lostAt > 100000) { room = null; queue = []; lostAt = 0; note('接続が回復しませんでした'); return; }
      const delay = now ? 0 : Math.min(800 * (1 + retry), 4000);
      rt = setTimeout(() => {
        rt = null; if (!room) return; retry++;
        connect(() => { rejoining = true; raw({ type: 'rejoin', code: room.code, token: TOKEN, oppSeen }); });
      }, delay);
    }
    function send(msg) {
      const inGame = room && (msg.type === 'move' || msg.type === 'resign' || msg.type === 'chat');
      if (inGame && (!ws || ws.readyState !== WebSocket.OPEN || rejoining)) {
        queue.push(msg); scheduleReconnect(true); return;
      }
      if (ws && ws.readyState === WebSocket.OPEN) raw(msg);
      else connect(() => raw(msg));
    }
    /* 心拍：アイドル切断を防ぎ、無応答の接続は張り直す */
    setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      raw({ type: 'ping' });
      if (room && Date.now() - lastRx > 150000) { try { ws.close(); } catch (e) {} }
    }, 20000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && room && (!ws || ws.readyState !== WebSocket.OPEN)) scheduleReconnect(true); });
    window.addEventListener('online', () => { if (room) scheduleReconnect(true); });

    return {
      connect, send, emit,
      on(type, fn) { if (!handlers[type]) handlers[type] = []; handlers[type].push(fn); },
      createRoom(game, code) { send({ type: 'create_room', game, code, token: TOKEN }); },
      joinRoom(code, game) { send({ type: 'join_room', code, game, token: TOKEN }); },
      quickMatch(game) { send({ type: 'quick_match', game, token: TOKEN }); },
      sendMove(m, meta) { send({ type: 'move', m, meta }); },
      sendResign() { send({ type: 'resign' }); },
      sendChat(text) { send({ type: 'chat', text }); },
      leave() { room = null; queue = []; send({ type: 'leave_room' }); }
    };
  })();

  const NET = window.NET;
  const ob = sb.cloneNode(); ob.id = 'bNet'; ob.textContent = 'オンライン対戦'; bb.after(ob);

  function updateShogiBanner() {
    const b = $('stBar');
    if (!b) return;
    if (!NET.on) {
      return;
    }
    b.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;"><i class="pulse-dot"></i><b>オンライン対局中</b> [部屋:${NET.code}] あなた:${NET.me === 0 ? '先手(▲)' : '後手(△)'}</span> <button class="net-chat-btn" id="sChatBtn">挨拶</button> <button class="net-chat-btn" id="sLeaveBtn" style="background:#5a2323">退出</button>`;
    const cb = $('sChatBtn');
    if (cb) cb.onclick = openChatMenu;
    const lb = $('sLeaveBtn');
    if (lb) lb.onclick = () => {
      NET.on = false;
      if (window.GameServer) {
        GameServer.sendResign();
        GameServer.leave();
      }
      newGame({ mode: 'ai', level: 2, human: 0, handicap: 'hirate' });
      b.textContent = '';
      toast('オンライン対局を終了しました');
    };
  }

  function openChatMenu() {
    const list = ['よろしくお願いします！', '良い手ですね！', '参りました', 'ありがとうございました！'];
    const pop = document.createElement('div');
    pop.style.cssText = 'position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,0.4);display:grid;place-items:center;padding:12px;';
    pop.innerHTML = `<div class="net-box" style="max-width:320px;text-align:center;"><h4>挨拶・メッセージ</h4><div style="display:flex;flex-direction:column;gap:8px;margin:10px 0;">${list.map(t => `<button class="btn" data-t="${t}">${t}</button>`).join('')}</div><button class="btn danger" id="popX">閉じる</button></div>`;
    document.body.appendChild(pop);
    pop.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'popX') { pop.remove(); return; }
      const text = b.dataset.t;
      if (text) {
        GameServer.sendChat(text);
        toast('送信: ' + text);
        pop.remove();
      }
    };
  }

  let shogiServerInitialized = false;
  function setupShogiServerListeners() {
    if (shogiServerInitialized) return;
    shogiServerInitialized = true;

    GameServer.on('room_created', d => {
      const b = $('waitRoomCode'); if (b) b.textContent = d.code;
      const box = $('roomCodeBox'); if (box) box.hidden = false;
      const wt = $('waitTitle'); if (wt) wt.textContent = '相手の参加を待っています...';
    });
    GameServer.on('waiting_for_match', () => {
      const wt = $('waitTitle'); if (wt) wt.textContent = '対戦相手を自動検索中...';
      const box = $('roomCodeBox'); if (box) box.hidden = true;
    });
    GameServer.on('game_start', d => {
      if (d.game !== 'shogi') return;
      const m = $('net'); if (m) m.remove();
      cancelAI();
      NET.on = true; NET.me = d.side; NET.code = d.code; NET.opponentName = d.opponentName || '対戦相手';
      newGame({ mode: 'online', level: 2, human: d.side, handicap: 'hirate' });
      cancelAI();
      S.flipped = (d.side === 1);
      render();
      updateShogiBanner();
      toast(`対局開始！ あなたは${d.side === 0 ? '先手(▲)' : '後手(△)'}です（部屋: ${d.code}）`);
      if (window.say) window.say('オンライン対局開始！ よろしくお願いします！');
      try { BGM.start(0.3); } catch(e){}
    });
    GameServer.on('opponent_move', d => {
      if (!NET.on || (S.cfg && S.cfg.mode !== 'online')) return;
      if (d.game && d.game !== 'shogi') return;
      cancelAI();

      let match = S.legal.find(x => x === d.m);
      if (match === undefined) {
        const from = d.m & 127, to = (d.m >> 7) & 127, pro = (d.m >> 14) & 1;
        match = S.legal.find(x => (x & 127) === from && ((x >> 7) & 127) === to && ((x >> 14) & 1) === pro);
      }
      if (match === undefined) {
        const leg = legalMoves(cur(), true);
        match = leg.find(x => x === d.m) || leg.find(x => {
          const from = d.m & 127, to = (d.m >> 7) & 127, pro = (d.m >> 14) & 1;
          return (x & 127) === from && ((x >> 7) & 127) === to && ((x >> 14) & 1) === pro;
        });
      }

      if (match !== undefined) {
        play(match);
      } else {
        try {
          play(d.m);
        } catch (err) {
          console.error('Opponent move play error:', err);
        }
      }
      render();
      updateShogiBanner();
    });
    GameServer.on('opponent_resign', () => {
      if (NET.on && !S.over) {
        S.over = { winner: NET.me, kind: 'resign', loser: 1 - NET.me };
        S.endHidden = false; render();
        toast('相手が投了しました。あなたの勝利です！');
        if (window.say) window.say('相手が投了したよ。やったー！');
      }
    });
    GameServer.on('opponent_left', () => {
      if (NET.on && !S.over) {
        S.over = { winner: NET.me, kind: 'resign', loser: 1 - NET.me };
        S.endHidden = false; render();
        toast('対戦相手の接続が切れました。あなたの勝利です。');
      }
    });
    GameServer.on('chat', d => {
      toast('相手: ' + d.text);
      if (window.say) window.say('相手: ' + d.text);
    });
    GameServer.on('error', d => {
      toast(d.message || 'エラーが発生しました');
      const errEl = $('netError');
      if (errEl) { errEl.textContent = d.message; errEl.hidden = false; }
    });
  }

  // Pre-initialize server listeners so handlers are always ready
  setupShogiServerListeners();

  ob.onclick = () => {
    setupShogiServerListeners();
    GameServer.connect();
    const d = document.createElement('div');
    d.id = 'net';
    d.innerHTML = `
      <div class="net-box">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h3 style="margin:0; font-size:20px; font-family:var(--jp-display);">将棋 オンライン対戦</h3>
          <span class="net-tag"><i class="pulse-dot"></i>サーバー接続</span>
        </div>
        <p style="font-size:13px; color:var(--ink2); margin:0 0 14px;">サーバー経由でスムーズにリアルタイム対局できます。</p>
        <div id="netMain">
          <div style="display:flex; flex-direction:column; gap:10px;">
            <button class="btn primary" id="nQuick" style="font-size:15px; padding:12px; font-weight:700;">
              ⚡ ランダム対局（すぐマッチング）
            </button>
            <div style="text-align:center; color:var(--ink2); font-size:12px; margin:4px 0;">または合言葉で友達と対戦</div>
            <button class="btn" id="nCreate" style="padding:10px;">
              🏠 部屋を作る（先手・合言葉を発行）
            </button>
            <div style="display:flex; gap:6px;">
              <input type="text" id="nCodeInput" class="net-input" style="height:42px; font-size:18px; margin:0;" placeholder="部屋番号を入力" maxlength="6" />
              <button class="btn primary" id="nJoin" style="white-space:nowrap; padding:0 18px;">参加</button>
            </div>
            <div id="netError" style="color:var(--warn); font-size:13px; text-align:center;" hidden></div>
            <button class="btn" id="nX" style="margin-top:6px;">閉じる</button>
          </div>
        </div>
        <div id="netWait" hidden>
          <div style="text-align:center; padding:10px 0;">
            <div class="pulse-dot" style="width:16px; height:16px; margin-bottom:12px;"></div>
            <h4 id="waitTitle" style="margin:0 0 8px; font-size:18px;">待機中...</h4>
            <div id="roomCodeBox" hidden>
              <p style="font-size:13px; color:var(--ink2); margin:0;">相手にこの部屋番号を教えてください：</p>
              <div class="net-room-code" id="waitRoomCode">----</div>
              <button class="btn" id="c1" style="margin-bottom:12px;">番号をコピー</button>
            </div>
            <p style="font-size:12px; color:var(--ink2);">相手が入室すると自動で対局が始まります</p>
            <button class="btn danger" id="nCancelWait" style="margin-top:10px;">キャンセル</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(d);

    const showWait = (title) => {
      $('netMain').hidden = true;
      $('netWait').hidden = false;
      $('waitTitle').textContent = title;
    };

    $('nX').onclick = () => d.remove();
    $('nQuick').onclick = () => {
      showWait('対戦相手を探しています...');
      GameServer.quickMatch('shogi');
    };
    $('nCreate').onclick = () => {
      showWait('部屋を作成中...');
      GameServer.createRoom('shogi');
    };
    $('nJoin').onclick = () => {
      const code = $('nCodeInput').value.trim();
      if (!code) {
        toast('部屋番号を入力してください');
        return;
      }
      showWait(`部屋 ${code} に参加中...`);
      GameServer.joinRoom(code, 'shogi');
    };
    $('nCancelWait').onclick = () => {
      GameServer.leave();
      $('netMain').hidden = false;
      $('netWait').hidden = true;
      $('roomCodeBox').hidden = true;
    };
    $('c1').onclick = () => {
      const code = $('waitRoomCode').textContent;
      if (code && code !== '----') {
        navigator.clipboard.writeText(code).then(() => toast('部屋番号をコピーしました: ' + code));
      }
    };
  };
  
  })();
  