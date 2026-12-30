'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {analyze,summarize,toCSV,timeKey}=require('../src/core.js');
const head='sn,station,time,result,failure\n';
const row=(result='FAIL',t='09:00',unit='001',code='X',station='A')=>
  [unit,station,'2026-01-01 '+t,result,code].join(',')+'\n';
const example=fs.readFileSync('examples/demo.csv','utf8');
test('demo totals are station-unit pairs',()=>{
  const r=analyze(example), s=summarize(r.units);
  assert.deepEqual([r.rows,s.total,s.firstPass,s.finalPass,s.recovered,s.regressed,s.retested],[24,19,14,16,3,1,5]);
  assert.equal(s.fpy,14/19);
  assert.equal(s.finalYield,16/19);
  assert.equal(s.retestRate,5/19);
  assert.equal(summarize(r.units.filter(u=>u.station==='Optics')).fpy,0.7);
});
test('order is chronological, not row order',()=>{
  const r=analyze(head+row('PASS','10:00')+row('FAIL','8:00')+row('FAIL','9:00'));
  assert.equal(r.units[0].first.time,'2026-01-01 8:00');
  assert.deepEqual(summarize(r.units).pareto,[['X',1]]);
  assert.equal(summarize(r.units).recovered,1);
});
test('same unit at multiple stations',()=>{
  assert.equal(analyze(head+row()+row('PASS','09:00','001','','B')).units.length,2);
});
test('identifiers remain strings',()=>{
  const u=analyze(head+row()+row('PASS','09:00','1')).units;
  assert.deepEqual(u.map(g=>g.unit),['001','1']);
});
test('equivalent outcomes and timestamp formats deduplicate',()=>{
  const r=analyze(head+row()+row('NG','09:00:00.000'));
  assert.equal(r.duplicates,1); assert.equal(summarize(r.units).retested,0);
});
test('contradictions exclude entire history only in affected group',()=>{
  const r=analyze(head+row()+row('PASS')+row('PASS','10:00')+row('PASS','09:00','002'));
  assert.equal(r.excluded,1); assert.equal(r.units.length,1);
  assert.deepEqual(r.warnings,[{line:3,code:'CONFLICT',other:2}]);
});
test('same-time different failure names conflict',()=>{
  assert.equal(analyze(head+row()+row('FAIL','09:00','001','Z')).excluded,1);
});
test('Chinese spreadsheet paste and UTF-8 BOM',()=>{
  const r=analyze('\uFEFF站别\t机器号\t结果\t测试时间\r\n麦克风\t006\t通过\t2024/2/29 1:00\r\n');
  assert.equal(summarize(r.units).fpy,1);
});
test('multiline quotes, doubled quotes, separators, physical line numbers',()=>{
  const r=analyze(head+row('FAIL','09:00','001','"a,b\n""x"""')+'bad');
  assert.equal(r.units[0].first.failure,'a,b\n"x"');
  assert.equal(r.warnings[0].line,4);
  assert.match(toCSV(r.units),/"a,b\n""x"""/);
});
test('semicolon and case insensitive aliases',()=>{
  const r=analyze('Serial Number;TEST_STATION;timestamp;Status\n01;X;2026-01-02T10:03:01.2;ok');
  assert.equal(r.units[0].first.result,'PASS');
});
test('invalid dates and time zones are not silently normalized',()=>{
  for(const t of ['2026-02-29 00:00','2026-01-01 24:00','2026-01-01T10:00Z','2026/4/31 15:15','abc'])
    assert.equal(timeKey(t),null);
  assert.equal(timeKey('2024-02-29 10:00:00.1'),timeKey('2024/02/29 10:00:00.100'));
});
test('invalid fields reported, zero denominator is null',()=>{
  const r=analyze(head+row('ABORT')+row('F','25:00')+row('P','09:00','')+'bad');
  assert.deepEqual(r.warnings.map(w=>w.code),['RESULT','TIME','ID','WIDTH']);
  assert.equal(summarize(r.units).fpy,null);
});
test('structural errors stop parsing',()=>{
  for(const [s,code] of [['','EMPTY'],[head,'EMPTY'],['sn,result\n1,f','MISSING station'],
    [head.trim()+',unit\n1','AMBIGUOUS unit'],[head+'"x','QUOTE 2'],[head+'"x"zzz','QUOTE 2']])
    assert.throws(()=>analyze(s),new RegExp(code));
});
test('export guards formula-like cells and includes UTF-8 BOM',()=>{
  const csv=toCSV(analyze(head+row('F','09:00','=1+2','@something','-2')).units);
  assert.equal(csv[0],'\uFEFF'); assert.match(csv,/"'-2","'=1\+2"/); assert.match(csv,/"'@something"/);
});
test('all binary sequences through seven attempts preserve accounting identities',()=>{
  for(let n=1;n<=7;n++) for(let mask=0;mask<2**n;mask++){
    const trials=Array.from({length:n},(_,i)=>row(mask&(1<<i)?'P':'F','09:0'+i));
    const s=summarize(analyze(head+trials.reverse().join('')).units);
    assert.equal(s.finalPass-s.firstPass,s.recovered-s.regressed);
    assert.equal(s.retested,Number(n>1));
    assert.equal(s.pareto.length,1-s.firstPass);
    assert.equal(s.attempts,n);
  }
});
test('CLI returns 0 for clean, 2 for partial and 1 for invalid input',()=>{
  for(const [input,status] of [[example,0],[head+row()+'bad',2],['bad',1]]) {
    const p=spawnSync(process.execPath,['cli.js','-'],{input,encoding:'utf8'});
    assert.equal(p.status,status);
    if(status!==1) assert.ok(JSON.parse(p.stdout).overall);
  }
});
test('custom column positions must be unique and in bounds',()=>{
  const input='x,x,y,z\nQ,K,2026-01-01 00:00,F';
  const mapping={unit:0,station:1,time:2,result:3};
  assert.equal(analyze(input,mapping).units[0].unit,'Q');
  assert.throws(()=>analyze(input,{...mapping,station:0}),/REUSED/);
  assert.throws(()=>analyze(input,{...mapping,result:4}),/MISSING/);
  assert.throws(()=>analyze(input,{...mapping,time:1.5}),/MISSING/);
});
test('summary, comparison and audit exports contain no source labels or times',()=>{
  const {summaryCSV,comparisonCSV,compare,auditCSV,snapshot}=require('../src/core.js');
  const r=analyze(head+row('FAIL','09:00','FakeID','FakeFault','FakeStation').repeat(2)+'bad');
  const reduced=snapshot(r.units);
  assert.doesNotMatch(JSON.stringify(reduced),/FakeFault|09:00/);
  const audit=auditCSV(r);
  assert.match(audit,/"3","DUPLICATE","2"/); assert.match(audit,/"4","WIDTH",""/);
  for(const csv of [audit,summaryCSV(r.units),comparisonCSV(compare(reduced,r.units,true))]){
    assert.doesNotMatch(csv,/Fake|09:00|2026/);
  }
});
test('comparison matches exact station-unit pairs and handles empty cohorts',()=>{
  const {compare,snapshot}=require('../src/core.js');
  const a=snapshot(analyze(head+row('P')+row('F','09:00','001','X','B')).units);
  const b=analyze(head+row('F')+row('P','09:00','002')).units;
  assert.equal(compare(a,b).overlap,1);
  assert.equal(compare(a,b).delta.fpy,100);
  assert.equal(compare(a,b,true).delta.fpy,0);
  assert.equal(compare(a,a).delta.fpy,null);
});
test('CLI aggregate modes exclude file contents and disclose rejected rows',()=>{
  for(const format of ['--summary','--audit','--compare']) {
    const p=spawnSync(process.execPath,['cli.js','-',format,...(format==='--compare'?['examples/demo.csv']:[])],
      {input:head+row('F','09:00','SyntheticID','SyntheticFailure')+'bad',encoding:'utf8'});
    assert.equal(p.status,2); assert.doesNotMatch(p.stdout+p.stderr,/Synthetic|Optics/);
  }
});

const {wilson,trends,trendCSV}=require('../src/core.js');
test('Wilson bounds include endpoints and handle empty or invalid inputs',()=>{
  assert.deepEqual(wilson(0,0),null);
  assert.equal(wilson(0,1)[0],0);
  assert.equal(wilson(1,1)[1],1);
  assert.throws(()=>wilson(2,1),/COUNT/);
  const [l,h]=wilson(5,10);
  assert.ok(Math.abs(l-0.23659309)<1e-7 && Math.abs(h-0.76340691)<1e-7);
});
test('first attempt determines day and hour even with out-of-order overnight retries',()=>{
  const units=analyze(head+'A,B,2030-01-01 00:01,P,\nA,B,2029/12/31 23:59,F,Red\nC,B,2030-01-01 00:01,P,\nD,B,2030-01-01 01:00,P,').units;
  const days=trends(units.reverse());
  assert.deepEqual(days.map(d=>[d.key,d.total,d.recovered]),[['2029-12-31',1,1],['2030-01-01',2,0]]);
  assert.equal(trends(units,{period:'hour'}).length,3);
  assert.equal(days[0].fpy,0);
  assert.equal(days[0].finalYield,1);
});
test('minimum sample size takes precedence over an alert and uses exact bounds',()=>{
  const units=analyze(head+row()).units;
  assert.equal(trends(units)[0].flag,'small');
  const high=wilson(0,1)[1];
  assert.equal(trends(units,{min:1,target:high})[0].flag,'watch');
  assert.equal(trends(units,{min:1,target:high+1e-8})[0].flag,'alert');
  assert.equal(trends(units,{min:1,target:0})[0].flag,'met');
  for(const bad of [{target:NaN},{target:2},{period:'year'},{min:0},{min:1.5}]) assert.throws(()=>trends([],bad),/SETTINGS/);
});
test('trend exports contain no source literals or wall-clock times',()=>{
  const src=head+row('FAIL','09:00','PrivateID','PrivateCode','PrivateName');
  const csv=trendCSV(analyze(src).units);
  assert.doesNotMatch(csv,/Private|2026-01|09:00/);
  assert.match(csv,/"day","1","1","0"/);
  for(const arg of ['--trend','--hourly']) {
    const result=spawnSync(process.execPath,['cli.js','-',arg],{input:src,encoding:'utf8'});
    assert.equal(result.status,0);
    assert.doesNotMatch(result.stdout,/Private|2026-01|09:00/);
  }
});
