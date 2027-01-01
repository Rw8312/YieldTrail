'use strict';
// Package only the standalone app, approved examples and documentation.
// Requires Info-ZIP zip and unzip on the packaging host.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {nightShift} = require('../night-shift.js');

for (const file of ['build.js','showcase.js']) execFileSync(process.execPath,[file,'--check']);
const html = fs.readFileSync('YieldTrail.html','utf8');
const version = html.match(/离线 · v(\d+\.\d+\.\d+(?:-rc\.\d+)?)</)[1];
const archive = 'YieldTrail-'+version+'-offline.zip';
const output = path.resolve(process.argv[2] || 'dist');
const staging = fs.mkdtempSync(path.join(os.tmpdir(),'yieldtrail-kit-'));
try {
  const shifts = nightShift();
  const entries = {
    'YieldTrail.html':html,
    'START.txt':[
      'YieldTrail '+version+' | Synthetic data only',
      'Open YieldTrail.html offline. Choose 夜班对比, then select 23 / 191.',
      '打开 YieldTrail.html，点「夜班对比」，再点 23 / 191。内置数据均为虚构。',
      'Choose 跨日复测 and select SIM-B0243 to follow a retry across midnight.',
      '选「跨日复测」，点 SIM-B0243 即可核对两次测试。按 Esc 或点「返回轨迹」退出详情。',
      'The dashboard also includes the small batch and seven-day examples.',
      'demo.csv contains the small batch. example-report.md covers seven days.',
      'To compare manually, import shift-a.csv, pin A and import shift-b.csv.',
      'Reveal the synthetic labels and select Pressure drift. Exclude shared pairs.',
      'shift-b-raw.csv intentionally contains duplicates, invalid rows and a conflict.',
      'Use shift-b.csv for the verified synthetic export. Keep real data private.',
      'https://github.com/Rw8312/YieldTrail',''
    ].join('\n'),
    'demo.csv':fs.readFileSync('examples/demo.csv'),
    'example-report.md':fs.readFileSync('example-report.md'),
    'LICENSE':fs.readFileSync('LICENSE'),
    'shift-a.csv':shifts.a, 'shift-b.csv':shifts.b, 'shift-b-raw.csv':shifts.raw
  };
  for (const [name,data] of Object.entries(entries)) {
    const file = path.join(staging,name);
    fs.writeFileSync(file,data,{mode:0o644});
    fs.chmodSync(file,0o644);
    fs.utimesSync(file,946684800,946684800);
  }
  const options = {cwd:staging,env:{...process.env,TZ:'UTC',ZIPOPT:'',UNZIP:''}};
  execFileSync('zip',['-Xq',archive,...Object.keys(entries).sort()],options);
  execFileSync('unzip',['-tq',archive],options);
  fs.mkdirSync(output,{recursive:true});
  const checksums = ['YieldTrail.html',archive].map(name=>{
    const bytes = fs.readFileSync(path.join(staging,name));
    fs.writeFileSync(path.join(output,name),bytes);
    return createHash('sha256').update(bytes).digest('hex')+'  '+name+'\n';
  }).join('');
  fs.writeFileSync(path.join(output,'SHA256SUMS.txt'),checksums);
  process.stdout.write(checksums);
} finally {
  fs.rmSync(staging,{recursive:true,force:true});
}
