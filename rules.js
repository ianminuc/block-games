/* The rules of the three games, without any drawing. Every move returns a list of events; the screen plays them back. */
(root=>{
const mul=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=(R,a)=>a[Math.floor(R()*a.length)];
const weighted=(R,l)=>{let s=0;for(const e of l)s+=e.w;s*=R();for(const e of l)if((s-=e.w)<0)return e;return l[l.length-1]};

/* ================= 1. FLOORS =================
   Put blocks on the floor. A full row or column breaks the whole floor: what is left falls onto the floor below and joins the blocks there.
   If that fills another line, it breaks again, and so on. */
const N=8;
const SH=(()=>{const P=(w,...rows)=>{const c=[];rows.forEach((r,y)=>[...r].forEach((k,x)=>{if(k==='#')c.push([x,y])}));return{c,w,W:Math.max(...c.map(e=>e[0]))+1,H:rows.length}};
  return[P(3,'##'),P(3,'#','#'),P(4,'###'),P(4,'#','#','#'),P(3,'####'),P(3,'#','#','#','#'),P(1.6,'#####'),P(1.6,'#','#','#','#','#'),P(5,'##','##'),P(2.4,'###','###'),P(2.4,'##','##','##'),P(1.5,'###','###','###'),
    P(2,'#.','##'),P(2,'.#','##'),P(2,'##','#.'),P(2,'##','.#'),P(1.6,'#..','###'),P(1.6,'..#','###'),P(1.6,'###','#..'),P(1.6,'###','..#'),P(1.6,'#.','#.','##'),P(1.6,'.#','.#','##'),P(1.6,'##','#.','#.'),P(1.6,'##','.#','.#'),
    P(1.5,'###','.#.'),P(1.5,'.#.','###'),P(1.5,'#.','##','#.'),P(1.5,'.#','##','.#'),P(1,'##.','.##'),P(1,'.##','##.'),P(1,'#.','##','.#'),P(1,'.#','##','#.'),P(1,'#..','#..','###'),P(1,'###','..#','..#'),P(1.2,'#')]})();
class Floors{
  constructor(seed){this.R=mul(seed);this.score=0;this.floor=1;this.streak=0;this.miss=0;this.moves=0;this.over=false;this.cur=this.make();this.next=this.make();this.tray=[null,null,null];this.deal()}
  /* a floor below always holds lines that are nearly complete: that is what the falling blocks can finish */
  make(){const g=new Int8Array(N*N),R=this.R,k=R()<Math.max(.35,.85-this.floor*.008)?1:2,used=new Set();
    for(let n=0;n<k;n++){const row=R()<.6,a=Math.floor(R()*N),key=row+','+a;if(used.has(key))continue;used.add(key);const col=1+Math.floor(R()*6),gaps=new Set(),want=R()<.2?1:R()<.6?2:3;let p=Math.floor(R()*N);for(let i=0;i<want;i++){gaps.add((p+i)%N);if(R()<.3)p=Math.floor(R()*N)}
      for(let i=0;i<N;i++){const at=row?a*N+i:i*N+a;if(gaps.has(i))g[at]=0;else g[at]=col}}
    if(this.full(g).length)return this.make();return g}
  full(g){const L=[];for(let y=0;y<N;y++){let f=true;for(let x=0;x<N;x++)if(!g[y*N+x]){f=false;break}if(f)L.push({row:true,i:y})}for(let x=0;x<N;x++){let f=true;for(let y=0;y<N;y++)if(!g[y*N+x]){f=false;break}if(f)L.push({row:false,i:x})}return L}
  cells(L){const s=new Set();for(const l of L)for(let i=0;i<N;i++)s.add(l.row?l.i*N+i:i*N+l.i);return s}
  fits(s,x,y,g=this.cur){if(x<0||y<0||x+s.W>N||y+s.H>N)return false;for(const[a,b]of s.c)if(g[(y+b)*N+x+a])return false;return true}
  spots(s,g=this.cur){const o=[];for(let y=0;y+s.H<=N;y++)for(let x=0;x+s.W<=N;x++)if(this.fits(s,x,y,g))o.push([x,y]);return o}
  /* what would happen: lines now, and how far the chain would go */
  look(s,x,y){const g=this.cur.slice();for(const[a,b]of s.c)g[(y+b)*N+x+a]=7;const L=this.full(g),now=this.cells(L);let below=new Set();
    if(L.length){const u=this.next.slice();for(let i=0;i<N*N;i++)if(g[i]&&!now.has(i))u[i]=7;below=this.cells(this.full(u))}return{lines:L.length,now,below}}
  deal(){const R=this.R,g=this.cur;let best=null,bestFit=-1,free=0;for(const v of g)if(!v)free++;
    const bag=SH.map(s=>({...s,w:s.w*Math.min(1,free/46)**(Math.max(0,s.c.length-2)*1.3)}));                 // the fuller the floor, the smaller the pieces
    for(let t=0;t<24;t++){const p=[0,1,2].map(()=>weighted(R,bag));
      if(t<7&&R()<.6){const win=SH.filter(s=>this.spots(s).some(([x,y])=>{const h=g.slice();for(const[a,b]of s.c)h[(y+b)*N+x+a]=7;return this.full(h).length}));if(win.length)p[Math.floor(R()*3)]=weighted(R,win)}   // often, one of the three finishes a line at once
      let h=g.slice(),fit=0;for(const s of p){const o=this.spots(s,h);if(!o.length)continue;const[x,y]=pick(R,o);for(const[a,b]of s.c)h[(y+b)*N+x+a]=7;const c=this.cells(this.full(h));for(const i of c)h[i]=0;fit++}
      if(fit>bestFit){best=p;bestFit=fit}if(fit===3)break}
    this.tray=best.map(s=>({s,col:1+Math.floor(R()*6)}))}
  static gain(lines,chain,streak){return 10*lines*(lines+1)/2*Math.min(32,2**(chain-1))*(1+.5*Math.min(6,Math.max(0,streak-1)))|0}
  put(i,x,y){const p=this.tray[i],ev=[];if(this.over||!p||!this.fits(p.s,x,y))return null;this.tray[i]=null;this.moves++;const put=[];for(const[a,b]of p.s.c){const k=(y+b)*N+x+a;this.cur[k]=p.col;put.push(k)}this.score+=put.length;ev.push({e:'put',put,col:p.col});
    let L=this.full(this.cur),chain=0;if(L.length){this.streak++;this.miss=0}else if(++this.miss>=3)this.streak=0;
    while(L.length){chain++;const cells=[];for(const l of L)for(let k=0;k<N;k++)cells.push(l.row?l.i*N+k:k*N+l.i);const gain=Floors.gain(L.length,chain,this.streak);this.score+=gain;
      const uniq=[...new Set(cells)];for(const k of uniq)this.cur[k]=0;ev.push({e:'clear',cells:uniq,lines:L.length,chain,gain,streak:this.streak});
      const rest=this.cur.slice();let any=false,crush=[];for(let k=0;k<N*N;k++){if(rest[k])any=true;if(rest[k]&&this.next[k])crush.push(k)}
      if(!any){const g=100*chain;this.score+=g;ev.push({e:'perfect',gain:g})}
      this.score+=crush.length;const after=this.next.slice();for(let k=0;k<N*N;k++)if(rest[k])after[k]=rest[k];
      this.cur=after;this.next=this.make();this.floor++;ev.push({e:'fall',rest,after:after.slice(),crush,next:this.next.slice(),floor:this.floor,lines:L.length});L=this.full(this.cur)}
    /* landing may leave no room for the pieces still in hand: those turn into ones that fit, so a good move is never what ends the game */
    if(chain&&this.tray.some(t=>t)&&!this.tray.some(t=>t&&this.spots(t.s).length)){const can=SH.filter(s=>s.c.length>1&&this.spots(s).length);if(can.length){this.tray=this.tray.map(t=>t&&{s:weighted(this.R,can),col:t.col});ev.push({e:'swap'})}}
    if(this.tray.every(t=>!t)){this.deal();ev.push({e:'tray'})}
    if(!this.tray.some(t=>t&&this.spots(t.s).length)){this.over=true;ev.push({e:'over'})}
    return ev}
  bot(q=1){let best=null,bs=-1e9;this.tray.forEach((t,i)=>{if(!t)return;for(const[x,y]of this.spots(t.s)){const l=this.look(t.s,x,y);let s=l.lines*40+(q>1?l.below.size*6:0)+this.R()*(q?4:60);if(!l.lines){const g=this.cur;let touch=0;for(const[a,b]of t.s.c)for(const[u,v]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a+u,Y=y+b+v;if(X<0||Y<0||X>=N||Y>=N||g[Y*N+X])touch++}s+=touch/t.s.c.length*6;const h=g.slice();for(const[a,b]of t.s.c)h[(y+b)*N+x+a]=7;let near=0;for(let k=0;k<N;k++){let r=0,c=0;for(let m=0;m<N;m++){if(h[k*N+m])r++;if(h[m*N+k])c++}near+=r>=5?r*r:0;near+=c>=5?c*c:0}s+=near*.06}if(s>bs){bs=s;best=[i,x,y]}}});return best}
}

/* ================= 2. BURST =================
   Jelly keeps falling in. Same colours that touch become one lump. Tap a lump to burst it: the score is its size squared.
   Let it grow and it gets dangerous: 8 blows a hole around it, 13 takes its whole colour with it, 18 takes everything. */
const BW=7,BH=10,BLAST=8,COLOUR=13,ALL=18,HOLD=3;
class Burst{
  constructor(seed){this.R=mul(seed);this.score=0;this.t=0;this.over=false;this.stuck=0;this.pops=0;this.biggest=0;this.col=Array.from({length:BW},()=>[]);this.wait=.4;this.coming=null;this.id=1;
    for(let k=0;k<34;k++){const x=this.column(7);this.col[x].push(this.cell(this.colour(x)))}this.plan()}
  cell(c){return{c,id:this.id++}}
  get kinds(){return this.score<4000?4:5}
  get every(){return Math.max(.07,.36-.18*Math.min(1,this.t/100)-Math.max(0,this.t-100)*.0005)}
  column(max=BH){const o=[];for(let x=0;x<BW;x++){const h=this.col[x].length;if(h<max)o.push({x,w:1+(max-h)*.55})}return o.length?weighted(this.R,o).x:Math.floor(this.R()*BW)}
  colour(x){const n=[],h=this.col[x].length;if(h)n.push(this.col[x][h-1].c);for(const d of[-1,1]){const k=this.col[x+d]&&this.col[x+d][h];if(k)n.push(k.c)}return n.length&&this.R()<.5?pick(this.R,n):1+Math.floor(this.R()*this.kinds)}
  plan(){const x=this.R()<.12?Math.floor(this.R()*BW):this.column();this.coming={x,c:this.colour(x)}}
  /* time passes: returns the cells that fell in */
  tick(dt){const ev=[];if(this.over)return ev;this.t+=dt;this.wait-=dt;if(this.wait<=0){const{x,c}=this.coming;
      if(this.col[x].length>=BH){this.stuck+=dt;if(this.stuck>HOLD){this.over=true;ev.push({e:'over'})}return ev}
      this.stuck=0;const k=this.cell(c);this.col[x].push(k);ev.push({e:'drop',x,y:this.col[x].length-1,k});this.wait=this.every;this.plan()}
    return ev}
  lump(x,y){const s=this.col[x]&&this.col[x][y];if(!s)return[];const seen=new Set([x*99+y]),q=[[x,y,0]];for(let i=0;i<q.length;i++){const[a,b,d]=q[i];for(const[u,v]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=a+u,Y=b+v,k=this.col[X]&&this.col[X][Y];if(k&&k.c===s.c&&!seen.has(X*99+Y)){seen.add(X*99+Y);q.push([X,Y,d+1])}}}return q}
  lumps(){const seen=new Set(),o=[];for(let x=0;x<BW;x++)for(let y=0;y<this.col[x].length;y++){if(seen.has(x*99+y))continue;const l=this.lump(x,y);for(const e of l)seen.add(e[0]*99+e[1]);o.push({c:this.col[x][y].c,l})}return o}
  static tier(n){return n>=ALL?3:n>=COLOUR?2:n>=BLAST?1:0}
  pop(x,y){if(this.over)return null;const l=this.lump(x,y),n=l.length;if(n<2)return null;const tier=Burst.tier(n),c=this.col[x][y].c,main=new Set(l.map(e=>e[0]*99+e[1])),extra=[];
    for(let a=0;a<BW;a++)for(let b=0;b<this.col[a].length;b++){if(main.has(a*99+b))continue;const near=l.some(e=>Math.abs(e[0]-a)<=1&&Math.abs(e[1]-b)<=1);if(tier===3||(tier===2&&(this.col[a][b].c===c||near))||(tier===1&&near))extra.push([a,b,1+Math.min(...l.map(e=>Math.abs(e[0]-a)+Math.abs(e[1]-b)))])}
    const gain=n*n+extra.length*5*tier+(tier===3?500:0);this.score+=gain;this.pops++;this.biggest=Math.max(this.biggest,n);
    const ev={e:'pop',main:l.map(e=>({x:e[0],y:e[1],d:e[2],k:this.col[e[0]][e[1]]})),extra:extra.map(e=>({x:e[0],y:e[1],d:e[2],k:this.col[e[0]][e[1]]})),n,tier,gain,c};
    const gone=new Set([...ev.main,...ev.extra].map(e=>e.k.id));for(let a=0;a<BW;a++)this.col[a]=this.col[a].filter(k=>!gone.has(k.id));return[ev]}
  /* patience: how large a lump this player waits for while there is room */
  bot(patience=8){const L=this.lumps().filter(o=>o.l.length>1);if(!L.length)return null;const h=Math.max(...this.col.map(c=>c.length)),tot=this.col.reduce((a,c)=>a+c.length,0)/(BW*BH);L.sort((a,b)=>b.l.length-a.l.length);
    if(L[0].l.length>=patience||h>=BH-1||tot>.72)return L[0].l[0];
    /* otherwise take out a small lump that keeps a bigger one apart */
    if(tot>.5){const s=L[L.length-1];if(s!==L[0])return s.l[0]}return null}
}

/* ================= 3. RINGS =================
   Bend pieces into a round board. A full circle bursts; everything outside it is pulled inwards and may close the next circle. A full spoke bursts too. */
const RR=5,RS=10;
const ARC=(()=>{const P=(w,...c)=>({c,w,H:Math.max(...c.map(e=>e[0]))+1,S:Math.max(...c.map(e=>e[1]))+1});
  return[P(2,[0,0],[0,1]),P(4,[0,0],[0,1],[0,2]),P(4,[0,0],[0,1],[0,2],[0,3]),P(2.4,[0,0],[0,1],[0,2],[0,3],[0,4]),P(1.2,[0,0],[0,1],[0,2],[0,3],[0,4],[0,5]),P(4.5,[0,0],[1,0]),P(4,[0,0],[1,0],[2,0]),P(3.6,[0,0],[0,1],[1,0],[1,1]),P(1.8,[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]),
    P(2,[0,0],[0,1],[1,0]),P(2,[0,0],[0,1],[1,1]),P(2,[0,0],[1,0],[1,1]),P(2,[0,1],[1,0],[1,1]),P(1.6,[0,0],[0,1],[0,2],[1,0]),P(1.6,[0,0],[0,1],[0,2],[1,2]),P(1.6,[1,0],[1,1],[1,2],[0,0]),P(1.6,[1,0],[1,1],[1,2],[0,2]),P(1.5,[0,0],[0,1],[0,2],[1,1]),P(1.5,[1,0],[1,1],[1,2],[0,1]),P(1.2,[0,0])]})();
class Rings{
  constructor(seed){this.R=mul(seed);this.score=0;this.streak=0;this.miss=0;this.moves=0;this.over=false;this.g=new Int8Array(RR*RS);
    /* start with something already nearly closed */
    const r0=1+Math.floor(this.R()*3),a=Math.floor(this.R()*RS),c=1+Math.floor(this.R()*6);for(let s=0;s<RS-4;s++)this.g[r0*RS+(a+s)%RS]=c;this.tray=[null,null,null];this.deal()}
  full(g){const L=[];for(let r=0;r<RR;r++){let f=true;for(let s=0;s<RS;s++)if(!g[r*RS+s]){f=false;break}if(f)L.push({ring:true,i:r})}return L}
  cells(L){const o=new Set();for(const l of L)if(l.ring)for(let s=0;s<RS;s++)o.add(l.i*RS+s);else for(let r=0;r<RR;r++)o.add(r*RS+l.i);return o}
  at(p,r,s){return p.c.map(([a,b])=>(r+a)*RS+((s+b)%RS+RS)%RS)}
  fits(p,r,s,g=this.g){return r>=0&&r+p.H<=RR&&this.at(p,r,s).every(k=>!g[k])}
  spots(p,g=this.g){const o=[];for(let r=0;r+p.H<=RR;r++)for(let s=0;s<RS;s++)if(this.fits(p,r,s,g))o.push([r,s]);return o}
  /* what would happen: circles now, then how many more close when everything is pulled in */
  look(p,r,s){let g=this.g.slice();for(const k of this.at(p,r,s))g[k]=7;let L=this.full(g);const now=this.cells(L),lines=L.length;let chain=0;
    while(L.length){chain++;for(const k of this.cells(L))g[k]=0;const h=new Int8Array(RR*RS);for(let a=0;a<RS;a++){let w=0;for(let q=0;q<RR;q++)if(g[q*RS+a])h[w++*RS+a]=7}g=h;L=this.full(g)}return{lines,rings:lines,now,chain}}
  deal(){const R=this.R,g=this.g,hard=Math.min(1,this.moves/160)*.5;let best=null,bf=-1;const bag=ARC.map(s=>({...s,w:s.w*(s.c.length/3)**(hard*2)}));       // later on, larger pieces
    for(let t=0;t<14;t++){const p=[0,1,2].map(()=>weighted(R,bag));
      if(t<7&&R()<.55){const win=ARC.filter(s=>this.spots(s).some(([r,a])=>this.look(s,r,a).lines));if(win.length)p[Math.floor(R()*3)]=weighted(R,win)}
      const h=g.slice();let fit=0;for(const s of p){const o=this.spots(s,h);if(!o.length)continue;const[r,a]=pick(R,o);for(const k of this.at(s,r,a))h[k]=7;for(const k of this.cells(this.full(h)))h[k]=0;fit++}if(fit>bf){bf=fit;best=p}if(fit===3)break}
    this.tray=best.map(s=>({s,col:1+Math.floor(R()*6)}))}
  put(i,r,s){const p=this.tray[i],ev=[];if(this.over||!p||!this.fits(p.s,r,s))return null;this.tray[i]=null;this.moves++;const put=this.at(p.s,r,s);for(const k of put)this.g[k]=p.col;this.score+=put.length;ev.push({e:'put',put,col:p.col});
    let L=this.full(this.g),chain=0;if(L.length){this.streak++;this.miss=0}else if(++this.miss>=3)this.streak=0;
    while(L.length){chain++;const rings=L.filter(l=>l.ring).length,sp=L.length-rings,cells=[...this.cells(L)],n=L.length,gain=(rings*60+sp*20)*n*Math.min(32,2**(chain-1))*(1+.5*Math.min(6,Math.max(0,this.streak-1)))|0;this.score+=gain;for(const k of cells)this.g[k]=0;
      ev.push({e:'clear',cells,rings,spokes:sp,chain,gain,streak:this.streak,first:L[0]});
      if(!this.g.some(v=>v)){const q=300*chain;this.score+=q;ev.push({e:'perfect',gain:q})}
      if(!rings)break;
      const from=new Int8Array(RR*RS).fill(-1),h=new Int8Array(RR*RS);let moved=false;for(let a=0;a<RS;a++){let w=0;for(let q=0;q<RR;q++){const v=this.g[q*RS+a];if(v){h[w*RS+a]=v;from[w*RS+a]=q;if(w!==q)moved=true;w++}}}
      this.g=h;if(moved)ev.push({e:'pull',from,after:h.slice()});L=this.full(this.g)}
    if(this.tray.every(t=>!t)){this.deal();ev.push({e:'tray'})}
    if(!this.tray.some(t=>t&&this.spots(t.s).length)){this.over=true;ev.push({e:'over'})}return ev}
  bot(q=1){let best=null,bs=-1e9;this.tray.forEach((t,i)=>{if(!t)return;for(const[r,s]of this.spots(t.s)){const l=this.look(t.s,r,s);let v=l.rings*70+(q>1?l.chain*60:0)+this.R()*(q?4:60);if(!l.lines){const h=this.g.slice();for(const k of this.at(t.s,r,s))h[k]=7;for(let a=0;a<RR;a++){let n=0;for(let b=0;b<RS;b++)if(h[a*RS+b])n++;v+=n*n*.09}if(q>1){let m=9;for(let b=0;b<RS;b++){let c=0;for(let a=0;a<RR;a++)if(h[a*RS+b])c++;m=Math.min(m,c)}v+=m*9}let t2=0;for(const k of this.at(t.s,r,s)){const a=Math.floor(k/RS),b=k%RS;if(this.g[a*RS+(b+1)%RS])t2++;if(this.g[a*RS+(b+RS-1)%RS])t2++;if(a&&this.g[k-RS])t2++}v+=t2*1.5}if(v>bs){bs=v;best=[i,r,s]}}});return best}
}
/* ================= 4. LOOP =================
   Lay bent tubes, turned any way you like. A closed loop bursts together with everything inside it.
   The score is the size of it all, squared, and every gem caught inside adds the whole amount once more. */
const LN=7,GEM=99,DIR=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];             // dx, dy, this side, the side it meets
const TUBE=(()=>{const D={N:1,E:2,S:4,W:8},to=(a,b)=>DIR.find(d=>a[0]+d[0]===b[0]&&a[1]+d[1]===b[1])[2],P=(w,cells,i,o)=>size({w,c:cells.map((p,k)=>[p[0],p[1],(k?to(p,cells[k-1]):D[i])|(k<cells.length-1?to(p,cells[k+1]):D[o])])});
  const a=[[0,0]],b=[[0,0],[1,0]],c=[[0,0],[1,0],[2,0]],v=[[0,0],[1,0],[1,1]];
  return[P(2,a,'W','E'),P(5,a,'W','S'),P(2,b,'W','E'),P(2.4,b,'W','S'),P(2.4,b,'W','N'),P(3,b,'S','S'),P(1.2,b,'N','S'),P(1.2,b,'S','N'),P(1,c,'W','E'),P(1.6,c,'S','S'),P(1.1,c,'W','S'),P(1.1,c,'W','N'),P(1.1,v,'W','S'),P(1.3,v,'S','W'),P(.8,v,'W','E')]})();
function size(s){s.W=Math.max(...s.c.map(e=>e[0]))+1;s.H=Math.max(...s.c.map(e=>e[1]))+1;return s}
const turned=s=>size({w:s.w,c:s.c.map(([x,y,v])=>[s.H-1-y,x,((v<<1)&15)|(v>>3)])});
class Loop{
  constructor(seed){this.R=mul(seed);this.score=0;this.streak=0;this.miss=0;this.moves=0;this.biggest=0;this.over=false;const g=this.g=new Int8Array(LN*LN);
    /* begin with a loop that lacks one corner, round a gem */
    const x=1+Math.floor(this.R()*3),y=1+Math.floor(this.R()*3);for(const[a,b,v]of[[0,0,6],[1,0,10],[2,0,12],[0,1,5],[1,1,GEM],[2,1,5],[0,2,3],[1,2,10]])g[(y+b)*LN+x+a]=v;this.gems(3);this.tray=[null,null,null];this.deal(true)}
  ends(g=this.g){const o=new Map();for(let y=0;y<LN;y++)for(let x=0;x<LN;x++){const v=g[y*LN+x];if(!v||v===GEM)continue;for(const[a,b,s,t]of DIR){const X=x+a,Y=y+b;if(v&s&&X>=0&&Y>=0&&X<LN&&Y<LN&&!g[Y*LN+X])o.set(Y*LN+X,(o.get(Y*LN+X)||0)|t)}}return o}
  gems(want){const e=this.ends(),free=[],add=[];let n=0;for(const v of this.g)if(v===GEM)n++;for(let y=1;y<LN-1;y++)for(let x=1;x<LN-1;x++){const k=y*LN+x;if(!this.g[k]&&!e.has(k))free.push(k)}while(n<want&&free.length>6){const k=free.splice(Math.floor(this.R()*free.length),1)[0];this.g[k]=GEM;add.push(k);n++}return add}
  fits(s,x,y,g=this.g){return s.c.every(([a,b])=>{const X=x+a,Y=y+b;return X>=0&&Y>=0&&X<LN&&Y<LN&&!g[Y*LN+X]})}
  spots(s,g=this.g){let q=s;const o=[];for(let r=0;r<4;r++){for(let y=0;y+q.H<=LN;y++)for(let x=0;x+q.W<=LN;x++)if(this.fits(q,x,y,g))o.push([x,y,r,q]);if(o.length>90)break;q=turned(q)}return o}
  link(g,k){const x=k%LN,y=Math.floor(k/LN),v=g[k],o=[];if(!v||v===GEM)return o;for(const[a,b,s,t]of DIR){const X=x+a,Y=y+b;if(!(v&s)||X<0||Y<0||X>=LN||Y>=LN)continue;const w=g[Y*LN+X];if(w&&w!==GEM&&w&t)o.push(Y*LN+X)}return o}
  /* follow the tube from one cell: the loop in order, or null */
  ring(g,start){const path=[start];let prev=-1,cur=start;for(let n=0;n<LN*LN;n++){const l=this.link(g,cur);if(l.length<2)return null;const next=l[0]===prev?l[1]:l[0];if(next===start)return path;prev=cur;cur=next;path.push(cur)}return null}
  inside(path){const P=path.map(k=>[k%LN,Math.floor(k/LN)]),rim=new Set(path),o=[];for(let y=0;y<LN;y++)for(let x=0;x<LN;x++){if(rim.has(y*LN+x))continue;let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[c,d]=P[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}if(yes)o.push(y*LN+x)}return o}
  look(s,x,y){const g=this.g.slice();for(const[a,b,v]of s.c)g[(y+b)*LN+x+a]=v;const path=this.ring(g,y*LN+s.c[0][1]*LN+x+s.c[0][0]);if(!path)return{path:null,inside:[],near:[],gems:0,n:0,base:0,g};const inside=this.inside(path),gems=inside.filter(k=>g[k]===GEM).length,n=path.length+inside.length,own=new Set([...path,...inside]),near=[];for(const k of path)for(const[a,b]of DIR){const X=k%LN+a,Y=Math.floor(k/LN)+b,K=Y*LN+X;if(X>=0&&Y>=0&&X<LN&&Y<LN&&g[K]&&!own.has(K)){own.add(K);near.push(K)}}return{path,inside,near,gems,n,base:n*n*(1+gems)+near.length*10,g}}
  turn(i){const t=this.tray[i];if(t)t.s=turned(t.s);return t&&t.s}
  /* every open tube whose two ends could still meet: the cells that would close it, shortest way first */
  gaps(g=this.g,max=6){const seen=new Set(),out=[];for(let k0=0;k0<LN*LN;k0++){if(!g[k0]||g[k0]===GEM||seen.has(k0))continue;const q=[k0],ends=[];let bad=false;seen.add(k0);for(let i=0;i<q.length;i++){const k=q[i],x=k%LN,y=Math.floor(k/LN),l=this.link(g,k);for(const n of l)if(!seen.has(n)){seen.add(n);q.push(n)}for(const[a,b,s,t]of DIR){if(!(g[k]&s))continue;const X=x+a,Y=y+b,K=Y*LN+X;if(X>=0&&Y>=0&&X<LN&&Y<LN){if(l.includes(K))continue;if(!g[K]){ends.push([K,t]);continue}}bad=true}}
      if(bad||ends.length!==2)continue;const[[A,pa],[B,pb]]=ends;if(A===B){if(pa!==pb)out.push({n:1,len:q.length,cells:[[A,pa|pb]]});continue}
      const from=new Map([[A,-1]]),f=[A];for(let i=0;i<f.length&&!from.has(B);i++){const k=f[i],x=k%LN,y=Math.floor(k/LN);for(const[a,b]of DIR){const X=x+a,Y=y+b,K=Y*LN+X;if(X<0||Y<0||X>=LN||Y>=LN||g[K]||from.has(K))continue;from.set(K,k);f.push(K)}}if(!from.has(B))continue;
      const w=[];for(let k=B;k>=0;k=from.get(k))w.unshift(k);if(w.length>max)continue;const to=(a,b)=>DIR.find(d=>b-a===d[1]*LN+d[0])[2];out.push({n:w.length,len:q.length,cells:w.map((k,i)=>[k,(i?to(k,w[i-1]):pa)|(i<w.length-1?to(k,w[i+1]):pb)])})}return out.sort((a,b)=>a.n-b.n)}
  piece(cells){const X=cells.map(c=>c[0]%LN),Y=cells.map(c=>Math.floor(c[0]/LN)),x=Math.min(...X),y=Math.min(...Y);return size({w:1,c:cells.map((c,i)=>[X[i]-x,Y[i]-y,c[1]])})}
  deal(first){const R=this.R,late=Math.min(1,this.moves/120),bag=TUBE.map(s=>({...s,w:s.w*s.c.length**(late*1.2)}));let best=null;
    for(let t=0;t<12;t++){const p=best=[0,1,2].map(()=>weighted(R,bag));if(p.every(s=>this.spots(s).length))break}
    /* most hands hold the very piece that closes something, the longer tubes first */
    if(R()<.95-.35*late){const gap=this.gaps(this.g,5);if(gap.length)best[Math.floor(R()*3)]=this.piece(weighted(R,gap.map(e=>({...e,w:e.len}))).cells)}
    if(first&&!best.some(s=>s.c.length===1&&s.w===1))best[1]=TUBE[1];this.tray=best.map((s,i)=>{let q=s;for(let r=Math.floor(R()*4);r--;)q=turned(q);return{s:q,col:1+Math.floor(R()*5)}})}
  put(i,x,y){const p=this.tray[i],ev=[];if(this.over||!p||!this.fits(p.s,x,y))return null;const l=this.look(p.s,x,y);this.tray[i]=null;this.moves++;this.g=l.g;const put=p.s.c.map(([a,b])=>(y+b)*LN+x+a);this.score+=put.length;ev.push({e:'put',put,vals:p.s.c.map(c=>c[2]),col:p.col});
    if(l.path){this.streak++;this.miss=0;const gain=l.base*(1+.5*Math.min(6,this.streak-1))|0;this.score+=gain;this.biggest=Math.max(this.biggest,l.n);for(const k of l.path)this.g[k]=0;const full=l.inside.filter(k=>this.g[k]);for(const k of full)this.g[k]=0;for(const k of l.near)this.g[k]=0;ev.push({e:'loop',path:l.path,inside:l.inside,near:l.near,gems:l.gems,n:l.n,gain,streak:this.streak})}
    else if(++this.miss>=5)this.streak=0;
    const add=this.gems(Math.min(5,3+Math.floor(this.moves/50)));if(add.length)ev.push({e:'gems',add});
    if(this.tray.every(t=>!t)){this.deal();ev.push({e:'tray'})}
    if(!this.tray.some(t=>t&&this.spots(t.s).length)){this.over=true;ev.push({e:'over'})}return ev}
  /* ends that can never be joined: against the wall, a gem, or the side of another tube */
  dead(g){let n=0;for(let y=0;y<LN;y++)for(let x=0;x<LN;x++){const v=g[y*LN+x];if(!v||v===GEM)continue;for(const[a,b,s,t]of DIR){if(!(v&s))continue;const X=x+a,Y=y+b;if(X<0||Y<0||X>=LN||Y>=LN){n++;continue}const w=g[Y*LN+X];if(w===GEM||(w&&!(w&t)))n++}}return n}
  bot(q=1){let best=null,bs=-1e9;const d0=this.dead(this.g),used=this.g.reduce((a,v)=>a+(v?1:0),0);this.tray.forEach((t,i)=>{if(!t)return;for(const[x,y,,s]of this.spots(t.s)){const l=this.look(s,x,y);let v=this.R()*(q?5:45);if(l.path)v+=90+l.base*.15+(q>1?l.gems*20+l.near.length*6:0);else{const e=this.ends();let j=0;for(const[a,b,w]of s.c)if((e.get((y+b)*LN+x+a)||0)&w)j++;const near=this.gaps(l.g,9)[0];v+=j*10-(this.dead(l.g)-d0)*15-s.c.length*(used>34?4:0)+(near?(q>1?38-near.n*5+near.len:30-near.n*5):0)}if(v>bs){bs=v;best=[i,x,y,s]}}});if(best)this.tray[best[0]].s=best[3];return best&&best.slice(0,3)}
}

/* ================= 5. DROP CHAIN =================
   Drop two beads into a column. Three or more of a colour burst, what is above falls, and may burst again: every step of the chain doubles.
   Every few turns a new row pushes up from below. */
const CW=7,CH=9;
class Chain{
  constructor(seed){this.R=mul(seed);this.score=0;this.moves=0;this.long=0;this.over=false;this.id=1;this.left=this.every=5;this.col=Array.from({length:CW},()=>[]);
    for(let y=0;y<3;y++)for(let x=0;x<CW;x++)if(y<2||this.R()<.45)this.col[x].push(this.bead(this.calm(x,y)));this.tray=[null,null,null];this.deal()}
  bead(c){return{c,id:this.id++}}
  get kinds(){return this.moves<70?4:5}
  calm(x,y){let c,n=0;do c=1+Math.floor(this.R()*this.kinds);while(n++<12&&((this.col[x-1]&&this.col[x-1][y]&&this.col[x-1][y].c===c)||(this.col[x][y-1]&&this.col[x][y-1].c===c)));return c}
  groups(col=this.col){const seen=new Set(),out=[];for(let x=0;x<CW;x++)for(let y=0;y<col[x].length;y++){if(seen.has(x*99+y))continue;const c=col[x][y].c,q=[[x,y]];seen.add(x*99+y);for(let i=0;i<q.length;i++)for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=q[i][0]+a,Y=q[i][1]+b;if(col[X]&&col[X][Y]&&col[X][Y].c===c&&!seen.has(X*99+Y)){seen.add(X*99+Y);q.push([X,Y])}}if(q.length>2)out.push(q)}return out}
  static gain(gs,chain){const n=gs.reduce((a,g)=>a+g.length,0);return(n*10+gs.reduce((a,g)=>a+(g.length-3)**2*10,0)+(gs.length-1)*30)*Math.min(64,2**(chain-1))}
  fits(s,x){return x>=0&&x<CW&&this.col[x].length+2<=CH}
  spots(s){const o=[];for(let x=0;x<CW;x++)if(this.fits(s,x))o.push([x]);return o}
  look(s,x){const col=this.col.map(c=>c.slice()),y=col[x].length;col[x].push({c:s[0],id:-1},{c:s[1],id:-2});let chain=0,gain=0,first=null;for(let g;(g=this.groups(col)).length;){chain++;gain+=Chain.gain(g,chain);const out=new Set(g.flat().map(([a,b])=>col[a][b].id));if(!first)first=out;for(let a=0;a<CW;a++)col[a]=col[a].filter(k=>!out.has(k.id))}return{y,chain,gain,first,col}}
  turn(i){const t=this.tray[i];if(t)t.s=[t.s[1],t.s[0]];return t&&t.s}
  deal(){const R=this.R,one=()=>1+Math.floor(R()*this.kinds);this.tray=[0,1,2].map(()=>({s:[one(),one()]}));
    /* often, one of the three sets something off */
    if(R()<.55&&!this.tray.some(t=>[0,1].some(f=>this.spots().some(([x])=>this.look(f?[t.s[1],t.s[0]]:t.s,x).chain))))for(let n=0;n<14;n++){const s=[one(),one()];if(this.spots().some(([x])=>this.look(s,x).chain)){this.tray[Math.floor(R()*3)]={s};break}}}
  put(i,x){const p=this.tray[i],ev=[];if(this.over||!p||!this.fits(p.s,x))return null;this.tray[i]=null;this.moves++;const ks=p.s.map(c=>this.bead(c));this.col[x].push(...ks);this.score+=2;ev.push({e:'put',x,ks});let chain=0;
    const settle=()=>{for(let g;(g=this.groups()).length;){chain++;const gain=Chain.gain(g,chain),out=g.flat().map(([a,b])=>({x:a,y:b,k:this.col[a][b]})),ids=new Set(out.map(o=>o.k.id));this.score+=gain;for(let a=0;a<CW;a++)this.col[a]=this.col[a].filter(k=>!ids.has(k.id));ev.push({e:'wave',out,chain,gain,n:out.length})}};
    settle();if(!this.col.some(c=>c.length)){this.score+=1000;ev.push({e:'perfect',gain:1000})}
    if(--this.left<=0){this.every=this.moves<60?5:this.moves<150?4:3;this.left=this.every;if(this.col.some(c=>c.length>=CH)){this.over=true;ev.push({e:'over'});return ev}const row=[];for(let a=0;a<CW;a++){let c,n=0;do c=1+Math.floor(this.R()*this.kinds);while(n++<12&&((row[a-1]&&row[a-1].c===c)||(this.col[a][0]&&this.col[a][0].c===c&&this.R()<.6)));row.push(this.bead(c))}row.forEach((k,a)=>this.col[a].unshift(k));ev.push({e:'rise',row});settle()}
    this.long=Math.max(this.long,chain);if(this.tray.every(t=>!t)){this.deal();ev.push({e:'tray'})}
    if(!this.spots().length){this.over=true;ev.push({e:'over'})}return ev}
  bot(q=1){let best=null,bs=-1e9;const tall=Math.max(...this.col.map(c=>c.length));this.tray.forEach((t,i)=>{if(!t)return;for(const[x]of this.spots())for(const f of[0,1]){const s=f?[t.s[1],t.s[0]]:t.s,l=this.look(s,x);let v=this.R()*(q?4:40)+l.gain*(q>1&&tall<6&&l.chain<2?-.1:.5)-Math.max(...l.col.map(c=>c.length))*(tall>5?9:3);if(q){let pairs=0;for(let a=0;a<CW;a++)for(let b=0;b<l.col[a].length;b++){const c=l.col[a][b].c;if(l.col[a][b+1]&&l.col[a][b+1].c===c)pairs++;if(l.col[a+1]&&l.col[a+1][b]&&l.col[a+1][b].c===c)pairs++;if(q>1&&l.col[a][b+2]&&l.col[a][b+2].c===c)pairs+=.7}v+=pairs*3}if(v>bs){bs=v;best=[i,x,s]}}});if(best)this.tray[best[0]].s=best[2];return best&&best.slice(0,2)}
}
root.Rules={Floors,Burst,Rings,Loop,Chain,LN,GEM,DIR,CW,CH,TUBE,N,BW,BH,BLAST,COLOUR,ALL,HOLD,RR,RS,SH,ARC,mul};
})(typeof globalThis!=='undefined'?globalThis:window);
