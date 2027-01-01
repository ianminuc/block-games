/* Drawing, touch and sound. The rules live in rules.js; here their events are played back one after another. */
(()=>{
const{Floors,Burst,Rings,Loop,Chain,N,BW,BH,HOLD,RR,RS,LN,GEM,DIR,CW,CH}=Rules,TAU=Math.PI*2,$=i=>document.getElementById(i);
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,k)=>a+(b-a)*k,rnd=(a,b)=>a+Math.random()*(b-a),out=k=>1-(1-k)**3,fmt=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g,',');
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const BIG='"Black Han Sans","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,k)=>{a=hex(a);b=hex(b);return'#'+a.map((v,i)=>Math.round(lerp(v,b[i],k)).toString(16).padStart(2,'0')).join('')};

/* ================= SOUND ================= */
const Snd=(()=>{let ac=null,out,nb,muted=ls('trio-mute')==='1';const P=[0,2,4,7,9],note=i=>523.25*2**((P[((i%5)+5)%5]+12*Math.floor(i/5))/12);
  const unlock=()=>{if(window.SILENT)return;if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}out=ac.createGain();out.gain.value=muted?0:1;const c=ac.createDynamicsCompressor();out.connect(c);c.connect(ac.destination);nb=ac.createBuffer(1,ac.sampleRate/2,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}if(ac.state!=='running')ac.resume().catch(()=>{})};
  const osc=(type,a,b,d,v,at=0)=>{if(!ac||muted)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02)};
  const noise=(d,v,f,type='lowpass')=>{if(!ac||muted)return;const t=ac.currentTime,s=ac.createBufferSource(),l=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;l.type=type;l.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(l);l.connect(g);g.connect(out);s.start(t,Math.random()*.2);s.stop(t+d+.02)};
  return{unlock,get muted(){return muted},toggle(){muted=!muted;ls('trio-mute',muted?'1':'0');if(out)out.gain.value=muted?0:1},
    take(){osc('sine',420,620,.06,.12)},turn(){osc('triangle',520,780,.05,.12)},put(){noise(.05,.3,1800);osc('sine',240,130,.1,.35)},no(){osc('sine',190,140,.12,.16)},land(){osc('sine',700,520,.04,.025)},
    pop(i){const f=note(Math.min(i,19));osc('triangle',f*.8,f,.13,.2);noise(.03,.1,4200,'highpass')},
    thud(k=1){osc('sine',150,42,.26,.5*k);noise(.12,.3*k,500)},
    chord(k){[0,2,4,5].forEach((n,i)=>{const f=note(n+k)/2;osc('triangle',f,f,.42,.13,i*.035)})},
    boom(k){osc('sine',110,30,.5,.6);noise(.4,.35,900);[0,2,4,5,7,9].slice(0,3+k).forEach((n,i)=>osc('triangle',note(n),note(n),.5,.11,i*.05))},
    tick(){osc('sine',1568,1568,.04,.05)},over(){[7,4,2,0].forEach((n,i)=>osc('sine',note(n)/2,note(n)/2,.4,.14,i*.13))},best(){[0,2,4,5,7].forEach((n,i)=>osc('triangle',note(n),note(n),.35,.12,i*.07))}}})();
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};

/* ================= SHARED PARTS ================= */
const box=(g,x,y,w,h,r)=>{r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
class Game{
  constructor(quiet){this.quiet=quiet;this.t=0;this.q=[];this.bits=[];this.flash=[];this.fl=[];this.target=0;this.shown=0;this.bump=0;this.drag=null;this.back=null;this.best=+(ls(this.key)||0);this.said=false;this.done=0;this.born=[0,0,0]}
  get key(){return'trio-'+this.name}
  snd(n,...a){if(!this.quiet)Snd[n](...a)}
  at(d,fn){this.q.push({t:this.t+d,fn});this.q.sort((a,b)=>a.t-b.t)}
  get busy(){return this.q.length>0}
  step(dt){this.t+=dt;while(this.q.length&&this.q[0].t<=this.t)this.q.shift().fn();
    for(const p of this.bits){p.t+=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.w*dt}this.bits=this.bits.filter(p=>p.t<p.d);this.flash=this.flash.filter(f=>this.t<f.t+f.d);
    for(const f of this.fl){if(!f.in&&this.t>f.t+f.d){f.in=1;if(f.n){this.target+=f.n;this.bump=1;this.snd('tick')}}}this.fl=this.fl.filter(f=>!f.in);
    const gap=this.target-this.shown;this.shown=Math.abs(gap)<1?this.target:this.shown+gap*(1-Math.exp(-dt*10));this.bump=Math.max(0,this.bump-dt*5);
    if(!this.quiet&&!this.said&&this.best>0&&this.target>this.best){this.said=true;this.say('NEW BEST',this.W/2,this.mid-70,34);this.snd('best')}}
  shards(x,y,s,col,n=5,v=1){if(calm||this.bits.length>420)return;for(let i=0;i<n;i++)this.bits.push({x:x+rnd(-.3,.3)*s,y:y+rnd(-.3,.3)*s,vx:rnd(-170,170)*v,vy:rnd(-300,40)*v,g:900,a:rnd(0,6),w:rnd(-9,9),r:s*rnd(.1,.24),t:0,d:rnd(.35,.75),col})}
  /* words or points over the board; points then fly up into the score */
  say(text,x,y,size,n=0,hold=.55,col=null){for(const f of this.fl)if(this.t-f.t<.12&&Math.abs(y-f.y)<(size+f.size)*.5)y=f.y+(size+f.size)*.56;this.fl.push({text,x:cl(x,70,this.W-70),y,size,n,t:this.t,d:n?hold+.28:hold+.3,hold,col})}
  drawFx(g){for(const f of this.flash){const k=(this.t-f.t)/f.d;if(k<0)continue;g.globalAlpha=(1-k)*.9;g.fillStyle='#fff';f.path(g,1+k*.25);g.fill()}
    for(const p of this.bits){g.globalAlpha=cl((1-p.t/p.d)*1.6,0,1);g.fillStyle=p.col;g.save();g.translate(p.x,p.y);g.rotate(p.a);g.fillRect(-p.r/2,-p.r/2,p.r,p.r);g.restore()}g.globalAlpha=1}
  drawWords(g){g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';for(const f of this.fl){const a=this.t-f.t;if(a<0)continue;let s=a<.1?a/.1*1.2:a<.17?lerp(1.2,1,(a-.1)/.07):1,x=f.x,y=f.y-Math.min(a,.5)*26,al=1;const k=cl((a-f.hold)/(f.d-f.hold),0,1);
      if(f.n){const e=k*k;x=lerp(x,this.W/2,e);y=lerp(y,this.scoreY,e);s*=1-e*.5}else al=1-k;if(!f.fit){g.font=`400 100px ${BIG}`;f.fit=Math.min(f.size,(this.W-36)/g.measureText(f.text).width*100/1.2)}const z=f.fit*s;g.globalAlpha=al;g.font=`400 ${z}px ${BIG}`;g.lineWidth=z*.2;g.strokeStyle=this.ink2;g.strokeText(f.text,x,y);g.fillStyle=f.col||this.ink;g.fillText(f.text,x,y)}g.globalAlpha=1}
  drawScore(g,unit=''){const s=cl(this.W*.15,46,74)*(1+.14*this.bump);g.textAlign='center';g.textBaseline='middle';g.fillStyle=this.ink;g.font=`400 ${s}px ${BIG}`;g.fillText(fmt(this.shown)+unit,this.W/2,this.scoreY);
    g.font='700 15px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';g.globalAlpha=.75;const b=Math.max(this.best,this.target);if(this.sub)g.fillText(this.sub+(this.best?'   Best '+fmt(b)+unit:''),this.W/2,this.scoreY+s*.5+15);else if(this.best)g.fillText('Best '+fmt(b)+unit,this.W/2,this.scoreY+s*.5+15);g.globalAlpha=1}
  end(){this.done=this.t;this.snd('over');buzz(40);if(!this.quiet)this.at(1.1,()=>showResult(this))}
  size(W,H){this.W=W;this.H=H;this.scoreY=cl(H*.085,52,84);this.layout()}
}

/* pieces in hand: shared by games 1 and 3 */
class Hand extends Game{
  deal(){this.hand=this.R.tray.map(t=>t&&{...t});this.born=this.hand.map((_,i)=>this.t+i*.07)}
  slot(i){const w=Math.min(this.W,460)/3;return[this.W/2+(i-1)*w,this.trayY]}
  down(x,y){if(this.done||this.drag)return;if(y<this.trayY-this.trayH/2-16)return;let b=-1,m=1e9;this.hand.forEach((h,i)=>{if(!h)return;const d=Math.abs(this.slot(i)[0]-x);if(d<m){m=d;b=i}});if(b<0||m>Math.min(this.W,460)/5)return;this.drag={i:b,x,y,x0:x,y0:y,t0:this.t,t:this.turns?1e9:this.t,fx:this.slot(b)[0],fy:this.slot(b)[1]};if(!this.turns)this.snd('take')}
  get turns(){return false}
  lifted(d){if(d.t===1e9){d.t=this.t;this.snd('take')}}
  step(dt){super.step(dt);const d=this.drag;if(d&&d.t===1e9&&this.t-d.t0>.22)this.lifted(d)}
  move(x,y){const d=this.drag;if(d){d.x=x;d.y=y;if(Math.hypot(x-d.x0,y-d.y0)>9)this.lifted(d)}}
  up(cancel){const d=this.drag;if(!d)return;this.drag=null;if(d.t===1e9){if(!cancel&&this.hand[d.i]){const h=this.hand[d.i];h.s=this.R.turn(d.i);h.spin=this.t;this.snd('turn')}return}this.rel=this.carry(d);const a=!cancel&&!this.busy&&this.aim(d);if(a){this.act(d.i,a)}else{const p=this.carry(d);this.back={i:d.i,x:p[0],y:p[1],t:this.t};this.snd('no')}}
  sm(h){return Math.min(this.small,Math.min(this.W,460)/3*.86/this.wide(h))}
  /* the piece floats above the finger, so the finger never hides where it will go */
  carry(d){const k=out(cl((this.t-d.t)/.12,0,1));return[lerp(d.fx,d.x,k),lerp(d.fy,d.y-this.lift,k),lerp(this.sm(this.hand[d.i]),1,k)]}
  act(i,a){const ev=this.R.put(i,...a);if(!ev)return;this.hand[i]=null;this.play(ev);this.rel=null}
  auto(q=1){if(this.busy||this.done)return;const m=this.R.bot(q);if(m)this.act(m[0],m.slice(1))}
  drawHand(g){const ok=this.hand.map(h=>h&&(this.busy||this.R.spots(h.s).length>0));this.hand.forEach((h,i)=>{if(!h||(this.drag&&this.drag.i===i))return;let[x,y]=this.slot(i),s=this.sm(h);const s0=s;const k=cl((this.t-this.born[i])/.22,0,1);if(k<=0)return;s*=k<.7?k/.7*1.12:lerp(1.12,1,(k-.7)/.3);
      if(this.back&&this.back.i===i){const b=out(cl((this.t-this.back.t)/.2,0,1));if(b>=1)this.back=null;else{x=lerp(this.back.x,x,b);y=lerp(this.back.y,y,b);s=lerp(1,s0,b)}}g.globalAlpha=ok[i]?1:.3;this.piece(g,h,x,y,s);g.globalAlpha=1});
    if(this.drag){const h=this.hand[this.drag.i],c=this.carry(this.drag);if(h)this.piece(g,h,c[0],c[1],c[2],this.drag)}}
}

const tip=(G,g,text,y)=>{if(G.best||G.done||G.target>400||G.trayH<190)return;g.font='600 15px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=G.ink;g.globalAlpha=.85;text.split('\n').forEach((t,i)=>g.fillText(t,G.W/2,y+i*21));g.globalAlpha=1};

/* ================= 1. FLOORS ================= */
const C1=['','#ff6b5e','#ffb52e','#35cf9b','#43aeff','#9d7dff','#ff78bd'];
const SHAFT=[['#2c1450','#5b2a86','#ff9a5c'],['#13264f','#28539a','#6fe0ff'],['#0b3a43','#157a7c','#b6ff9c'],['#451336','#9a2c63','#ffb37a'],['#1b1a55','#4a3fb0','#ff9be0'],['#4a1f12','#a3482a','#ffe27a']];
class FloorsView extends Hand{
  constructor(q){super(q);this.ink='#fff';this.ink2='#1d0f33';this.R=new Floors((Math.random()*2**31)|0);this.cur=this.R.cur.slice();this.next=this.R.next.slice();this.fall=null;this.bornAt=new Float32Array(N*N).fill(-9);this.deal();this.floor=1;this.tone=0}
  get name(){return'floors'}get sub(){return'Floor B'+this.floor}
  layout(){const{W,H}=this,b=Math.min(W-24,H*.53,480);this.c=Math.floor(b/N);this.b=this.c*N;this.bx=(W-this.b)/2;const top=this.scoreY+Math.max(cl(this.W*.15,46,74)*.5+42,H*.085),spare=Math.max(0,H-top-this.b-210);this.by=top+spare*.22;this.mid=this.by+this.b/2;const left=H-this.by-this.b;this.trayH=left-16;this.trayY=this.by+this.b+Math.min(left/2,140);this.small=cl((Math.min(this.trayH,230)-16)/(5*this.c),.36,.62);this.lift=this.c*2.4;this.spr=null}
  sprites(){const s=this.c,d=this.dpr||2,mk=(col,low)=>{const o=document.createElement('canvas');o.width=o.height=Math.ceil(s*d);const g=o.getContext('2d');g.scale(d,d);const r=s*.2,p=s*.035;
      if(low){g.fillStyle=mix(col,'#120822',.45);box(g,p,p,s-2*p,s-2*p,r);g.fill();g.fillStyle=mix(col,'#120822',.28);box(g,s*.12,s*.1,s*.76,s*.72,r*.8);g.fill();return o}
      g.fillStyle=mix(col,'#1d0f33',.42);box(g,p,p,s-2*p,s-2*p,r);g.fill();const q=g.createLinearGradient(0,0,0,s);q.addColorStop(0,mix(col,'#ffffff',.3));q.addColorStop(.5,col);q.addColorStop(1,mix(col,'#1d0f33',.1));g.fillStyle=q;box(g,p,p,s-2*p,s-2*p-s*.1,r);g.fill();g.fillStyle=mix(col,'#ffffff',.62);box(g,s*.2,s*.11,s*.6,s*.07,s*.04);g.fill();return o};
    this.spr=C1.map(c=>c&&mk(c));this.low=C1.map(c=>c&&mk(c,true))}
  xy(k){return[this.bx+(k%N+.5)*this.c,this.by+(Math.floor(k/N)+.5)*this.c]}
  aim(d){const h=this.hand[d.i],[x,y]=this.carry(d),c=this.c,X=(x-this.bx)/c-h.s.W/2,Y=(y-this.by)/c-h.s.H/2;let b=null,m=.95;for(let u=Math.floor(X);u<=Math.ceil(X);u++)for(let v=Math.floor(Y);v<=Math.ceil(Y);v++){const e=Math.hypot(u-X,v-Y);if(e<m&&this.R.fits(h.s,u,v)){m=e;b=[u,v]}}return b}
  wide(h){return h.s.W*this.c}
  piece(g,h,x,y,k){const c=this.c*k,w=h.s.W*c,H=h.s.H*c;for(const[a,b]of h.s.c)g.drawImage(this.spr[h.col],x-w/2+a*c,y-H/2+b*c,c,c)}
  play(ev){let T=0,pops=0;for(const e of ev){
      if(e.e==='put'){for(const k of e.put){this.cur[k]=e.col;this.bornAt[k]=this.t}this.snd('put');this.target+=e.put.length;if(!this.quiet)buzz(8);T=.06}
      if(e.e==='clear'){const c0=T;e.cells.forEach((k,i)=>this.at(c0+(i%N)*.02+Math.floor(i/N)*.035,()=>{const[x,y]=this.xy(k),col=C1[this.cur[k]]||'#fff';this.cur[k]=0;this.shards(x,y,this.c,col,5);this.flash.push({t:this.t,d:.16,path:(g,s)=>box(g,x-this.c/2*s,y-this.c/2*s,this.c*s,this.c*s,this.c*.2)});this.snd('pop',pops++)}));
        let sx=0,sy=0;for(const k of e.cells){const p=this.xy(k);sx+=p[0];sy+=p[1]}sx/=e.cells.length;sy/=e.cells.length;
        this.at(c0+.04,()=>{this.snd('chord',e.chain*2-2);if(!this.quiet)buzz(14+e.chain*8);if(e.chain>1)this.say('CHAIN '+e.chain,this.W/2,this.mid-this.b*.3,38+e.chain*6,0,.5,'#ffe27a');else if(e.streak>1)this.say('STREAK '+e.streak,this.W/2,this.mid-this.b*.3,30,0,.4,'#ffe27a');this.say('+'+fmt(e.gain)+'m',sx,sy,Math.min(74,34+e.gain**.5*1.6),e.gain)});
        T=c0+.17+Math.min(3,e.cells.length/N)*.035+.05}
      if(e.e==='perfect')this.at(T,()=>{this.say('ALL CLEAR',this.W/2,this.mid,52,0,.8);this.say('+'+e.gain+'m',this.W/2,this.mid+60,44,e.gain,.8);this.snd('boom',3)});
      if(e.e==='fall'){const d=calm?.15:Math.max(.26,.4-.03*T);this.at(T,()=>{this.fall={t:this.t,d,rest:e.rest,new:e.next};this.cur=e.rest.slice()});T+=d;this.at(T,()=>{this.fall=null;this.cur=e.after.slice();this.next=e.next.slice();this.floor=e.floor;this.snd('thud',.8);for(const k of e.crush){const[x,y]=this.xy(k);this.shards(x,y,this.c*.7,'#ffffff',3,.7)}this.target+=e.crush.length});T+=.07}
      if(e.e==='tray'||e.e==='swap')this.at(T,()=>this.deal());
      if(e.e==='over')this.at(T+.25,()=>this.end())}}
  step(dt){super.step(dt);this.tone+=((this.floor-1)/8-this.tone)*Math.min(1,dt*2)}
  drawBack(g){const i=Math.floor(this.tone),k=cl((this.tone-i-.7)/.3,0,1),A=SHAFT[i%6],B=SHAFT[(i+1)%6],p=A.map((c,j)=>mix(c,B[j],k));this.pal=p;g.fillStyle=p[0];g.fillRect(0,0,this.W,this.H);
    const m=this.mid,q=g.createRadialGradient(this.W/2,m,this.b*.2,this.W/2,m,this.b*1.05);q.addColorStop(0,p[1]);q.addColorStop(1,p[0]);g.fillStyle=q;g.fillRect(0,0,this.W,this.H)}
  drawBoard(g){if(!this.spr)this.sprites();const{bx,by,b,c,W}=this,cx=W/2,cy=this.mid,p=this.pal||SHAFT[0],F=this.fall,f=F?cl((this.t-F.t)/F.d,0,1):0,e=f*f*(3-2*f);
    /* the hole */
    g.fillStyle=mix(p[0],'#000000',.35);box(g,bx-7,by-7,b+14,b+14,c*.34);g.fill();g.save();box(g,bx-2,by-2,b+4,b+4,c*.22);g.clip();
    const q=g.createRadialGradient(cx,cy,0,cx,cy,b*.75);q.addColorStop(0,mix(p[2],p[1],.35));q.addColorStop(.45,mix(p[1],p[0],.25));q.addColorStop(1,mix(p[0],'#000000',.3));g.fillStyle=q;g.fillRect(bx-2,by-2,b+4,b+4);
    if(F&&!calm){g.lineWidth=3;g.strokeStyle=p[2];for(let i=0;i<5;i++){const s=((e*1.4+i/5)%1);g.globalAlpha=s*(1-s)*2.2;const r=b*.1+s*s*b*.7;box(g,cx-r,cy-r,r*2,r*2,r*.12);g.stroke()}g.globalAlpha=1}
    g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=1;g.beginPath();for(let i=1;i<N;i++){g.moveTo(bx+i*c,by);g.lineTo(bx+i*c,by+b);g.moveTo(bx,by+i*c);g.lineTo(bx+b,by+i*c)}g.globalAlpha=1-Math.sin(f*Math.PI);g.stroke();g.globalAlpha=1;
    /* the floor below: small and dim, straight under its own cell */
    const below=(grid,s,sc,al,spr)=>{g.globalAlpha=al;for(let k=0;k<N*N;k++)if(grid[k]){const[x,y]=this.xy(k),w=c*s;g.drawImage(spr[grid[k]],cx+(x-cx)*sc-w/2,cy+(y-cy)*sc-w/2,w,w)}g.globalAlpha=1};
    if(F){if(f>.55)below(F.new,.3+.28*(f-.55)/.45,.94,(f-.55)/.45*.9,this.low);below(this.next,lerp(.58,1,e),lerp(.97,1,e),1,this.low);below(this.next,lerp(.58,1,e),lerp(.97,1,e),e*e,this.spr)}else below(this.next,.58,.97,.9,this.low);
    /* this floor */
    const up=F?1+.07*Math.sin(f*Math.PI):1;for(let k=0;k<N*N;k++)if(this.cur[k]){const[x,y]=this.xy(k),a=(this.t-this.bornAt[k])/.16,s=c*up*(a<1?1+.16*Math.sin(a*Math.PI):1);g.drawImage(this.spr[this.cur[k]],cx+(x-cx)*up-s/2,cy+(y-cy)*up-s/2,s,s)}
    /* where the piece would go, what would break, and what would break after that */
    if(this.drag&&!this.busy&&!this.done){const h=this.hand[this.drag.i],a=h&&this.aim(this.drag);if(a){const l=this.R.look(h.s,a[0],a[1]),w=.5+.5*Math.sin(this.t*12);g.globalAlpha=.55;for(const[u,v]of h.s.c)g.drawImage(this.spr[h.col],bx+(a[0]+u)*c,by+(a[1]+v)*c,c,c);
        g.fillStyle='#fff';g.globalAlpha=.34+.2*w;for(const k of l.now){const[x,y]=this.xy(k);box(g,x-c*.46,y-c*.46,c*.92,c*.92,c*.18);g.fill()}
        g.strokeStyle='#ffe27a';g.lineWidth=3;g.globalAlpha=.6+.4*w;for(const k of l.below){const[x,y]=this.xy(k);box(g,x-c*.4,y-c*.4,c*.8,c*.8,c*.16);g.stroke()}g.globalAlpha=1}}
    g.restore();if(this.done){g.globalAlpha=cl((this.t-this.done)*1.4,0,.78);g.fillStyle=p[0];g.fillRect(0,0,W,this.H);g.globalAlpha=1}}
  draw(g){this.drawBack(g);this.drawScore(g,'m');this.drawBoard(g);this.drawFx(g);if(!this.done)this.drawHand(g);tip(this,g,'The small blocks are the floor below.\nFall onto them to finish more lines!',this.trayY+Math.min(this.trayH/2-26,100));this.drawWords(g)}
}

/* ================= 2. BURST ================= */
const C2=['','#ff5a5f','#3a86ff','#ffc01f','#22b978','#a259ff'];
class BurstView extends Game{
  constructor(q){super(q);this.ink='#3b1a10';this.ink2='#fff6e0';this.R=new Burst((Math.random()*2**31)|0);this.dying=[];this.hold=0;this.land=0;for(const col of this.R.col)col.forEach((k,i)=>{k.v=BH+1+i*1.1+Math.random();k.u=0;k.s=0})}
  get name(){return'burst'}
  layout(){const{W,H}=this;const top=this.scoreY+cl(H*.085,58,86);this.c=Math.floor(Math.min((W-22)/BW,(H-top-30)/(BH+.9),66));this.bw=this.c*BW;this.bx=(W-this.bw)/2;this.by=Math.max(top+this.c*.9,H-22-this.c*BH);this.bot=this.by+this.c*BH;this.mid=this.by+this.c*BH*.45;this.b=this.bw}
  step(dt){super.step(dt);if(!this.done){for(const e of this.R.tick(dt)){if(e.e==='drop'){e.k.v=BH+.5;e.k.u=0;e.k.s=0}if(e.e==='over')this.end()}}
    if(this.t>=this.hold)for(const col of this.R.col)col.forEach((k,i)=>{if(k.v>i){k.u+=34*dt;k.v-=k.u*dt;if(k.v<=i){k.v=i;if(k.u>4){k.s=1;if(this.t-this.land>.05){this.land=this.t;this.snd('land')}}k.u=0}}if(k.s)k.s=Math.max(0,k.s-dt*5)})}
  down(x,y){if(this.done)return;const a=Math.floor((x-this.bx)/this.c),v=(this.bot-y)/this.c,col=this.R.col[a];if(!col)return;let b=-1,m=1;col.forEach((k,i)=>{const d=Math.abs(k.v+.5-v);if(d<m){m=d;b=i}});if(b<0)return;this.pop(a,b)}
  move(){}up(){}
  pop(a,b){const ev=this.R.pop(a,b);if(!ev){const k=this.R.col[a]&&this.R.col[a][b];if(k)k.s=1;this.snd('no');return}const e=ev[0],gap=Math.min(.028,.42/Math.max(1,e.n));let last=0,i=0;
    for(const[L,w]of[[e.main,0],[e.extra,e.tier===3?.12:.06]])for(const m of L){const d=w+m.d*gap*(w?1.4:1);last=Math.max(last,d);this.dying.push({x:m.x,v:m.k.v,c:m.k.c,t:this.t+d,w})}
    this.dying.sort((p,q)=>p.t-q.t);this.hold=this.t+last+.05;const sx=e.main.reduce((s,m)=>s+m.x,0)/e.n,sy=e.main.reduce((s,m)=>s+m.y,0)/e.n,X=this.bx+(sx+.5)*this.c,Y=this.bot-(sy+.5)*this.c;this.note=0;
    this.say('+'+fmt(e.gain),X,Y,Math.min(84,28+e.n*3),e.gain,.42);if(e.tier)this.at(last*.6,()=>{this.snd('boom',e.tier);if(!this.quiet)buzz(20+e.tier*15);this.say(['','BOOM','COLOR WIPE','WIPEOUT'][e.tier],this.W/2,this.by+this.c*2.2,[0,46,58,76][e.tier],0,.6,C2[e.c])})}
  auto(q=9){if(this.done)return;const m=this.R.bot(q);if(m)this.pop(m[0],m[1])}
  drawBack(g){g.fillStyle='#ffe9b8';g.fillRect(0,0,this.W,this.H);g.fillStyle='#ffd98a';g.beginPath();g.arc(this.W/2,this.scoreY,Math.max(this.W*.52,190),0,TAU);g.fill()}
  drawBoard(g){const{c,bx,by,bot,bw,R}=this,t=this.t;g.fillStyle='#fff8e6';box(g,bx-6,by-6,bw+12,bot-by+12,c*.36);g.fill();
    /* what falls next, and where */
    if(!this.done){const n=R.coming,x=bx+(n.x+.5)*c,full=R.col[n.x].length>=BH,k=full?1:1-cl(R.wait/R.every,0,1),r=c*(.14+.2*k);if(full){const a=.5+.5*Math.sin(t*16);g.fillStyle=`rgba(255,70,70,${.14+.2*a})`;box(g,bx+n.x*c,by-6,c,bot-by+12,c*.3);g.fill();g.strokeStyle='#e8323a';g.lineWidth=5;g.lineCap='round';g.beginPath();g.arc(x,by-c*.5,c*.4,-TAU/4,-TAU/4+TAU*cl(1-R.stuck/HOLD,0,1));g.stroke()}g.fillStyle=C2[n.c];g.beginPath();g.arc(x,by-c*.5,r,0,TAU);g.fill()}
    g.save();box(g,bx-3,by-c,bw+6,bot-by+c+3,c*.3);g.clip();const pad=c*.045,rad=c*.34,Y=v=>bot-(v+1)*c;
    const lone=(x,v,col,s=0,al=1)=>{g.globalAlpha=al;const X=bx+x*c,y=Y(v),w=c-2*pad,sq=Math.sin(s*Math.PI)*.12;g.fillStyle=col;box(g,X+pad-w*sq/2,y+pad+w*sq,w*(1+sq),w*(1-sq),rad);g.fill();g.fillStyle='rgba(255,255,255,.38)';box(g,X+c*.22,y+c*.14+w*sq,c*.4,c*.12,c*.06);g.fill();g.globalAlpha=1};
    const rest=(x,y)=>{const k=R.col[x]&&R.col[x][y];return k&&Math.abs(k.v-y)<.02?k:null},labels=[];
    for(const L of R.lumps()){const n=L.l.length,tier=Burst.tier(n),col=tier&&!this.done?mix(C2[L.c],'#ffffff',.1+.05*tier+(.08+.05*tier)*Math.sin(t*(5+tier*4))):C2[L.c],same=(x,y)=>{const k=rest(x,y);return!!k&&k.c===L.c};let sit=0,sx=0,sy=0;
      for(const[x,y]of L.l){const k=R.col[x][y];if(!rest(x,y)){lone(x,k.v,col);continue}sit++;sx+=x;sy+=y;const l=same(x-1,y),r=same(x+1,y),u=same(x,y+1),d=same(x,y-1);if(!l&&!r&&!u&&!d){lone(x,y,col,k.s);continue}
        const X=bx+x*c,Z=Y(y),x0=X+(l?-.5:pad),x1=X+c-(r?-.5:pad),y0=Z+(u?-.5:pad),y1=Z+c-(d?-.5:pad),tl=!l&&!u?rad:0,tr=!r&&!u?rad:0,br=!r&&!d?rad:0,bl=!l&&!d?rad:0;
        g.fillStyle=col;g.beginPath();g.moveTo(x0+tl,y0);g.lineTo(x1-tr,y0);g.quadraticCurveTo(x1,y0,x1,y0+tr);g.lineTo(x1,y1-br);g.quadraticCurveTo(x1,y1,x1-br,y1);g.lineTo(x0+bl,y1);g.quadraticCurveTo(x0,y1,x0,y1-bl);g.lineTo(x0,y0+tl);g.quadraticCurveTo(x0,y0,x0+tl,y0);g.fill();
        if(!u){g.fillStyle='rgba(255,255,255,.38)';const a=l?X:X+c*.22,z=r?X+c:X+c*.78;box(g,a-(l?1:0),Z+c*.14,z-a+(l?1:0)+(r?1:0),c*.12,l||r?0:c*.06);g.fill()}if(!d){g.fillStyle='rgba(60,10,30,.13)';g.fillRect(X+(l?0:c*.2),Z+c*.84,c-(l?0:c*.2)-(r?0:c*.2),c*.07)}}
      if(sit>=3){sx/=sit;sy/=sit;let b=null,m=9;for(const[x,y]of L.l)if(rest(x,y)){const e=Math.hypot(x-sx,y-sy);if(e<m){m=e;b=[x,y]}}labels.push([bx+(b[0]+.5)*c,Y(b[1])+c*.54,n,tier])}}
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';for(const[x,y,n,tier]of labels){const s=Math.min(c*1.05,c*(.3+n*.035))*(tier?1+.07*Math.sin(t*(5+tier*4)):1);g.font=`400 ${s}px ${BIG}`;if(tier){g.lineWidth=s*.26;g.strokeStyle='#3b1a10';g.strokeText(n*n,x,y)}g.fillStyle=tier?'#fff':'rgba(255,255,255,.92)';g.fillText(n*n,x,y)}
    /* the burst runs outwards from the finger, one cell at a time */
    this.dying=this.dying.filter(d=>{if(t<d.t){lone(d.x,d.v,mix(C2[d.c],'#ffffff',.35),0);return true}const X=bx+(d.x+.5)*c,y=Y(d.v)+c/2;this.shards(X,y,c,C2[d.c],6,1.1);this.flash.push({t,d:.18,path:(g,s)=>{g.beginPath();g.arc(X,y,c*.5*s,0,TAU)}});this.snd('pop',this.note++);return false});
    g.restore();if(this.done){g.globalAlpha=cl((t-this.done)*1.4,0,.86);g.fillStyle='#ffe9b8';g.fillRect(0,0,this.W,this.H);g.globalAlpha=1}}
  draw(g){this.drawBack(g);this.drawScore(g);this.drawBoard(g);this.drawFx(g);tip(this,g,'Same colors grow together. Tap when they glow.',this.by-this.c*1.25);this.drawWords(g)}
}

/* ================= 3. RINGS ================= */
const C3=['','#ff6f59','#ffd24a','#f4f1de','#5ec8f2','#ff9ac1','#9be564'];
class RingsView extends Hand{
  constructor(q){super(q);this.ink='#fff';this.ink2='#04292e';this.R=new Rings((Math.random()*2**31)|0);this.g=this.R.g.slice();this.pull=null;this.core=0;this.bornAt=new Float32Array(RR*RS).fill(-9);this.deal()}
  get name(){return'rings'}
  layout(){const{W,H}=this;this.ro=Math.min(W/2-14,H*.285,250);this.ri=this.ro*.19;this.th=(this.ro-this.ri)/RR;this.cx=W/2;const top=this.scoreY+Math.max(cl(this.W*.15,46,74)*.5+38,H*.08),spare=Math.max(0,H-top-this.ro*2-190);this.cy=top+spare*.25+this.ro;this.mid=this.cy;this.b=this.ro*2;const left=H-this.cy-this.ro;this.trayY=this.cy+this.ro+Math.min(left/2,130);this.trayH=left-16;this.small=cl((this.trayH-20)/(3.4*this.th),.5,.78);this.lift=this.th*2.5;this.bx=this.cx-this.ro;this.by=this.cy-this.ro}
  /* one cell of the round board; r and s may be fractions while something moves */
  seg(g,r,s,cx=this.cx,cy=this.cy,k=1,gr=1){const p=2.1,c=5,a=TAU/RS,R0=(this.ri+r*this.th)*k+(p+c/2)*k,R1=(this.ri+(r+1)*this.th)*k-(p+c/2)*k,A0=s*a-TAU/4,A1=A0+a,e0=(p+c/2)*k/R0,e1=(p+c/2)*k/R1;g.beginPath();g.arc(cx,cy,R1*gr,A0+e1,A1-e1);g.arc(cx,cy,Math.max(1,R0/gr),A1-e0,A0+e0,true);g.closePath()}
  enamel(g,r,s,col,cx,cy,k=1,gr=1){g.lineJoin='round';g.lineWidth=5*k;this.seg(g,r,s,cx,cy+3*k,k,gr);g.fillStyle=g.strokeStyle=mix(col,'#04292e',.55);g.fill();g.stroke();this.seg(g,r,s,cx,cy,k,gr);g.fillStyle=g.strokeStyle=col;g.fill();g.stroke();const a=TAU/RS,R=(this.ri+(r+1)*this.th)*k-5*k,A=s*a-TAU/4;g.beginPath();g.arc(cx,cy,R,A+.12,A+a-.12);g.strokeStyle=mix(col,'#ffffff',.55);g.lineWidth=2.4*k;g.lineCap='round';g.stroke()}
  polar(x,y){return[Math.hypot(x-this.cx,y-this.cy),((Math.atan2(y-this.cy,x-this.cx)+TAU/4)%TAU+TAU)%TAU]}
  aim(d){const h=this.hand[d.i],[x,y]=this.carry(d),[r,a]=this.polar(x,y);if(r>this.ro+this.th)return null;const q=(r-this.ri)/this.th-h.s.H/2,s=a/(TAU/RS)-h.s.S/2;let b=null,m=1.05;for(let u=Math.floor(q);u<=Math.ceil(q);u++)for(let v=Math.floor(s);v<=Math.ceil(s);v++){const e=Math.hypot(u-q,v-s);if(e<m&&this.R.fits(h.s,u,v)){m=e;b=[u,((v%RS)+RS)%RS]}}return b}
  wide(h){const r=this.ri+(3+h.s.H/2)*this.th;return 2*r*Math.sin(Math.min(Math.PI/2,h.s.S*TAU/RS/2))}
  piece(g,h,x,y,k,drag){const[r,a]=this.polar(x,y);if(drag&&r<this.ro+this.th*1.3){const q=cl((r-this.ri)/this.th-h.s.H/2,-.4,RR-h.s.H+.6),s=a/(TAU/RS)-h.s.S/2;for(const[u,v]of h.s.c)this.enamel(g,q+u,s+v,C3[h.col],this.cx,this.cy,1);return}
    /* in the hand: bent as it would lie on the third circle, seen from the top of the board */
    const r0=3-h.s.H/2,R=(this.ri+(r0+h.s.H/2)*this.th)*k,half=Math.min(Math.PI,h.s.S*TAU/RS/2),inner=(this.ri+r0*this.th)*k*Math.cos(half),outer=(this.ri+(r0+h.s.H)*this.th)*k,cy=y+(inner+outer)/2;for(const[u,v]of h.s.c)this.enamel(g,r0+u,v-h.s.S/2,C3[h.col],x,cy,k)}
  pt(k){const r=Math.floor(k/RS),a=(k%RS+.5)*TAU/RS-TAU/4,R=this.ri+(r+.5)*this.th;return[this.cx+Math.cos(a)*R,this.cy+Math.sin(a)*R]}
  play(ev){let T=0,pops=0;for(const e of ev){
      if(e.e==='put'){this.from=e.put[0]%RS;for(const k of e.put){this.g[k]=e.col;this.bornAt[k]=this.t}this.snd('put');this.target+=e.put.length;if(!this.quiet)buzz(8);T=.06}
      if(e.e==='clear'){const c0=T,L=e.cells.map(k=>({k,o:((k%RS-this.from+RS)%RS)}));L.sort((a,b)=>a.o-b.o);for(const{k,o}of L)this.at(c0+o*.026,()=>{const[x,y]=this.pt(k),col=C3[this.g[k]]||'#fff',r=Math.floor(k/RS),s=k%RS;this.g[k]=0;this.shards(x,y,this.th*1.1,col,6);this.flash.push({t:this.t,d:.18,path:(g,z)=>this.seg(g,r,s,this.cx,this.cy,1,z)});this.snd('pop',pops++)});
        this.at(c0+.05,()=>{this.core=1;this.snd('chord',e.chain*2-2);if(!this.quiet)buzz(14+e.chain*8);if(e.chain>1)this.say('CHAIN '+e.chain,this.cx,this.cy-this.ro*.5,40+e.chain*6,0,.5,'#ffd24a');else if(e.rings>1)this.say(e.rings+' RINGS',this.cx,this.cy-this.ro*.5,40,0,.5,'#ffd24a');else if(e.streak>1)this.say('STREAK '+e.streak,this.cx,this.cy-this.ro*.5,32,0,.4,'#ffd24a');this.say('+'+fmt(e.gain),this.cx,this.cy,Math.min(80,38+e.gain**.5*1.3),e.gain)});T=c0+RS*.026+.1}
      if(e.e==='perfect')this.at(T,()=>{this.say('ALL CLEAR',this.cx,this.cy-20,52,0,.8);this.say('+'+e.gain,this.cx,this.cy+44,46,e.gain,.8);this.snd('boom',3)});
      if(e.e==='pull'){const d=calm?.1:.24;this.at(T,()=>{this.pull={t:this.t,d,from:e.from,to:e.after}});T+=d;this.at(T,()=>{this.pull=null;this.g=e.after.slice();this.core=1;this.snd('thud',.8)});T+=.08}
      if(e.e==='tray')this.at(T,()=>this.deal());if(e.e==='over')this.at(T+.25,()=>this.end())}}
  step(dt){super.step(dt);this.core=Math.max(0,this.core-dt*3)}
  drawBack(g){g.fillStyle='#06494f';g.fillRect(0,0,this.W,this.H);g.fillStyle='#08606a';g.beginPath();g.arc(this.cx,this.cy,this.ro*1.32,0,TAU);g.fill()}
  drawBoard(g){const{cx,cy,ro,ri,th}=this,t=this.t;g.fillStyle='#032f35';g.beginPath();g.arc(cx,cy+5,ro+7,0,TAU);g.fill();g.fillStyle='#ffd24a';g.beginPath();g.arc(cx,cy,ro+7,0,TAU);g.fill();g.fillStyle='#05363c';g.beginPath();g.arc(cx,cy,ro+2,0,TAU);g.fill();
    g.fillStyle=g.strokeStyle='#0a4a52';g.lineJoin='round';g.lineWidth=5;for(let r=0;r<RR;r++)for(let s=0;s<RS;s++){this.seg(g,r,s);g.fill();g.stroke()}
    const P=this.pull,e=P?cl((t-P.t)/P.d,0,1)**2:0;if(P){for(let k=0;k<RR*RS;k++)if(P.to[k]){const r=Math.floor(k/RS);this.enamel(g,lerp(P.from[k],r,e),k%RS,C3[P.to[k]],cx,cy)}}
    else for(let k=0;k<RR*RS;k++)if(this.g[k]){const a=(t-this.bornAt[k])/.16;this.enamel(g,Math.floor(k/RS),k%RS,C3[this.g[k]],cx,cy,1,a<1?1+.03*Math.sin(a*Math.PI):1)}
    const q=ri*.72*(1+.35*this.core);g.fillStyle=this.core?'#fff':'#ffd24a';g.beginPath();g.arc(cx,cy,q,0,TAU);g.fill();
    if(this.drag&&!this.busy&&!this.done){const h=this.hand[this.drag.i],a=h&&this.aim(this.drag);if(a){const l=this.R.look(h.s,a[0],a[1]),w=.5+.5*Math.sin(t*12);g.globalAlpha=.5;for(const[u,v]of h.s.c)this.enamel(g,a[0]+u,a[1]+v,C3[h.col],cx,cy);g.fillStyle='#fff';g.globalAlpha=.35+.25*w;for(const k of l.now){this.seg(g,Math.floor(k/RS),k%RS);g.fill()}g.globalAlpha=1;
        if(l.chain>1){g.textAlign='center';g.textBaseline='middle';g.font=`400 ${ri*.95}px ${BIG}`;g.fillStyle='#06343a';g.fillText('×'+l.chain,cx,cy+1)}}}
    if(this.done){g.globalAlpha=cl((t-this.done)*1.4,0,.82);g.fillStyle='#06494f';g.fillRect(0,0,this.W,this.H);g.globalAlpha=1}}
  draw(g){this.drawBack(g);this.drawScore(g);this.drawBoard(g);this.drawFx(g);if(!this.done)this.drawHand(g);tip(this,g,'Fill a whole ring and it bursts.\nThe outside is pulled in, so it can chain!',this.trayY+Math.min(this.trayH/2-26,96));this.drawWords(g)}
}

/* ================= 4. LOOP ================= */
const C4=['','#ffd23f','#4be3b4','#5cc8ff','#ff8fc0','#fff1d8'];
class LoopView extends Hand{
  constructor(q){super(q);this.ink='#fff';this.ink2='#4a0d22';this.R=new Loop((Math.random()*2**31)|0);this.g=this.R.g.slice();const z=LN*LN;this.cl=new Int8Array(z).fill(1);this.old=new Int8Array(z).fill(1);this.ct=new Float32Array(z).fill(-9);this.bornAt=new Float32Array(z).fill(-9);this.fill=null;this.deal()}
  get name(){return'loop'}get turns(){return true}
  layout(){const{W,H}=this,b=Math.min(W-24,H*.53,470);this.c=Math.floor(b/LN);this.b=this.c*LN;this.bx=(W-this.b)/2;const top=this.scoreY+Math.max(cl(W*.15,46,74)*.5+38,H*.08),spare=Math.max(0,H-top-this.b-210);this.by=top+spare*.22;this.mid=this.by+this.b/2;const left=H-this.by-this.b;this.trayH=left-16;this.trayY=this.by+this.b+Math.min(left/2,132);this.small=.92;this.lift=this.c*2}
  xy(k){return[this.bx+(k%LN+.5)*this.c,this.by+(Math.floor(k/LN)+.5)*this.c]}
  aim(d){return FloorsView.prototype.aim.call(this,d)}
  wide(h){return Math.max(h.s.W,h.s.H)*this.c}
  sm(h){return Math.min(super.sm(h),(this.trayH-24)/(h.s.H*this.c))}
  /* tubes in layers, so that neighbours join without a seam. Each: centre x, y, shape, colour, open sides, thickness */
  tubes(g,L,c){const path=(t,o)=>{const p=DIR.filter(d=>t.v&d[2]),[e,f]=p.map(d=>o&&t.open&d[2]?c*.36:c*.5+.6);g.beginPath();g.moveTo(t.x+p[0][0]*e+o,t.y+p[0][1]*e+o);g.arcTo(t.x+o,t.y+o,t.x+p[1][0]*f+o,t.y+p[1][1]*f+o,Math.min(c*.5,e,f));g.lineTo(t.x+p[1][0]*f+o,t.y+p[1][1]*f+o)};g.lineCap='butt';g.lineJoin='round';
    const collar=(t,f,w,col)=>{g.fillStyle=col;for(const d of DIR)if(t.open&d[2]){const a=c*.17*w,b=c*.66*w*t.w,x=t.x+d[0]*c*.41,y=t.y+d[1]*c*.41+f;if(d[0])box(g,x-a/2,y-b/2,a,b,c*.06);else box(g,x-b/2,y-a/2,b,a,c*.06);g.fill()}};
    for(const t of L){g.save();g.translate(0,c*.07);g.strokeStyle='rgba(40,4,18,.5)';g.lineWidth=c*.54*t.w;path(t,0);g.stroke();collar(t,0,1,'rgba(40,4,18,.5)');g.restore()}
    for(const t of L){g.strokeStyle=mix(t.col,'#5a1230',.42);g.lineWidth=c*.52*t.w;path(t,0);g.stroke()}
    for(const t of L){g.strokeStyle=t.col;g.lineWidth=c*.41*t.w;path(t,0);g.stroke()}
    for(const t of L){g.strokeStyle=mix(t.col,'#ffffff',.68);g.lineWidth=c*.075*t.w;path(t,-c*.09*t.w);g.stroke()}
    for(const t of L){collar(t,0,1.08,mix(t.col,'#5a1230',.42));collar(t,0,.78,mix(t.col,'#ffffff',.25))}}
  gem(g,x,y,r,t=0){const P=[[-.58,-.72],[.58,-.72],[1,-.12],[0,.95],[-1,-.12]],poly=(p,c)=>{g.fillStyle=c;g.beginPath();p.forEach(([a,b],i)=>i?g.lineTo(x+a*r,y+b*r):g.moveTo(x+a*r,y+b*r));g.closePath();g.fill()};g.globalAlpha*=.45;poly(P.map(([a,b])=>[a,b+.16]),'#280412');g.globalAlpha/=.45;poly(P,'#8fe9ff');poly([[-.58,-.72],[.58,-.72],[.42,-.12],[-.42,-.12]],'#ffffff');poly([[-1,-.12],[-.42,-.12],[0,.95]],'#c8f6ff');poly([[.42,-.12],[1,-.12],[0,.95]],'#46b9e6');
    const s=Math.sin(t*1.7);if(s>.86){const q=(s-.86)/.14*r*.5,a=x+r*.55,b=y-r*.6;g.fillStyle='#fff';g.beginPath();for(let i=0;i<8;i++){const m=i%2?q*.22:q,w=i*TAU/8;g.lineTo(a+Math.cos(w)*m,b+Math.sin(w)*m)}g.closePath();g.fill()}}
  piece(g,h,x,y,k){const c=this.c*k,s=h.s,a=h.spin===undefined?1:cl((this.t-h.spin)/.15,0,1);g.save();g.translate(x,y);if(a<1)g.rotate(-(1-out(a))*TAU/4);this.tubes(g,this.list(s,-s.W/2*c,-s.H/2*c,c,C4[h.col]),c);g.restore()}
  list(s,x,y,c,col){return s.c.map(([a,b,v])=>{let open=0;for(const[u,w,p,q]of DIR)if(v&p&&!s.c.some(e=>e[0]===a+u&&e[1]===b+w&&e[2]&q))open|=p;return{x:x+(a+.5)*c,y:y+(b+.5)*c,v,col,open,w:1}})}
  open(g,k){const l=this.R.link(g,k);let o=0;for(const[a,b,s]of DIR)if(g[k]&s&&!l.includes(k+b*LN+a))o|=s;return o}
  /* a tube that joins a longer one takes its colour, running along from the joint */
  flow(put,col){const q=[put[0]],far=new Map([[put[0],0]]),n={};for(let i=0;i<q.length;i++)for(const k of this.R.link(this.g,q[i]))if(!far.has(k)){far.set(k,far.get(q[i])+1);q.push(k)}for(const k of q)if(!put.includes(k))n[this.cl[k]]=(n[this.cl[k]]||0)+1;const to=+(Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||col);for(const k of q)if(this.cl[k]!==to){this.old[k]=this.cl[k];this.cl[k]=to;this.ct[k]=this.t+.05+far.get(k)*.025}}
  hue(k){return C4[this.t<this.ct[k]?this.old[k]:this.cl[k]]}
  play(ev){let T=0,n=0;const pop=(k,v=1)=>{const[x,y]=this.xy(k),c=this.c,was=this.g[k];this.g[k]=0;this.flash.push({t:this.t,d:.18,path:(g,s)=>{g.beginPath();g.arc(x,y,c*.44*s,0,TAU)}});if(was===GEM){this.shards(x,y,c*1.1,'#ffffff',9,1.3);this.shards(x,y,c*1.1,'#8fe9ff',7,1.3)}else if(was)this.shards(x,y,c,this.hue(k),6,v);this.snd('pop',n++)};
    for(const e of ev){
      if(e.e==='put'){e.put.forEach((k,i)=>{this.g[k]=e.vals[i];this.cl[k]=e.col;this.ct[k]=-9;this.bornAt[k]=this.t});this.flow(e.put,e.col);this.snd('put');this.target+=e.put.length;if(!this.quiet)buzz(8);T=.08}
      if(e.e==='loop'){const c0=T,gap=Math.min(.034,.75/e.path.length),all=[...e.path,...e.inside].map(k=>this.xy(k)),X=all.reduce((a,p)=>a+p[0],0)/all.length,Y=all.reduce((a,p)=>a+p[1],0)/all.length;
        this.at(c0,()=>{this.fill={t:this.t,d:e.path.length*gap+.3,path:e.path}});e.path.forEach((k,i)=>this.at(c0+i*gap,()=>pop(k)));T=c0+e.path.length*gap;
        const far=k=>{const p=this.xy(k);return Math.hypot(p[0]-X,p[1]-Y)};[...e.inside].sort((a,b)=>far(a)-far(b)).forEach((k,i)=>this.at(T+i*.014,()=>pop(k,1.2)));
        this.at(T,()=>{this.snd(e.n>=16||e.gems>1?'boom':'chord',Math.min(3,e.gems+1));if(!this.quiet)buzz(16+Math.min(40,e.n));const up=this.by+this.b*.16;if(e.gems)this.say('GEM ×'+(1+e.gems),this.W/2,up,40+Math.min(4,e.gems)*6,0,.55,'#8fe9ff');else if(e.streak>1)this.say('STREAK '+e.streak,this.W/2,up,32,0,.4,'#ffd23f');this.say('+'+fmt(e.gain),X,Y,Math.min(84,34+e.gain**.5*1.3),e.gain)});
        T+=e.inside.length*.014+.06;e.near.forEach((k,i)=>this.at(T+i*.016,()=>pop(k,1.3)));T+=e.near.length*.016+.05}
      if(e.e==='gems')e.add.forEach((k,i)=>this.at(T+i*.05,()=>{this.g[k]=GEM;this.bornAt[k]=this.t}));
      if(e.e==='tray')this.at(T,()=>this.deal());if(e.e==='over')this.at(T+.25,()=>this.end())}}
  drawBack(g){g.fillStyle='#d9402c';g.fillRect(0,0,this.W,this.H);g.fillStyle='#ee5a3c';g.beginPath();g.arc(this.W/2,this.mid,this.b*.78,0,TAU);g.fill()}
  area(g,path){g.beginPath();path.forEach((k,i)=>{const p=this.xy(k);i?g.lineTo(...p):g.moveTo(...p)});g.closePath()}
  drawBoard(g){const{bx,by,b,c}=this,t=this.t;g.fillStyle='#4a0d22';box(g,bx-7,by-7,b+14,b+14,c*.34);g.fill();g.fillStyle='#64173a';for(let k=0;k<LN*LN;k++){const[x,y]=this.xy(k);box(g,x-c*.47,y-c*.47,c*.94,c*.94,c*.16);g.fill()}
    if(this.fill){const k=(t-this.fill.t)/this.fill.d;if(k>=1)this.fill=null;else{g.globalAlpha=.75*(1-k*k);g.fillStyle='#ffd23f';this.area(g,this.fill.path);g.fill();g.globalAlpha=1}}
    const L=[],gems=[];for(let k=0;k<LN*LN;k++){const v=this.g[k];if(!v)continue;const[x,y]=this.xy(k),a=cl((t-this.bornAt[k])/.18,0,1);if(v===GEM)gems.push([x,y,c*.31*(a<1?a*(1+.5*Math.sin(a*Math.PI)):1),k]);else L.push({x,y,v,col:this.hue(k),open:this.open(this.g,k),w:1+.22*Math.sin(a*Math.PI)})}this.tubes(g,L,c);for(const[x,y,r,k]of gems)this.gem(g,x,y,r,t+k*1.3);
    if(this.drag&&this.drag.t<1e9&&!this.busy&&!this.done){const h=this.hand[this.drag.i],a=h&&this.aim(this.drag);if(a){const l=this.R.look(h.s,a[0],a[1]),w=.5+.5*Math.sin(t*12);g.globalAlpha=.55;this.tubes(g,this.list(h.s,bx+a[0]*c,by+a[1]*c,c,C4[h.col]),c);g.globalAlpha=1;
        if(l.path){g.fillStyle='#fff';g.globalAlpha=.3+.2*w;this.area(g,l.path);g.fill();g.globalAlpha=.55+.4*w;g.strokeStyle='#fff';g.lineWidth=c*.13;g.lineJoin='round';this.area(g,l.path);g.stroke();g.lineWidth=3;for(const k of l.near){const[x,y]=this.xy(k);g.beginPath();g.arc(x,y,c*.4,0,TAU);g.stroke()}g.globalAlpha=1;
          const P=[...l.path,...l.inside].map(k=>this.xy(k)),z=Math.min(c*.8,40);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.font=`400 ${z}px ${BIG}`;g.lineWidth=z*.24;g.strokeStyle=this.ink2;const X=P.reduce((s,p)=>s+p[0],0)/P.length,Y=P.reduce((s,p)=>s+p[1],0)/P.length;g.strokeText('+'+l.base,X,Y);g.fillStyle='#ffd23f';g.fillText('+'+l.base,X,Y)}}}
    if(this.done){g.globalAlpha=cl((t-this.done)*1.4,0,.84);g.fillStyle='#b82f22';g.fillRect(0,0,this.W,this.H);g.globalAlpha=1}}
  draw(g){this.drawBack(g);this.drawScore(g);this.drawBoard(g);this.drawFx(g);if(!this.done)this.drawHand(g);tip(this,g,'Tap a piece to turn it.\nClose a loop. Bigger is worth far more!',this.trayY+Math.min(this.trayH/2-26,98));this.drawWords(g)}
}

/* ================= 5. DROP CHAIN ================= */
const C5=['','#ff5d73','#ffd03d','#35dba6','#fff3dc','#ff9a3d'],PULL=90;
class ChainView extends Hand{
  constructor(q){super(q);this.ink='#fff';this.ink2='#10226e';this.R=new Chain((Math.random()*2**31)|0);this.cols=this.R.col.map(c=>c.slice());for(const c of this.cols)c.forEach((k,i)=>this.set(k,i));this.dying=[];this.hold=0;this.note=0;this.glow=0;this.left=this.every=this.R.every;this.deal()}
  set(k,v,u=0){k.v=v;k.u=u;k.s=0}
  get name(){return'chain'}get turns(){return true}
  layout(){const{W,H}=this;this.c=Math.floor(Math.min((W-24)/CW,H*.545/CH,58));this.b=this.c*CW;this.bx=(W-this.b)/2;const h=this.c*CH,top=this.scoreY+Math.max(cl(W*.15,46,74)*.5+34,H*.07),spare=Math.max(0,H-top-h-190);this.by=top+spare*.25;this.bot=this.by+h;this.mid=this.by+h*.45;const left=H-this.bot-22;this.trayH=left-14;this.trayY=this.bot+22+Math.min(left/2,104);this.small=cl((this.trayH-22)/(2*this.c),.55,1);this.lift=this.c*2.2;this.spr=null}
  sprites(){const s=this.c,d=this.dpr||2;this.spr=C5.map((col,i)=>{if(!col)return null;const o=document.createElement('canvas');o.width=o.height=Math.ceil(s*d);const g=o.getContext('2d'),r=s*.46,m=s/2;g.scale(d,d);const disc=(x,y,q,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,q,0,TAU);g.fill()};disc(m,m+s*.02,r,mix(col,'#10226e',.45));disc(m,m-s*.03,r*.95,col);const q=g.createLinearGradient(0,0,0,s);q.addColorStop(0,'rgba(255,255,255,.42)');q.addColorStop(.55,'rgba(255,255,255,0)');disc(m,m-s*.03,r*.95,q);
      g.fillStyle=g.strokeStyle=mix(col,'#10226e',.5);g.lineJoin='round';g.lineWidth=s*.07;const y=m-s*.03;g.beginPath();if(i===1)g.arc(m,y,s*.15,0,TAU);if(i===2){g.moveTo(m,y-s*.19);g.lineTo(m+s*.19,y);g.lineTo(m,y+s*.19);g.lineTo(m-s*.19,y);g.closePath()}if(i===3){g.moveTo(m,y-s*.17);g.lineTo(m+s*.18,y+s*.13);g.lineTo(m-s*.18,y+s*.13);g.closePath()}if(i===4)box(g,m-s*.14,y-s*.14,s*.28,s*.28,s*.03);if(i===5){g.rect(m-s*.19,y-s*.055,s*.38,s*.11);g.rect(m-s*.055,y-s*.19,s*.11,s*.38)}g.fill();
      g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=s*.055;g.lineCap='round';g.beginPath();g.arc(m,y,r*.74,TAU*.56,TAU*.7);g.stroke();return o})}
  wide(){return this.c*1.1}
  aim(d){const[x,y]=this.carry(d),q=(x-this.bx)/this.c;if(y>this.bot+this.c*.6||q<-.7||q>CW+.7)return null;const a=cl(Math.floor(q),0,CW-1),h=this.hand[d.i];return h&&this.R.fits(h.s,a)?[a]:null}
  bead(g,c,x,y,w){g.drawImage(this.spr[c],x-w/2,y-w/2,w,w)}
  piece(g,h,x,y,k){if(!this.spr)this.sprites();const c=this.c*k,a=h.spin===undefined?1:out(cl((this.t-h.spin)/.16,0,1)),w=(1-a)*Math.PI,X=Math.sin(w)*c*.5,Y=Math.cos(w)*c*.5;g.fillStyle='rgba(9,22,84,.35)';if(a===1){box(g,x-c*.55,y-c*1.05,c*1.1,c*2.1,c*.55);g.fill()}this.bead(g,h.s[0],x+X,y+Y,c);this.bead(g,h.s[1],x-X,y-Y,c)}
  /* each event starts when the one before has really finished falling */
  play(ev){let i=0;this.note=0;const fall=()=>{let d=0;for(const c of this.cols)c.forEach((k,j)=>{d=Math.max(d,k.v-j)});return d>.01?Math.sqrt(2*d/PULL)+.03:0},c=this.c;
    const next=()=>{const e=ev[i++];if(!e)return;let w=0;
      if(e.e==='put'){const at=this.cols[e.x].length,v=this.rel?cl((this.bot-this.rel[1])/c-1,at,CH+.5):CH+.5;e.ks.forEach((k,j)=>this.set(k,v+j,8));this.cols[e.x].push(...e.ks);this.left=ev.some(q=>q.e==='rise')?0:this.R.left;this.snd('put');this.target+=2;if(!this.quiet)buzz(8);w=fall()}
      if(e.e==='wave'){const gap=Math.min(.03,.3/e.n),o=e.out[0],L=[...e.out].sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y)),ids=new Set(L.map(d=>d.k.id));L.forEach((d,j)=>this.dying.push({x:d.x,v:d.k.v,c:d.k.c,t:this.t+.05+j*gap}));this.cols=this.cols.map(a=>a.filter(k=>!ids.has(k.id)));w=.05+L.length*gap+.03;this.hold=this.t+w;this.glow=Math.min(1,.25+e.chain*.2);
        const X=this.bx+(e.out.reduce((s,d)=>s+d.x,0)/e.n+.5)*c,Y=this.bot-(e.out.reduce((s,d)=>s+d.y,0)/e.n+.5)*c;this.say('+'+fmt(e.gain),X,Y,Math.min(82,30+e.gain**.5*1.5),e.gain,.45);if(e.chain>1)this.say('CHAIN '+e.chain,this.W/2,this.by+c*1.7,38+Math.min(6,e.chain)*7,0,.5,'#ffd03d');this.snd(e.chain>2?'boom':'chord',e.chain>2?Math.min(3,e.chain-2):e.chain*2-2);if(!this.quiet)buzz(12+e.chain*9);w+=fall()}
      if(e.e==='perfect'){this.say('ALL CLEAR',this.W/2,this.mid-30,54,0,.8);this.say('+'+fmt(e.gain),this.W/2,this.mid+34,48,e.gain,.8);this.snd('boom',3)}
      if(e.e==='rise'){e.row.forEach((k,a)=>{this.set(k,-1);this.cols[a].unshift(k)});this.left=this.every=this.R.every;this.snd('thud',.5);w=.2}
      if(e.e==='tray')this.deal();if(e.e==='over'){this.at(.3,()=>this.end());return}
      this.at(w,next)};next()}
  step(dt){super.step(dt);this.glow=Math.max(0,this.glow-dt*1.6);const slip=this.t>=this.hold;for(const c of this.cols)c.forEach((k,i)=>{if(k.v>i&&slip){k.u+=PULL*dt;k.v-=k.u*dt;if(k.v<=i){k.v=i;if(k.u>5){k.s=1;if(this.t-(this.land||0)>.05){this.land=this.t;this.snd('land')}}k.u=0}}else if(k.v<i)k.v=Math.min(i,k.v+dt*7);if(k.s)k.s=Math.max(0,k.s-dt*5)})}
  drawBack(g){g.fillStyle='#1f48d8';g.fillRect(0,0,this.W,this.H);g.fillStyle='#3763f2';g.beginPath();g.arc(this.W/2,this.mid,Math.max(this.b*.82,this.c*6),0,TAU);g.fill()}
  drawBoard(g){if(!this.spr)this.sprites();const{c,bx,by,bot,b}=this,t=this.t,Y=v=>bot-(v+.5)*c;g.fillStyle='#10226e';box(g,bx-7,by-7,b+14,bot-by+32,c*.42);g.fill();
    for(let x=0;x<CW;x++){const n=this.cols[x].length,hot=!this.done&&n>=CH-1;g.fillStyle=hot?mix('#1b3192','#ff3b4e',.3+.25*Math.sin(t*9)):x%2?'#182b84':'#1b3192';box(g,bx+x*c+1,by,c-2,bot-by,c*.3);g.fill()}
    if(this.glow){g.globalAlpha=this.glow*.35;g.fillStyle='#fff';box(g,bx,by,b,bot-by,c*.3);g.fill();g.globalAlpha=1}
    /* dots: how many drops until a new row pushes up */
    const r=Math.min(5,c*.11);for(let i=0;i<this.every;i++){const on=i>=this.every-this.left,x=this.W/2+(i-(this.every-1)/2)*r*4.4;g.fillStyle=on?'#8fa8ff':this.left<=1?'#ff5d73':'#ffd03d';g.beginPath();g.arc(x,bot+12,on?r:r*(this.left<=1?1.25+.2*Math.sin(t*9):1.1),0,TAU);g.fill()}
    g.save();box(g,bx-2,by-c*3,b+4,bot-by+c*3,c*.3);g.clip();
    let look=null,a=null;if(this.drag&&this.drag.t<1e9&&!this.busy&&!this.done){const h=this.hand[this.drag.i];a=h&&this.aim(this.drag);if(a){look=this.R.look(h.s,a[0]);g.fillStyle='rgba(255,255,255,.16)';box(g,bx+a[0]*c+1,by,c-2,bot-by,c*.3);g.fill()}}
    this.cols.forEach((col,x)=>{for(const k of col){const q=Math.sin(k.s*Math.PI)*.13,w=c*(1+q*.5),h=c*(1-q);g.drawImage(this.spr[k.c],bx+(x+.5)*c-w/2,Y(k.v)-h/2+(c-h)/2,w,h)}});
    if(look){const h=this.hand[this.drag.i],X=bx+(a[0]+.5)*c,w=.5+.5*Math.sin(t*12);g.globalAlpha=.6;this.bead(g,h.s[0],X,Y(look.y),c);this.bead(g,h.s[1],X,Y(look.y+1),c);g.globalAlpha=1;
      if(look.first){g.strokeStyle='#fff';g.lineWidth=3.5;g.globalAlpha=.55+.45*w;const ring=(x,y)=>{g.beginPath();g.arc(bx+(x+.5)*c,Y(y),c*.46,0,TAU);g.stroke()};if(look.first.has(-1))ring(a[0],look.y);if(look.first.has(-2))ring(a[0],look.y+1);this.cols.forEach((col,x)=>col.forEach((k,i)=>{if(look.first.has(k.id))ring(x,i)}));g.globalAlpha=1;
        if(look.chain>1){const z=c*.72;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.font=`400 ${z}px ${BIG}`;g.lineWidth=z*.26;g.strokeStyle=this.ink2;const y=Math.max(by+z*.6,Y(look.y+2.1));g.strokeText('×'+2**(look.chain-1),X,y);g.fillStyle='#ffd03d';g.fillText('×'+2**(look.chain-1),X,y)}}}
    g.restore();
    this.dying=this.dying.filter(d=>{const X=bx+(d.x+.5)*c,y=Y(d.v);if(t<d.t){this.bead(g,d.c,X,y,c*1.06);g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.arc(X,y,c*.47,0,TAU);g.stroke();return true}this.shards(X,y,c,C5[d.c],6,1.1);this.flash.push({t,d:.18,path:(g,s)=>{g.beginPath();g.arc(X,y,c*.5*s,0,TAU)}});this.snd('pop',this.note++);return false});
    if(this.done){g.globalAlpha=cl((t-this.done)*1.4,0,.84);g.fillStyle='#17359f';g.fillRect(0,0,this.W,this.H);g.globalAlpha=1}}
  draw(g){this.drawBack(g);this.drawScore(g);this.drawBoard(g);this.drawFx(g);if(!this.done)this.drawHand(g);tip(this,g,'Tap a pair to flip it. Match 3 to pop.\nWhen the dots fill up, a new row rises.',this.trayY+Math.min(this.trayH/2-24,c5(this)));this.drawWords(g)}
}
const c5=G=>G.c*G.small+34;

/* ================= SCREENS ================= */
const ALL=[1,2,3,4,5],NAME=['','floors','burst','rings','loop','chain'],KIND={1:FloorsView,2:BurstView,3:RingsView,4:LoopView,5:ChainView},cv=$('cv'),G=cv.getContext('2d',{alpha:false});let game=null,kind=0,W=0,H=0,D=1;
function fit(){const r=$('play').getBoundingClientRect();if(!r.width)return;W=r.width;H=r.height;D=Math.min(2,devicePixelRatio||1);cv.width=Math.round(W*D);cv.height=Math.round(H*D);if(game){game.dpr=D;game.size(W,H)}}
function start(k){kind=k;$('hub').hidden=true;$('play').hidden=false;$('play').className='p'+k;$('result').hidden=true;game=new KIND[k](false);fit()}
function hub(){game=null;$('play').hidden=true;$('hub').hidden=false;bests();demos.forEach(d=>d.size=null)}
function bests(){ALL.forEach(k=>{const b=+(ls('trio-'+NAME[k])||0);$('g'+k).querySelector('i').textContent=b?'Best '+fmt(b)+(k===1?'m':''):''})}
function showResult(g){if(g!==game)return;const s=g.R.score,best=s>g.best;if(best)ls(g.key,String(s));$('rl').textContent=best?'New best':kind===1?'Distance fallen':'Score';$('rs').textContent=fmt(s)+(kind===1?'m':'');$('rb').textContent=best?(g.best?'Previous best '+fmt(g.best)+(kind===1?'m':''):''):'Best '+fmt(g.best)+(kind===1?'m':'');$('result').hidden=false;if(best)Snd.best()}
ALL.forEach(k=>$('g'+k).addEventListener('click',()=>{Snd.unlock();start(k)}));
$('again').addEventListener('click',()=>start(kind));$('other').addEventListener('click',hub);
$('back').addEventListener('click',()=>{if(game&&game.R.score>game.best)ls(game.key,String(game.R.score));hub()});
const muteUI=()=>{$('mute').querySelector('.on').style.opacity=Snd.muted?0:1;$('mute').setAttribute('aria-pressed',String(!Snd.muted))};$('mute').addEventListener('click',()=>{Snd.toggle();muteUI()});muteUI();
let pid=null;const at=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cv.addEventListener('pointerdown',e=>{Snd.unlock();if(!game||(e.pointerType==='mouse'&&e.button))return;e.preventDefault();if(pid===null||kind===2){pid=e.pointerId;try{cv.setPointerCapture(pid)}catch(_){}game.down(...at(e))}});
cv.addEventListener('pointermove',e=>{if(game&&e.pointerId===pid)game.move(...at(e))});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(e.pointerId===pid){pid=null;if(game)game.up(n==='pointercancel')}});
addEventListener('pointerup',()=>Snd.unlock());document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});addEventListener('contextmenu',e=>e.preventDefault());
new ResizeObserver(()=>{fit();demos.forEach(d=>d.size=null)}).observe(document.body);

/* the start screen plays all five by itself */
const demos=ALL.map(k=>({k,cv:$('g'+k).querySelector('canvas'),game:null,size:null,wait:.35*k}));let made=0;
function demo(d,dt){if(!d.game||(d.game.done&&d.game.t-d.game.done>1.2)){if(made)return;made=1;d.game=new KIND[d.k](true);d.game.dpr=2;d.game.size(390,780);d.game.drawBack=()=>{};
    /* begin in the middle of a round */
    for(let i=0,n=d.k===2?600:420;i<n&&!d.game.done;i++){if(i%(d.k===2?36:30)===0)d.game.auto(d.k===2?11:1);d.game.step(1/30)}d.game.bits=[];d.game.fl=[]}
  const g0=d.game;if(!d.size){const r=d.cv.getBoundingClientRect();if(!r.width)return;d.size=[r.width,r.height];const q=Math.min(2,devicePixelRatio||1);d.cv.width=r.width*q;d.cv.height=r.height*q}
  if((d.wait-=dt)<0){g0.auto(d.k===2?7:1);d.wait=d.k===2?.9:1.05}g0.step(dt);
  const c=d.cv.getContext('2d'),[w,h]=d.size,q=d.cv.width/w,tall=d.k===2||d.k===5,bw=g0.b+18,s=(tall?Math.min(w/bw*.98,h/(g0.c*6)):Math.min(w/bw,h/bw)*1.14),X=g0.W/2,Y=tall?g0.bot-h/s/2+12:g0.mid;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,d.cv.width,d.cv.height);c.setTransform(q*s,0,0,q*s,q*(w/2+(tall?0:w*.07)),q*h/2);c.translate(-X,-Y);if(g0.done)g0.done=Math.min(g0.done,g0.t);g0.drawBoard(c);g0.drawFx(c)}

let last=performance.now(),odd=0;
function frame(n){requestAnimationFrame(frame);const dt=Math.min(.05,Math.max(.001,(n-last)/1000));if(!$('hub').hidden){if((odd^=1)&&dt<.03)return;last=n;made=0;demos.forEach(d=>demo(d,dt));return}last=n;if(!game)return;game.step(dt);G.setTransform(D,0,0,D,0,0);game.draw(G)}
bests();requestAnimationFrame(frame);if(document.fonts)document.fonts.load('40px "Black Han Sans"','ABCDEFGHIJKLMNOPQRSTUVWXYZ+×,0123456789');
window.T={start,hub,get game(){return game},demos,Snd};
})();
