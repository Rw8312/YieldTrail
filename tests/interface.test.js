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
  click(){ if(!this.disabled) this.onclick?.(); }
  focus(){ this.focused=true; }
}
function setup(confirm=()=>true){
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const document={getElementById:id=>elements[id],createElement:()=>new Element()};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],
    {document,confirm,Option:class{},TextDecoder,Blob,URL,setTimeout});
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
  assert.equal(e.body.children[0].children[3].textContent,'F001');
  assert.equal(e.source.textContent.includes('test.csv'),false);
  e.reveal.checked=true; e.reveal.onchange();
  assert.equal(e.body.children[0].children[3].textContent,'<b>text</b>');
  assert.equal(e.next.disabled,true);
  assert.match(e.page.textContent,/第 2 \/ 2/);
  e.prev.click(); assert.equal(e.prev.disabled,true);
});
test('custom column order, ambiguous names and one-to-one validation',()=>{
  const e=setup();
  e.raw.value='Part,Area,Clock,Verdict,sn,sn\nZ,Left,2026-01-03 10:30,NG,X,Y';
  e.run.click();
  assert.equal(e.mapper.hidden,false); assert.equal(e.panel.hidden,true);
  for(const [i,k] of ['unit','station','time','result'].entries()) e['map-'+k].value=String(i);
  e['map-failure'].value='0'; e.applyMap.click();
  assert.match(e.mappingNote.textContent,/重复/);
  e['map-failure'].value='-1'; e.applyMap.click();
  assert.equal(e.mapper.hidden,true); assert.equal(e.body.children.length,1);
  assert.equal(e.body.children[0].children[0].children[0].textContent,'U001');
  assert.equal(e['map-unit'].children.length,0);
});
test('sensitive labels are hidden on import, reveal is reversible, and clear discards data',()=>{
  const e=setup();
  e.raw.value='sn,station,time,result,failure\nPrivateUnit,PrivateStation,2026-01-03 10:30,NG,PrivateLabel';
  e.run.click();
  const shown=()=>JSON.stringify([e.body,e.pareto,e.station,e.raw,e.source]);
  assert.doesNotMatch(shown(),/Private|2026-01-03/);
  assert.equal(e.export.hidden,true);
  e.reveal.checked=true; e.reveal.onchange();
  assert.match(shown(),/PrivateUnit/);assert.match(shown(),/PrivateLabel/);
  e.reveal.checked=false; e.reveal.onchange(); assert.doesNotMatch(shown(),/Private/);
  e.clear.click(); assert.equal(e.panel.hidden,true); assert.equal(e.body.children.length,0);
});
test('compare excludes overlapping pairs until explicitly included',()=>{
  const e=setup(), header='sn,station,time,result\n';
  e.raw.value=header+'X,L,2026-01-03 10:30,NG\nA,L,2026-01-03 10:30,P';
  e.run.click(); e.pin.click();
  assert.equal(e.compareData.hidden,true);
  e.raw.value=header+'X,L,2026-01-03 10:31,P\nB,L,2026-01-03 10:31,NG';
  e.run.click(); assert.equal(e.compareData.hidden,false);
  assert.equal(e.diff.children[1].children[3].textContent,'-100.00 pp');
  e.overlap.checked=true; e.overlap.onchange();
  assert.equal(e.diff.children[1].children[3].textContent,'0.00 pp');
  e.unpin.click(); assert.equal(e.compare.hidden,true);
});
test('clear invalidates an unfinished file read',async()=>{
  const e=setup();
  e.file.files=[{size:90,arrayBuffer:async()=>new TextEncoder().encode('sn,station,time,result\nX,L,2026-01-03 10:31,P')}];
  const pending=e.file.onchange();
  e.clear.click();await pending;
  assert.equal(e.panel.hidden,true);assert.equal(e.body.children.length,0);
});

test('a synthetic week supports threshold changes, drill-down and clear',()=>{
  const e=setup();
  e.week.click();
  assert.equal(e.trendRows.children.length,7);
  assert.match(e.trendRows.children[3].className,/alert/);
  e.traceTitle.focus=()=>{};
  e.trendRows.children[3].click();
  assert.match(e.page.textContent,/50 组/);
  assert.equal(e.cards.children[0].children[1].textContent,350);
  e.clearFocus.click();
  assert.match(e.page.textContent,/350 组/);
  e.minimum.value='60'; e.minimum.oninput();
  assert.match(e.trendRows.children[3].className,/small/);
  e.goal.value='';e.goal.oninput();
  assert.equal(e.trendCSV.disabled,true);
  e.clear.click(); assert.equal(e.trendRows.children.length,0);
});
test('hourly trend pages have no gaps and mask calendar labels',()=>{
  const e=setup();
  e.raw.value='sn,station,time,result\n'+Array.from({length:63},(_,i)=>
    i+',X,2030-01-0'+(1+Math.floor(i/24))+' '+(i%24)+':00,P').join('\n');
  e.run.click();e.period.value='hour';e.period.onchange();
  const labels=()=>e.trendRows.children.map(b=>b.children[0].textContent);
  assert.deepEqual(labels(),['#61','#62','#63']);
  e.binBack.click();assert.equal(labels()[0],'#31');
  e.binBack.click();assert.equal(labels()[0],'#1');
  e.binNext.click();assert.equal(labels().at(-1),'#60');
  e.reveal.checked=true;e.reveal.onchange();
  assert.equal(labels()[0],'2030-01-02 06:00');
  e.binNext.click(); assert.equal(labels()[0],'2030-01-03 12:00');
});

test('brief preview respects station scope, ignores trace filters and clears stale input',()=>{
  const e=setup();
  e.brief.open=true; e.brief.ontoggle();
  assert.match(e.preview.textContent,/虚构/);
  e.station.value='Optics';e.station.onchange();
  e.filter.selectedIndex=2;e.filter.onchange();
  assert.match(e.preview.textContent,/7 \/ 10/);
  assert.doesNotMatch(e.preview.textContent,/Optics|UT-1|Alignment/);
  e.language.value='en';e.language.onchange();
  assert.match(e.preview.textContent,/First-pass yield/);
  e.minimum.value='-1';e.minimum.oninput();
  assert.equal(e.saveHtml.disabled,true);
  e.clear.click();assert.equal(e.preview.textContent,'');
});
test('preview recomputes overlap, identifies a synthetic baseline and masks revealed imports',()=>{
  const e=setup(); e.pin.click();
  e.raw.value='sn,station,time,result,failure\nUT-101,Optics,2030-05-01 00:00,F,InternalCode\nB,Line,2030-05-01 09:03,P,';
  e.run.click();e.brief.open=true;e.brief.ontoggle();
  e.reveal.checked=true;e.reveal.onchange();
  assert.match(e.preview.textContent,/虚构/);
  assert.match(e.preview.textContent,/两侧剔除/);
  assert.match(e.preview.textContent,/18 \| 1 \| -17/);
  e.overlap.checked=true; e.overlap.onchange();
  assert.match(e.preview.textContent,/19 \| 2 \| -17/);
  assert.doesNotMatch(e.preview.textContent,/UT-101|InternalCode|2030|Optics|Line/);
  e.unpin.click();assert.doesNotMatch(e.preview.textContent,/虚构|两侧|批次对比/);
});
test('fixture drill-down, overlap switch, masking and clear',()=>{
  const e=setup();
  e.fixtureTitle.focus=e.traceTitle.focus=()=>{};
  assert.equal(e.fixturePanel.hidden,true);
  e.night.click();
  const first=()=>e.fixtureRows.children[0].children;
  assert.equal(first()[1].textContent,'Rig-3');
  assert.equal(first()[2].children[0].textContent,'23 / 191');
  first()[2].children[0].click();
  assert.equal(e.body.children.length,23);
  e.overlap.checked=true; e.overlap.onchange();
  assert.equal(first()[2].children[0].textContent,'23 / 192');
  assert.match(e.page.textContent,/768 组/);
  e.reveal.checked=false; e.reveal.onchange();
  assert.doesNotMatch(JSON.stringify(e.fixtureRows),/Rig-|Pressure drift|Seal/);
  e.clear.click();
  assert.equal(e.fixtureRows.children.length,0);
  assert.equal(e.fixtureFault.children.length,0);
});

test('all example switches preserve imported and unsubmitted data on cancel',()=>{
  for(const action of ['demo','week','night']){
    let calls=0;
    const e=setup(()=>{calls++;return false;});
    e.raw.value='draft';
    e[action].click();
    assert.equal(e.raw.value,'draft');
    e.raw.value='sn,station,time,result\nItem,Bench,2030-01-01 10:10,P';
    e.run.click(); e[action].click();
    assert.equal(e.body.children.length,1);
    assert.equal(e.reveal.checked,false);
    assert.equal(calls,2);
  }
});
test('extra attempts use eligible pairs in the comparison and bilingual reports',()=>{
  const e=setup();
  e.fixtureTitle.focus=()=>{};
  e.night.click();
  const values=()=>e.diff.children.at(-1).children.map(c=>c.textContent);
  assert.deepEqual(values(),['额外测试次数',24,50,'+26']);
  e.brief.open=true; e.brief.ontoggle();
  assert.match(e.preview.textContent,/额外测试次数 \| 24 \| 50 \| 26/);
  e.language.value='en'; e.language.onchange();
  assert.match(e.preview.textContent,/Extra attempts \| 24 \| 50 \| 26/);
  e.clear.click();
  const header='sn,station,time,result\n';
  e.raw.value=header+'X,S,2030-01-01 01:00,F\nX,S,2030-01-01 02:00,P';
  e.run.click(); e.pin.click();
  e.raw.value=header+'X,S,2030-01-02 01:00,P';
  e.run.click();
  assert.deepEqual(values(),['额外测试次数',0,0,'0']);
  e.overlap.checked=true; e.overlap.onchange();
  assert.deepEqual(values(),['额外测试次数',1,0,'-1']);
});

const firstUnit=e=>e.body.children[0].children[0].children[0];
test('night shift retains the pressure drift cohort and six overnight pairs across privacy changes',()=>{
  const e=setup();
  e.night.click();
  const fault=e.fixtureFault.value;
  e.fixtureRows.children[0].children[2].children[0].click();
  e.filter.selectedIndex=5; e.filter.onchange();
  assert.equal(e.body.children.length,6);
  assert.equal(firstUnit(e).textContent,'SIM-B0243');
  firstUnit(e).click();
  assert.equal(e.attempts.children.length,2);
  assert.match(JSON.stringify(e.attempts),/23:39:58.*第 131 行.*00:00:58.*第 560 行/);
  e.query.value='SIM-B0243'; e.query.oninput();
  assert.equal(e.body.children.length,1);
  assert.equal(e.timeline.hidden,true);
  e.reveal.checked=false; e.reveal.onchange();
  assert.equal(e.query.value,'');
  assert.equal(e.fixtureFault.value,fault);
  assert.equal(e.body.children.length,6);
  assert.equal(e.filter.selectedIndex,5);
  firstUnit(e).click();
  assert.match(e.timelineNote.textContent,/跨日复测/);
  assert.doesNotMatch(JSON.stringify([e.attempts,e.timelineTitle,e.traceTitle,e.body]),/SIM-|2031|Seal|Rig-|Pressure drift/);
  assert.match(e.traceTitle.textContent,/S001 \/ T003/);
  e.reveal.checked=true; e.reveal.onchange();
  assert.match(e.traceTitle.textContent,/Seal \/ Rig-3/);
  assert.equal(e.attempts.children.length,0);
  assert.equal(e.body.children.length,6);
  e.filter.selectedIndex=0; e.filter.onchange();
  assert.equal(e.body.children.length,23);
});
test('masked fixture changes distinguish retry-only codes and ambiguous assignments',()=>{
  const e=setup();
  e.raw.value=['sn,station,time,result,failure,fixture',
    'X,Desk,2030-01-01 12:12,P,,Later',
    'X,Desk,2030-01-01 12:00,F,Issue,First',
    'Y,Desk,2030-01-01 12:01,P,,Other',
    'Z,Desk,2030-01-01 13:00,F,Problem,Left',
    'Z,Desk,2030-01-01 13:00,F,Problem,Right',
    'Z,Desk,2030-01-01 13:10,P,,Other'].join('\n');
  e.run.click();
  e.filter.selectedIndex=6; e.filter.onchange();
  assert.equal(e.body.children.length,1);
  const opener=firstUnit(e);
  opener.click();
  const text=JSON.stringify(e.attempts);
  assert.match(text,/FAIL.*第 3 行.*T001.*PASS.*第 2 行.*T003/);
  assert.doesNotMatch(text,/Later|Desk|Issue|First|2030/);
  assert.match(e.timelineNote.textContent,/换治具复测/);
  e.timeline.onkeydown({key:'Escape'});
  assert.equal(opener.focused,true);
  assert.equal(opener.ariaExpanded,'false');
  assert.equal(e.timeline.hidden,true);
  e.filter.selectedIndex=0;e.filter.onchange();
  e.body.children[2].children[0].children[0].click();
  assert.match(JSON.stringify(e.attempts),/治具冲突/);
  assert.doesNotMatch(e.timelineNote.textContent,/换治具/);
  e.clear.click();
  assert.equal(e.timelineTitle.textContent,'');
  assert.equal(e.attempts.children.length,0);
});
test('trend heading remasks and keeps drill-down, new import clears the old timeline',()=>{
  const e=setup();
  e.week.click();e.trendRows.children[3].click();
  firstUnit(e).click();
  e.reveal.checked=false;e.reveal.onchange();
  assert.match(e.traceTitle.textContent,/#4$/);
  assert.match(e.page.textContent,/50 组/);
  assert.equal(e.timeline.hidden,true);
  firstUnit(e).click();
  e.raw.value='sn,station,time,result\nNew,S,2031-05-01 09:00,P';
  e.run.click();
  assert.equal(e.clearFocus.hidden,true);
  assert.equal(e.timeline.hidden,true);
  assert.equal(e.attempts.children.length,0);
  assert.equal(e.body.children.length,1);
});
test('overnight filter handles mixed timestamp spellings and multiple calendar days',()=>{
  const e=setup();
  e.raw.value=['sn,station,time,result','X,S,2031/2/1 08:00,F','X,S,2031-02-01 09:00,P',
    'Y,S,2031-02-02 00:01,F','Y,S,2031-02-05 00:01,P'].join('\n');
  e.run.click();e.filter.selectedIndex=5;e.filter.onchange();
  assert.equal(e.body.children.length,1);
  assert.equal(firstUnit(e).textContent,'U002');
  assert.equal(e.cards.children[0].children[1].textContent,2);
});

test('night shift comparison exposes exact counts and matches the public report',()=>{
  const e=setup();
  e.night.click();
  e.brief.open=true; e.language.value='en'; e.language.onchange();
  const cell=(r,c)=>e.diff.children[r].children[c].textContent;
  assert.equal(cell(1,1),'97.78% (794 / 812)');
  assert.equal(cell(1,2),'94.63% (723 / 764)');
  assert.equal(cell(2,3),'-0.16 pp');
  assert.equal(cell(3,2),'5.63% (43 / 764)');
  assert.equal(cell(3,3),'+3.17 pp');
  assert.equal(e.diff.children[3].children[3].className,'loss');
  assert.equal(e.preview.textContent,fs.readFileSync('night-shift-report.md','utf8'));
  e.overlap.checked=true; e.overlap.onchange();
  assert.equal(cell(1,2),'94.66% (727 / 768)');
  assert.match(e.preview.textContent,/94\.66% \(727 \/ 768\).*?-3\.13 pp/);
  assert.match(e.preview.textContent,/Included on both sides/);
});

test('a baseline-only station retains counts and warnings without inventing B rates',()=>{
  const e=setup(),header='sn,station,time,result\n';
  e.raw.value=header+'Alpha,Left,2030-01-01 01:00,P\nbad';
  e.run.click(); e.pin.click();
  e.raw.value=header+'Beta,Right,2030-01-01 01:00,P';
  e.run.click(); e.reveal.checked=true; e.reveal.onchange();
  e.station.value='Left'; e.station.onchange();
  e.brief.open=true; e.brief.ontoggle();
  assert.equal(e.saveHtml.disabled,false);
  assert.equal(e.saveMd.disabled,false);
  assert.equal(e.summary.disabled,true);
  assert.match(e.compareHelp.textContent,/比率差值/);
  assert.match(e.preview.textContent,/基准文件异常数 1/);
  assert.match(e.preview.textContent,/纳入组数 \| 1 \| 0 \| -1/);
  assert.match(e.preview.textContent,/100\.00% \(1 \/ 1\) \| — \| —/);
  assert.doesNotMatch(e.preview.textContent,/Alpha|Beta|Left|Right|2030|0 \/ 0/);
  e.language.value='en'; e.language.onchange();
  assert.match(e.preview.textContent,/No valid pairs in B/);
  e.minimum.value='0'; e.minimum.oninput();
  assert.equal(e.saveMd.disabled,true);
  e.minimum.value='30'; e.minimum.oninput();
  e.station.value='Right'; e.station.onchange();
  assert.match(e.preview.textContent,/Pairs \| 0 \| 1 \| 1/);
  assert.doesNotMatch(e.preview.textContent,/No valid pairs in B/);
});
