'use strict';
// Execute the built artifact with an in-memory DOM double. No runtime dependencies.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('YieldTrail.html','utf8');
class Element {
  constructor(){ this.children=[]; this.selectedIndex=0; this.value=''; this.style={}; }
  append(...nodes){ this.children.push(...nodes); }
  add(option){ this.append(option); }
  replaceChildren(...nodes){ this.children=nodes; this.value=''; }
  click(){ this.onclick?.(); }
}
function setup(){
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const document={getElementById:id=>elements[id],createElement:()=>new Element()};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],
    {document,Option:class{},TextDecoder,Blob,URL,setTimeout});
  return elements;
}
test('standalone app loads demo and filters without changing yield',()=>{
  const e=setup();
  assert.equal(e.body.children.length,19);
  e.station.value='Optics'; e.station.onchange();
  assert.equal(e.cards.children[1].children[1].textContent,'70.0%');
  e.filter.selectedIndex=2; e.filter.onchange();
  assert.equal(e.body.children.length,2);
  e.query.value='UT-102'; e.query.oninput();
  assert.equal(e.body.children.length,1);
  assert.equal(e.cards.children[1].children[1].textContent,'70.0%');
});
test('spreadsheet paste, conflict warning, invalid data and recovery',()=>{
  const e=setup();
  e.raw.value='机器号\t工站\t时间\t结果\n01\tX\t2026-01-01 08:00\t通过';
  e.run.click();
  assert.equal(e.body.children.length,1);
  e.raw.value='sn,station,time,result\n01,X,2026-01-01 08:00,F\n01,X,2026-01-01 08:00,P';
  e.run.click(); assert.equal(e.warn.hidden,false); assert.equal(e.export.disabled,true);
  e.raw.value='bad'; e.run.click();
  assert.equal(e.err.hidden,false); assert.equal(e.panel.hidden,true);
  e.demo.click(); assert.equal(e.panel.hidden,false); assert.equal(e.warn.hidden,true);
});
test('file reader, pagination and literal rendering of untrusted text',async()=>{
  const e=setup();
  const data='sn,station,time,result,failure\n'+Array.from({length:31},(_,i)=>
    i+',X,2026-01-01 09:00,F,<b>text</b>').join('\n');
  e.file.files=[{name:'test.csv',size:data.length,arrayBuffer:async()=>new TextEncoder().encode(data)}];
  await e.file.onchange();
  assert.equal(e.body.children.length,30);
  e.next.click(); assert.equal(e.body.children.length,1);
  assert.equal(e.body.children[0].children[3].textContent,'<b>text</b>');
  e.prev.click(); assert.equal(e.prev.disabled,true);
});
