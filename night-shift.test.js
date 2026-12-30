'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const yt=require('./src/core.js');
const {nightShift,inspectShift}=require('./night-shift.js');
const fixture=nightShift();
const run=inspectShift(yt);

test('unverified shift data loses two pairs and reports independent quality problems',()=>{
  assert.deepEqual([run.rawRows,run.duplicates,run.excluded,run.rawPairs],[827,7,1,766]);
  assert.deepEqual(run.warnings.map(w=>w.code).sort(),['CONFLICT','ID','RESULT']);
  assert.deepEqual([run.cleanRows,run.cleanPairs],[818,768]);
  assert.equal(yt.analyze(fixture.b).warnings.length,0);
  assert.equal(yt.analyze(fixture.a).warnings.length,0);
});
test('shift counts reconcile under distinct pair and attempt denominators',()=>{
  const {before:a,after:b,delta,overlap}=run.matched;
  assert.equal(overlap,4);
  assert.deepEqual([a.total,a.firstPass,a.finalPass,a.retested,a.attempts-a.total],[812,794,808,20,24]);
  assert.deepEqual([b.total,b.firstPass,b.finalPass,b.retested,b.attempts-b.total],[764,723,759,43,50]);
  assert.deepEqual([b.recovered,b.regressed],[37,1]);
  assert.equal(b.finalPass,b.firstPass+b.recovered-b.regressed);
  assert.deepEqual([delta.fpy,delta.finalYield,delta.retestRate].map(v=>v.toFixed(2)),['-3.15','-0.16','3.17']);
});
test('cross-midnight retests remain in the original cohort despite shuffled rows',()=>{
  assert.equal(run.overnight,6);
  const group=yt.analyze(fixture.b).units.find(u=>u.unit==='SIM-B0243');
  assert.equal(group.first.time,'2031-02-12 23:39:58');
  assert.equal(group.last.time,'2031-02-13 00:00:58');
  assert.deepEqual(group.path.map(a=>a.result),['FAIL','PASS']);
  assert.equal(yt.trends([group])[0].recovered,1);
});
test('fixture risk uses all exposed pairs, not a share of all drift failures',()=>{
  assert.equal(run.drift,29);
  assert.deepEqual(run.byRig.map(x=>[x.drift,x.pairs]),[[2,191],[2,191],[23,191],[2,191]]);
  assert.equal(run.byRig.reduce((s,r)=>s+r.failed,0),41);
  // Check the sidecar mapping against the controlled, unquoted CSV.
  for(const row of fixture.b.trim().split('\n').slice(1)){
    const [id,,,,,rig]=row.split(',');
    if(!id.startsWith('SIM-REF')) assert.equal(fixture.rigs.get(id),rig);
  }
});
