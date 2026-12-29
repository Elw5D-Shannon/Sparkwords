const test=require('node:test'), assert=require('node:assert/strict');
const {empty,key,ensure,tag,nodes,relate,storage,preview}=require('./out/core.cjs');
test('一词两标签，星标独立',()=>{
  const d=empty();tag(d,'Jurisdiction','法律');tag(d,' jurisdiction ','经济');
  const c=ensure(d,'JURISDICTION');assert.equal(d.cards.length,1);
  assert.deepEqual(c.tags,['法律','经济']);assert.equal(c.star,false);
  c.star=true;tag(d,c.word,'法律');assert.deepEqual(c.tags,['经济']);assert.ok(c.star);
});
test('短语只连接实词，反向导航不建卡',()=>{
  const d=empty(),w=key(' In   Accordance With ');
  assert.deepEqual(nodes(d,w),[['accordance','核心词']]);ensure(d,w);
  assert.deepEqual(nodes(d,'accordance'),[[w,'短语']]);assert.deepEqual(nodes(d,'in'),[]);
  assert.equal(d.cards.length,1);assert.throws(()=>relate(d,w,'with'));
});
test('关联双向切换',()=>{
  const d=empty();relate(d,'authority','jurisdiction');assert.equal(nodes(d,'jurisdiction').length,1);
  relate(d,'jurisdiction','authority');assert.deepEqual(nodes(d,'authority'),[]);
});
test('快查只记历史，并发写入与重载',async()=>{
  const m=new Map(),v={getAbstractFileByPath:p=>m.get(p),createFolder:p=>m.set(p,{}),
    create:(path,s)=>{const f={path,s,extension:path.split('.').pop()};m.set(path,f);return f;},
    append:(f,t)=>f.s+=t,read:f=>f.s,process:(f,cb)=>f.s=cb(f.s),getFiles:()=>[...m.values()].filter(f=>f.path)};
  const s=storage(v);await Promise.all(Array.from({length:60},(_,i)=>s.lookup('word'+i)));
  assert.equal(v.getFiles().length,1);assert.equal(v.getFiles()[0].s.trim().split('\n').length,60);
  assert.equal((await s.history()).length,50);assert.equal((await s.history())[0],'word59');
  await s.lookup(' WORD1 ');await s.lookup('word1');
  assert.equal(v.getFiles()[0].s.trim().split('\n').length,60);
  assert.deepEqual((await s.history()).slice(0,2),['word1','word59']);
  await assert.rejects(s.lookup('   '));assert.deepEqual(await s.read(),empty());
  await Promise.all(['经济','法律'].map(t=>s.edit(d=>tag(d,'jurisdiction',t))));
  assert.deepEqual((await storage(v).read()).cards[0].tags,['经济','法律']);
});
test('预览渲染、快查与收藏（模拟 DOM）',async()=>{
  class Elem {
    children=[];classList={add(){}};append(x){this.children.push(x);}replaceChildren(){this.children=[];}
    all(){return [this,...this.children.flatMap(c=>c.all())];}
  }
  const root=new Elem(),counter={};global.document={createElement:()=>new Elem(),querySelector:()=>counter};
  await preview(root);const find=s=>root.all().find(x=>x.textContent===s);
  assert.ok(find('accordance'));const f=root.all().find(x=>x.onsubmit);f.children[0].value='delegation';
  f.onsubmit({preventDefault(){}});await new Promise(r=>setImmediate(r));assert.equal(counter.textContent,1);
  assert.ok(find('delegation'));await find('☆ 收藏').onclick();assert.ok(find('★ 重点'));delete global.document;
});
test('标签索引、漫游视野和分页覆盖',()=>{
  const {network,sight}=require('./out/core.cjs'),d=empty();
  for(let i=0;i<100;i++)tag(d,'word'+i,'法律');tag(d,'word0','经济');
  const net=network(d),all=new Set();
  assert.deepEqual([...sight(net,'#经济',0,true).shown.keys()],['#经济','#法律']);
  for(let i=0;i<17;i++){
    const {shown}=sight(net,'#法律',i);assert.ok(shown.size<=7);
    for(const x of shown.keys())all.add(x);
  }
  assert.equal(all.size,102);assert.ok(!sight(net,'word99').shown.has('word98'));
});
test('原位放大、邻卡避让和收回复原',()=>{
  const {layout}=require('./out/core.cjs');
  const items=new Map(Array.from({length:10},(_,i)=>['w'+i,i?['w0','关联']:null]));
  const sizes=new Map([...items.keys()].map(x=>[x,{w:165,h:36}]));
  const before=layout(items,sizes,940,620);assert.equal(before.size,10);
  sizes.set('w0',{w:345,h:260});const after=layout(items,sizes,940,620,before,'w0');
  assert.deepEqual(after.get('w0'),{x:470,y:310,w:345,h:260});
  for(const a of after.values())for(const b of after.values())if(a!==b)assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2);
  sizes.set('w0',{w:165,h:36});assert.deepEqual(layout(items,sizes,940,620),before);
});
test('禁止远线与穿卡连线',()=>{
  const {nearby}=require('./out/core.cjs'),a={x:0,y:0,w:100,h:40},b={...a,x:240};
  assert.ok(nearby(a,b,[]));assert.equal(nearby(a,b,[{...a,x:120}]),'');assert.equal(nearby(a,{...b,x:600},[]),'');
});
test('索引按前缀匹配并以词卡释义覆盖内置项',()=>{
  const {wordIndex}=require('./out/core.cjs'),db=empty();ensure(db,'ast').detail=['我的缩写','',''];
  const search=wordIndex(db);assert.equal(search(' AST ').length,5);assert.deepEqual(search('ast')[0],['ast','我的缩写']);
  assert.equal(search('in   acc')[0][0],'in accordance with');assert.deepEqual(search(''),[]);
});
test('碰撞重复不切断，拉远只切手动线且尊重锁定',()=>{
  const {gesture,setLink,linked,pairKey}=require('./out/core.cjs'),d=empty();
  const a={x:200,y:100,w:100,h:40},b={...a,x:55},far={...a,x:580};
  const cards=new Map([['accordance',a],['authority',b]]);
  const move=p=>gesture(d,'accordance',a,p,cards,250);
  assert.equal(move(b).hit,'authority');assert.ok(!move(far).cut);
  for(let i=0;i<2;i++)setLink(d,'authority','accordance',true);
  assert.ok(linked(d,'accordance','authority'));assert.equal(move(far).cut,'authority');
  d.decor={[pairKey('authority','accordance')]:{locked:true}};assert.ok(!move(far).cut);
  setLink(d,'authority','accordance',false);assert.ok(!linked(d,'authority','accordance'));
});
test('手动标签连线独立于分类，双向碰撞且断开后恢复归类',()=>{
  const {gesture,setLink,linked,network}=require('./out/core.cjs'),d=empty();tag(d,'authority','法律');
  const a={x:80,y:50,w:90,h:30},b={...a,x:300};
  assert.equal(gesture(d,'#法律',a,b,new Map([['court',b]]),200).hit,'court');
  setLink(d,'court','#法律',true);assert.ok(linked(d,'#法律','court'));assert.deepEqual(ensure(d,'court').tags,[]);
  assert.equal(network(d).edges.get('court').get('#法律'),'标签关联');
  tag(d,'court','法律');setLink(d,'#法律','court',false);assert.equal(network(d).edges.get('court').get('#法律'),'归类');
});
test('多级撤销重做、位置读回与外部修改保护',async()=>{
  const {journal}=require('./out/core.cjs'),d=empty(),j=journal(async fn=>fn(d));
  await j.edit(s=>s.layouts={wide:{court:{x:.3,y:.4}}});await j.edit(s=>tag(s,'court','法律'));
  await j.undo();await j.undo();assert.deepEqual(d,empty());await j.redo();await j.redo();
  assert.equal(d.layouts.wide.court.x,.3);assert.equal(d.cards.length,1);d.books.push('外部修改');await assert.rejects(j.undo());
});
test('词族就近换线但不传播标签，人工线优先',()=>{
  const {network,representatives,setLink}=require('./out/core.cjs'),d=empty();
  tag(d,'negotiate','经济');ensure(d,'negotiation');ensure(d,'trade negotiations');
  const p=new Map([['#经济',{x:0,y:0}],['negotiate',{x:50,y:0}],['negotiation',{x:80,y:0}],['trade negotiations',{x:10,y:0}]]);
  const net=network(d);assert.deepEqual(representatives(net,p).map(r=>r.word),['trade negotiations']);
  p.get('negotiation').x=5;assert.deepEqual(representatives(net,p).map(r=>r.word),['negotiation']);
  assert.deepEqual(ensure(d,'negotiation').tags,[]);setLink(d,'negotiate','#经济',true);
  assert.equal(representatives(network(d),p).length,0);
});
test('词族折叠为单张代表卡并聚合外部关联与标签，展开还原',()=>{
  const {network,sight,relate,familyRep,contractedEdge}=require('./out/core.cjs'),d=empty();
  tag(d,'negotiate','经济');
  for(const w of ['negotiation','negotiator','negotiating','trade negotiations','peace negotiations','negotiation process'])ensure(d,w);
  relate(d,'trade negotiations','jurisdiction');
  const net=network(d),collapsed=new Set(['negotiate']);
  assert.equal(net.family.saved.get('negotiate').length,7);
  const view=sight(net,'jurisdiction',0,false,7,collapsed);
  assert.equal(view.shown.size,5);
  assert.ok(view.shown.has('negotiate'));
  assert.ok(!view.shown.has('trade negotiations'));
  assert.ok(!view.shown.has('negotiation'));
  assert.ok(view.shown.has('#经济'));
  const ce=contractedEdge(net,d,'jurisdiction','negotiate',collapsed);
  assert.equal(ce.source,'jurisdiction');assert.equal(ce.target,'trade negotiations');assert.ok(ce.manual);
  assert.equal(familyRep(net,'trade negotiations',collapsed,'trade negotiations'),'trade negotiations');
  const expanded=sight(net,'negotiate',0,false,10,new Set());
  assert.ok(expanded.shown.has('negotiation'));assert.ok(expanded.shown.has('negotiator'));
});
