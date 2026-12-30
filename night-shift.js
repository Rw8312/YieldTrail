'use strict';
// Deterministic training data for a fictional pump seal check. No file inputs.
// A row is a complete attempt. Equipment is metadata, not the station key.
function nightShift() {
  const fields='sn,station,time,result,failure,fixture,recipe';
  const pad=n=>String(n).padStart(4,'0');
  const stamp=t=>new Date(t).toISOString().slice(0,19).replace('T',' ');
  function batch(b) {
    const count=b?764:812, code=b?'B':'A';
    const start=Date.UTC(2031,1,b?12:11,21);
    const events=[], rigs=new Map(), faults=new Map();
    // 4 rotating fixtures. Disperse ordinary failures. Concentrate a subset
    // near midnight at one fixture to make a stratified check worthwhile.
    const put=(i,cause)=>{if(faults.has(i)) throw Error('fixture collision');faults.set(i,cause);};
    if(b){
      for(const i of [170,182,202,214,226,230,238,242,246,254,262,266,270,282,286,294,306,318,330,338,354,386,410]) put(i,'Pressure drift');
      for(const i of [40,81,163,384,541,659]) put(i,'Pressure drift');
      for(const i of [31,147,274,379,469,607,711]) put(i,'Slow fill');
      for(const i of [105,201,319,451,732]) put(i,'Missing sample');
    }else{
      for(const i of [33,108,202,375,477,614,779]) put(i,'Pressure drift');
      for(const i of [55,266,438,730]) put(i,'Slow fill');
      for(const i of [98,159,239,357,489,552,693]) put(i,'Missing sample');
    }
    const unresolved=b?[31,226,451,659]:[159,477,730];
    const lastOnly=b?534:519;
    const add=(id,rig,at,failure='')=>events.push([id,'Seal',stamp(at),failure?'FAIL':'PASS',failure,rig,'R7'].join(','));
    for(let i=0;i<count;i++){
      const id='SIM-'+code+pad(i+1), rig='Rig-'+(i%4+1);
      rigs.set(id,rig);
      const at=start+1000*(Math.floor(i*30240/count)+(i*17%23));
      const cause=faults.get(i);
      add(id,rig,at,cause);
      const delay=(7+(i*7)%15)*60000;
      if(cause && i!==unresolved[0]) {
        if(i%7===0) add(id,rig,at+180000,cause);
        add(id,rig,at+delay,unresolved.includes(i)?cause:'');
      } else if(i===lastOnly) add(id,rig,at+delay,'Slow fill');
      else if(i===112 || i===503) add(id,rig,at+delay);
    }
    // The same four reference units were measured on both nights.
    for(let j=1;j<=4;j++) add('SIM-REF'+j,'Rig-'+j,start+j*63000);
    const ordered=events.sort((a,b)=>a.split(',')[2].localeCompare(b.split(',')[2]));
    // Concatenated fixture extracts may not follow wall-clock order.
    const merged=ordered.filter((_,i)=>i%2).concat(ordered.filter((_,i)=>!(i%2)));
    const clean=[fields,...merged].join('\n')+'\n';
    if(!b) return {clean,rigs};
    const damaged=merged.slice();
    const missing=damaged.findIndex(x=>x.startsWith('SIM-B0002,'));
    const conflict=damaged.find(x=>x.startsWith('SIM-B0003,'));
    damaged[missing]=damaged[missing].replace(/^SIM-B0002/,'');
    damaged.push(...merged.slice(31,38),conflict.replace(',PASS,,',',FAIL,Slow fill,'),
      'SIM-STOP,Seal,2031-02-12 23:07:10,ABORT,,Rig-1,R7');
    return {clean,raw:[fields,...damaged].join('\n')+'\n',rigs};
  }
  const a=batch(false), b=batch(true);
  return {a:a.clean,b:b.clean,raw:b.raw,rigs:b.rigs};
}

function inspectShift(yt) {
  const files=nightShift(), A=yt.analyze(files.a), B=yt.analyze(files.b), raw=yt.analyze(files.raw);
  const matched=yt.compare(A.units,B.units);
  const firstKeys=new Set(A.units.map(u=>JSON.stringify([u.unit,u.station])));
  const current=B.units.filter(u=>!firstKeys.has(JSON.stringify([u.unit,u.station])));
  const drift=group=>group.filter(u=>u.first.failure==='Pressure drift').length;
  const byRig=Array.from({length:4},(_,i)=>{
    const fixture='Rig-'+(i+1), group=current.filter(u=>files.rigs.get(u.unit)===fixture);
    return {fixture,pairs:group.length,drift:drift(group),failed:group.filter(u=>u.first.result==='FAIL').length};
  });
  const overnight=current.filter(u=>u.first.time.slice(0,10)!==u.last.time.slice(0,10)).length;
  return {matched,byRig,overnight,rawRows:raw.rows,duplicates:raw.duplicates,excluded:raw.excluded,
    warnings:raw.warnings,rawPairs:raw.units.length,cleanPairs:B.units.length,cleanRows:B.rows,
    drift:drift(current),attempts:current.reduce((n,u)=>n+u.path.length,0)};
}

if(typeof module!=='undefined'){
  module.exports={nightShift,inspectShift};
  if(require.main===module){
    const yt=require('./src/core.js');
    const key=process.argv[2];
    if(!key) console.log(JSON.stringify(inspectShift(yt),null,2));
    else if(['a','b','raw'].includes(key)) process.stdout.write(nightShift()[key]);
    else {console.error('Usage: node night-shift.js [a|raw|b]');process.exitCode=1;}
  }
}
