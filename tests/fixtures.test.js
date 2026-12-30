'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const yt=require('../src/core.js');
const {nightShift}=require('../night-shift.js');
const header='sn,station,time,result,failure,fixture\n';
const csv=header+
  'X,Alpha,2030-01-02 00:10,P,,Private2\n'+
  'X,Alpha,2030-01-01 23:59,F,Drift,Private1\n'+
  'Y,Alpha,2030-01-01 23:58,P,,Private1\n'+
  'Z,Alpha,2030-01-01 23:58,F,Other,Private1\n'+
  'X,Beta,2030-01-01 23:58,P,,Private1\n';
test('station boundaries and first fixture survive overnight reassignment',()=>{
  const {units}=yt.analyze(csv);
  const rows=yt.fixtureSummary(units,{failure:'Drift'});
  assert.equal(rows.length,2);
  const a=rows.find(r=>r.station==='Alpha');
  assert.equal(a.fixture,'Private1');
  assert.equal(a.moved,1);
  assert.equal(a.total,3);
  assert.equal(a.rate,1/3);
  assert.deepEqual(a.hits.map(u=>u.unit),['X']);
  assert.equal(rows.find(r=>r.station==='Beta').rate,0);
  assert.ok(a.low<a.rate && a.rate<a.high);
});
test('missing and ambiguous fixture names do not remove valid attempts',()=>{
  const r=yt.analyze(header+'X,A,2030-01-01 00:00,P,,Rig1\nX,A,2030-01-01 00:00,P,,Rig2\nY,A,2030-01-01 00:01,F,,');
  const [row]=yt.fixtureSummary(r.units);
  assert.equal(row.fixtureCode,'UNKNOWN');
  assert.deepEqual([r.duplicates,r.excluded,row.conflicts,row.total,row.hits.length],[1,0,1,2,1]);
  assert.equal(yt.fixtureSummary(r.units,{failure:''})[0].faultCode,'UNLABELED');
});
test('optional fixture mapping supports Chinese, duplicate headers and old files',()=>{
  assert.equal(yt.analyze('机器号,时间,治具号,工站,结果\nA,2030-03-01 09:00,Q,Z,通过').units[0].first.fixture,'Q');
  const data='sn,station,time,result,jig,fixture\nX,A,2030-01-01 09:00,F,R1,R2';
  assert.throws(()=>yt.analyze(data),/AMBIGUOUS fixture/);
  const map={unit:0,station:1,time:2,result:3};
  assert.equal(yt.analyze(data,map).hasFixture,false);
  assert.equal(yt.analyze(data,{...map,fixture:5}).units[0].first.fixture,'R2');
});
test('night shift comparison and full-batch denominators remain distinct',()=>{
  const data=nightShift(), a=yt.analyze(data.a).units,b=yt.analyze(data.b).units;
  const failure='Pressure drift';
  const rows=yt.fixtureSummary(b,{exclude:yt.snapshot(a),failure});
  const top=rows[0];
  assert.deepEqual([top.fixture,top.hits.length,top.total],['Rig-3',23,191]);
  assert.equal(rows.reduce((n,r)=>n+r.total,0),yt.compare(a,b).after.total);
  assert.equal(yt.fixtureSummary(b,{failure})[0].total,192);
  assert.deepEqual(yt.fixtureSummary(b,{exclude:b}),[]);
});
test('fixture CSV always codes labels and CLI refuses missing fixture columns',()=>{
  const rows=yt.fixtureSummary(yt.analyze(csv).units,{failure:'Drift'});
  assert.doesNotMatch(yt.fixtureCSV(rows),/Drift|Alpha|Beta|Private|2030/);
  const run=input=>spawnSync(process.execPath,['cli.js','-','--fixtures'],{input,encoding:'utf8'});
  const out=run(csv);
  assert.equal(out.status,0);
  assert.doesNotMatch(out.stdout,/Private|Alpha|Drift/);
  assert.equal(run('sn,station,time,result\nX,B,2030-01-01 10:00,P').status,1);
});
