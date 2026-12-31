// Test ekonomiky, migrace a skutečného enginu v Node, nezávisle na prohlížeči.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const path=require('node:path')
let now=0,tick
const listeners={},els={},audios=[]
const noop=()=>{}
const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(target,k)=>target[k]||noop})
function element(tag){
  return {tag,children:[],textContent:'',open:false,hidden:false,disabled:false,
    append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
    getContext:()=>ctx,addEventListener(k,f){this[k]=f},
    showModal(){this.open=true},close(){this.open=false;this.closeHandler?.();this['closeEvent']?.()},
    classList:{toggle:noop},setAttribute:noop,dataset:{}}
}
const document={
  body:element('body'),visibilityState:'visible',hidden:false,
  createElement:tag=>{const el=element(tag);if(tag==='dialog')el.addEventListener=(k,f)=>el[k+'Event']=f;return el},
  querySelector:s=>els[s]??(els[s]=element(s)),querySelectorAll:()=>[],addEventListener:noop
}
const sandbox={document,console,assert,performance:{now:()=>now},structuredClone,Audio:class{
  constructor(src){this.src=src;audios.push(this)}
  paused=true;play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}
},requestAnimationFrame:fn=>{tick=fn},cancelAnimationFrame:()=>{tick=null},
addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn)}
sandbox.audios=audios
sandbox.window=sandbox
vm.createContext(sandbox)
const studio=path.join(__dirname,'..','studio')
for(const file of ['art.js','model.js','audio-assets.js','audio-assets-2.js','audio-assets-3.js','audio.js','game.js'])vm.runInContext(fs.readFileSync(path.join(studio,file),'utf8'),sandbox,{filename:file})
sandbox.run=(ms,key)=>{
  function send(k){for(const f of listeners[k]||[])f({key,code:key,preventDefault:noop})}
  if(key)send('keydown')
  for(let i=0;i<ms&&tick;i+=50){const fn=tick;tick=null;now+=50;fn(now)}
  if(key)send('keyup')
}
sandbox.shop=()=>document.body.children[0]
sandbox.score=()=>document.querySelector('#score').textContent
sandbox.clickShop=()=>document.querySelector('#shop').onclick()
sandbox.buttons=()=>shopButtons(document.body.children[0])
function shopButtons(el){return el.children.flatMap(c=>[...(c.tag==='button'?[c]:[]),...shopButtons(c)])}
vm.runInContext(`
const d=fresh();d.mode='top';d.maps=[Array(112).fill('.'),Array(112).fill('.')];
d.lives=2;d.maxLives=3;d.rules.F='next';
const treasure=art.treasures[7],reward={points:100,coins:100,lives:5};
d.treasures[treasure]=reward;
d.maps[0][15]='S';d.maps[0][16]=treasure;d.maps[0][21]='F';
d.maps[1][15]='S';d.maps[1][21]='F';
d.audio.levels=[null,'space'];d.shop={enabled:true,items:[{kind:'life',price:5},{kind:'skin',price:75,image:art.shopHeroes[0]},{kind:'tint',price:80,tint:12}]};
assert.equal(project(d).version,5);assert.equal(project(d).audio.levels[1],'space');
const old=project({...d,version:4});
assert.equal(old.audio.track,'off');assert.equal(old.maxLives,99);assert.equal(old.shop.enabled,false);assert.equal(Object.keys(old.treasures).length,0);
for(const patch of [{maxLives:1},{audio:{...d.audio,track:'invalid'}},{audio:{...d.audio,levels:['invalid']}},{shop:{enabled:true,items:[{kind:'life',price:0}]}},{treasures:{[treasure]:{...reward,coins:-1}}}])assert.throws(()=>project({...d,...patch}));
const exported=project(publication(d));assert.equal(exported.treasures[treasure].coins,100);assert.equal(exported.shop.items[1].image,d.shop.items[1].image);
const engineTest=engine(),original=JSON.stringify(d);
engineTest.start(d);assert.ok(audios.some(a=>a.loop&&a.src===AUDIO_ASSETS.arcade&&!a.paused));clickShop();
assert.equal(buttons().filter(b=>b.disabled).length,3);
shop().close();run(300,'ArrowRight');
assert.ok(score().includes('♥ 3/3')&&score().includes('Body 100')&&score().includes('🪙 100'),score());
clickShop();
assert.ok(buttons().some(b=>b.disabled&&b.textContent.includes('Plný')));
buttons().find(b=>b.textContent.includes('75 🪙')).onclick();
assert.ok(buttons().some(b=>b.textContent==='Nasadit'));
assert.ok(buttons().some(b=>b.disabled&&b.textContent.includes('80 🪙')));
shop().close();run(50);
assert.ok(score().includes('🪙 25'),score());
run(950,'ArrowRight');
assert.ok(score().includes('Úroveň 2')&&score().includes('🪙 25'),score());
assert.ok(audios.some(a=>a.loop&&a.src===AUDIO_ASSETS.space&&!a.paused));assert.ok(audios.filter(a=>a.src===AUDIO_ASSETS.arcade).every(a=>a.paused));
clickShop();assert.ok(buttons().some(b=>b.textContent==='Nasadit'));
shop().close();engineTest.start(d);clickShop();
assert.ok(!buttons().some(b=>b.textContent==='Nasadit'));
assert.ok(score().includes('🪙 0')&&score().includes('♥ 2/3'),score());
assert.equal(JSON.stringify(d),original);engineTest.stop();
const upgrades=structuredClone(d);
upgrades.shop.items=[{kind:'speed',name:'Turbo ponožky',price:25},{kind:'jump',price:30},{kind:'shield',price:20}];
engineTest.start(upgrades);run(300,'ArrowRight');clickShop();
buttons().find(b=>b.textContent.includes('25 🪙')).onclick();
assert.ok(buttons().some(b=>b.textContent==='Zakoupeno'&&b.disabled));
assert.ok(!buttons().some(b=>b.textContent.includes('30 🪙')));
buttons().find(b=>b.textContent.includes('20 🪙')).onclick();
assert.ok(buttons().some(b=>b.textContent==='Koupit · 20 🪙'&&!b.disabled));
shop().close();run(50);assert.ok(score().includes('🪙 55'));
assert.equal(document.querySelector('#shield-use').textContent,'🛡 1×');
run(6000);assert.equal(document.querySelector('#shield-use').textContent,'🛡 1×');
document.querySelector('#shield-use').onclick();assert.equal(document.querySelector('#shield-use').textContent,'🛡 5 s');

run(950,'ArrowRight');assert.ok(score().includes('Úroveň 2'));
clickShop();assert.ok(buttons().some(b=>b.textContent==='Zakoupeno'&&b.disabled));
shop().close();engineTest.stop();
// Rozšířený obchod: balíček životů, zásoba štítů a ochrana po ruční aktivaci.
const pack=structuredClone(d);
pack.maxLives=10;pack.lives=2;pack.rules.H='lose';pack.rules.F='none';
pack.maps=[Array(112).fill('.')];pack.maps[0][15]='S';pack.maps[0][16]=treasure;pack.maps[0][19]='H';
pack.treasures[treasure]={points:5,coins:100,lives:0};
pack.audio.levels=[];
pack.shop.items=[{kind:'life',amount:3,price:13},{kind:'shield',seconds:10,price:15},{kind:'skin',image:d.shop.items[1].image,price:20},{kind:'skin',image:d.shop.items[1].image,price:25}];
const checked=project(publication(pack));
assert.equal(checked.shop.items[0].amount,3);assert.equal(checked.shop.items[1].seconds,10);
assert.throws(()=>project({...pack,shop:{enabled:true,items:[{kind:'shield',seconds:99,price:5}]}}));
assert.equal(defaultShop().items.length,12);
assert.equal(new Set(defaultShop().items.filter(o=>o.kind==='skin').map(o=>o.image)).size,4);
engineTest.start(checked);run(300,'ArrowRight');clickShop();
assert.ok(!buttons().some(b=>b.textContent.includes('25 🪙')));
buttons().find(b=>b.textContent==='Koupit · 13 🪙').onclick();
buttons().find(b=>b.textContent==='Koupit · 15 🪙').onclick();
shop().close();run(50);assert.ok(score().includes('♥ 5/10')&&score().includes('🪙 72'),score());
run(6000);assert.equal(document.querySelector('#shield-use').textContent,'🛡 1×');
run(50,'KeyB');
assert.equal(document.querySelector('#shield-use').textContent,'🛡 10 s');
run(850,'ArrowRight');assert.ok(score().includes('♥ 5/10'),score());
run(11000);assert.ok(document.querySelector('#shield-use').hidden);
run(950,'ArrowRight');assert.ok(!score().includes('♥ 5/10'),score());
engineTest.stop();
console.log('Ekonomika, limity, nákupy, přechod úrovně, migrace a export dat prošly.');
`,sandbox)
