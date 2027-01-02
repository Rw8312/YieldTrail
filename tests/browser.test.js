'use strict';
// Smoke-test the shipped HTML, offline, at two viewport widths on a Chrome-equipped runner.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');

async function exercise(){
  const el=id=>document.getElementById(id);
  const expect=(ok,what)=>{if(!ok) throw new Error(what);};
  const fits=()=>expect(document.documentElement.scrollWidth<=innerWidth,'viewport overflow');
  const paste=text=>{el('raw').value=text;el('run').click();};
  try {
    expect(el('cards').innerText.includes('73.7%'),'demo');
    fits();
    el('night').click();
    expect(el('fixtureRows').innerText.includes('23 / 191'),'first fixture exposure');
    expect(el('diff').innerText.includes('+26'),'extra attempts');
    expect(el('diff').textContent.includes('94.63% (723 / 764)'),'comparison denominator');
    el('brief').open=true;
    el('language').value='en';
    el('language').dispatchEvent(new Event('change'));
    expect(el('preview').textContent.includes('727 / 768') &&
      el('preview').textContent.includes('723 / 764'),'B summary and comparison');
    fits();
    el('brief').open=false;
    el('fixtureRows').querySelector('button').click();
    expect(el('body').children.length===23,'fixture drill-down');
    el('reveal').click();
    expect(!document.body.innerText.includes('Rig-3'),'fixture privacy');
    expect(el('body').children.length===23,'mask keeps drill-down');
    el('filter').selectedIndex=5;
    el('filter').dispatchEvent(new Event('change'));
    expect(el('body').children.length===6,'cross-midnight sample');
    el('body').querySelector('button').click();
    expect(el('attempts').children.length===2,'two ordered attempts');
    expect(!el('timeline').innerText.includes('2031'),'timeline privacy');
    fits();
    el('reveal').click();
    expect(el('timeline').hidden && !el('attempts').children.length,'discard stale trace');
    expect(el('body').children.length===6,'reveal retains filter');
    const opener=el('body').querySelector('button');
    opener.click();
    expect(el('timelineTitle').innerText.includes('SIM-B0243'),'sample identity');
    expect(el('attempts').innerText.includes('23:39:58')&&el('attempts').innerText.includes('00:00:58'),'timestamps');
    el('closeTrace').click();
    expect(document.activeElement===opener,'focus returns to opener');
    fits();
    el('clear').click();
    el('week').click();
    expect(el('trendRows').children.length===7,'trend chart');
    el('trendRows').children[3].click();
    expect(el('page').innerText.includes('50 组'),'cohort traces');
    fits();
    el('brief').open=true;
    el('language').value='en';
    el('language').dispatchEvent(new Event('change'));
    expect(el('preview').innerText.includes('34 / 50'),'brief totals');
    expect(!el('preview').innerText.includes('Sample-'),'brief masking');
    fits();
    el('brief').open=false;
    el('clearFocus').click();
    el('demo').click();
    const header='sn,station,time,result,failure\n';
    paste(header+'SampleAlpha,Desk,2026-05-01 10:00,F,FaultAlpha\nSampleBeta,Desk,2026-05-01 10:01,P,');
    expect(el('body').innerText.includes('U001')&&!document.body.innerText.includes('SampleAlpha'),'mask');
    el('station').selectedIndex=1;
    el('station').dispatchEvent(new Event('change'));
    el('reveal').click();
    expect(el('station').value==='Desk'&&el('body').innerText.includes('SampleAlpha'),'reveal');
    el('reveal').click();
    expect(el('station').value==='S001'&&!document.body.innerText.includes('FaultAlpha'),'remask');
    el('pin').click();
    paste(header+'SampleBeta,Desk,2026-05-02 10:01,P,\nSampleGamma,Desk,2026-05-02 10:02,P,');
    expect(el('diff').innerText.includes('+100.00 pp'),'independent comparison');
    el('overlap').click();
    expect(el('diff').innerText.includes('+50.00 pp'),'overlap');
    fits();
    paste(header+'SampleGamma,OtherDesk,2026-05-02 10:02,P,');
    el('station').selectedIndex=2;
    el('station').dispatchEvent(new Event('change'));
    el('brief').open=true;
    el('language').value='en';
    el('language').dispatchEvent(new Event('change'));
    expect(!el('saveMd').disabled && el('preview').textContent.includes('No valid pairs in B'),'A only');
    expect(!el('preview').textContent.includes('Desk'),'no station names in report');
    fits();
    el('brief').open=false;
    el('unpin').click();
    paste('a,b,c,d\nSampleDelta,Cell,2026-05-01 14:20,P');
    expect(!el('mapper').hidden,'mapping');
    ['unit','station','time','result'].forEach((k,i)=>{el('map-'+k).value=String(i);});
    el('applyMap').click();
    expect(el('cards').innerText.includes('100.0%') && el('mapper').hidden,'mapped');
    el('clear').click();
    expect(el('panel').hidden&&!el('raw').value&&!el('body').children.length,'clear');
    const transfer=new DataTransfer();
    transfer.items.add(new File([header+'LocalItem,FileStation,2030-01-01 12:00,P,'], 'example.csv'));
    el('file').files=transfer.files;
    await el('file').onchange();
    expect(el('body').innerText.includes('U001'),'file import');
    el('query').value='missing';
    el('query').dispatchEvent(new Event('input'));
    expect(el('body').children.length===0,'empty search');
    let saved;
    const original=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){saved=[this.download,this.href];};
    try { el('summary').click(); } finally { HTMLAnchorElement.prototype.click=original; }
    expect(saved?.[0]==='YieldTrail-summary.csv'&&saved[1].startsWith('blob:'),'summary download');
    fits();
    document.body.textContent='YT_BROWSER_OK';
  } catch(err) { document.body.textContent='YT_BROWSER_FAILED '+err.message; }
}

// The report renderer also contains a closing body tag in a JS string.
// Append the probe only after the app script at the end of the document.
function instrument(html) {
  const end=html.lastIndexOf('</body>');
  assert.ok(end>html.lastIndexOf('</script>'),'missing outer document boundary');
  return html.slice(0,end)+'<script>('+exercise.toString()+')()</script>'+html.slice(end);
}
test('browser instrumentation preserves the entire application script',()=>{
  const html=fs.readFileSync('YieldTrail.html','utf8');
  assert.ok(instrument(html).startsWith(html.slice(0,html.lastIndexOf('</script>')+9)));
});

const chrome=process.env.YIELDTRAIL_CHROME || 'google-chrome';
const found=spawnSync(chrome,['--version']).status===0;
for(const width of [390,1280]) test('Chrome offline interaction at '+width+'px',
  {skip:!found&&!process.env.GITHUB_ACTIONS?'Install Chrome or set YIELDTRAIL_CHROME':false},()=>{
    assert.ok(found,'Chrome required on GitHub Actions');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yieldtrail-'));
    try{
      const target=path.join(dir,'smoke.html');
      const html=fs.readFileSync('YieldTrail.html','utf8');
      fs.writeFileSync(target,instrument(html));
      const result=spawnSync(chrome,['--headless','--disable-gpu','--no-first-run','--disable-background-networking',
        '--user-data-dir='+path.join(dir,'profile'),'--window-size='+width+',900','--virtual-time-budget=5000','--dump-dom',pathToFileURL(target).href],
        {timeout:30000,encoding:'utf8'});
      assert.equal(result.status,0,result.stderr.slice(-800));
      assert.ok(/<body>\s*YT_BROWSER_OK\s*<\/body>/.test(result.stdout),result.stdout.slice(-350));
    }finally{ fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}); }
  });
