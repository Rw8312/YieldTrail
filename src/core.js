'use strict';

// One attempt per row. This module is shared by the browser and Node.
const YieldTrail = (() => {
  const names = {
    unit: ['sn','serial','serialnumber','unit','unitid','序列号','机器号','机台号'],
    station: ['station','teststation','工站','站别','站点'],
    time: ['time','timestamp','testtime','starttime','时间','测试时间'],
    result: ['result','status','outcome','testresult','结果','测试结果'],
    fixture: ['fixture','fixtureid','jig','jigid','治具','治具号','治具编号','夹具','夹具号'],
    failure: ['failure','failurecode','error','errorcode','failitem','失败项','错误码','不良项']
  };
  const normalize = s => s.trim().toLowerCase().replace(/[ _-]/g,'');
  const outcomes = new Map([
    ...['pass','p','ok','通过','合格'].map(k=>[k,'PASS']),
    ...['fail','f','ng','失败','不通过','不合格'].map(k=>[k,'FAIL'])
  ]);

  // Detect delimiters outside quoted headers. Preserve newlines in quoted cells.
  function read(text, limit=Infinity) {
    text = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    const header = text.match(/^[^\S\n]*\S[^\n]*/m)?.[0] || '';
    const plain = header.replace(/"(?:[^"]|"")*"/g,'');
    const sep = ['\t',',',';'].sort((a,b)=>plain.split(b).length-plain.split(a).length)[0];
    const rows = [];
    let quoted=false, closed=false, row=[], cell='', line=1, start=1;
    for(let i=0;i<=text.length;i++) {
      const ch=text[i] ?? '\n';
      if(quoted) {
        if(ch==='"' && text[i+1]==='"') { cell+='"'; i++; }
        else if(ch==='"') { quoted=false; closed=true; }
        else { if(ch==='\n') line++; cell+=ch; }
      } else if(ch===sep || ch==='\n') {
        row.push(cell.trim()); cell=''; closed=false;
        if(ch==='\n') {
          if(row.some(Boolean)) rows.push({line:start, cells:row});
          if(rows.length>=limit) break;
          row=[]; start=++line;
        }
      } else if(ch==='"' && cell==='' && !closed) quoted=true;
      else if(ch==='"' || (closed && ch.trim())) throw Error('QUOTE '+line);
      else cell+=ch;
    }
    if(quoted) throw Error('QUOTE '+start);
    return rows;
  }

  function timeKey(value) {
    // Interpret timestamps as local wall clock readings from one time zone.
    const m=/^(\d{4})([-/])(\d\d?)\2(\d\d?)[ T](\d\d?):(\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?$/.exec(value);
    if(!m) return null;
    const y=+m[1], month=+m[3], day=+m[4], h=+m[5], min=+m[6], sec=+(m[7]||0);
    if(y<1000 || month<1 || month>12 || day<1 || day>new Date(Date.UTC(y,month,0)).getUTCDate()
      || h>23 || min>59 || sec>59) return null;
    return Date.UTC(y,month-1,day,h,min,sec,+(m[8]||'').padEnd(3,'0'));
  }

  function guess(headers) {
    const keys=headers.map(normalize), columns={}, errors=[];
    for(const [name,aliases] of Object.entries(names)) {
      const matches=keys.map((key,i)=>aliases.includes(key)?i:-1).filter(i=>i>=0);
      if(matches.length>1) errors.push('AMBIGUOUS '+name);
      if(!matches.length && name!=='failure' && name!=='fixture') errors.push('MISSING '+name);
      columns[name]=matches.length===1?matches[0]:-1;
    }
    return {columns,errors};
  }

  function inspect(text) {
    const [head,...rows]=read(text,2);
    if(!head||!rows.length) throw Error('EMPTY');
    return {headers:head.cells, ...guess(head.cells)};
  }

  // Column positions are zero-based so duplicate header labels can be resolved.
  function analyze(text, mapping) {
    const [head,...rows]=read(text);
    if(!head||!rows.length) throw Error('EMPTY');
    const keys=head.cells, {columns,errors}=guess(keys);
    if(!mapping && errors.length) throw Error(errors[0]);
    const index={}, used=new Set();
    for(const name of Object.keys(names)) {
      const i=mapping ? (mapping[name]??-1) : columns[name];
      if(i===-1 && (name==='failure'||name==='fixture')) { index[name]=i; continue; }
      if(!Number.isInteger(i)||i<0||i>=keys.length) throw Error('MISSING '+name);
      if(used.has(i)) throw Error('REUSED '+name);
      used.add(i); index[name]=i;
    }
    const groups=new Map(), warnings=[];
    const duplicateLines=[];
    for(const {cells,line} of rows) {
      const col=k=>cells[index[k]]||'';
      const unit=col('unit'), station=col('station'), time=col('time');
      const result=outcomes.get(col('result').toLowerCase()), at=timeKey(time);
      const error=cells.length!==keys.length?'WIDTH':!unit||!station?'ID':at===null?'TIME':!result?'RESULT':'';
      if(error) { warnings.push({line,code:error}); continue; }
      const id=JSON.stringify([station,unit]);
      if(!groups.has(id)) groups.set(id,{station,unit,events:new Map(),conflict:false});
      const g=groups.get(id), old=g.events.get(at);
      const failure=result==='FAIL'?col('failure'):'';
      const fixture=col('fixture');
      if(old) {
        if(old.result===result && old.failure===failure) {
          if(old.fixture!==fixture){old.fixture=''; old.fixtureConflict=true;}
          duplicateLines.push({line,code:'DUPLICATE',other:old.line});
        }
        else {
          g.conflict=true;
          warnings.push({line,code:'CONFLICT',other:old.line});
        }
      } else g.events.set(at,{at,time,result,failure,line,fixture});
    }
    const units=[];
    let excluded=0;
    for(const g of groups.values()) {
      if(g.conflict) { excluded++; continue; }
      const path=[...g.events.values()].sort((a,b)=>a.at-b.at);
      units.push({unit:g.unit,station:g.station,first:path[0],last:path.at(-1),path});
    }
    units.sort((a,b)=>a.first.at-b.first.at || a.first.line-b.first.line);
    return {hasFixture:index.fixture>=0,rows:rows.length,units,warnings,duplicates:duplicateLines.length,duplicateLines,excluded};
  }

  function summarize(units) {
    const counts={total:units.length,attempts:0,firstPass:0,finalPass:0,retested:0,recovered:0,regressed:0};
    const faults=new Map();
    for(const {path,first,last} of units) {
      const pass=first.result==='PASS', final=last.result==='PASS';
      counts.attempts+=path.length;
      counts.firstPass+=Number(pass); counts.finalPass+=Number(final);
      counts.retested+=Number(path.length>1);
      counts.recovered+=Number(!pass&&final); counts.regressed+=Number(pass&&!final);
      if(!pass) faults.set(first.failure,(faults.get(first.failure)||0)+1);
    }
    const rate=n=>counts.total?n/counts.total:null;
    return {...counts,fpy:rate(counts.firstPass),finalYield:rate(counts.finalPass),
      retestRate:rate(counts.retested),pareto:[...faults].sort((a,b)=>b[1]-a[1])};
  }

  // Keep only matching keys, endpoint outcomes and counts for a comparison.
  function snapshot(units) {
    return units.map(({unit,station,first,last,path})=>({
      unit,station,first:{result:first.result},last:{result:last.result},path:{length:path.length}
    }));
  }
  function counters(units) {
    const {pareto,...counts}=summarize(units);
    return counts;
  }
  // Multiple retries on the same pair count separately here.
  function extraAttempts(summary) {
    return summary.attempts-summary.total;
  }
  function compare(a,b,includeOverlap=false) {
    const key=u=>JSON.stringify([u.station,u.unit]);
    const left=new Set(a.map(key));
    const shared=new Set(b.map(key).filter(k=>left.has(k)));
    const keep=u=>includeOverlap||!shared.has(key(u));
    const before=counters(a.filter(keep)), after=counters(b.filter(keep));
    const delta={};
    for(const metric of ['fpy','finalYield','retestRate']) {
      delta[metric]=before.total&&after.total ? (after[metric]-before[metric])*100 : null;
    }
    return {before,after,overlap:shared.size,includeOverlap,delta};
  }

  function table(rows) {
    function cell(x) {
      let s=String(x);
      if(/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(s)) s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    }
    return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  }
  function auditCSV(report) {
    const rows=[...report.warnings,...report.duplicateLines].sort((a,b)=>a.line-b.line);
    return table([['line','reason','related_line'],...rows.map(r=>[r.line,r.code,r.other??''])]);
  }
  function summaryCSV(units) {
    const c=counters(units);
    return table([Object.keys(c), Object.values(c).map(v=>v??'')]);
  }
  function comparisonCSV(result) {
    const {before,after,overlap,includeOverlap,delta}=result;
    return table([['metric','A','B','delta_pp','overlap','included_overlap'],
      ...Object.keys(before).map(k=>[k,before[k]??'',after[k]??'',
        delta[k]==null?'':delta[k].toFixed(3),overlap,Number(includeOverlap)])]);
  }
  function toCSV(units) {
    const head=['station','unit','attempts','first_time','first_result','first_failure','last_time','last_result','last_failure','sequence'];
    return table([head,...units.map(({station,unit,path,first,last})=>
      [station,unit,path.length,first.time,first.result,first.failure,last.time,last.result,last.failure,
        path.map(e=>e.result).join(' > ')])]);
  }
  // Two-sided 95% Wilson score interval for a binomial proportion.
  function wilson(k,n) {
    if(!Number.isSafeInteger(n)||!Number.isSafeInteger(k)||k<0||k>n) throw RangeError('COUNT');
    if(!n) return null;
    const z=1.959963984540054, p=k/n, z2=z*z;
    const center=(k+z2/2)/(n+z2);
    const radius=z*Math.sqrt(k*(1-p)+z2/4)/(n+z2);
    return [k===0?0:center-radius,k===n?1:center+radius];
  }

  // A retest after midnight stays with the original first attempt.
  function trends(units,{period='day',target=0.90,min=30}={}) {
    if(!['day','hour'].includes(period)||!Number.isFinite(target)||target<0||target>1||
      !Number.isSafeInteger(min)||min<1) throw RangeError('SETTINGS');
    const bins=new Map();
    for(const u of units){
      const key=new Date(u.first.at).toISOString().slice(0,period==='day'?10:13);
      if(!bins.has(key)) bins.set(key,[]);
      bins.get(key).push(u);
    }
    return Array.from(bins.keys()).sort().map((key,i)=>{
      const group=bins.get(key), c=counters(group);
      const [low,high]=wilson(c.firstPass,c.total);
      const flag=c.total<min?'small':high<target?'alert':c.fpy<target?'watch':'met';
      return {index:i+1,key,group,...c,low,high,flag};
    });
  }
  function trendCSV(units,options={}) {
    const {period='day',target=0.90,min=30}=options;
    return table([['period','index','total','first_pass','fpy','low95','high95','final_yield','retest_rate','target','minimum','status'],
      ...trends(units,options).map(b=>[period,b.index,b.total,b.firstPass,b.fpy,b.low,b.high,b.finalYield,b.retestRate,target,min,b.flag])]);
  }
  // Attribute an entire history to its first attempt. A later fixture change
  // must never move a failure into a different denominator.
  function fixtureSummary(units,{all=units,failure=null,exclude=[]}={}) {
    const ids=new Map(), stations=new Map(), faultIds=new Map();
    const assign=(map,v,prefix)=>{
      if(v && !map.has(v)) map.set(v,prefix+String(map.size+1).padStart(3,'0'));
    };
    for(const u of all){
      assign(stations,u.station,'S');
      assign(ids,u.first.fixture,'T');
      for(const e of u.path) assign(faultIds,e.failure,'F');
    }
    const skip=new Set(exclude.map(u=>JSON.stringify([u.station,u.unit])));
    const bins=new Map();
    for(const u of units){
      if(skip.size && skip.has(JSON.stringify([u.station,u.unit]))) continue;
      const {first,station}=u, fixture=first.fixture||'';
      const key=JSON.stringify([station,fixture]);
      if(!bins.has(key)) bins.set(key,{
        station,fixture,stationCode:stations.get(station),fixtureCode:ids.get(fixture)||'UNKNOWN',
        faultCode:failure===null?'ALL':faultIds.get(failure)||'UNLABELED',
        group:[],hits:[],moved:0,conflicts:0
      });
      const row=bins.get(key);
      row.group.push(u);
      if(first.result==='FAIL' && (failure===null || first.failure===failure)) row.hits.push(u);
      if(fixture && u.path.some(e=>e.fixture && e.fixture!==fixture)) row.moved++;
      if(first.fixtureConflict) row.conflicts++;
    }
    const rows=[...bins.values()];
    for(const row of rows){
      row.total=row.group.length;
      row.rate=row.hits.length/row.total;
      [row.low,row.high]=wilson(row.hits.length,row.total);
    }
    return rows.sort((a,b)=>a.stationCode.localeCompare(b.stationCode) || b.rate-a.rate || b.total-a.total);
  }

  function fixtureCSV(rows){
    return table([['station_code','fixture_code','first_failure_code','pairs','first_failures','rate','low95','high95','changed_fixture','conflicting_first_fixture'],
      ...rows.map(r=>[r.stationCode,r.fixtureCode,r.faultCode,r.total,r.hits.length,r.rate,r.low,r.high,r.moved,r.conflicts])]);
  }
  return {extraAttempts,fixtureSummary,fixtureCSV,wilson,trends,trendCSV,inspect,analyze,summarize,toCSV,timeKey,compare,snapshot,summaryCSV,comparisonCSV,auditCSV};
})();
if(typeof module!=='undefined') module.exports=YieldTrail;
