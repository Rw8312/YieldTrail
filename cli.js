#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {analyze,summarize,toCSV}=require('./src/core.js');
const [input,format]=process.argv.slice(2);
if(!input || ![undefined,'--csv'].includes(format)) {
  console.error('Usage: node cli.js <file.csv|-> [--csv]');
  process.exitCode=1;
} else {
  try {
    const {units,...audit}=analyze(fs.readFileSync(input==='-'?0:input,'utf8'));
    const stations=new Map();
    for(const unit of units) {
      if(!stations.has(unit.station)) stations.set(unit.station,[]);
      stations.get(unit.station).push(unit);
    }
    if(format) process.stdout.write(toCSV(units));
    else console.log(JSON.stringify({...audit,overall:summarize(units),
      stations:Object.fromEntries([...stations].map(([s,list])=>[s,summarize(list)]))},null,2));
    if(audit.warnings.length) {
      console.error('Incomplete data. Check audit warnings: '+JSON.stringify(audit.warnings));
      process.exitCode=2;
    }
  } catch(err) {console.error(err.message); process.exitCode=1;}
}
