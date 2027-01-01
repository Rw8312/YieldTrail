'use strict';
const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8');
const html=read('src/shell.html')
  .replace('/*CORE*/',()=>read('src/core.js'))
  .replace('/*SHIFT*/',()=>require('./night-shift.js').nightShift.toString())
  .replace('/*REPORT*/',()=>read('src/report.js'))
  .replace('/*DEMO*/',()=>JSON.stringify(read('examples/demo.csv')).replace(/</g,'\\u003c'))
  .replace('/*UI*/',()=>read('src/ui.js'));
require('./scripts/artifact.js')('YieldTrail.html',html);
