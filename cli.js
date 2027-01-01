#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const yt=require('./src/core.js');
const brief=require('./src/report.js');
const [input,format,other,extra]=process.argv.slice(2);
function readFile(name,batch) {
  const bytes=fs.readFileSync(name==='-'?0:name);
  // Match browser imports. Lossy decoding can merge otherwise distinct IDs.
  let text;
  try {
    text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  } catch(err) {
    if(err.code!=='ERR_ENCODING_INVALID_ENCODED_DATA') throw err;
    throw Error('Invalid UTF-8 ('+batch+'). Re-export the source file as UTF-8.');
  }
  return yt.analyze(text);
}
const compare=format==='--compare';
if(!input || ![undefined,'--csv','--fixtures','--summary','--audit','--compare','--trend','--hourly','--html','--markdown'].includes(format) ||
    extra || compare!==Boolean(other) || (compare && input==='-' && other==='-')) {
  console.error('Usage: node cli.js <file.csv|-> [--csv | --fixtures | --summary | --audit | --trend | --hourly | --html | --markdown | --compare other.csv]');
  process.exitCode=1;
} else {
  try {
    const report=readFile(input,'A');
    const {units,duplicateLines,...audit}=report;
    const second=compare?readFile(other,'B'):null;
    if(compare) process.stdout.write(yt.comparisonCSV(yt.compare(units,second.units)));
    else if(format==='--html'||format==='--markdown'){
      const model=brief.build(units,{english:true,warnings:report.warnings.length});
      process.stdout.write(format==='--html'?brief.html(model):brief.markdown(model));
    }
    else if(format==='--fixtures'){
      if(!report.hasFixture) throw Error('MISSING fixture');
      process.stdout.write(yt.fixtureCSV(yt.fixtureSummary(units)));
    }
    else if(format==='--summary') process.stdout.write(yt.summaryCSV(units));
    else if(format==='--audit') process.stdout.write(yt.auditCSV(report));
    else if(format==='--trend'||format==='--hourly') process.stdout.write(yt.trendCSV(units,{period:format==='--hourly'?'hour':'day'}));
    else if(format==='--csv') process.stdout.write(yt.toCSV(units));
    else {
      const stations=new Map();
      for(const unit of units) {
        if(!stations.has(unit.station)) stations.set(unit.station,[]);
        stations.get(unit.station).push(unit);
      }
      console.log(JSON.stringify({...audit,overall:yt.summarize(units),
        stations:Object.fromEntries([...stations].map(([s,list])=>[s,yt.summarize(list)]))},null,2));
    }
    for(const [label,data] of [['A',report],['B',second]]) {
      if(data?.warnings.length) {
        console.error('Incomplete data ('+label+'). Check audit warnings: '+JSON.stringify(data.warnings));
        process.exitCode=2;
      }
    }
  } catch(err) {console.error(err.code||err.message); process.exitCode=1;}
}
