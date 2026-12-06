
  /* ===================== ランクシステム共通ライブラリ ===================== */
  window.RankKit=(function(){
    const $=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const REDUCED=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
    let uid=0;

    /* ---------- ランク定義 ---------- */
    function shogiRanks(){
      const R=[],dan=['初','二','三','四','五','六','七','八'];
      for(let i=0;i<15;i++)R.push({name:(15-i)+'級',big:String(15-i),unit:'級',band:'kyu',need:i<5?2:3,floor:i===0});
      for(let i=0;i<8;i++)R.push({name:dan[i]+'段',big:dan[i],unit:'段',band:'dan',need:i<6?4:5,floor:i===0});
      R.push({name:'名人',big:'名',unit:'人',band:'top',need:0,floor:true});
      return R;
    }
    const PAL=[['#d9b48a','#6e4a2a'],['#c99a6a','#5a3a1e'],['#d6dbe0','#6c7782'],['#c2cad2','#56626e'],['#9fe0b0','#2b7a4a'],['#f0d27a','#a87a1a'],['#a8d4ff','#2a5f9e'],['#e3b5ff','#6a2f9a'],['#ffb0a0','#9a2f22'],['#ffe9a0','#c0392b']];

    /* ---------- 名前プール ---------- */
    const NAMES={
      shogi:['源さん','翔太','美咲','健一','ミツ婆','大輔','さくら','哲也','蓮','雅彦','茜','慎吾','千代','隼人','燕','玄','藤吾','凛','銀次','静香']
    };

    /* ---------- エンブレム(SVG) ---------- */
    function emblem(game,r,sz){
      const id='rke'+(++uid),w=sz||110,h=Math.round(w*1.2);
      if(game==='shogi'){
        const top=r.band==='top',dan=r.band==='dan';
        const c=top?['#fff0b0','#e0a020','#7a0f0f','#ffe9a8','#fff6d8']:dan?['#fbeec4','#e0b860','#5a3b17','#2a1b0c','#fff6d8']:['#f7ead0','#d9bc84','#6a4a1f','#2a1b0c','#fff6e0'];
        const face=top?'#a8261a':null;
        let txt;
        if(r.band==='kyu')txt=`<text x="50" y="62" text-anchor="middle" font-size="${r.big.length>1?40:50}" fill="${c[3]}" font-family="var(--jp-display),serif" font-weight="700">${r.big}</text><text x="50" y="98" text-anchor="middle" font-size="30" fill="${c[3]}" font-family="var(--jp-display),serif" font-weight="700">級</text>`;
        else txt=`<text x="50" y="62" text-anchor="middle" font-size="38" fill="${top?'#fff3cf':c[3]}" font-family="var(--jp-display),serif" font-weight="700">${r.big}</text><text x="50" y="100" text-anchor="middle" font-size="38" fill="${top?'#fff3cf':c[3]}" font-family="var(--jp-display),serif" font-weight="700">${r.unit}</text>`;
        return `<svg width="${w}" height="${h}" viewBox="0 0 100 120" aria-label="${r.name}"><defs><linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[2]}"/><stop offset="1" stop-color="#1a0e04"/></linearGradient></defs><polygon points="50,2 90,25 99,118 1,118 10,25" fill="url(#${id}b)"/><polygon points="50,9 84,29 92,111 8,111 16,29" fill="${face||`url(#${id}a)`}"/>${top?`<polygon points="50,9 84,29 92,111 8,111 16,29" fill="none" stroke="#ffe08a" stroke-width="2"/>`:dan?`<polygon points="50,14 79,32 86,106 14,106 21,32" fill="none" stroke="#b8862b" stroke-width="1.5"/>`:''}${txt}</svg>`;
      }
      const p=PAL[r.ti]||PAL[0],top=r.band==='top',gsz=r.glyph==='★'?46:54;
      return `<svg width="${w}" height="${h}" viewBox="0 0 100 120" aria-label="${r.name}"><defs><linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><path d="M50 2 L94 16 V60 C94 92 70 110 50 118 C30 110 6 92 6 60 V16 Z" fill="#1a1208" stroke="${top?'#ffe08a':'#e8d7a0'}" stroke-width="3"/><path d="M50 10 L86 22 V58 C86 85 66 101 50 108 C34 101 14 85 14 58 V22 Z" fill="url(#${id}a)"/><text x="50" y="${r.roman?66:74}" text-anchor="middle" font-size="${gsz}" fill="#1c1510" font-family="serif">${r.glyph}\uFE0E</text>${r.roman?`<text x="50" y="92" text-anchor="middle" font-size="20" fill="#1c1510" font-family="serif" font-weight="700" letter-spacing="2">${r.roman}</text>`:''}${top?'<path d="M30 8 L38 -2 L50 6 L62 -2 L70 8 Z" fill="#ffe08a" stroke="#a87a1a"/>':''}</svg>`;
    }

    /* ---------- サウンド（WebAudioで生成） ---------- */
    const Snd=(function(){
      let ctx=null,master=null;const kc={};
      const A=()=>{if(!ctx){ctx=new(window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=.9;master.connect(ctx.destination)}if(ctx.state==='suspended')ctx.resume();return ctx};
      function tone(t,f0,f1,dur,v,type){const c=A(),o=c.createOscillator(),g=c.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05)}
      function noise(t,dur,fc,q,v,fc2){const c=A(),n=Math.max(1,c.sampleRate*dur|0),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type='bandpass';f.frequency.setValueAtTime(fc,t);if(fc2)f.frequency.exponentialRampToValueAtTime(fc2,t+dur);f.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+Math.min(.05,dur/3));g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t)}
      function taiko(t,v){v=v||.9;tone(t,160,46,.9,v);tone(t,100,40,1.2,v*.7);noise(t,.14,700,.8,v*.5)}
      function ks(f){const c=A(),k=Math.round(f);if(kc[k])return kc[k];const sr=c.sampleRate,n=sr*1.8|0,b=c.createBuffer(1,n,sr),d=b.getChannelData(0),N=Math.max(2,Math.round(sr/f)),buf=new Float32Array(N);for(let i=0;i<N;i++)buf[i]=Math.random()*2-1;let p=0;for(let i=0;i<n;i++){const x=buf[p],y=buf[(p+1)%N];d[i]=x;buf[p]=(x+y)*.4975;p=(p+1)%N}return kc[k]=b}
      function koto(t,f,v){const c=A(),s=c.createBufferSource(),g=c.createGain();s.buffer=ks(f);g.gain.value=v||.5;s.connect(g);g.connect(master);s.start(t)}
      function bell(t,f,v){[[1,1],[2.76,.5],[5.4,.25],[8.9,.12]].forEach(([m,a])=>tone(t,f*m,f*m,2.4/m**.3,(v||.25)*a,'sine'))}
      function brass(t,f,dur,v){const c=A(),o=c.createOscillator(),o2=c.createOscillator(),fl=c.createBiquadFilter(),g=c.createGain();o.type='sawtooth';o2.type='square';o.frequency.value=f;o2.frequency.value=f*1.005;fl.type='lowpass';fl.frequency.setValueAtTime(500,t);fl.frequency.exponentialRampToValueAtTime(3200,t+.12);fl.frequency.exponentialRampToValueAtTime(1200,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v||.18,t+.05);g.gain.setValueAtTime(v||.18,t+dur-.15);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(fl);o2.connect(fl);fl.connect(g);g.connect(master);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05)}
      function shaku(t,f,dur,v){const c=A(),o=c.createOscillator(),l=c.createOscillator(),lg=c.createGain(),g=c.createGain();o.type='triangle';o.frequency.value=f;l.frequency.value=5.2;lg.gain.value=f*.012;l.connect(lg);lg.connect(o.frequency);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v||.16,t+.25);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(master);o.start(t);l.start(t);o.stop(t+dur+.05);l.stop(t+dur+.05);noise(t,dur,f*2,6,.03)}
      function whoosh(t,dur){noise(t,dur,300,1.2,.35,5200)}
      function sub(t,dur){tone(t,55,40,dur,.5)}
      return{A,now:()=>A().currentTime,tone,noise,taiko,koto,bell,brass,shaku,whoosh,sub};
    })();

    /* ---------- 昇格演出（動画風シネマティック） ---------- */
    function cinema(o){
      const R=o.ranks,a=R[o.from],b=R[o.to],g=o.game,snd=o.snd||(()=>true);
      const kind=b.band==='top'?'grand':g==='shogi'?(b.band==='dan'?'major':'minor'):(a.title!==b.title?'major':'minor');
      const reduced=REDUCED(),sec=kind==='grand'?1.25:kind==='major'?1:.82;
      const root=$('div');root.id='rkc';root.dataset.g=g;
      const unit=g==='shogi'?(b.band==='kyu'?'昇　級':b.band==='dan'?'昇　段':'名　人'):'PROMOTION';
      root.innerHTML=`<div class="bgf"></div><div class="rays"></div><canvas></canvas><div class="ring"></div><div class="emw"><div class="old">${emblem(g,a,150)}</div><div class="nw">${emblem(g,b,150)}</div></div><div class="ttl">${unit}<small>${g==='shogi'?(kind==='grand'?'名人位 獲得':'おめでとうございます'):(kind==='grand'?'THE KING':'CONGRATULATIONS')}</small></div><div class="rn">${b.name}</div><div class="rs">${a.name}　→　${b.name}</div>${g==='shogi'&&b.band!=='kyu'?`<div class="cert">${kind==='grand'?'<b>免　状</b><br>貴殿を<b style="font-size:24px">名人</b>に認定する':'<b>免　状</b><br>貴殿を<b style="font-size:22px">'+b.name+'</b>に認定する'}<br><span style="font-size:12px">遊戯倶楽部 将棋道場</span></div>`:''}<button class="ok">続ける</button><button class="skp">スキップ ▸▸</button>`;
      document.body.appendChild(root);
      const q=s=>root.querySelector(s),cv=q('canvas'),cx=cv.getContext('2d'),bgf=q('.bgf'),rays=q('.rays'),flash=$('div','flash'),ring=q('.ring'),old=q('.old'),nw=q('.nw'),ttl=q('.ttl'),rn=q('.rn'),rs=q('.rs'),cert=q('.cert'),ok=q('.ok'),skp=q('.skp');
      root.appendChild(flash);
      const dpr=Math.min(2,devicePixelRatio||1);let W=0,H=0;
      const fit=()=>{W=cv.width=innerWidth*dpr;H=cv.height=innerHeight*dpr};fit();addEventListener('resize',fit);
      let dead=false,raf=0,T0=performance.now(),finished=false;const timers=[];
      const at=(ms,fn)=>timers.push(setTimeout(()=>{if(!dead)fn()},ms*sec));
      const audio=(fn)=>{try{if(snd())fn()}catch(e){}};
      /* 粒子 */
      const P=[];let phase=0,beam=0,burstDone=false;
      const petalCol=g==='shogi'?['#ffc9d6','#ffb0c4','#fff0f4','#ffd9e2']:['#ffe08a','#f6c040','#fff3cf','#d9a020'];
      const gl=['♞','♜','♝','♛','♚','♟'];
      function spawn(n,type,o2){for(let i=0;i<n;i++)P.push(Object.assign({type,x:0,y:0,vx:0,vy:0,life:0,max:3,size:8,rot:Math.random()*6.28,vr:(Math.random()-.5)*4,col:petalCol[(Math.random()*petalCol.length)|0],gl:gl[(Math.random()*gl.length)|0]},o2&&o2()))}
      const embers=()=>spawn(1,'ember',()=>({x:Math.random()*W,y:H+10,vx:(Math.random()-.5)*20*dpr,vy:-(30+Math.random()*70)*dpr,max:4+Math.random()*3,size:(1+Math.random()*2.5)*dpr,col:'#ffb04a'}));
      const fall=()=>spawn(1,g==='shogi'?'petal':(Math.random()<.35?'glyph':'conf'),()=>({x:Math.random()*W,y:-20*dpr,vx:(Math.random()-.5)*60*dpr,vy:(50+Math.random()*90)*dpr,max:8,size:(5+Math.random()*8)*dpr,vr:(Math.random()-.5)*6}));
      const burst=n=>{const cx0=W/2,cy0=H*.46;spawn(n,'spark',()=>{const an=Math.random()*6.28,sp=(160+Math.random()*620)*dpr;return{x:cx0,y:cy0,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp,max:1.2+Math.random()*1.4,size:(1.5+Math.random()*3)*dpr,col:Math.random()<.5?'#ffe08a':'#fff'}})};
      let last=T0;
      function frame(now){
        if(dead)return;raf=requestAnimationFrame(frame);
        const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-T0)/1000/sec;
        cx.clearRect(0,0,W,H);
        const cx0=W/2,cy0=H*.46;
        if(!reduced){
          if(Math.random()<.5)embers();
          if(phase>=3&&Math.random()<(kind==='grand'?1:.55))fall();
          /* 収束する光の筋 */
          if(beam>0&&beam<1.2){cx.save();cx.globalCompositeOperation='lighter';const n=26;for(let i=0;i<n;i++){const an=i/n*6.28+t*.6,r0=Math.max(W,H)*(.8-beam*.6),r1=r0*.55;const x0=cx0+Math.cos(an)*r0,y0=cy0+Math.sin(an)*r0,x1=cx0+Math.cos(an)*r1,y1=cy0+Math.sin(an)*r1;const gr=cx.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,'rgba(255,200,90,0)');gr.addColorStop(1,`rgba(255,230,150,${Math.min(.8,beam)})`);cx.strokeStyle=gr;cx.lineWidth=(2+beam*3)*dpr;cx.beginPath();cx.moveTo(x0,y0);cx.lineTo(x1,y1);cx.stroke()}cx.restore()}
        }
        for(let i=P.length-1;i>=0;i--){const p=P[i];p.life+=dt;if(p.life>p.max||p.y>H+40*dpr||p.y<-60*dpr&&p.type!=='spark'){P.splice(i,1);continue}
          if(p.type==='spark'){p.vx*=.985;p.vy=p.vy*.985+260*dpr*dt}
          p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
          const al=p.type==='ember'?Math.sin(Math.min(1,p.life/p.max)*3.14)*.8:Math.max(0,1-p.life/p.max)*(p.type==='petal'||p.type==='conf'||p.type==='glyph'?1.4:1);
          cx.save();cx.globalAlpha=Math.min(1,al);cx.translate(p.x,p.y);
          if(p.type==='petal'){cx.rotate(p.rot);cx.scale(1,Math.abs(Math.cos(p.rot*.7))*.7+.3);cx.fillStyle=p.col;cx.beginPath();cx.ellipse(0,0,p.size,p.size*.55,0,0,6.28);cx.fill()}
          else if(p.type==='conf'){cx.rotate(p.rot);cx.scale(1,Math.abs(Math.cos(p.rot*.9)));cx.fillStyle=p.col;cx.fillRect(-p.size/2,-p.size/2,p.size,p.size*.6)}
          else if(p.type==='glyph'){cx.rotate(p.rot*.4);cx.fillStyle='#ffe08a';cx.font=(p.size*3.2)+'px serif';cx.textAlign='center';cx.fillText(p.gl+'\uFE0E',0,0)}
          else{cx.globalCompositeOperation='lighter';cx.fillStyle=p.col;cx.beginPath();cx.arc(0,0,p.size,0,6.28);cx.fill()}
          cx.restore()}
      }
      function cleanup(){dead=true;cancelAnimationFrame(raf);timers.forEach(clearTimeout);removeEventListener('resize',fit);root.style.transition='opacity .6s';root.style.opacity=0;setTimeout(()=>{root.remove();o.done&&o.done()},600)}
      function showFinal(){
        if(finished)return;finished=true;
        timers.forEach(clearTimeout);timers.length=0;
        bgf.style.opacity=1;rays.classList.add('on');old.classList.remove('in');old.style.display='none';
        nw.classList.add('in');ttl.classList.add('in');rn.classList.add('in');rs.classList.add('in');cert&&cert.classList.add('in');ok.classList.add('in');
        if(!reduced&&!burstDone){burstDone=true;phase=3;burst(90)}
      }
      /* タイムライン */
      bgf.style.opacity=1;
      audio(()=>{const t=Snd.now();Snd.sub(t,2.2*sec);if(g==='shogi')Snd.shaku(t+.2,293.66,2.2*sec,.12);else{Snd.brass(t+.1,196,1.6*sec,.08)}});
      at(500,()=>old.classList.add('in'));
      at(1500,()=>{old.classList.add('dim');beam=.15;rays.classList.remove('on')});
      const hits=kind==='minor'?[1900,2300,2650]:[1800,2150,2450,2700,2900];
      hits.forEach((ms,i)=>at(ms,()=>{beam=.35+i*.18;audio(()=>{const t=Snd.now();Snd.taiko(t,.55+i*.12)});old.classList.add('shake');if(i===hits.length-1){audio(()=>Snd.whoosh(Snd.now(),.5))}}));
      const climax=(kind==='minor'?3100:3300);
      at(climax,()=>{
        beam=0;old.classList.add('gone');flash.classList.add('go');ring.classList.add('go');root.classList.add('sh');setTimeout(()=>root.classList.remove('sh'),420);
        rays.classList.add('on');phase=3;burstDone=true;if(!reduced)burst(kind==='grand'?220:140);
        audio(()=>{const t=Snd.now();Snd.taiko(t,1);Snd.noise(t,.7,2400,.7,.5,200);
          if(g==='shogi'){[293.66,369.99,440,587.33,739.99,880].forEach((f,i)=>Snd.koto(t+.15+i*.09,f,.5));Snd.bell(t+.2,587.33,.3);Snd.shaku(t+.5,440,2.8,.14)}
          else{const ch=[[261.63,329.63,392],[349.23,440,523.25],[392,493.88,587.33,783.99]];ch.forEach((c,i)=>c.forEach(f=>Snd.brass(t+.1+i*.45,f,i===2?2.2:.5,.1)));Snd.bell(t+.3,1046.5,.25)}
          if(kind==='grand'){[0,.4,.8].forEach(d=>Snd.taiko(t+1.2+d,.8))}});
      });
      at(climax+120,()=>{nw.classList.add('in');ttl.classList.add('in')});
      at(climax+1200,()=>rn.classList.add('in'));
      at(climax+1900,()=>rs.classList.add('in'));
      if(cert)at(climax+2600,()=>cert.classList.add('in'));
      at(climax+(cert?3600:2800),()=>{finished=true;ok.classList.add('in')});
      if(kind==='grand')at(climax+1500,()=>{flash.classList.remove('go');void flash.offsetWidth;flash.classList.add('go');audio(()=>Snd.taiko(Snd.now(),.9))});
      if(reduced){showFinal()}
      raf=requestAnimationFrame(frame);
      skp.onclick=e=>{e.stopPropagation();if(finished)cleanup();else showFinal()};
      ok.onclick=e=>{e.stopPropagation();cleanup()};
      root.addEventListener('click',()=>{if(finished&&ok.classList.contains('in'))cleanup()});
      return{close:cleanup,kind};
    }

    /* ---------- コントローラ ---------- */
    function create(game){
      const ranks=shogiRanks(),top=ranks.length-1,KEY='rank-'+game+'-v1';
      const def={i:0,s:0,pm:false,g:false,w:0,l:0,d:0,st:0,bs:0,best:0,rec:[],pend:null};
      let S0=Object.assign({},def);
      try{Object.assign(S0,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
      S0.i=clamp(S0.i|0,0,top);
      const sv=()=>{try{localStorage.setItem(KEY,JSON.stringify(S0))}catch(e){}};
      const kOf=i=>clamp(Math.round(2+i*98/top),1,100);
      const need=i=>ranks[i].need;
      function opp(){
        const i=S0.i;let oi;
        if(S0.pm)oi=Math.min(top,i+1);
        else{const r=Math.random();oi=clamp(i+(r<.2?-1:r<.8?0:1),0,top)}
        const pool=NAMES[game];
        return{idx:oi,k:kOf(oi),name:pool[(Math.random()*pool.length)|0],label:ranks[oi].name,promo:!!S0.pm,me:Math.random()<.5?0:1};
      }
      function begin(o){S0.pend={idx:o.idx,k:o.k,name:o.name,label:o.label,promo:o.promo};sv()}
      function result(res,o){
        const before={i:S0.i,s:S0.s,pm:S0.pm},ev={res,from:before,opp:o,notes:[],kind:'none',gain:0,wasPromo:!!S0.pm};
        S0.pend=null;
        if(res==='D'){S0.d++;S0.rec.push('D')}
        else if(res==='W'){
          S0.w++;S0.st++;S0.bs=Math.max(S0.bs,S0.st);S0.rec.push('W');
          if(S0.pm){S0.i=Math.min(top,S0.i+1);S0.s=0;S0.pm=false;S0.g=true;ev.kind='promo';S0.best=Math.max(S0.best,S0.i);ev.notes.push('昇格戦に勝利！')}
          else{
            if(S0.i>=top){ev.kind='top';ev.notes.push('名人位を防衛！')}
            else{
              let gain=1;
              if(o&&o.idx>S0.i){gain++;ev.notes.push('格上の相手に勝利 ★+1')}
              if(S0.st>=3){gain++;ev.notes.push(S0.st+'連勝ボーナス ★+1')}
              S0.s=Math.min(need(S0.i),S0.s+gain);ev.gain=gain;ev.kind='star';
              if(S0.s>=need(S0.i)){S0.pm=true;ev.notes.push('昇格戦への挑戦権を獲得！')}
            }
            S0.g=false;
          }
        }else{
          S0.l++;S0.st=0;S0.rec.push('L');
          if(S0.pm){S0.pm=false;S0.s=Math.max(0,need(S0.i)-1);ev.kind='pfail';ev.notes.push('昇格戦に敗れ ★-1');}
          else if(S0.g){S0.g=false;ev.kind='guard';ev.notes.push('昇格直後ガード：★は減りません')}
          else if(S0.i>=top){ev.kind='none'}
          else if(S0.s>0){S0.s--;ev.kind='loss';ev.notes.push('★-1')}
          else if(!ranks[S0.i].floor){S0.i--;S0.s=Math.max(0,need(S0.i)-1);ev.kind='demo';ev.notes.push('降格…')}
          else{ev.kind='floor';ev.notes.push('この段位は降格しません')}
        }
        S0.rec=S0.rec.slice(-10);S0.best=Math.max(S0.best,S0.i);sv();
        ev.to={i:S0.i,s:S0.s,pm:S0.pm};ev.promoted=ev.kind==='promo';ev.demoted=ev.kind==='demo';
        return ev;
      }
      /* 途中終了（リロード・離脱）の敗北処理 */
      function cancel(){S0.pend=null;sv()}
      function settlePending(){if(!S0.pend)return null;const o=S0.pend;return result('L',o)}
      const stars=(i,s,pop)=>{let h='';const n=need(i);if(!n)return'<i class="on">♛</i>';for(let k=0;k<n;k++)h+=`<i class="${k<s?'on':''} ${pop&&k===s-1?'pop':''}">★</i>`;return h};

      /* ランク画面 */
      function hub(opt){
        const settled=(opt&&opt.active&&opt.active())?null:settlePending();
        const el=$('div','rkh');el.dataset.g=game;
        const r=ranks[S0.i],n=need(S0.i);
        const rec=[...S0.rec.slice(-10)];while(rec.length<10)rec.unshift('n');
        const nextName=S0.i<top?ranks[S0.i+1].name:'';
        el.innerHTML=`<button class="rx" aria-label="閉じる">×</button><div class="rw"><h2>ランク戦</h2>
          <div class="rem">${emblem(game,r,132)}<div class="rnm">${r.name}</div><div class="rk-stars">${stars(S0.i,S0.s)}</div></div>
          ${S0.pm?`<div class="rpm">🔥 昇格戦！ 勝てば ${nextName} へ昇格</div>`:(S0.i<top?`<div class="rnote">あと ★${n-S0.s} で ${nextName} への昇格戦</div>`:`<div class="rnote">最高位に到達しました。防衛を続けよう！</div>`)}
          <div class="rst"><div><b>${S0.w}</b><small>勝</small></div><div><b>${S0.l}</b><small>敗</small></div><div><b>${S0.st}</b><small>連勝</small></div><div><b style="font-size:14px;line-height:28px">${ranks[S0.best].name}</b><small>最高位</small></div></div>
          <div class="rrec">${rec.map(x=>`<i class="${x}">${x==='W'?'勝':x==='L'?'負':x==='D'?'分':''}</i>`).join('')}</div>
          <button class="rkb" id="rkGo">${S0.pm?'昇格戦に挑む':'対局開始'}</button>
          <div class="rnote">${game==='shogi'?'平手・AI相手。先手後手はランダム。<br>':'AI相手。白黒はランダム。<br>'}ランク戦では「ヒント」「待った」は使えません。<br>途中で離脱すると敗北扱いになります。<br>勝利で★獲得／敗北で★-1（昇格直後の1敗はガード）。</div>
          <details><summary>🎬 昇格演出をみる</summary><div class="rrow"><button class="rkb s" data-pv="minor">${game==='shogi'?'昇級':'小昇格'}</button><button class="rkb s" data-pv="major">${game==='shogi'?'昇段':'称号昇格'}</button><button class="rkb s" data-pv="grand">${game==='shogi'?'名人':'キング'}</button></div></details>
          <details><summary>📜 ランク一覧</summary><ul class="rlad">${ranks.map((x,i)=>({x,i})).reverse().map(({x,i})=>`<li class="${i===S0.i?'cur':i>S0.best?'lock':''}">${emblem(game,x,26)}<span>${x.name}</span><em>${x.need?'★'+x.need:'頂点'}</em></li>`).join('')}</ul></details>
          </div>`;
        document.body.appendChild(el);
        const close=()=>{el.remove();opt&&opt.onClose&&opt.onClose()};
        el.querySelector('.rx').onclick=close;
        el.querySelector('#rkGo').onclick=()=>{el.remove();opt&&opt.onStart&&opt.onStart()};
        el.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{
          const k=b.dataset.pv;let f,t;
          if(game==='shogi'){[f,t]=k==='minor'?[3,4]:k==='major'?[14,15]:[22,23]}else{[f,t]=k==='minor'?[3,4]:k==='major'?[2,3]:[26,27]}
          cinema({game,ranks,from:f,to:t,snd:opt&&opt.snd,done:()=>{}});
        });
        if(settled&&opt&&opt.toast)opt.toast('前回のランク戦が未完了のため敗北扱いになりました');
        return el;
      }

      /* 結果カード */
      function card(ev,opt){
        const el=$('div','rkres');el.dataset.g=game;
        const r=ranks[ev.to.i],res=ev.res;
        const t=res==='W'?'勝利':res==='L'?'敗北':'引分';
        const head=ev.promoted?`<div class="ln"><b>${ranks[ev.from.i].name} → ${r.name}</b> に昇格！</div>`:ev.demoted?`<div class="ln bad"><b>${ranks[ev.from.i].name} → ${r.name}</b> に降格</div>`:'';
        el.innerHTML=`<div class="bx"><h3 class="${res}">${t}</h3><div class="vs">vs ${ev.opp.name}（${ev.opp.label}）${ev.opp.promo?'　昇格戦':''}</div><div class="em">${emblem(game,r,84)}</div><div class="rnm" style="font-size:22px;font-family:var(--jp-display);letter-spacing:.2em;margin-bottom:4px">${r.name}</div><div class="rk-stars" style="margin:4px 0">${stars(ev.to.i,ev.to.s,ev.kind==='star')}</div>${head}${ev.notes.map(x=>`<div class="ln ${ev.kind==='loss'||ev.kind==='pfail'||ev.kind==='demo'?'bad':''}">${x}</div>`).join('')}${res==='D'?'<div class="ln">引き分けのため変動なし</div>':''}<div class="rrow"><button class="rkb" data-a="again">${ev.to.pm?'昇格戦へ':'もう一戦'}</button><button class="rkb s" data-a="hub">ランク画面</button><button class="rkb s" data-a="exit">閉じる</button></div></div>`;
        document.body.appendChild(el);
        el.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;el.remove();const a=b.dataset.a;a==='again'?opt.onAgain&&opt.onAgain():a==='hub'?opt.onHub&&opt.onHub():opt.onExit&&opt.onExit()};
        return el;
      }
      /* 結果表示（昇格時は演出→カード） */
      function show(ev,opt){
        const go=()=>card(ev,opt);
        if(ev.promoted)cinema({game,ranks,from:ev.from.i,to:ev.to.i,snd:opt.snd,done:go});else go();
      }
      return{ranks,top,get st(){return S0},label:()=>ranks[S0.i].name,opp,begin,cancel,result,settlePending,hub,card,show,cinema:(f,t,o)=>cinema(Object.assign({game,ranks,from:f,to:t},o||{})),emblem:(i,sz)=>emblem(game,ranks[i],sz)};
    }
    const UNLOCK_K=10; // ストーリー第1章（10局）クリアで解放
    function lock(game,k,onClose){
      const el=$('div','rkres');el.dataset.g=game;const pct=Math.min(100,Math.round(k/UNLOCK_K*100));
      el.innerHTML=`<div class="bx"><h3 style="font-size:30px">🔒 未解放</h3><div class="ln" style="margin:10px 0">ランク戦は<b>ストーリー第1章をクリア</b>すると解放されます。</div><div style="height:10px;border-radius:6px;background:rgba(255,255,255,.15);overflow:hidden;margin:12px 0 4px"><i style="display:block;height:100%;width:${pct}%;background:linear-gradient(90deg,#f0c060,#ffe9a0)"></i></div><div class="ln" style="font-size:12px;opacity:.8">進行状況　${Math.min(k,UNLOCK_K)} / ${UNLOCK_K} 局</div><div class="rrow"><button class="rkb s" style="flex:1 1 100%">閉じる</button></div></div>`;
      document.body.appendChild(el);el.querySelector('button').onclick=()=>{el.remove();onClose&&onClose()};
    }
    return{create,emblem,Snd,lock,UNLOCK_K};
  })();
  