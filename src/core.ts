// @ts-nocheck -- P0 scaffold: core.ts is a direct port of the 0.10.0 JS; tighten types in a follow-up.
// Core logic extracted from Sparkwords 0.10.0 (formerly LexiGraph) main.js (P0 scaffold)
import { CardPhysics } from './physics';
const writing = 'MUN 专用书面写作';
const examples = new Map([
  ['in accordance with', ['依照；根据', '后接法律、规则或决定', 'The Council acts in accordance with the Charter.']],
  ['accordance', ['一致；符合', 'in accordance with + 名词', 'The vote was conducted in accordance with the rules.']],
  ['jurisdiction', ['管辖权', 'exercise jurisdiction over', 'The court has jurisdiction over trade disputes.']],
  ['without prejudice to', ['在不损害……的前提下', '保留既有权利或立场', 'This measure is without prejudice to existing rights.']],
  ['prejudice', ['损害；偏见', 'prejudice the outcome', 'These talks should not prejudice the outcome.']],
  ['presents its compliments to', ['向……致意', '普通照会的开头，主语用第三人称', 'The Embassy presents its compliments to the Ministry of Foreign Affairs.']],
  ['has the honour to inform', ['谨通知', 'inform + 机构 + that 从句', 'The Mission has the honour to inform the Secretariat that consultations have concluded.']],
  ['reiterates its commitment to', ['重申对……的承诺', 'to 后接名词或动名词', 'The delegation reiterates its commitment to dialogue.']]
]);
const stop = new Set(('a an the of on in at to from by with without under over upon into for out between among through throughout per via about above across after against along amid around as before behind below beneath beside besides beyond despite down during except inside like near off outside past since than toward towards until up within concerning regarding including following pursuant according and or but its their our his her this that these those is are be was were has have had').split(' '));
const clean = s => s.normalize('NFKC').trim().replace(/\s+/g,' ');
function key(s) {
  const w = clean(s).toLowerCase().replaceAll('’',"'");
  if (!/^[a-z][a-z0-9 '.-]{0,119}$/.test(w)) throw Error('请输入英文单词或短语（最多 120 字符）');
  return w;
}
const empty = () => ({version:1, books:[writing], cards:[]});
const lemmaMap=new Map([['presents','present'],['presented','present'],['presenting','present'],['studies','study'],['studied','study'],['studying','study'],['tries','try'],['tried','try'],['trying','try'],['goes','go'],['went','go'],['gone','go'],['does','do'],['did','do'],['done','do'],['has','have'],['had','have']]);
function lemmaOf(w,known){
  if(known.has(w))return w;
  if(lemmaMap.has(w))return lemmaMap.get(w);
  for(const [re,rep] of [[/ies$/,'y'],[/ing$/,''],[/ed$/,''],[/es$/,''],[/s$/,'']]){
    if(re.test(w)){const base=w.replace(re,rep);if(known.has(base))return base;}
  }
  return w;
}
function wordIndex(db){
  const words=new Map([...examples].map(([w,d])=>[w,d[0]]));
  for(const [w,m] of [['present','adj. 当前的；出席的；v. 呈现；提出'],['ast','abbr. astronomy 天文学'],['astronaut','n. 宇航员'],['astonish','v. 使吃惊'],['astray','adv. 迷路；误入歧途'],['asthma','n. 哮喘'],['asylum','n. 庇护'],['assembly','n. 大会'],['sovereignty','n. 主权'],['sanctions','n. 制裁']])words.set(w,m);
  for(const c of db.cards)words.set(c.word,c.detail[0]||words.get(c.word)||'');
  const known=new Set(words.keys());
  const rows=[...words].sort(([a],[b])=>a<b?-1:a>b?1:0);
  return s=>{
    const q=clean(s).toLowerCase().replaceAll('’',"'");if(!q)return [];
    let l=0,h=rows.length;while(l<h){const m=(l+h)>>1;if(rows[m][0]<q)l=m+1;else h=m;}
    const out=new Map();
    for(const [w,gloss] of rows.slice(l,l+12)){
      if(!w.startsWith(q))continue;
      const base=lemmaOf(w,known);
      if(!out.has(base))out.set(base,words.get(base)||gloss);
      if(out.size>=8)break;
    }
    return [...out];
  };
}
const get = (db,w) => db.cards.find(c=>c.word===w);
function ensure(db,w) {
  const word=key(w);
  let c=get(db,word);
  if (!c) {
    c={word, tags:[], star:false, related:[], detail:examples.get(word)||['','','']};
    db.cards.push(c);
  }
  return c;
}
function tag(db,w,name) {
  name=clean(name);
  if (!name || name.length>60) throw Error('标签长度应为 1–60 个字符');
  if (!db.books.includes(name)) db.books.push(name);
  const c=ensure(db,w);
  c.tags=c.tags.includes(name)?c.tags.filter(t=>t!==name):[...c.tags,name];
}
function nodes(db,w) {
  const links=new Map();
  const add=(x,r)=>{if(x!==w && !stop.has(x)) links.set(x,r);};
  if(w.includes(' ')) for(const x of w.split(' ')) add(x,'核心词');
  for (const c of db.cards) {
    if (c.word.includes(' ')) for(const x of c.word.split(' ')) {
      if(x===w && !stop.has(w)) add(c.word,'短语');
    }
    if(c.word===w) c.related.forEach(x=>add(x,'相关'));
    if(c.related.includes(w)) add(c.word,'相关');
  }
  return [...links];
}
function relate(db,w,x) {
  x=key(x);
  if(stop.has(x)||stop.has(w)||w===x) throw Error('不连接功能词或自身');
  const [a,b]=[w,x].sort();
  const c=ensure(db,a); ensure(db,b);
  c.related=c.related.includes(b)?c.related.filter(v=>v!==b):[...c.related,b];
}
const base='项目/词汇库';
function storage(v) {
  const path=base+'/词卡.json';
  let queue=Promise.resolve();
  const run=f=>{const p=queue.then(f);queue=p.catch(()=>{});return p;};
  async function file(p,init) {
    for(const d of ['项目',base]) if(!v.getAbstractFileByPath(d)) await v.createFolder(d);
    return v.getAbstractFileByPath(p)||await v.create(p,init);
  }
  function parse(s) {
    const db=JSON.parse(s);
    if(db.version!==1||!Array.isArray(db.cards)||!Array.isArray(db.books)) throw Error('词库格式不兼容');
    return db;
  }
  return {
    read:()=>run(async()=>{const f=v.getAbstractFileByPath(path);return f?parse(await v.read(f)):empty();}),
    edit:fn=>run(async()=>{
      const f=await file(path,JSON.stringify(empty()));
      return parse(await v.process(f,s=>{const d=parse(s);fn(d);return JSON.stringify(d,null,2)+'\n';}));
    }),
    history:()=>run(async()=>{
      const fs=v.getFiles().filter(f=>f.path.startsWith(base+'/查词-')&&f.extension==='jsonl').sort((a,b)=>b.path.localeCompare(a.path));
      const rows=new Set();
      for(const f of fs){
        for(const s of (await v.read(f)).trim().split('\n').reverse()){
          if(s)rows.add(key(JSON.parse(s).word));
          if(rows.size>=50)break;
        }
        if(rows.size>=50)break;
      }
      return [...rows];
    }),
    lookup:s=>run(async()=>{
      const word=key(s),time=new Date().toISOString();
      const f=await file(`${base}/查词-${time.slice(0,7)}.jsonl`,'');
      await v.process(f,s=>[...s.split('\n').filter(line=>line.trim()&&key(JSON.parse(line).word)!==word),JSON.stringify({time,word})].join('\n')+'\n');
      return word;
    })
  };
}

// Tags are vertices, not cliques of all words in a book.
function network(db){
  const edges=new Map(),cards=new Map(db.cards.map(c=>[c.word,c]));
  const vertex=x=>{if(!edges.has(x))edges.set(x,new Map());return edges.get(x);};
  function join(a,b,label){if(a!==b){vertex(a).set(b,label);vertex(b).set(a,label);}}
  for(const t of db.books)vertex('#'+t);
  for(const c of db.cards){
    const w=c.word;vertex(w);
    for(const x of c.related)join(w,x,'关联');
    if(w.includes(' '))for(const x of w.split(' '))if(!stop.has(x))join(w,x,'构词');
    for(const t of c.tags)join(w,'#'+t,'归类');
    for(let i=0;i<c.tags.length;i++)for(const b of c.tags.slice(i+1))join('#'+c.tags[i],'#'+b,'共词');
  }
  for(const [w,t] of db.tagLinks||[])join(w,t,'标签关联');
  const family=familyIndex(db,edges);
  return {edges,cards,family};
}
// Only one head per phrase: shared modifiers must not fuse unrelated families.
function familyIndex(db,edges){
  const parent=new Map(),roots=new Map();
  for(const group of ['negotiate negotiates negotiated negotiating negotiation negotiations negotiator negotiators','sovereign sovereignty','accord accordance','govern government governance','intervene intervention interventions','resolve resolution resolutions','jurisdiction jurisdictional','commit commitment commitments','agree agreement agreements','protect protection protective','cooperate cooperation cooperative']){
    const words=group.split(' ');for(const w of words)roots.set(w,words[0]);
  }
  function find(x){let r=x;while(parent.has(r))r=parent.get(r);if(x!==r)parent.set(x,r);return r;}
  function union(a,b){a=find(a);b=find(b);if(a!==b)parent.set(a,b);}
  for(const [x,adj] of edges){
    if(x.startsWith('#'))continue;
    const words=x.split(' ').filter(w=>!stop.has(w));
    const head=words.find(w=>roots.has(w))||words[0]||x;
    union(x,roots.get(head)||head);
    for(const y of adj.keys())if(!y.startsWith('#')&&db.decor?.[pairKey(x,y)]?.kind==='派生')union(x,y);
  }
  const groups=new Map(),byWord=new Map();
  for(const x of edges.keys())if(!x.startsWith('#')){
    const root=find(x);byWord.set(x,root);
    if(!groups.has(root))groups.set(root,[]);groups.get(root).push(x);
  }
  const cardSet=new Set(db.cards.map(c=>c.word)),leads=new Map(),saved=new Map();
  for(const [root,members] of groups){
    const real=members.filter(w=>cardSet.has(w));
    saved.set(root,real);
    const pool=real.length?real:members;
    const lead=pool.includes(root)?root:pool.find(w=>!w.includes(' '))||pool[0];
    leads.set(root,lead);
    for(const w of members)if(w!==lead&&!edges.get(w).has(lead)){
      edges.get(w).set(lead,'派生');edges.get(lead).set(w,'派生');
    }
  }
  const tags=new Map();
  for(const c of db.cards)for(const tag of c.tags){
    const id=pairKey(byWord.get(c.word),'#'+tag);
    if(!tags.has(id))tags.set(id,[byWord.get(c.word),'#'+tag,c.word]);
  }
  return {byWord,tags,groups,leads,saved};
}
const edgeRank={'标签关联':5,'关联':4,'归类':3,'构词':2,'派生':1,'共词':1};
function isCollapsibleFamily(net,f){
  return (net.family.saved.get(f)?.length||0)>1;
}
function familyRep(net,word,collapsed,center){
  if(!word||word.startsWith('#')||!collapsed?.size)return word;
  const f=net.family.byWord.get(word);
  if(!f||!collapsed.has(f))return word;
  if(!isCollapsibleFamily(net,f))return word;
  const members=net.family.groups.get(f);
  return center&&members.includes(center)?center:net.family.leads.get(f);
}
function familyMembers(net,word,collapsed){
  if(!word||word.startsWith('#')||!collapsed?.size)return [word];
  const f=net.family.byWord.get(word);
  if(!f||!collapsed.has(f)||!isCollapsibleFamily(net,f))return [word];
  return net.family.groups.get(f)||[word];
}
function contractedNeighbors(net,u,collapsed,center){
  const group=familyMembers(net,u,collapsed),out=new Map();
  for(const m of group){
    for(const [y,r] of net.edges.get(m)||[]){
      const v=familyRep(net,y,collapsed,center);
      if(v===u)continue;
      const cur=out.get(v);
      if(!cur||(edgeRank[r]||0)>(edgeRank[cur.label]||0))out.set(v,{label:r,source:m,target:y});
    }
  }
  return out;
}
function contractedEdge(net,db,x,y,collapsed){
  const gx=familyMembers(net,x,collapsed),gy=familyMembers(net,y,collapsed);
  let best=null,bestScore=-1;
  for(const m of gx)for(const n of gy){
    const raw=net.edges.get(m)?.get(n);if(!raw)continue;
    const manual=linked(db,m,n);
    const score=(manual?100:0)+(edgeRank[raw]||0);
    if(score>bestScore){bestScore=score;best={source:m,target:n,raw,manual};}
  }
  return best;
}
function representatives(net,positions,collapsed){
  const out=new Map(),seen=new Set();
  for(const [x,p] of positions){
    const family=net.family.byWord.get(x);if(!family)continue;
    const group=familyMembers(net,x,collapsed);
    for(const [y,q] of positions){
      if(!y.startsWith('#'))continue;
      const id=pairKey(family,y),entry=net.family.tags.get(id);
      if(group.some(m=>net.edges.get(m)?.get(y)==='标签关联')){seen.add(id);continue;}
      if(!entry)continue;
      const distance=Math.hypot(p.x-q.x,p.y-q.y);
      if(!out.has(id)||out.get(id).distance>distance)out.set(id,{word:x,tag:y,source:entry[2],distance});
    }
  }
  for(const id of seen)out.delete(id);
  return [...out.values()];
}
function sight(net,center,page=0,index=false,limit=7,collapsed=new Set()){
  const root=familyRep(net,center,collapsed,center);
  const links=[...contractedNeighbors(net,root,collapsed,root)].filter(([x])=>!index||x.startsWith('#')).map(([x,v])=>[x,v.label]);
  const n=limit-1,pages=Math.max(1,Math.ceil(links.length/n));
  const near=links.slice((page%pages)*n,(page%pages+1)*n);
  const shown=new Map([[root,null],...near.map(([x,r])=>[x,[root,r]])]);
  for(const [x] of near){
    if(shown.size>=limit)break;
    let children=0;
    for(const [y,v] of contractedNeighbors(net,x,collapsed,root)){
      if(!shown.has(y)&&(!index||y.startsWith('#'))){shown.set(y,[x,v.label]);if(++children===3)break;}
      if(shown.size>=limit)break;
    }
  }
  return {shown,pages,root};
}
const touches=(a,b,g=14)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+g&&Math.abs(a.y-b.y)<(a.h+b.h)/2+g;
// Anchor first. Keep unaffected branches, then search outward from the parent.
function layout(tree,sizes,W,H,old=new Map(),anchor){
  const out=new Map(),root=tree.keys().next().value;
  function fit(k,x,y){
    const {w,h}=sizes.get(k);
    return {w,h,x:Math.max(w/2+8,Math.min(W-w/2-8,x)),y:Math.max(h/2+8,Math.min(H-h/2-8,y))};
  }
  const free=r=>![...out.values()].some(b=>touches(r,b));
  if(anchor&&old.has(anchor))out.set(anchor,fit(anchor,old.get(anchor).x,old.get(anchor).y));
  for(const [k,b] of old)if(tree.has(k)&&!out.has(k)){
    const r=fit(k,b.x,b.y);if(free(r))out.set(k,r);
  }
  let i=0;
  for(const [k,edge] of tree){
    if(out.has(k))continue;
    const parent=edge&&out.get(edge[0]);if(edge&&!parent)continue;
    const p=parent||{x:W/2,y:H/2,w:0,h:0},prev=old.get(k);
    const {w,h}=sizes.get(k);let best,score=Infinity;
    const angle=parent&&edge[0]!==root?Math.atan2(p.y-H/2,p.x-W/2):i++*2.4;
    function consider(r){
      if(!free(r))return;
      const dx=r.x-p.x,dy=r.y-p.y;
      const gap=Math.hypot(Math.max(0,Math.abs(dx)-(w+p.w)/2),Math.max(0,Math.abs(dy)-(h+p.h)/2));
      const cost=Math.abs(gap-52)+.12*Math.hypot(dx,dy)+(prev?Math.hypot(r.x-prev.x,r.y-prev.y):62*(1-Math.cos(Math.atan2(dy,dx)-angle)));
      if(cost<score){score=cost;best=r;}
    }
    if(!parent&&free(fit(k,p.x,p.y)))best=fit(k,p.x,p.y);
    else for(let j=0;j<40;j++){
      const a=angle+j*Math.PI/20,dx=Math.cos(a),dy=Math.sin(a);
      const dist=Math.min(((w+p.w)/2+18)/Math.abs(dx),((h+p.h)/2+18)/Math.abs(dy));
      for(const extra of [0,35,74,130,210,310])consider(fit(k,p.x+(dist+extra)*dx,p.y+(dist+extra)*dy));
    }
    if(best)out.set(k,best);
  }
  return out;
}
function nearby(a,b,boxes){
  const dx=b.x-a.x,dy=b.y-a.y;
  const edge=r=>Math.min(r.w/2/Math.abs(dx),r.h/2/Math.abs(dy));
  const t=edge(a),u=1-edge(b);
  if((u-t)*Math.hypot(dx,dy)>205)return '';
  const x=a.x+dx*t,y=a.y+dy*t,X=a.x+dx*u,Y=a.y+dy*u;
  const mx=(x+X)/2,my=(y+Y)/2,horiz=Math.abs(dx)>Math.abs(dy);
  const cx=horiz?mx:x,cy=horiz?y:my,CX=horiz?mx:X,CY=horiz?Y:my;
  for(let i=0;i<=24;i++){
    const f=i/24,g=1-f,at=(s,c,d,e)=>g*g*g*s+3*g*g*f*c+3*g*f*f*d+f*f*f*e;
    const pt={x:at(x,cx,CX,X),y:at(y,cy,CY,Y),w:0,h:0};
    for(const r of boxes)if(r!==a&&r!==b&&touches(pt,r,5))return '';
  }
  return `M${x} ${y} C${cx} ${cy} ${CX} ${CY} ${X} ${Y}`;
}
function textWidth(text){
  let w=0;
  for(const ch of text){
    const c=ch.codePointAt(0);
    w+=(c>=0x2e80&&c<=0x9fff)||(c>=0xf900&&c<=0xfaff)||(c>=0xff00&&c<=0xffef)?16:8.4;
  }
  return w;
}
const pairKey=(x,y)=>JSON.stringify([x,y].sort());
const palette={'关联':'#147e92','标签关联':'#ab6a17','同义':'#208245','近义':'#749934','反义':'#c94343','派生':'#9253ba','搭配':'#dd7822','构词':'#4778ba','归类':'#889aa2','共词':'#268a82'};
function linked(d,x,y){
  const [a,b]=[x,y].sort();
  if(a.startsWith('#'))return !!d.tagLinks?.some(([w,t])=>w===b&&t===a);
  return !!get(d,a)?.related.includes(b);
}
function setLink(d,x,y,want){
  if(linked(d,x,y)===want)return;
  const [a,b]=[x,y].sort();
  if(!a.startsWith('#'))return relate(d,x,y);
  if(b.startsWith('#')||!d.books.includes(a.slice(1)))throw Error('请选择词卡和已有标签');
  if(want){ensure(d,b);(d.tagLinks??=[]).push([b,a]);}
  else d.tagLinks=d.tagLinks.filter(([w,t])=>w!==b||t!==a);
}
function journal(write){
  const past=[],future=[];let busy=false;
  async function run(fn,from,to){
    if(busy||(!fn&&!from.length))return;
    busy=true;
    try{
      let entry;
      await write(d=>{
        const before=JSON.stringify(d);
        if(fn){fn(d);entry={before,after:JSON.stringify(d)};}
        else{
          entry=from.at(-1);const undo=from===past;
          if(before!==(undo?entry.after:entry.before))throw Error('词库已被其他窗口修改，未覆盖新内容');
          for(const k of Object.keys(d))delete d[k];Object.assign(d,JSON.parse(undo?entry.before:entry.after));
        }
      });
      if(fn){if(entry.before===entry.after)return;future.length=0;}else from.pop();
      to.push(entry);if(to.length>25)to.shift();
    }finally{busy=false;}
  }
  return {edit:fn=>run(fn,null,past),undo:()=>run(null,past,future),redo:()=>run(null,future,past)};
}
function gesture(d,x,start,pos,all,threshold){
  if(stop.has(x))return {};
  let hit,overlap=0,cut,stretch=0;
  for(const [k,b] of all){
    if(k===x||(k.startsWith('#')&&x.startsWith('#'))||stop.has(k))continue;
    const gap=r=>Math.hypot(Math.max(0,Math.abs(r.x-b.x)-(r.w+b.w)/2),Math.max(0,Math.abs(r.y-b.y)-(r.h+b.h)/2));
    const area=Math.max(0,Math.min(pos.w,b.w,(pos.w+b.w)/2-Math.abs(pos.x-b.x)))*Math.max(0,Math.min(pos.h,b.h,(pos.h+b.h)/2-Math.abs(pos.y-b.y)));
    const ratio=area/Math.min(pos.w*pos.h,b.w*b.h);
    if(ratio>=.2&&ratio>overlap){hit=k;overlap=ratio;}
    const delta=gap(pos)-gap(start);
    if(linked(d,x,k)&&!d.decor?.[pairKey(x,k)]?.locked&&gap(pos)>=threshold&&delta>=80&&delta>stretch){cut=k;stretch=delta;}
  }
  return hit?{hit}:{cut};
}
function board(host,db,start,onPick,commit,undo,redo){
  let net=network(db),center=start,index=false,page=0,scale=1;
  const physics=new CardPhysics();
  let physicsRun=0;
  const back=[],cache=new Map(),open=new Set(),collapsed=new Set();
  const add=(p,t,text='',cl='')=>{const e=document.createElement(t);e.className=cl;e.textContent=text;p.append(e);return e;};
  const action=(p,s,f)=>{const b=add(p,'button',s);b.onclick=f;return b;};
  host.classList.add('lxboard');
  const bar=add(host,'div','','lxrow lxbar');
  function group(label){
    const wrapper=add(bar,'details','','lxgroup');add(wrapper,'summary',label);
    const panel=add(wrapper,'div','','lxmenu');
    wrapper.ontoggle=()=>{if(!wrapper.open)return;
      for(const other of bar.querySelectorAll('details'))if(other!==wrapper)other.open=false;
      panel.style.left='0px';const a=panel.getBoundingClientRect(),b=host.getBoundingClientRect();
      panel.style.left=Math.min(0,b.right-a.right-3)+'px';
    };
    panel.addEventListener('click',e=>{if(e.target.closest('button'))wrapper.open=false;});
    return panel;
  }
  const dismiss=e=>{for(const menu of bar.querySelectorAll('details[open]'))if(!menu.contains(e.target)||e.key==='Escape')menu.open=false;};
  host.ownerDocument.addEventListener('pointerdown',dismiss,true);host.addEventListener('keydown',dismiss);
  const prev=action(bar,'← 返回',()=>{[center,index,page]=back.pop();open.clear();paint();});
  const browse=group('导航');
  action(browse,'标签索引',()=>go(center.startsWith('#')?center:'#'+(net.cards.get(center)?.tags[0]||db.books[0]),true));
  const picker=add(browse,'select');picker.onchange=()=>{browse.parentElement.open=false;if(picker.value)go(picker.value,false);};
  let atlas=false;
  const more=action(browse,'换一组',()=>{page++;open.clear();paint();});
  const view=group('视图');
  const mode=action(view,'详览图',()=>{atlas=!atlas;page=0;resize();});
  const foldAll=action(view,'折叠词族',()=>{
    const multi=[...net.family.saved.entries()].filter(([,m])=>m.length>1).map(([f])=>f);
    const allFolded=multi.length&&multi.every(f=>collapsed.has(f));
    collapsed.clear();if(!allFolded)for(const f of multi)collapsed.add(f);
    signature='';paint();
  });
  action(view,'缩小 −',()=>{scale=Math.max(.45,scale-.15);resize();});
  action(view,'放大 ＋',()=>{scale=Math.min(2,scale+.15);resize();});
  action(view,'适配窗口',()=>{scale=1;resize();});
  const tip=add(host,'small');
  let pins=new Map(),scope='';
  const editing=group('编辑');action(editing,'撤销',undo);action(editing,'重做',redo);
  host.tabIndex=0;host.onpointerdown=e=>{if(!e.target.closest('button,input,textarea,select,dialog'))host.focus({preventScroll:true});};
  host.onkeydown=e=>{if(!(e.ctrlKey||e.metaKey)||e.target.closest('input,textarea,select,dialog'))return;
    const k=e.key.toLowerCase();if(k!=='z'&&k!=='y')return;e.preventDefault();e.stopPropagation();(k==='y'||e.shiftKey?redo:undo)();};
  const legend=group('连线');legend.classList.add('lxlegend');
  const controls=add(legend,'div','','lxrow'),hidden=new Set();
  function option(name,color,checked,fn){const label=add(controls,'label'),cb=add(label,'input');cb.type='checkbox';cb.checked=checked;
    if(color)add(label,'span','●').style.color=color;add(label,'span',name);cb.onchange=()=>{fn(cb.checked);draw(last);};}
  let all=true,notes=true,linkMode=false;
  option('显示全部可见节点间的线','',true,v=>all=v);option('常驻注释','',true,v=>notes=v);option('连线模式','',false,v=>linkMode=v);
  for(const [k,c] of Object.entries(palette))option(k,c,true,v=>v?hidden.delete(k):hidden.add(k));
  function connect(x,y,want){
    if(linked(db,x,y)===want)return;
    commit(d=>setLink(d,x,y,want));
  }
  const menu=add(host,'dialog','','lxcontext');
  function customize(e,x,y){
    e.preventDefault();e.stopPropagation();menu.replaceChildren();
    const id=y?pairKey(x,y):JSON.stringify([x]),meta=db.decor?.[id]||{};
    const manual=y&&linked(db,x,y),card=!y&&!x.startsWith('#');
    add(menu,'strong',y?`${x} ↔ ${y}`:x);
    const row=add(menu,'label','颜色 '),color=add(row,'input');color.type='color';color.value=meta.color||(y?'#147e92':'#f5f4df');
    let tint=meta.color;color.oninput=()=>tint=color.value;
    action(row,'默认',()=>{tint='';color.value=y?'#147e92':'#f5f4df';});
    function check(label,value){const l=add(menu,'label',label),i=add(l,'input');i.type='checkbox';i.checked=!!value;return i;}
    const marked=check('重点标记 ',card?get(db,x)?.star:meta.marked);
    const locked=manual&&check('锁定，拉远不断开 ',meta.locked);
    const kind=y&&add(menu,'select');
    if(y){for(const name of Object.keys(palette))add(kind,'option',name);kind.value=meta.kind||net.edges.get(x)?.get(y)||'关联';
      if(!tint)color.value=palette[kind.value];kind.onchange=()=>{if(!tint)color.value=palette[kind.value];};}
    if(card){const select=add(menu,'select');add(select,'option','关联标签（不加入单词本）').value='';
      for(const t of db.books)add(select,'option',(linked(db,x,'#'+t)?'解除：':'连接：')+t).value='#'+t;
      select.onchange=()=>{if(select.value){menu.close();connect(x,select.value,!linked(db,x,select.value));}};}
    const note=add(menu,'textarea');note.placeholder='注释，例如：正式文件中两词的用法区别';note.value=meta.note||'';note.rows=3;
    const controls=add(menu,'div','','lxrow');
    action(controls,'保存',()=>{
      const value={color:tint,note:note.value.trim(),marked:marked.checked,locked:!!locked?.checked,kind:kind?.value};
      menu.close();commit(d=>{(d.decor??={})[id]=value;if(card)ensure(d,x).star=value.marked;});
    });
    action(controls,'取消',()=>menu.close());
    if(manual)action(controls,'断开手动线',()=>{menu.close();connect(x,y,false);});
    menu.showModal();const v=menu.ownerDocument.defaultView;
    menu.style.left=Math.max(5,Math.min(e.clientX,v.innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(5,Math.min(e.clientY,v.innerHeight-menu.offsetHeight-8))+'px';
  }
  action(editing,'恢复排布',()=>{const id=scope;commit(d=>{if(d.layouts)delete d.layouts[id];});});
  function commitPhysics(positions,cut,anchor){
    const id=scope;
    commit(d=>{
      const layout=(d.layouts??={})[id]??={};
      for(const [k,p] of positions)layout[k]={x:p.x/width,y:p.y/height};
      if(cut)setLink(d,anchor,cut,false);
    });
  }
  function startPhysics(anchor,cut){
    const run=++physicsRun;let frames=0;
    const tick=()=>{
      if(run!==physicsRun)return;
      physics.step();
      const positions=physics.read();
      for(const [k,box] of cache){const p=positions.get(k);if(p){box.style.left=p.x+'px';box.style.top=p.y+'px';}}
      frames++;
      if(frames%2===0)draw(positions);
      if(!physics.isSettled()&&frames<240)requestAnimationFrame(tick);
      else{last=positions;draw(positions);commitPhysics(positions,cut,anchor);}
    };
    requestAnimationFrame(tick);
  }
  function attach(box,x){
    box.dataset.word=x;
    box.oncontextmenu=e=>customize(e,x);
    let block=false;
    box.addEventListener('click',e=>{if(block){block=false;e.stopImmediatePropagation();}},true);
    box.onpointerdown=e=>{
      block=false;if(e.button!==0||e.target.closest('button')||!last.has(x))return;
      const src=last.get(x),bounds=scene.getBoundingClientRect(),s=bounds.width/width;
      let moved=false,target,pos,choice={},velocity={x:0,y:0},prevPos=src,prevTime=performance.now();const original=tip.textContent;
      box.setPointerCapture(e.pointerId);
      const move=ev=>{
        const dx=(ev.clientX-e.clientX)/s,dy=(ev.clientY-e.clientY)/s;
        if(!moved&&Math.hypot(dx,dy)<4)return;
        if(!moved){for(const a of active)a.finish();box.classList.add('lxdrag');physics.begin(x);}
        moved=block=true;
        pos={...src,x:Math.max(src.w/2+8,Math.min(width-src.w/2-8,src.x+dx)),y:Math.max(src.h/2+8,Math.min(bounds.height/s-src.h/2-8,src.y+dy))};
        const now=performance.now(),dt=Math.max(1,now-prevTime);
        velocity={x:Math.max(-40,Math.min(40,(pos.x-prevPos.x)/dt*16.67)),y:Math.max(-40,Math.min(40,(pos.y-prevPos.y)/dt*16.67))};
        prevPos=pos;prevTime=now;
        physics.moveTo(x,pos.x,pos.y);
        target?.classList.remove('lxtarget');
        choice=(ev.shiftKey||!linkMode)?{}:gesture(db,x,src,pos,last,Math.min(330,Math.max(150,Math.max(width,height)*.4)));
        target=cache.get(choice.hit);target?.classList.add('lxtarget');
        tip.textContent=choice.hit?(linked(db,x,choice.hit)?'已连接：':'松开连接：')+choice.hit:choice.cut?'松开断开：'+choice.cut:linkMode?'拖动排布 · Shift 仅移动':'拖动排布';
        box.style.left=pos.x+'px';box.style.top=pos.y+'px';draw(new Map(last).set(x,pos),choice.cut&&pairKey(x,choice.cut));
      };
      const finish=ev=>{
        box.onpointermove=box.onpointerup=box.onpointercancel=box.onlostpointercapture=null;
        tip.textContent=original;box.classList.remove('lxdrag');target?.classList.remove('lxtarget');
        if(!moved)return;
        if(ev.type!=='pointerup'){signature='';paint();return;}
        if(choice.hit&&!ev.shiftKey){box.style.left=src.x+'px';box.style.top=src.y+'px';draw(last);physics.sync(last,width,height);connect(x,choice.hit,true);return;}
        if([...last].some(([k,r])=>k!==x&&touches(r,pos,5))){
          box.style.left=src.x+'px';box.style.top=src.y+'px';draw(last);physics.sync(last,width,height);tip.textContent='位置被占用，请拖到空白处';return;
        }
        const cut=choice.cut&&!ev.shiftKey?choice.cut:null;
        physics.release(x,velocity.x,velocity.y);
        startPhysics(x,cut);
      };
      box.onpointermove=move;box.onpointerup=box.onpointercancel=box.onlostpointercapture=finish;
    };
  }
  const port=add(host,'div','','lxport'),frame=add(port,'div'),scene=add(frame,'div','','lxscene');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');scene.append(svg);
  let width,height,cols,rows;
  let lastSize='';
  function resize(){lastSize='';paint();}
  let exit;
  function go(x,mode=false){
    if(x===center&&mode===index)return;
    const change=()=>{back.push([center,index,page]);if(back.length>100)back.shift();center=x;index=mode;page=0;open.clear();paint();};
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return change();
    exit?.cancel();exit=scene.animate([{opacity:1},{opacity:0}],{duration:95,fill:'forwards'});
    const pending=exit;exit.onfinish=()=>{if(exit!==pending)return;exit.cancel();exit=null;change();};
  }
  let last=new Map(),active=new Set(),signature='';
  function paint(anchor){
    if(typeof anchor!=='string')anchor=null;
    physicsRun++;
    if(!port.clientWidth||!port.clientHeight)return;
    const s=Math.min(scale,port.clientWidth/185,port.clientHeight/300);
    width=port.clientWidth/s;height=port.clientHeight/s;
    const detail=atlas&&port.clientWidth>=720;
    scope=JSON.stringify([center,index,detail,port.clientWidth<720?'narrow':'wide']);
    pins=new Map(Object.entries(db.layouts?.[scope]||{}));
    mode.disabled=port.clientWidth<720;mode.textContent=detail?'紧凑图':'详览图';
    mode.title=mode.disabled?'画布宽度达到 720 px 可用':'切换卡片密度';
    cols=Math.max(1,Math.min(8,Math.floor(width/(detail?250:215))));
    rows=Math.max(detail?2:3,Math.min(10,Math.floor(height/(detail?224:100))));
    const size=[cols,rows,detail].join(':');if(size!==lastSize){open.clear();lastSize=size;}
    frame.style.width='100%';frame.style.height='100%';scene.style.transform=`scale(${s})`;
    scene.style.width=width+'px';scene.style.height=height+'px';
    const stamp=JSON.stringify([width,height,center,index,page,detail,[...collapsed].sort()]);
    if(!anchor&&stamp===signature)return;signature=stamp;exit?.cancel();exit=null;
    for(const a of active)a.cancel();active.clear();
    const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    function animate(el,keys,duration,delay=0){
      if(!motion)return;
      const a=el.animate(keys,{duration,delay,easing:'ease-in-out',fill:'backwards'});
      active.add(a);a.onfinish=()=>active.delete(a);
    }
    const limit=Math.max(3,Math.min(detail?9:11,Math.floor(width*height/(detail?95000:35500))));
    const {shown,pages,root}=sight(net,center,page,index,limit,collapsed);
    const multi=[...net.family.saved.entries()].filter(([,m])=>m.length>1).map(([f])=>f);
    foldAll.disabled=!multi.length;foldAll.textContent=multi.length&&multi.every(f=>collapsed.has(f))?'展开词族':'折叠词族';
    prev.disabled=!back.length;more.disabled=pages===1;more.textContent=`换一组 ${(page%pages)+1}/${pages}`;
    picker.value=center.startsWith('#')?center:'';
    for(const [x,e] of cache)if(!shown.has(x)){e.remove();cache.delete(x);}
    const badgeHolder=new Map();
    for(const [x] of shown){
      if(x.startsWith('#'))continue;
      const f=net.family.byWord.get(x);
      if(!isCollapsibleFamily(net,f)||badgeHolder.has(f))continue;
      const lead=net.family.leads.get(f);
      badgeHolder.set(f,shown.has(lead)?lead:x);
    }
    const sizes=new Map();
    for(const [x,edge] of shown){
      let box=cache.get(x);const hub=x.startsWith('#'),c=net.cards.get(x);
      if(!box){
        box=add(scene,'article');cache.set(x,box);attach(box,x);
        box.onclick=()=>{if(x!==center||index)go(x);else if(!hub)onPick(x);};
        const top=add(box,'div','','lxtop');
        const meta=db.decor?.[JSON.stringify([x])];
        add(top,'strong',(c?.star||(hub&&meta?.marked)?'★ ':'')+x);
        if(meta?.color){box.style.background=meta.color;box.style.color=parseInt(meta.color.slice(1,3),16)*.3+parseInt(meta.color.slice(3,5),16)*.59+parseInt(meta.color.slice(5),16)*.11<130?'white':'#17312e';}
        box.familyBtn=action(top,'',e=>{
          e.stopPropagation();
          const f=net.family.byWord.get(x);if(!f)return;
          if(collapsed.has(f))collapsed.delete(f);else collapsed.add(f);
          signature='';paint(x);
        });
        box.familyBtn.className='lxbadge';
        box.toggleCard=action(top,'＋',e=>{
          e.stopPropagation();
          if(open.has(x))open.delete(x);else open.add(x);
          paint(x);
        });
        const info=add(box,'section');
        if(hub){
          const members=[...net.edges.get(x).keys()].filter(y=>!y.startsWith('#'));
          add(info,'b',members.length+' 张词卡');add(info,'p',`${net.edges.get(x).size-members.length} 个相邻标签`);
        }else{
          const [meaning,use,example]=c?.detail||examples.get(x)||[];
          add(info,'b',meaning||'待补充释义');if(use)add(info,'p',use);if(example)add(info,'em',example);
          action(info,'查看 / 编辑',e=>{e.stopPropagation();onPick(x);});
        }
        box.familyList=add(info,'div','','lxmembers');
        if(meta?.note)add(info,'p','✎ '+meta.note);
        add(box,'small');
      }
      const f=!hub&&net.family.byWord.get(x),members=f&&net.family.saved.get(f);
      const isCollapsed=!!(f&&isCollapsibleFamily(net,f)&&collapsed.has(f));
      const hasBadge=!!(members&&members.length>1&&(isCollapsed||badgeHolder.get(f)===x));
      if(hasBadge){
        box.familyBtn.hidden=false;
        box.familyBtn.textContent=(isCollapsed?'· ':'▾ ')+members.length;
        box.familyBtn.title=isCollapsed?`点击展开词族（共 ${members.length} 词）：${members.join(' / ')}`:`点击折叠词族为单卡（${members.length} 词）`;
        box.familyBtn.setAttribute('aria-pressed',String(isCollapsed));
      }else box.familyBtn.hidden=true;
      box.familyList.replaceChildren();box.familyList.hidden=!isCollapsed;
      if(isCollapsed){
        add(box.familyList,'span',`词族成员 (${members.length})：`);
        for(const m of members)if(m!==x)action(box.familyList,m,e=>{e.stopPropagation();collapsed.delete(f);go(m);});
      }
      const expanded=detail!==open.has(x);
      box.className=(hub?'hub':x.includes(' ')?'phrase':'word')+(edge?'':' center')+(expanded?'':' folded')+(isCollapsed?' lxfamily':'');
      box.toggleCard.textContent=expanded?'−':'＋';box.title=db.decor?.[JSON.stringify([x])]?.note||x;
      box.toggleCard.setAttribute('aria-expanded',String(expanded));
      box.hidden=false;
      const badgeW=hasBadge?46:0;
      const maxCard=expanded?(detail?300:420):(hasBadge?280:300);
      box.style.width=Math.min(width-20,Math.max(110,Math.min(maxCard,36+badgeW+textWidth(x))))+'px';
      box.style.maxHeight='none';
      box.lastChild.textContent=edge?edge[1]+(edge[0]===root?'':' · '+edge[0]):isCollapsed?`词族中心 · ${members.length} 词`:'当前中心';
      sizes.set(x,{w:box.offsetWidth,h:box.offsetHeight});
    }
    const growing=anchor&&sizes.get(anchor).h>last.get(anchor)?.h;
    const H=Math.max(height,...[...sizes.values()].map(r=>r.h+24));
    scene.style.height=H+'px';frame.style.height=H*s+'px';port.style.overflowY=H>height?'auto':'hidden';
    const saved=new Map([...pins].map(([k,p])=>[k,{x:p.x*width,y:p.y*height}]));
    for(const [k,p] of last)if(shown.has(k))saved.set(k,p);
    if(anchor)for(const [k,p] of last)saved.set(k,p);
    const positions=layout(shown,sizes,width,H,saved,anchor);
    physics.sync(positions,width,H);
    for(const [x,box] of cache){
      const r=positions.get(x),before=last.get(x);box.hidden=!r;
      if(!r){
        if(before&&motion&&growing){
          box.hidden=false;box.style.pointerEvents='none';
          animate(box,[{opacity:1},{opacity:0}],105);
          const fade=[...active].at(-1);fade.onfinish=()=>{if(active.delete(fade))box.hidden=true;};
        }
        continue;
      }
      box.style.pointerEvents='';
      box.style.left=r.x+'px';box.style.top=r.y+'px';
      if(before&&anchor){
        const dx=before.x-r.x,dy=before.y-r.y;
        const end='translate(-50%,-50%)';
        if(x===anchor){
          animate(box,[{transform:`${end} translate(${dx}px,${dy}px) scale(${before.w/r.w},${before.h/r.h})`},{transform:end}],165,growing?145:0);
          if(growing)animate(box.querySelector('section'),[{opacity:0},{opacity:1}],130,220);
        }else if(dx||dy){
          const path={x:(before.x+r.x)/2,y:(before.y+r.y)/2,w:r.w+Math.abs(dx),h:r.h+Math.abs(dy)};
          const safe=[...last,...positions].every(([k,b])=>k===x||k===anchor||!touches(path,b,0));
          if(safe)animate(box,[{transform:`${end} translate(${dx}px,${dy}px)`},{transform:end}],140,growing?0:170);
          else animate(box,[{opacity:0},{opacity:1}],125,growing?0:170);
        }
      }else animate(box,[{opacity:0},{opacity:1}],165,anchor?165:0);
    }
    const foldedInView=[...positions.keys()].filter(x=>!x.startsWith('#')&&collapsed.has(net.family.byWord.get(x))&&isCollapsibleFamily(net,net.family.byWord.get(x))).length;
    tip.textContent=(index?'索引':'漫游')+' / '+root+` · ${positions.size} 张`+(foldedInView?` · 已折叠 ${foldedInView} 个词族`:'');
    draw(positions);
    animate(svg,[{opacity:0},{opacity:1}],140,anchor?300:60);last=positions;
  }
  function draw(positions,cut){
    svg.replaceChildren();
    const links=new Set(),captions=[];let omitted=0;
    const proxies=new Map(),projected=new Map(),bridges=new Map();
    if(!all)for(const [x,a] of positions)for(const [y,b] of positions){
      if(x>=y||x.startsWith('#')||y.startsWith('#'))continue;
      const ce=contractedEdge(net,db,x,y,collapsed);if(!ce)continue;
      const f=net.family.byWord.get(x),g=net.family.byWord.get(y);if(f===g)continue;
      const id=pairKey(f,g),dist=ce.manual?-1:Math.hypot(a.x-b.x,a.y-b.y);
      if(dist>=0&&!nearby(a,b,[...positions.values()]))continue;
      if(!bridges.has(id)||bridges.get(id).dist>dist)bridges.set(id,{dist,pair:pairKey(ce.source,ce.target)});
    }
    if(!all)for(const {word,tag,source} of representatives(net,positions,collapsed)){
      proxies.set(pairKey(word,tag),source);
      if(!projected.has(word))projected.set(word,new Set());projected.get(word).add(tag);
    }
    for(const [x,r] of positions){
      const candidates=[...positions].filter(([y])=>x!==y&&(projected.get(x)?.has(y)||contractedEdge(net,db,x,y,collapsed)));
      const distance=b=>Math.hypot(r.x-b.x,r.y-b.y);
      let auto=false;
      for(const [y,b] of candidates.sort((a,b)=>distance(a[1])-distance(b[1]))){
      const proxy=projected.get(x)?.has(y);
      const ce=proxy?null:contractedEdge(net,db,x,y,collapsed);
      if(!proxy&&!ce)continue;
      const source=proxy?proxies.get(pairKey(x,y)):ce.source,target=proxy?y:ce.target;
      const raw=proxy?'归类':ce.raw;
      if(!all&&!proxy&&raw==='归类')continue;
      const id=pairKey(source,target),meta=db.decor?.[id],kind=meta?.kind||raw;
      if(hidden.has(kind))continue;
      const manual=proxy?false:ce.manual;
      const f=net.family.byWord.get(x),g=net.family.byWord.get(y),cross=f&&g&&f!==g;
      if(!manual&&!all&&cross&&bridges.get(pairKey(f,g))?.pair!==id)continue;
      if(!manual&&!all&&!proxy&&!cross&&auto)continue;
      const d=manual||all||proxy?`M${r.x} ${r.y} C${(r.x+b.x)/2} ${r.y} ${(r.x+b.x)/2} ${b.y} ${b.x} ${b.y}`:nearby(r,b,[...positions.values()]);if(!d)continue;
      if(!manual&&!proxy)auto=true;
      if(links.has(id))continue;links.add(id);
      const line=document.createElementNS(svg.namespaceURI,'path');
      if(manual)line.classList.add('lxwire');line.setAttribute('d',d);
      line.style.stroke=id===cut?'#dd3838':meta?.color||palette[kind]||palette['关联'];
      if(meta?.marked)line.style.strokeWidth='4';
      const hit=document.createElementNS(svg.namespaceURI,'path');hit.setAttribute('d',d);hit.classList.add('lxhit');
      const merged=!proxy&&(source!==x||target!==y)?`词族合并：${source} ↔ ${target}`:'';
      const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=[kind,proxy?`词族代表 ${x}，标签来源 ${source}`:merged,meta?.note].filter(Boolean).join(' · ');hit.append(title);
      hit.oncontextmenu=e=>customize(e,source,target);svg.append(line,hit);
      if(notes&&meta?.note){
        const text=document.createElementNS(svg.namespaceURI,'text');text.textContent=meta.note.length>14?meta.note.slice(0,13)+'…':meta.note;
        text.classList.add('lxcaption');svg.append(text);const length=line.getTotalLength(),w=text.getComputedTextLength()+8;
        let placed=false;for(const t of [.5,.4,.6,.3,.7]){const pt=line.getPointAtLength(length*t),rect={x:pt.x,y:pt.y,w,h:18};
          if(rect.x<w/2||rect.x>width-w/2||[...positions.values(),...captions].some(q=>touches(rect,q,2)))continue;
          text.setAttribute('x',pt.x);text.setAttribute('y',pt.y);captions.push(rect);placed=true;break;}
        if(!placed){text.remove();omitted++;}
      }
      }
    }
    legend.parentElement.querySelector('summary').title=`${all?'全部':'词族近邻'} · ${links.size} 条线${omitted?' · '+omitted+' 条注释悬停查看':''}`;
  }
  port.ondblclick=e=>{if(!e.target.closest('article')){scale=1;resize();}};
  const observer=new ResizeObserver(paint);observer.observe(port);
  function update(d,x){
    signature='';open.clear();db=d;net=network(d);picker.replaceChildren();add(picker,'option','跳到标签').value='';
    for(const t of d.books)add(picker,'option',t).value='#'+t;
    if(x){center=x;index=false;page=0;}
    for(const e of cache.values())e.remove();cache.clear();paint();
  }
  update(db,start);return {update,destroy:()=>{host.ownerDocument.removeEventListener('pointerdown',dismiss,true);observer.disconnect();exit?.cancel();for(const a of active)a.cancel();physicsRun++;physics.destroy();}};
}

function mount(root,store,initial='in accordance with',wide=false,mapScope=false) {
  let w=initial,filter='',zoom=0,db,expanded=new Set(),serial=0;
  const filterMap=data=>mapScope?{...data,cards:data.cards.filter(c=>c.star||(c.tags&&c.tags.length))}:data;
  root.classList.add('lxg');
  if(wide)root.classList.add('lxwide');
  function el(p,t,text='',cl='') {
    const e=document.createElement(t);e.textContent=text;e.className=cl;p.append(e);return e;
  }
  const guard=f=>async()=>{try{await f();}catch(e){msg.textContent=e.message;}};
  function btn(p,s,fn,active=false){const b=el(p,'button',s,active?'on':'');b.type='button';b.onclick=guard(fn);return b;}
  function form(p,h,label,fn,value='') {
    const f=el(p,'form','','lxrow'),i=el(f,'input');i.placeholder=h;i.value=value;i.required=true;
    el(f,'button',label).type='submit';f.onsubmit=e=>{e.preventDefault();guard(()=>fn(i.value))();};return [f,i];
  }
  const msg=el(root,'div','','lxmsg'),canvas=el(root,'div'),body=el(root,'div');
  let map,visible=wide;
  function toggle(value){visible=value;canvas.hidden=!visible;body.hidden=visible;
    if(visible&&!map)map=board(canvas,db,w,x=>{toggle(false);w=x;expanded.clear();render();},fn=>guard(()=>edit(fn))(),guard(history.undo),guard(history.redo));
  }
  function focus(x){w=x;expanded.clear();if(!wide)render();map?.update(db,x);toggle(visible);}
  const history=journal(async fn=>{db=await store.edit(fn);if(mapScope)db=filterMap(db);map?.update(db);if(!wide)render();});
  const edit=history.edit;
  function render(){
    body.replaceChildren();msg.textContent='';
    const word=w,c=get(db,w),detail=c?.detail||examples.get(w)||['','',''];
    const lookup=async s=>{const x=await store.lookup(s);focus(x);store.open(x);};
    const [search,input]=form(body,'输入单词或短语','欧路快查',lookup,'');
    const match=wordIndex(db),listbox=el(search,'div','','lxsuggest');listbox.hidden=true;
    input.autocomplete='off';let selected=-1,results=[];
    function close(){listbox.hidden=true;selected=-1;}
    input.oninput=()=>{
      results=match(input.value);listbox.replaceChildren();selected=-1;listbox.hidden=!results.length;
      results.forEach(([term,gloss])=>{const row=btn(listbox,'',()=>lookup(term));row.onmousedown=e=>e.preventDefault();row.onpointerdown=e=>e.preventDefault();el(row,'strong',term);el(row,'span',gloss);});
    };
    input.onblur=()=>setTimeout(close,150);
    input.onkeydown=e=>{
      if(e.isComposing||listbox.hidden)return;
      if(e.key==='Escape'){close();return;}
      if(e.key==='Enter'&&selected>=0){input.value=results[selected][0];close();return;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();
      selected=(selected+(e.key==='ArrowDown'?1:selected<0?0:-1)+results.length)%results.length;
      [...listbox.children].forEach((row,j)=>row.classList.toggle('on',j===selected));listbox.children[selected].scrollIntoView({block:'nearest'});
    };
    const head=el(body,'div','','lxrow');el(head,'h2',w);
    btn(head,c?.star?'★ 重点':'☆ 收藏',()=>edit(d=>{const a=ensure(d,word);a.star=!a.star;}),c?.star);
    el(body,'p',detail[0]||'尚无卡片释义，快查将在欧路中显示。');
    const recent=el(body,'details');el(recent,'summary','最近查词 · 最多 50 个不同词条');
    const hits=el(recent,'div','','lxrow');
    recent.ontoggle=guard(async()=>{if(!recent.open)return;const items=await store.history();hits.replaceChildren();for(const x of items)btn(hits,x,()=>focus(x));if(!items.length)el(hits,'small','暂无记录');});
    const bar=el(body,'div','','lxrow');
    for(const t of db.books) btn(bar,(c?.tags.includes(t)?'✓ ':'＋ ')+t,()=>edit(d=>tag(d,word,t)),c?.tags.includes(t));
    form(body,'新标签，例如：国际法','新建并归类',t=>edit(d=>{if(d.books.includes(clean(t)))throw Error('标签已存在，请点击标签切换');tag(d,word,t);}));
    const panel=el(body,'details');el(panel,'summary','释义 · 用法 · 例句 / 编辑');
    const fields=['释义','用法','例句'].map((s,i)=>{const f=el(panel,'textarea');f.placeholder=s;f.value=detail[i];return f;});
    btn(panel,'保存词卡',()=>edit(d=>{ensure(d,word).detail=fields.map(f=>f.value);}));
    const nav=el(body,'div','','lxrow');el(nav,'strong','关系图');
    for(const [z,label] of [[0,'缩小'],[1,'标准'],[2,'展开']])btn(nav,label,()=>{zoom=z;expanded.clear();render();},zoom===z);
    const graph=el(body,'div','','lxgraph z'+zoom);
    function card(p,x){
      const a=get(db,x),lines=a?.detail||examples.get(x)||[];
      const box=el(p,'div','','lxcard');
      btn(box,(a?.star?'★ ':'')+x,()=>focus(x));
      const open=(zoom===2)!==expanded.has(x);
      btn(box,open?'−':'+',()=>{if(expanded.has(x))expanded.delete(x);else expanded.add(x);render();});
      if(zoom||open)el(box,'div',lines[0]||'待补充');
      if(open)for(const line of lines.slice(1))if(line)el(box,'p',line);
    }
    card(graph,w);
    const branch=el(graph,'div','','lxbranch');
    for(const [x,r] of nodes(db,w)){const row=el(branch,'div','','lxedge');el(row,'small',r);card(row,x);}
    form(body,'关联另一个词或短语','切换关联',x=>edit(d=>relate(d,word,x)));
    const row=el(body,'div','','lxrow');el(row,'strong','单词本');const select=el(row,'select');
    for(const [id,label] of [['','全部'],['*','★ 重点'],...db.books.map(t=>['#'+t,t])])el(select,'option',label).value=id;
    select.value=filter;select.onchange=()=>{filter=select.value;render();};
    const list=el(body,'div','','lxrow');
    for(const a of db.cards)if(!filter||(filter==='*'?a.star:a.tags.includes(filter.slice(1))))btn(list,a.word,()=>focus(a.word),w===a.word);
    if(!list.children.length)el(list,'small','暂无词卡');
  }
  const refresh=async x=>{const id=++serial;const data=await store.read();if(id===serial){db=filterMap(data);focus(x||w);}};
  refresh.destroy=()=>map?.destroy();return refresh;
}

function preview(root,side){
  const d=empty();
  for(const x of examples.keys()) if(x!=='jurisdiction')tag(d,x,writing);
  tag(d,'jurisdiction','经济');tag(d,'jurisdiction','法律');get(d,'jurisdiction').star=true;
  relate(d,'in accordance with','without prejudice to');
  tag(d,'in accordance with','法律');tag(d,'without prejudice to','法律');
  for(const [w,m] of [['takes note of','注意到'],['calls upon','呼吁'],['expresses concern over','对……表示关切'],['in line with','符合'],['pursuant to','依据'],['with reference to','关于'],['on behalf of','代表'],['in recognition of','鉴于'],['subject to','以……为条件'],['in light of','考虑到'],['reaffirms','重申'],['underscores','强调'],['welcomes','欢迎'],['requests','请求']]){
    tag(d,w,writing);get(d,w).detail=[m,'外交公文措辞',''];
  }
  relate(d,'jurisdiction','in accordance with');
  tag(d,'negotiate','经济');tag(d,'negotiate',writing);relate(d,'jurisdiction','negotiate');
  for(const [w,m] of [['negotiate','v. 谈判；协商'],['negotiation','n. 谈判；磋商'],['negotiator','n. 谈判代表'],['negotiating','adj./v. 谈判中的'],['trade negotiations','贸易谈判'],['peace negotiations','和平谈判'],['negotiation process','谈判进程']]){
    ensure(d,w).detail=[m,'多边外交常用词族',''];
  }
  const history=new Set();
  const store={read:async()=>d,history:async()=>[...history].slice(-50).reverse(),edit:async fn=>{fn(d);return d;},lookup:async s=>{const x=key(s);history.delete(x);history.add(x);document.querySelector('#count').textContent=history.size;return x;},open:()=>{}};
  const main=mount(root,store,'in accordance with',typeof ResizeObserver!=='undefined');
  if(side){const quick=mount(side,{...store,edit:async fn=>{fn(d);await main();return d;}});quick();}
  return main();
}

export { key, tag, ensure, get, empty, nodes, relate, storage, preview, network, sight, layout, nearby, wordIndex, pairKey, linked, setLink, gesture, journal, representatives, familyRep, familyMembers, contractedNeighbors, contractedEdge, mount };
