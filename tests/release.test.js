'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {nightShift} = require('../night-shift.js');
const read = file => fs.readFileSync(file,'utf8');
const run = (...args) => execFileSync(process.execPath,args,{encoding:'utf8'});
const version = read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+(?:-rc\.\d+)?)$/m)[1];

test('checkout version, dashboard, reports and generated assets agree',()=>{
  run('build.js','--check');
  run('showcase.js','--check');
  assert.ok(read('YieldTrail.html').includes('离线 · v'+version+'<'));
  assert.ok(run('cli.js','examples/demo.csv','--html').includes('YieldTrail / '+version+'<'));
});

test('quick tour matches the documented synthetic investigation',()=>{
  const out = run('examples/run.js');
  for (const token of ['97.78%','94.63%','-3.15 pp','23 / 191','6 / 573']) {
    assert.ok(out.includes(token), token);
    assert.ok(read('README.md').includes(token),token);
  }
  assert.match(out,/A 812 pairs .*final 99\.51% .*retested pairs 20 .*extra attempts 24/);
  assert.match(out,/B 764 pairs .*final 99\.35% .*retested pairs 43 .*extra attempts 50/);
});

test('documentation entry points resolve in the checkout',()=>{
  for (const doc of ['README.md','GUIDE.md','CHANGELOG.md','NIGHT-SHIFT.md','examples/README.md','CONTRIBUTING.md']) {
    for(const [,link] of read(doc).matchAll(/\]\(([^)]+)\)/g)) {
      if (link.startsWith('https://')) {
        assert.ok(link.startsWith('https://github.com/Rw8312/YieldTrail/'),link);
        continue;
      }
      const [file,anchor] = link.split('#');
      const target = file ? path.join(path.dirname(doc),file) : doc;
      assert.ok(fs.existsSync(target),doc+' -> '+target);
      if (anchor) {
        const headings=read(target).split('\n').filter(l=>l.startsWith('## '))
          .map(l=>l.slice(3).toLowerCase().replace(/ +/g,'-'));
        assert.ok(headings.includes(anchor),anchor);
      }
    }
  }
});

const available = ['zip','unzip'].every(name=>
  require('node:child_process').spawnSync(name,['-v']).status===0);
test('offline archive contains only expected files and matches both checksums',
  {skip:!available&&!process.env.GITHUB_ACTIONS?'Requires zip and unzip':false},()=>{
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'yieldtrail-check-'));
    try {
      const archive = 'YieldTrail-'+version+'-offline.zip';
      const first = run('scripts/package.js',dir);
      assert.equal(run('scripts/package.js',dir),first);
      const sums = read(path.join(dir,'SHA256SUMS.txt'));
      assert.equal(sums,['YieldTrail.html',archive].map(name=>
        createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex')+'  '+name+'\n').join(''));
      const unzip = (...args)=>execFileSync('unzip',args,{cwd:dir,encoding:'utf8'});
      const files = ['YieldTrail.html','START.txt','demo.csv','example-report.md','LICENSE',
        'shift-a.csv','shift-b.csv','shift-b-raw.csv'];
      assert.deepEqual(unzip('-Z1',archive).trim().split('\n').sort(),files.sort());
      const shifts = nightShift();
      for (const [name,expected] of Object.entries({
        'YieldTrail.html':read('YieldTrail.html'),'demo.csv':read('examples/demo.csv'),
        'shift-a.csv':shifts.a,'shift-b.csv':shifts.b,'shift-b-raw.csv':shifts.raw
      })) assert.ok(unzip('-p',archive,name)===expected,name);
    } finally {
      fs.rmSync(dir,{recursive:true,force:true});
    }
  });
