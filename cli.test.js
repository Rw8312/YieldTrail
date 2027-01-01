'use strict';
// Exercise the real CLI with byte buffers. Text fixtures alone cannot represent
// malformed UTF-8 because JS strings are encoded before reaching the process.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

const header='sn,station,time,result\n';
const good=Buffer.from(header+'Sample,Desk,2030-03-05 10:00,PASS\n');
const invalid=Buffer.concat([
  Buffer.from(header+'Item'),Buffer.from([0xfe]),Buffer.from(',Desk,2030-03-05 10:00,FAIL\n'),
  Buffer.from('Item'),Buffer.from([0xff]),Buffer.from(',Desk,2030-03-05 11:00,PASS\n')
]);
const run=(args,input)=>spawnSync(process.execPath,['cli.js',...args],{input,encoding:'utf8',timeout:10000});

function rejected(result,batch){
  assert.equal(result.status,1);
  assert.equal(result.stdout,'');
  assert.equal(result.stderr.trim(),'Invalid UTF-8 ('+batch+'). Re-export the source file as UTF-8.');
}
test('invalid bytes cannot turn distinct IDs into a spurious recovery',()=>{
  for(const flags of [[],['--summary'],['--html'],['--csv'],['--audit']]){
    rejected(run(['-',...flags],invalid),'A');
  }
});
test('an invalid comparison input stops both sides without echoing paths or IDs',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yieldtrail-cli-'));
  try {
    const file=path.join(dir,'synthetic-invalid.csv');
    fs.writeFileSync(file,invalid);
    rejected(run(['-','--compare',file],good),'B');
    rejected(run([file,'--compare','-'],good),'A');
    rejected(run(['examples/demo.csv','--compare','-'],invalid),'B');
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
test('truncated UTF-8 in an optional field stops report generation',()=>{
  const input=Buffer.concat([Buffer.from('sn,station,time,result,failure\nSample,Desk,2030-03-05 10:00,F,'),Buffer.from([0xe6,0xb5])]);
  rejected(run(['-','--markdown'],input),'A');
});
test('valid UTF-8 with BOM, Chinese headers and a literal replacement character is supported',()=>{
  const input=Buffer.from('\uFEFF机器号\t工站\t测试时间\t结果\r\n甲\uFFFD\t工站一\t2030-03-05 10:00\t失败\r\n甲乙\t工站一\t2030-03-05 11:00\t通过\r\n');
  const r=run(['-'],input);
  assert.equal(r.status,0);
  assert.equal(r.stderr,'');
  const s=JSON.parse(r.stdout).overall;
  assert.deepEqual([s.total,s.recovered,s.fpy],[2,0,0.5]);
});
