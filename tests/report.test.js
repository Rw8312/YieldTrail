'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {analyze,compare}=require('../src/core.js');
const {build,html,markdown,weekDemo}=require('../src/report.js');
const header='sn,station,time,result,failure\n';
const raw=header+'PrivateA,PrivateB,2030-07-17 07:00,F,</script><img src=x>\nPrivateC,PrivateB,2030-07-17 08:10,P,\n';
const units=analyze(raw).units;

test('static HTML and Markdown exclude input labels even for comparisons',()=>{
  for(const english of [true,false]){
    const model=build(units,{comparison:compare(units,units),english});
    for(const out of [html(model),markdown(model)]){
      assert.doesNotMatch(out,/Private|2030|08:10|<script|<img|https?:|<form|<iframe|<a /i);
      assert.match(out,/50.0%/);
      assert.match(out,/—/);
    }
    assert.match(html(model),/default-src 'none'/);
    assert.match(html(model),/@media print/);
  }
});
test('cohort totals cover the whole sample even if the report shows the last eight',()=>{
  const data=header+Array.from({length:12},(_,i)=>i+',Bench,2030-01-01 '+i+':00,F,X').join('\n');
  const section=build(analyze(data).units,{period:'hour',min:1,english:true}).sections[0];
  assert.equal(section.rows.length,8);
  assert.equal(section.rows[0][0],'#5');
  assert.match(section.note,/Review 12/);
});
test('synthetic week has known results and an explicit demonstration notice',()=>{
  const m=build(analyze(weekDemo()).units,{synthetic:true,english:true});
  assert.equal(m.values[0][1],350);
  assert.equal(m.values[1][1],'88.6%');
  assert.match(m.notes[0],/synthetic/);
  assert.equal(m.sections[0].rows[3][4],'Review');
});
test('CLI exports warn on incomplete data and never send source rows to stdout',()=>{
  for(const format of ['--html','--markdown']){
    const p=spawnSync(process.execPath,['cli.js','-',format],{input:raw+'Broken\n',encoding:'utf8'});
    assert.equal(p.status,2);
    assert.match(p.stdout,/Partial data/);
    assert.doesNotMatch(p.stdout,/Broken|Private|<img|2030/);
  }
});
test('zero eligible pairs show undefined rates and never invent passing outcomes',()=>{
  const text=markdown(build([],{english:true,warnings:1}));
  assert.match(text,/First-pass yield \| —/);
  assert.doesNotMatch(text,/NaN|Infinity|100%/);
});
test('public Markdown walkthrough matches the shipped generator',()=>{
  const expected=markdown(build(analyze(weekDemo()).units,{synthetic:true,english:true}));
  assert.equal(require('node:fs').readFileSync('example-report.md','utf8'),expected);
});

test('fully shared samples keep all B cards but no comparison rates until included',()=>{
  for(const english of [true,false]){
    const model=build(units,{comparison:compare(units,units),english});
    assert.equal(model.values[1][2],'1 / 2');
    for(const row of model.sections[0].rows.slice(1,4)) assert.deepEqual(row.slice(1),['—','—','—']);
    for(const out of [html(model),markdown(model)]){
      assert.match(out,english?/No rate difference/:/比率差值/);
      assert.doesNotMatch(out,/0 \/ 0|NaN|Infinity|Private/);
    }
    const included=build(units,{comparison:compare(units,units,true),english});
    assert.deepEqual(included.sections[0].rows[1].slice(1),['50.00% (1 / 2)','50.00% (1 / 2)','0.00 pp']);
    assert.doesNotMatch(html(included),/No rate difference|比率差值不可用/);
  }
});
test('rounding a small change to zero never suggests a direction',()=>{
  const comparison=compare(units,units,true);
  comparison.delta.fpy=-.001;
  comparison.delta.finalYield=.001;
  const out=markdown(build(units,{comparison}));
  assert.doesNotMatch(out,/[+-]0\.00 pp/);
  assert.equal(out.match(/0\.00 pp/g).length,3);
});
