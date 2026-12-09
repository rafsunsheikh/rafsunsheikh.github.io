/* Whiteboard behaviour: boards, dragging, drawing tools, Ask the board, motion, filters and copy buttons.
   Nothing here sends data anywhere. */
(()=>{
const root=document.documentElement;
const motion=root.classList.contains('motion')&&!!window.gsap&&!!window.ScrollTrigger;
if(!motion)root.classList.remove('motion');
const mqFree=matchMedia('(min-width:1024px)');
const free=()=>mqFree.matches;
let tool='select';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* header: menu and hairline */
const head=document.getElementById('head'),menu=head.querySelector('.menu-btn');
menu.addEventListener('click',()=>{const o=!head.classList.contains('is-open');head.classList.toggle('is-open',o);menu.setAttribute('aria-expanded',String(o));menu.textContent=o?'Close':'Menu'});
head.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',()=>{head.classList.remove('is-open');menu.setAttribute('aria-expanded','false');menu.textContent='Menu'}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&head.classList.contains('is-open')){menu.click();menu.focus()}});
const onScroll=()=>head.classList.toggle('is-scrolled',scrollY>8);onScroll();addEventListener('scroll',onScroll,{passive:true});

/* geometry helpers */
const rel=(board,el)=>{const b=board.getBoundingClientRect(),r=el.getBoundingClientRect();return{x:r.left-b.left,y:r.top-b.top,w:r.width,h:r.height}};
function catmull(p,closed){let d=`M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;for(let i=0;i<p.length-1;i++){const p0=p[i-1]||p[i],p1=p[i],p2=p[i+1],p3=p[i+2]||p2;const c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];d+=` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`}return d}

/* boards */
const boards=[...document.querySelectorAll('[data-board]')].map(el=>{
  const B={el,items:[...el.querySelectorAll(':scope > .item')],links:[],agent:null};
  B.items.forEach(it=>{it.dx=0;it.dy=0});
  el.querySelectorAll('.link').forEach(g=>{
    const L={g,from:document.getElementById(g.dataset.from),to:document.getElementById(g.dataset.to),path:g.querySelector('.link-path'),head:g.querySelector('.link-head'),label:g.querySelector('.link-label'),draw:motion?0:1,len:0};
    if(g.dataset.label)L.label.textContent=g.dataset.label;
    B.links.push(L);
  });
  const ap=el.querySelector('.agent-path');
  if(ap)B.agent={path:ap,cursor:el.querySelector('.agent'),target:el.querySelector('#a-wright'),draw:motion?0:1,len:0};
  return B;
});

function route(B,L){
  const a=rel(B.el,L.from),b=rel(B.el,L.to);
  const ac={x:a.x+a.w/2,y:a.y+a.h/2},bc={x:b.x+b.w/2,y:b.y+b.h/2};
  const dx=bc.x-ac.x,dy=bc.y-ac.y;let p1,p2,n1,n2;
  if(Math.abs(dx)/(a.w+b.w)>=Math.abs(dy)/(a.h+b.h)){const s=Math.sign(dx)||1;p1={x:ac.x+s*(a.w/2+8),y:ac.y-a.h*.12};p2={x:bc.x-s*(b.w/2+14),y:bc.y+b.h*.08};n1={x:s,y:0};n2={x:s,y:0}}
  else{const s=Math.sign(dy)||1;p1={x:ac.x+a.w*.12,y:ac.y+s*(a.h/2+8)};p2={x:bc.x-b.w*.1,y:bc.y-s*(b.h/2+14)};n1={x:0,y:s};n2={x:0,y:s}}
  const k=clamp(Math.hypot(p2.x-p1.x,p2.y-p1.y)*.42,12,220);
  const c1={x:p1.x+n1.x*k,y:p1.y+n1.y*k},c2={x:p2.x-n2.x*k,y:p2.y-n2.y*k};
  L.path.setAttribute('d',`M${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`);
  const ang=Math.atan2(p2.y-c2.y,p2.x-c2.x),h=13,sp=.5;
  L.head.setAttribute('d',`M${(p2.x-h*Math.cos(ang-sp)).toFixed(1)} ${(p2.y-h*Math.sin(ang-sp)).toFixed(1)} L${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L${(p2.x-h*Math.cos(ang+sp)).toFixed(1)} ${(p2.y-h*Math.sin(ang+sp)).toFixed(1)}`);
  const t=.5,m=1-t,mx=m*m*m*p1.x+3*m*m*t*c1.x+3*m*t*t*c2.x+t*t*t*p2.x,my=m*m*m*p1.y+3*m*m*t*c1.y+3*m*t*t*c2.y+t*t*t*p2.y;
  const vert=n1.y!==0;L.label.setAttribute('x',(mx+(vert?14:0)).toFixed(1));L.label.setAttribute('y',(my-(vert?0:18)).toFixed(1));L.label.setAttribute('text-anchor',vert?'start':'middle');
  L.len=L.path.getTotalLength();paintLink(L);
}
function paintLink(L){
  const d=L.draw;L.path.style.strokeDasharray=L.len;L.path.style.strokeDashoffset=(L.len*(1-d)).toFixed(1);
  L.head.style.opacity=d>.97?1:0;L.label.style.opacity=clamp((d-.55)/.4,0,1);
}
function agentShape(B){
  const A=B.agent;if(!A||!A.target)return;
  const r=rel(B.el,A.target),cx=r.x+r.w/2,cy=r.y+r.h/2;
  const bw=B.el.clientWidth,bh=B.el.clientHeight;
  const rx=Math.min(r.w/2+18,cx-4,bw-cx-4),ry=Math.min(r.h/2+18,cy-4,bh-cy-4);
  const pts=[],N=40,a0=-2.3,turns=1.1;
  for(let i=0;i<=N;i++){const t=i/N,a=a0+t*Math.PI*2*turns,c=Math.cos(a),s=Math.sin(a),e=.42;
    const w=1+.018*Math.sin(t*11)-.03*t;
    pts.push([cx+Math.sign(c)*Math.pow(Math.abs(c),e)*rx*w,cy+Math.sign(s)*Math.pow(Math.abs(s),e)*ry*w])}
  A.path.setAttribute('d',catmull(pts));A.len=A.path.getTotalLength();paintAgent(B);
}
function paintAgent(B){
  const A=B.agent;if(!A||!A.len)return;const d=A.draw;
  A.path.style.strokeDasharray=A.len;A.path.style.strokeDashoffset=(A.len*(1-d)).toFixed(1);
  const p=A.path.getPointAtLength(A.len*clamp(d,0,1));
  A.cursor.style.transform=`translate(${(p.x-3).toFixed(1)}px,${(p.y-3).toFixed(1)}px)`;
  A.cursor.style.opacity=d<=0?0:1;
}
const refresh=B=>{B.links.forEach(L=>route(B,L));agentShape(B)};
const refreshAll=()=>boards.forEach(refresh);

/* dragging (pointer events: mouse, pen and touch), desktop layout only.
   r4: a note may travel across the whole window width (clear of the toolbar) and anywhere in its own section,
   not only inside its board's box. */
let zTop=10;
function limits(B,it){
  const vw=document.documentElement.clientWidth,r=B.el.getBoundingClientRect(),sec=B.el.closest('section')||B.el,sr=sec.getBoundingClientRect();
  const tb=document.getElementById('tools'),left=tb&&getComputedStyle(tb).display!=='none'&&free()?tb.getBoundingClientRect().right+12:8;
  const x0=r.left+it.offsetLeft,y0=r.top+it.offsetTop;
  const minX=Math.min(0,left-x0),maxX=Math.max(0,vw-16-(x0+it.offsetWidth));
  const minY=Math.min(0,Math.min(r.top,sr.top+8)-y0),maxY=Math.max(0,Math.max(r.bottom,sr.bottom-8)-(y0+it.offsetHeight));
  return{minX,maxX,minY,maxY};
}
function reclamp(){if(!free())return;boards.forEach(B=>{let ch=false;B.items.forEach(it=>{if(!it.dx&&!it.dy)return;const L=limits(B,it);const x=clamp(it.dx,L.minX,L.maxX),y=clamp(it.dy,L.minY,L.maxY);if(x!==it.dx||y!==it.dy){it.dx=x;it.dy=y;it.style.translate=`${x}px ${y}px`;ch=true}});if(ch)refresh(B)})}
boards.forEach(B=>{
  B.items.forEach(it=>{
    let start=null,moved=false,lastX=0,tilt=0;
    it.addEventListener('pointerdown',e=>{
      if(!free()||e.button>0||tool!=='select')return;
      start={x:e.clientX,y:e.clientY,dx:it.dx,dy:it.dy,id:e.pointerId};moved=false;lastX=e.clientX;
    });
    it.addEventListener('pointermove',e=>{
      if(!start||e.pointerId!==start.id)return;
      const mx=e.clientX-start.x,my=e.clientY-start.y;
      if(!moved){if(Math.hypot(mx,my)<5)return;moved=true;it.setPointerCapture(e.pointerId);it.classList.add('is-dragging');it.style.zIndex=++zTop}
      const L=limits(B,it);
      it.dx=clamp(start.dx+mx,L.minX,L.maxX);it.dy=clamp(start.dy+my,L.minY,L.maxY);
      it.style.translate=`${it.dx}px ${it.dy}px`;
      tilt=clamp(tilt*.7+(e.clientX-lastX)*.35,-9,9);lastX=e.clientX;it.style.setProperty('--tilt',tilt.toFixed(2)+'deg');
      refresh(B);
    });
    const end=e=>{
      if(!start||(e&&e.pointerId!==start.id))return;start=null;tilt=0;
      it.classList.remove('is-dragging');it.style.setProperty('--tilt','0deg');
      if(moved){it.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation()},{capture:true,once:true});setTimeout(()=>{moved=false},0)}
    };
    it.addEventListener('pointerup',end);it.addEventListener('pointercancel',end);
    it.addEventListener('lostpointercapture',end);
  });
});
document.querySelectorAll('[data-tidy]').forEach(btn=>btn.addEventListener('click',()=>{
  const B=boards.find(b=>b.el.id===btn.dataset.tidy);if(!B)return;
  B.items.forEach(it=>{
    if(!motion){it.dx=it.dy=0;it.style.translate='';return}
    const o={x:it.dx,y:it.dy};
    gsap.to(o,{x:0,y:0,duration:.9,ease:'elastic.out(1,.6)',onUpdate:()=>{it.dx=o.x;it.dy=o.y;it.style.translate=`${o.x}px ${o.y}px`;refresh(B)}});
  });
  if(!motion)refresh(B);
}));
mqFree.addEventListener('change',()=>{boards.forEach(B=>B.items.forEach(it=>{it.dx=it.dy=0;it.style.translate=''}));requestAnimationFrame(refreshAll)});
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{reclamp();refreshAll()},120)});
addEventListener('load',refreshAll);
if(document.fonts)document.fonts.ready.then(refreshAll);
refreshAll();

/* visitor drawing tools: pen, arrow, eraser. Marks live in memory only: a refresh wipes them. Nothing is saved or sent anywhere. */
(()=>{
const NS='http://www.w3.org/2000/svg';
const COLORS=[['ink','#1c1c1e'],['blue','#4262ff'],['red','#d92d20']];
let colorIx=0,state={};const history=[];
const tb=document.getElementById('tools'),undoBtn=document.getElementById('tool-undo'),clearBtn=document.getElementById('tool-clear'),colorBtn=document.getElementById('tool-color');
const modeKey=()=>free()?'free':'stack';
const num=n=>typeof n==='number'&&isFinite(n);
boards.forEach((B,i)=>{if(!B.el.id)B.el.id='board-'+i;B.items.forEach((it,j)=>{if(!it.id)it.id=B.el.id+'-item-'+j})});
try{localStorage.removeItem('rs-board-marks-v1')}catch(e){} /* tidy away drawings saved by revision 2 */
const save=()=>{};
const marksOf=B=>{const s=state[B.el.id]&&typeof state[B.el.id]==='object'?state[B.el.id]:(state[B.el.id]={});const m=modeKey();if(!Array.isArray(s[m]))s[m]=[];return s[m]};
const snapshot=()=>{history.push(JSON.stringify(state));if(history.length>60)history.shift();undoBtn.disabled=false};
const mk=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n};
const colorOf=i=>(COLORS[i]||COLORS[0])[1];
const headD=(x,y,a)=>{const h=14,s=.5;return`M${(x-h*Math.cos(a-s)).toFixed(1)} ${(y-h*Math.sin(a-s)).toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)} L${(x-h*Math.cos(a+s)).toFixed(1)} ${(y-h*Math.sin(a+s)).toFixed(1)}`};
function freeArrow(svg,x1,y1,x2,y2,c,ix){
  const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,b=Math.min(len*.12,40),cx=(x1+x2)/2-dy/len*b,cy=(y1+y2)/2+dx/len*b;
  const g=mk('g',{});g.dataset.ix=ix;
  g.append(mk('path',{class:'ink',stroke:c,d:`M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`}),mk('path',{class:'ink',stroke:c,d:headD(x2,y2,Math.atan2(y2-cy,x2-cx))}));
  svg.append(g);return g;
}
boards.forEach(B=>{
  B.ink=mk('svg',{class:'ink-layer','aria-hidden':'true'});B.el.append(B.ink);
  B.linkSvg=mk('svg',{class:'links user-links','aria-hidden':'true'});B.el.append(B.linkSvg);
});
function render(B){
  B.ink.replaceChildren();
  B.links=B.links.filter(L=>{if(L.user){L.g.remove();return false}return true});
  const W=B.el.clientWidth;
  marksOf(B).forEach((m,ix)=>{
    if(!m||typeof m!=='object')return;const c=colorOf(m.c);
    if(m.t==='pen'&&Array.isArray(m.p)){
      const pts=m.p.filter(q=>Array.isArray(q)&&num(q[0])&&num(q[1])).map(q=>[q[0]*W,q[1]]);
      if(pts.length<2)return;const p=mk('path',{class:'ink',stroke:c,d:catmull(pts)});p.dataset.ix=ix;B.ink.append(p);
    }else if(m.t==='arrow'&&[m.x1,m.y1,m.x2,m.y2].every(num)){
      freeArrow(B.ink,m.x1*W,m.y1,m.x2*W,m.y2,c,ix);
    }else if(m.t==='link'&&typeof m.from==='string'&&typeof m.to==='string'){
      const from=document.getElementById(m.from),to=document.getElementById(m.to);
      if(!from||!to||!B.el.contains(from)||!B.el.contains(to))return;
      const g=mk('g',{class:'link user-link'});g.style.setProperty('--c',c);
      const path=mk('path',{class:'link-path'}),head=mk('path',{class:'link-head'}),label=mk('text',{class:'link-label'});
      path.dataset.ix=ix;g.append(path,head,label);B.linkSvg.append(g);
      const L={g,from,to,path,head,label,draw:1,len:0,user:true};B.links.push(L);route(B,L);
    }
  });
}
const renderAll=()=>boards.forEach(render);
function hit(B,x,y){
  const nodes=[...B.ink.querySelectorAll(':scope > [data-ix]'),...B.links.filter(L=>L.user).map(L=>L.path)];
  for(const n of nodes){
    const ix=+n.dataset.ix;if(ix<0)continue;
    for(const p of(n.tagName==='g'?n.querySelectorAll('path'):[n])){
      const L=p.getTotalLength(),N=Math.max(8,Math.ceil(L/6));
      for(let i=0;i<=N;i++){const q=p.getPointAtLength(L*i/N);if(Math.hypot(q.x-x,q.y-y)<12)return ix}
    }
  }
  return -1;
}
function eraseAt(B,x,y){const ix=hit(B,x,y);if(ix<0)return;snapshot();marksOf(B).splice(ix,1);save();render(B)}
boards.forEach(B=>{
  let cur=null;
  const pt=e=>{const r=B.el.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  const itemAt=e=>{const n=document.elementsFromPoint(e.clientX,e.clientY).find(n=>n.closest&&n.closest('.item'));const it=n&&n.closest('.item');return it&&B.el.contains(it)?it:null};
  B.ink.addEventListener('pointerdown',e=>{
    if(tool==='select'||e.button>0)return;e.preventDefault();B.ink.setPointerCapture(e.pointerId);
    const[x,y]=pt(e);
    if(tool==='eraser'){cur={erase:1};eraseAt(B,x,y)}
    else if(tool==='pen'){cur={pts:[[x,y]],node:mk('path',{class:'ink',stroke:colorOf(colorIx)})};B.ink.append(cur.node)}
    else if(tool==='arrow'){cur={x1:x,y1:y,from:free()?itemAt(e):null}}
  });
  B.ink.addEventListener('pointermove',e=>{
    if(!cur)return;const[x,y]=pt(e);
    if(cur.erase)return eraseAt(B,x,y);
    if(cur.pts){const l=cur.pts[cur.pts.length-1];if(Math.hypot(x-l[0],y-l[1])<3)return;cur.pts.push([x,y]);cur.node.setAttribute('d',catmull(cur.pts));return}
    if(cur.node)cur.node.remove();cur.node=freeArrow(B.ink,cur.x1,cur.y1,x,y,colorOf(colorIx),-1);cur.x2=x;cur.y2=y;
  });
  B.ink.addEventListener('pointerup',e=>{
    if(!cur)return;const c=cur;cur=null;if(c.erase)return;
    if(c.node)c.node.remove();const W=B.el.clientWidth;
    if(c.pts){if(c.pts.length<2)return;snapshot();marksOf(B).push({t:'pen',c:colorIx,p:c.pts.map(q=>[+(q[0]/W).toFixed(4),Math.round(q[1])])})}
    else{
      if(c.x2===undefined||Math.hypot(c.x2-c.x1,c.y2-c.y1)<12)return;
      const to=c.from?itemAt(e):null;snapshot();
      if(c.from&&to&&to!==c.from)marksOf(B).push({t:'link',c:colorIx,from:c.from.id,to:to.id});
      else marksOf(B).push({t:'arrow',c:colorIx,x1:+(c.x1/W).toFixed(4),y1:Math.round(c.y1),x2:+(c.x2/W).toFixed(4),y2:Math.round(c.y2)});
    }
    save();render(B);
  });
  B.ink.addEventListener('pointercancel',()=>{if(cur&&cur.node)cur.node.remove();cur=null});
});
function setTool(t){tool=t;document.body.dataset.tool=t;tb.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)))}
setTool('select');
tb.addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(b)setTool(b.dataset.tool)});
colorBtn.addEventListener('click',()=>{colorIx=(colorIx+1)%COLORS.length;const[n,c]=COLORS[colorIx];colorBtn.style.setProperty('--sw',c);colorBtn.querySelector('.swatch').style.setProperty('--sw',c);colorBtn.dataset.tip='Colour: '+n;colorBtn.setAttribute('aria-label','Colour: '+n+'. Change colour')});
const undo=()=>{const prev=history.pop();if(prev!==undefined){state=JSON.parse(prev);save();renderAll()}undoBtn.disabled=!history.length};
undoBtn.addEventListener('click',undo);
let armT;
clearBtn.addEventListener('click',()=>{
  if(!clearBtn.classList.contains('is-armed')){clearBtn.classList.add('is-armed');clearBtn.dataset.tip='Click again to clear everything you drew';clearBtn.setAttribute('aria-label','Click again to clear everything you drew');clearTimeout(armT);armT=setTimeout(disarm,3500);return}
  disarm();snapshot();state={};save();renderAll();
});
function disarm(){clearBtn.classList.remove('is-armed');clearBtn.dataset.tip='Clear my drawings';clearBtn.setAttribute('aria-label','Clear my drawings')}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&tool!=='select')setTool('select');
  if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&history.length){e.preventDefault();undo()}
});
let rt2;addEventListener('resize',()=>{clearTimeout(rt2);rt2=setTimeout(renderAll,140)});
mqFree.addEventListener('change',()=>requestAnimationFrame(renderAll));
addEventListener('load',renderAll);
if(document.fonts)document.fonts.ready.then(renderAll);
renderAll();
})();


/* ask the board: a small search over the notes already on this page. No AI and no server: the
   question never leaves the browser. In the Jekyll build the same index is made at build time. */
(()=>{
const form=document.getElementById('ask');if(!form)return;
const input=document.getElementById('ask-q'),status=document.getElementById('ask-status'),list=document.getElementById('ask-results');
const STOP=new Set('a an the of to in on for and or is are was were be he his him rafsun sheikh md muhammad what which whom how does do did can could i me my you your tell any there has have had with at by from it its this that please show give some where when find did know'.split(' '));
const SYN={teach:['teaching','lecturer','lecture','tutor','course','class','unit','training','trainer'],lecture:['lecturer','teaching','course'],course:['teaching','lecturer','tutor'],
  army:['military','captain','soldier','uniform','service','bangladesh','division','officer'],military:['army','captain','uniform'],soldier:['army','training'],
  reach:['linkedin','github','online','contact','email','find'],contact:['linkedin','github','online','find'],email:['linkedin','online','contact'],hire:['linkedin','github','online'],
  paper:['research','publication','paper','journal','conference','preprint'],publication:['research','paper'],research:['paper','study','preprint'],
  write:['writing','article','medium','blog','post'],article:['writing','medium','blog'],blog:['writing','article','medium'],
  project:['projects','build','builds','weekend','github','code'],build:['projects','builds','weekend'],code:['github','projects'],
  ai:['artificial','intelligence','machine','learning','agent','agents'],ml:['machine','learning','ai'],
  blockchain:['blockchain','ledger','crypto','web3','data governance'],security:['cybersecurity','security','surveillance'],cyber:['cybersecurity','security'],
  study:['phd','university','newcastle','degree','bachelor','masters'],certificate:['certificates','certification','course'],qualification:['degree','certificate','phd'],university:['newcastle','phd','school'],education:['phd','university','bachelor','degree'],
  work:['audd','engineer','industry','research','lecturer'],job:['audd','engineer','lecturer','research'],employer:['audd','industry','company'],company:['audd','ipvision','industry'],
  developer:['engineer','full','stack','audd','software'],engineer:['developer','full','stack','audd'],stablecoin:['audd','digital','dollar','blockchain'],fintech:['audd','stablecoin','payments'],intern:['internship','ipvision']};
const stem=w=>w.length>4?w.replace(/(ings|ing|ers|er|ed|es|s)$/,''):w;
const words=t=>(t.toLowerCase().normalize('NFKD').match(/[a-z0-9$.]+/g)||[]).map(w=>w.replace(/\.+$/,'')).filter(Boolean);
const clean=n=>{const c=n.cloneNode(true);c.querySelectorAll('[aria-hidden="true"],.todo,svg,script,style,thead,.code').forEach(x=>x.remove());const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT),parts=[];while(w.nextNode())parts.push(w.currentNode.nodeValue);return parts.join(' ').replace(/\s+/g,' ').replace(/\s+([.,;:!?])/g,'$1').trim()};
const secName=n=>{const s=n.closest('section');if(!s||s.id==='top')return'About';const h=s.querySelector('h2');return h?clean(h):'About'};
/* the index: every note and card on the boards, every row of the teaching table, and the links band */
const docs=[];
document.querySelectorAll('.hero-copy .hero-sub, [data-board] .item, .tt, .tt tbody tr, #links .band').forEach(el=>{
  const text=clean(el);if(text.length<8)return;
  const t=el.querySelector('h3,.note-big,.course,h2,figcaption,strong');const title=el.dataset.askTitle||(t?clean(t):text.slice(0,60));
  const where=secName(el);const bag=words(text+' '+where+' '+(el.dataset.ask||'')).map(stem);
  docs.push({el,title,text,where,bag,tbag:new Set(words(title).map(stem)),set:new Set(bag)});
});
const N=docs.length,df={};docs.forEach(d=>d.set.forEach(w=>df[w]=(df[w]||0)+1));
const idf=w=>Math.log(1+N/((df[w]||0)+.5));
function terms(q){
  const base=words(q).filter(w=>!STOP.has(w));const out=new Map();
  base.forEach(w=>{out.set(stem(w),1);(SYN[w]||SYN[stem(w)]||[]).forEach(x=>words(x).forEach(y=>{const k=stem(y);if(!out.has(k))out.set(k,.6)}))});
  return out;
}
function search(q){
  const T=terms(q);if(!T.size)return[];
  return docs.map(d=>{let s=0,hit=0;T.forEach((wt,t)=>{let m=d.set.has(t)?1:(t.length>=4&&d.bag.some(b=>b.startsWith(t))?.7:0);if(!m)return;if(wt===1)hit++;s+=wt*m*idf(t)*(d.tbag.has(t)?2:1)});return{d,s,hit}})
    .filter(r=>r.s>0).sort((a,b)=>b.hit-a.hit||b.s-a.s).slice(0,3);
}
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
/* snippet with the matched words marked, built with text nodes only (never innerHTML) */
function snippet(text,T){
  const parts=text.split(/(\s+)/),out=document.createDocumentFragment();let used=0;
  for(const p of parts){if(used>220){out.append('…');break}used+=p.length;
    const k=stem((p.toLowerCase().match(/[a-z0-9]+/)||[''])[0]);
    if(k&&[...T.keys()].some(t=>k===t||(t.length>=4&&k.startsWith(t)))){out.append(el('mark','',p))}else out.append(p)}
  return out;
}
function show(target){
  const go=()=>{target.classList.remove('is-found');void target.offsetWidth;target.classList.add('is-found');setTimeout(()=>target.classList.remove('is-found'),3400)};
  const face=target.querySelector('.face')||target;
  const off=-Math.max(90,(innerHeight-target.getBoundingClientRect().height)/2);
  const y=Math.max(0,scrollY+target.getBoundingClientRect().top+off);
  if(window.rsLenis){window.rsLenis.resize&&window.rsLenis.resize();window.rsLenis.scrollTo(y,{duration:1.1,onComplete:go})}else{scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});setTimeout(go,500)}
  const f=target.querySelector('a[href],button');if(f)setTimeout(()=>f.focus({preventScroll:true}),700);
  if(face!==target){face.classList.remove('is-found');void face.offsetWidth;face.classList.add('is-found');setTimeout(()=>face.classList.remove('is-found'),3400)}
}
function ask(q){
  q=String(q||'').slice(0,120).trim();list.replaceChildren();
  if(!q){status.textContent='Type a question, for example “What does he teach?”';return}
  const T=terms(q),res=search(q);
  if(!res.length){status.textContent='Nothing on the board matches that yet. Try “teaching”, “army”, “blockchain” or “projects”.';return}
  status.textContent=res.length===1?'One note on the board answers that:':`The ${res.length} notes on the board that best answer that:`;
  res.forEach(({d})=>{
    const li=el('li','ask-hit');li.append(el('p','ask-where',d.where),el('p','ask-title',d.title));
    const body=d.text.startsWith(d.title)?d.text.slice(d.title.length).trim():d.text;const sn=el('p','ask-snip');sn.append(snippet(body||d.text,T));li.append(sn);
    const b=el('button','ask-show','Show it on the board');b.type='button';b.addEventListener('click',()=>show(d.el));li.append(b);
    list.append(li);
  });
}
form.addEventListener('submit',e=>{e.preventDefault();ask(input.value)});
form.querySelectorAll('.chip').forEach(c=>c.addEventListener('click',()=>{input.value=c.textContent;ask(c.textContent)}));
window.rsAsk={search:q=>search(q).map(r=>r.d.title),count:()=>docs.length};
})();

/* share: copy an article's link */
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{
  const out=b.closest('.note').querySelector('.share-status');let ok=false;
  try{await navigator.clipboard.writeText(b.dataset.copy);ok=true}catch(e){}
  if(out){out.textContent=ok?'Link copied. Paste it anywhere.':'Could not copy. The link is: '+b.dataset.copy;clearTimeout(b._t);b._t=setTimeout(()=>{out.textContent=''},4000)}
}));

if(!motion)return;

/* motion */
gsap.registerPlugin(ScrollTrigger);
let lenis=null;
if(window.Lenis){lenis=new Lenis({lerp:.1});window.rsLenis=lenis;lenis.on('scroll',ScrollTrigger.update);gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0)}
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a||a.getAttribute('href').length<2)return;const t=document.querySelector(a.getAttribute('href'));if(!t)return;e.preventDefault();lenis?lenis.scrollTo(t,{offset:-72,duration:1.3}):t.scrollIntoView()});

/* 1. notes and cards drop onto the board and settle with a wobble */
const faces=[...document.querySelectorAll('.face')];
faces.forEach(f=>gsap.set(f,{rotation:parseFloat(f.dataset.r)||0}));
gsap.set(faces,{opacity:0});
const drop=els=>gsap.fromTo(els,{opacity:0,y:-90,scale:1.06,rotation:(i,el)=>(parseFloat(el.dataset.r)||0)+(i%2?-16:16)},{opacity:1,y:0,scale:1,rotation:(i,el)=>parseFloat(el.dataset.r)||0,duration:1.25,ease:'elastic.out(1,.42)',stagger:.09,overwrite:true});
ScrollTrigger.batch(faces,{start:'top 90%',once:true,onEnter:drop});
document.addEventListener('focusin',e=>{const f=e.target.closest&&e.target.closest('.item');if(f){const fc=f.querySelector('.face');if(fc&&+gsap.getProperty(fc,'opacity')<1)gsap.to(fc,{opacity:1,y:0,scale:1,duration:.3,overwrite:true})}});

/* 2. pins pop in after their card lands */
const pins=[...document.querySelectorAll('.card .pin, .polaroid .pin')];
if(pins.length){gsap.set(pins,{scale:0});
ScrollTrigger.batch(pins,{start:'top 90%',once:true,onEnter:els=>gsap.to(els,{scale:1,duration:.6,delay:.45,ease:'back.out(3)',stagger:.09})});}

/* 3. connector arrows draw themselves, scrubbed by scroll */
boards.forEach(B=>B.links.forEach((L,i)=>{
  gsap.to(L,{draw:1,ease:'none',onUpdate:()=>paintLink(L),scrollTrigger:{trigger:L.to,start:'top 85%',end:'top 45%',scrub:.6}});
}));

/* 4. the agent cursor draws its loop around Wright Board */
boards.forEach(B=>{if(!B.agent)return;gsap.to(B.agent,{draw:1,ease:'power1.inOut',onUpdate:()=>paintAgent(B),scrollTrigger:{trigger:B.agent.target,start:'top 75%',end:'bottom 45%',scrub:.8}})});


/* 6. hero board items drift at different speeds as you scroll away */
document.querySelectorAll('.hero .item .lift').forEach((el,i)=>{
  gsap.to(el,{y:[-40,-90,-20,-70,-110][i%5],rotation:[-3,4,-2,5,-4][i%5],ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});
});

/* 7. hero dot canvas slides under the notes */
gsap.to('.hero',{backgroundPosition:'0px -96px',ease:'none',scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});

/* 8. step numbers count up the flowchart as it enters */
document.querySelectorAll('.step-num').forEach((n,i)=>gsap.from(n,{scale:2.2,opacity:0,duration:.7,ease:'back.out(2.2)',delay:.35+i*.08,scrollTrigger:{trigger:n,start:'top 88%',once:true}}));

/* 8b. the service timeline draws itself as you scroll */
document.querySelectorAll('.tl path').forEach(p=>{const L=p.getTotalLength();gsap.fromTo(p,{strokeDasharray:L,strokeDashoffset:L},{strokeDashoffset:0,ease:'none',scrollTrigger:{trigger:p.closest('.board'),start:'top 80%',end:'bottom 55%',scrub:.6}})});

/* 9. contact band opens out from a pill */
gsap.fromTo('.band',{clipPath:'inset(12% 18% 12% 18% round 999px)'},{clipPath:'inset(0% 0% 0% 0% round 32px)',ease:'power2.out',scrollTrigger:{trigger:'.band',start:'top 95%',end:'top 55%',scrub:.6}});
gsap.from('.band-note',{rotation:-30,y:-60,opacity:0,ease:'elastic.out(1,.45)',duration:1.3,scrollTrigger:{trigger:'.band',start:'top 60%',once:true}});

ScrollTrigger.addEventListener('refresh',refreshAll);
})();
/* full pages: filters, word search, and copy buttons. Everything stays on this page; nothing is sent anywhere. */
(()=>{
const live=document.getElementById('say');
const say=t=>{if(live){live.textContent='';setTimeout(()=>{live.textContent=t},30)}};
const reveal=els=>{if(!window.gsap)return;els.forEach(it=>{const f=it.querySelector('.face');if(f&&+gsap.getProperty(f,'opacity')<1)gsap.to(f,{opacity:1,y:0,scale:1,duration:.4,overwrite:true})})};
const words=t=>(t.toLowerCase().normalize('NFKD').match(/[a-z0-9$%+.]+/g)||[]);
document.querySelectorAll('[data-filter]').forEach(box=>{
  const items=[...box.querySelectorAll('[data-tags]')],groups=[...box.querySelectorAll('[data-group]')];
  const chips=[...box.querySelectorAll('.fchip')],input=box.querySelector('.find input'),count=box.querySelector('.count'),empty=box.querySelector('.empty');
  const noun=box.dataset.noun||'items',total=items.length;
  const text=new Map(items.map(it=>[it,it.textContent.toLowerCase().normalize('NFKD')]));
  let tag='all',q=[];
  const apply=()=>{
    let n=0;const shown=[];
    items.forEach(it=>{const ok=(tag==='all'||it.dataset.tags.split(' ').includes(tag))&&q.every(w=>text.get(it).includes(w));it.hidden=!ok;if(ok){n++;shown.push(it)}});
    groups.forEach(g=>{g.hidden=!g.querySelector('[data-tags]:not([hidden])')});
    if(count)count.textContent=n===total?`All ${total} ${noun}`:`Showing ${n} of ${total} ${noun}`;
    if(empty)empty.hidden=n>0;
    if(window.ScrollTrigger)ScrollTrigger.refresh();
    reveal(shown);
    return n;
  };
  chips.forEach(c=>c.addEventListener('click',()=>{tag=c.dataset.value;chips.forEach(x=>x.setAttribute('aria-pressed',String(x===c)));const n=apply();say(`${n} ${noun} shown`)}));
  let t;if(input)input.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>{q=words(input.value);const n=apply();say(`${n} ${noun} shown`)},120)});
  box.querySelectorAll('[data-reset]').forEach(b=>b.addEventListener('click',()=>{tag='all';q=[];if(input)input.value='';chips.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.value==='all')));const n=apply();say(`All ${n} ${noun} shown`);(input||chips[0]).focus()}));
  apply();
});
document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('[data-cite],[data-copy]');if(!b)return;if(b.closest('.note')&&b.closest('.note').querySelector('.share-status'))return;
  const value=b.dataset.cite||new URL(b.dataset.copy,location.href).href;const label=b.dataset.label||b.textContent;b.dataset.label=label;
  try{await navigator.clipboard.writeText(value);b.textContent='Copied';say(b.dataset.cite?'Citation copied':'Link copied')}
  catch(err){b.textContent='Copy blocked';say('Your browser blocked copying. Select the text and copy it by hand.')}
  setTimeout(()=>{b.textContent=label},2000);
});
})();
