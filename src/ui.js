'use strict';
const $=id=>document.getElementById(id);
const make=(tag,label,cls='')=>{
  const e=document.createElement(tag);
  if(label!=null) e.textContent=label;
  e.className=cls;
  return e;
};
const pct=n=>n==null?'—':(n*100).toFixed(1)+'%';
const messages={
  EMPTY:'没有可分析的数据，请包含表头和数据行。',QUOTE:'引号不完整或位置错误，检查行号',
  MISSING:'缺少列',AMBIGUOUS:'有多个列表示同一字段，请仅保留一列',
  WIDTH:'列数不一致',ID:'机器号或工站为空',RESULT:'无法识别结果',TIME:'时间无效',
  CONFLICT:'同组同时间冲突，整组排除'
};
let report,scope=[],filtered=[],page=0,version=0;
const size=30;
const fields={unit:'机器号',station:'工站',time:'测试时间',result:'结果',failure:'失败项',fixture:'治具'};
let pending=null, baseline=null, currentId=0, comparison=null;
let aliases={}, stations=[];
const display=(type,value)=>!value?'':$('reveal').checked?value:aliases[type].get(value);
function prepareAliases() {
  aliases={unit:new Map(),station:new Map(),failure:new Map(),fixture:new Map()};
  const add=(type,v,label)=>{
    const map=aliases[type];
    if(v && !map.has(v)) map.set(v,label+String(map.size+1).padStart(3,'0'));
  };
  for(const u of report.units) {
    add('unit',u.unit,'U');
    add('station',u.station,'S');
    add('fixture',u.first.fixture,'T');
    for(const e of u.path) add('failure',e.failure,'F');
  }
  // Match fixtureSummary's first-test codes before assigning retry-only fixtures.
  for(const u of report.units) for(const e of u.path) add('fixture',e.fixture,'T');
  // Baseline-only stations still need a label in the comparison filter.
  for(const u of baseline?.units||[]) add('station',u.station,'S');
  stations=[...aliases.station.keys()];
}
function redrawStations(keep='') {
  $('station').replaceChildren(new Option('全部工站',''));
  for(const station of stations) {
    const label=display('station',station);
    $('station').add(new Option(label,label));
  }
  $('station').value=stations.includes(keep)?display('station',keep):'';
}
function selectedStation() {
  const key=$('station').value;
  return key?stations.find(s=>display('station',s)===key):'';
}
function discardMapping(){
  pending=null; $('mapper').hidden=true; $('mappingNote').textContent='';
  for(const field of Object.keys(fields)) $('map-'+field).replaceChildren();
}
function dropCurrent(){
  closeTrace();
  clearFixtures();
  $('preview').textContent=''; $('brief').open=false;
  buckets=[]; resetFocus(); $('trendRows').replaceChildren(); $('trendMsg').textContent=''; $('binRange').textContent='';
  report=null; scope=[]; filtered=[]; comparison=null; stations=[]; aliases={};
  $('panel').hidden=true; $('query').value=''; $('reveal').checked=false;
  $('unsafe').hidden=true; $('export').hidden=true; $('warn').textContent='';
  for(const id of ['station','cards','flow','pareto','diff','body']) $(id).replaceChildren();
  $('privacy').textContent=baseline?'基准 A 仍保留 · 请导入 B':'本地处理 · 默认隐藏标识';
}
function problem(text) {
  discardMapping(); dropCurrent();
  $('err').textContent=text; $('err').hidden=false;
  $('privacy').textContent=baseline?'基准 A 仍保留 · 请重新导入 B':'本地处理 · 默认隐藏标识';
}
function load(data,name,demo=false,mapping=null) {
  version++;
  discardMapping();
  $('err').hidden=true;
  let next;
  try {
    if(!demo && !mapping) {
      const info=YieldTrail.inspect(data);
      if($('manual').checked || info.errors.length) {
        dropCurrent(); pending={data,name}; $('mapper').hidden=false;
        $('raw').value=''; $('paste').open=false;
        for(const field of Object.keys(fields)) {
          const el=$('map-'+field);
          el.add(new Option((field==='failure'||field==='fixture')?'忽略':'请选择','-1'));
          info.headers.forEach((h,i)=>el.add(new Option((i+1)+' · '+(h||'空列名'),String(i))));
          el.value=String(info.columns[field]);
        }
        $('mappingNote').textContent=info.errors.length?'请核对未能自动匹配的列。':'请确认列与字段一一对应。';
        return;
      }
    }
    next=YieldTrail.analyze(data,mapping||undefined);
  } catch(e) {
    const [key,detail]=e.message.split(' ');
    problem((messages[key]||'解析失败')+' '+(fields[detail]||detail||'')); return;
  }
  currentId++;
  report=next; report.synthetic=demo;
  $('reveal').checked=demo;
  $('overlap').checked=false;
  $('raw').value=''; $('err').hidden=true; $('panel').hidden=false;
  $('paste').open=false; $('source').textContent=(baseline?'当前 B · ':'')+name; $('source').className=demo?'demo':'';
  $('quality').textContent='文件共 '+report.rows+' 行 · 合并 '+report.duplicates+' 条重复 · 排除 '+report.excluded+' 组冲突';
  const codes=report.warnings;
  $('warn').hidden=!codes.length;
  $('warn').textContent='全文件共 '+codes.length+' 处异常。统计只包含可用记录，请修正后重导。\n'+
    codes.slice(0,100).map(w=>'行 '+w.line+(w.other?' 与 '+w.other:'')+'　'+messages[w.code]).join('\n')+
    (codes.length>100?'\n仅列出前 100 处异常。':'');
  $('audit').disabled=!(codes.length||report.duplicates);
  prepareAliases(); redrawStations(); render();
}
$('applyMap').onclick=()=>{
  if(!pending) return;
  const mapping={},used=new Set();
  for(const [field,label] of Object.entries(fields)){
    const n=Number($('map-'+field).value);
    if(n<0 && (field==='failure'||field==='fixture')) {mapping[field]=-1;continue;}
    if(n<0) { $('mappingNote').textContent='请匹配'+label+'列。'; return; }
    if(used.has(n)) { $('mappingNote').textContent=label+'与其他字段重复使用同一列。'; return; }
    used.add(n); mapping[field]=n;
  }
  load(pending.data,pending.name,false,mapping);
};
$('cancelMap').onclick=()=>{problem('已取消匹配，请重新导入数据。');};
function drawComparison(){
  $('compare').hidden=!baseline;
  $('pin').hidden=Boolean(baseline);
  $('pin').disabled=!report.units.length;
  $('pin').textContent='将本批设为基准 A';
  comparison=null;
  if(!baseline) return;
  const waiting=baseline.id===currentId;
  $('compareData').hidden=waiting;
  $('diff').replaceChildren();
  $('compareText').textContent='基准 A 已保留全部 '+baseline.units.length+' 组。请导入或粘贴另一批数据作为 B。';
  $('compareHelp').textContent='切换工站会同时筛选两批数据。移除基准或清空数据可结束对比。';
  if(waiting) return;
  const station=selectedStation();
  const a=baseline.units.filter(u=>!station||u.station===station);
  comparison=YieldTrail.compare(a,scope,Boolean($('overlap').checked));
  const {before,after,overlap,delta,includeOverlap}=comparison;
  $('compareText').textContent='A 共 '+a.length+' 组，B 共 '+scope.length+' 组。重叠 '+overlap+' 组，'+
    (includeOverlap?'两侧均计入。':'已从两侧剔除。')+'上方指标始终为当前批次 B。额外测试次数为有效测试次数减去纳入组数。';
  const notes=[];
  if(baseline.warnings||report.warnings.length) notes.push('存在异常行，结果仅供核对。');
  if(!before.total||!after.total) notes.push('至少一侧没有可比记录，不计算差值。');
  if(!station && new Set([...a,...scope].map(u=>u.station)).size>1) notes.push('多工站合计受样本构成影响，建议按工站查看。');
  $('compareHelp').textContent=notes.join(' ')||'比率变化按百分点计算。复测率降低标为绿色。';
  for(const [metric,title] of [['total','纳入组数'],['fpy','首测通过率'],['finalYield','末测通过率'],['retestRate','复测率']]) {
    const tr=make('tr'),count=metric==='total';
    const d=count?after.total-before.total:delta[metric]==null?null:Number(delta[metric].toFixed(2));
    const shown=d==null?'—':(d>0?'+':'')+(count?d:d.toFixed(2)+' pp');
    const cls=count||d==null||!d?'':(metric==='retestRate'?-d:d)>0?'gain':'loss';
    const format=n=>count?n:pct(n);
    tr.append(make('td',title),make('td',format(before[metric])),make('td',format(after[metric])),make('td',shown,cls));
    $('diff').append(tr);
  }
  const aExtra=YieldTrail.extraAttempts(before), bExtra=YieldTrail.extraAttempts(after);
  const extra=make('tr');
  extra.append(make('td','额外测试次数'),make('td',aExtra),make('td',bExtra),
    make('td',(bExtra>aExtra?'+':'')+(bExtra-aExtra)));
  $('diff').append(extra);
}
function bar(el,name,n,total,color) {
  const box=make('div'), label=make('label'), track=make('div',null,'bar '+color);
  label.append(make('span',name),make('b',n+'  ·  '+pct(total?n/total:null)));
  const fill=make('i'); fill.style.width=(total?n/total*100:0)+'%';
  track.append(fill); box.append(label,track); el.append(box);
}
function render(keepView=false) {
  if(!report) return;
  const station=selectedStation(), raw=$('reveal').checked;
  scope=report.units.filter(u=>!station || u.station===station);
  $('summary').disabled=!scope.length;
  $('privacy').textContent=raw?'当前显示原值 · 仅供本地核对':'已隐藏标识和时间 · 仅本地处理';
  $('export').hidden=!raw; $('unsafe').hidden=!raw;
  $('query').placeholder=raw?'搜索机器号或失败项':'搜索代号，如 U001';
  drawComparison(); drawTrends(keepView); drawFixtures(keepView);
  if(keepView && focusHeading) $('traceTitle').textContent=focusHeading();
  const s=YieldTrail.summarize(scope), total=s.total;
  const cards=[
    [$('station').value?'投入机器':'机器 × 工站',total,s.attempts+' 次有效测试'],
    ['首测通过率 · FPY',pct(s.fpy),s.firstPass+' / '+total+' 首次通过'],
    ['末测通过率',pct(s.finalYield),s.finalPass+' / '+total+' 最后通过'],
    ['复测率',pct(s.retestRate),s.retested+' / '+total+' 出现复测']
  ];
  $('cards').replaceChildren(...cards.map(([name,value,hint])=>{
    const c=make('article'); c.append(make('small',name),make('strong',value),make('small',hint)); return c;
  }));
  $('flow').replaceChildren(); $('pareto').replaceChildren();
  const delta=s.recovered-s.regressed;
  $('insight').textContent=total?'通过数净变化 '+(delta>0?'+':'')+delta+' 组 · 占投入 '+pct(delta/total):'没有有效记录';
  for(const [name,n,color] of [
    ['通过 → 通过',s.firstPass-s.regressed,''],['失败 → 通过',s.recovered,'blue'],
    ['失败 → 失败',total-s.firstPass-s.recovered,'amber'],['通过 → 失败',s.regressed,'red']
  ]) bar($('flow'),name,n,total,color);
  const failures=total-s.firstPass;
  $('paretoNote').textContent=failures?'按 '+failures+' 组首测失败计算占比，最多显示前 20 项。':total?'本次没有首测失败。':'没有有效记录';
  for(const [name,n] of s.pareto.slice(0,20)) bar($('pareto'),display('failure',name)||'未记录失败项',n,failures,'amber');
  if(!keepView) $('filter').selectedIndex=0;
  // Never keep a potentially identifying search string across display modes.
  const keepPage=keepView && !$('query').value;
  $('query').value=''; search(keepPage);
}
const crossesDate=u=>Math.floor(u.first.at/86400000)!==Math.floor(u.last.at/86400000);
const changedFixture=u=>Boolean(u.first.fixture &&
  u.path.some(e=>e.fixture && e.fixture!==u.first.fixture));
function search(keepPage=false) {
  const q=$('query').value.trim().toLowerCase();
  filtered=(focusGroup||scope).filter(u=>{
    const {unit,path,first,last}=u;
    const pass=first.result==='PASS', final=last.result==='PASS';
    const choice=$('filter').selectedIndex;
    const matches=choice===5?crossesDate(u):choice===6?changedFixture(u):
      [true,path.length>1,!pass&&final,!final,pass&&!final][choice];
    return matches &&
      (!q || display('unit',unit).toLowerCase().includes(q) || path.some(e=>display('failure',e.failure).toLowerCase().includes(q)));
  });
  page=keepPage===true?Math.min(page,Math.max(0,Math.ceil(filtered.length/size)-1)):0;
  draw();
}

let traceOpener=null;
function closeTrace(restore=false){
  const opener=traceOpener;
  traceOpener=null;
  $('timeline').hidden=true;
  $('timelineTitle').textContent=$('timelineNote').textContent='';
  $('attempts').replaceChildren();
  if(opener) opener.ariaExpanded='false';
  if(restore) opener?.focus();
}
function openTrace(u,button){
  if(button===traceOpener) return closeTrace(true);
  closeTrace();
  traceOpener=button; button.ariaExpanded='true';
  const raw=$('reveal').checked;
  $('timelineTitle').textContent=display('unit',u.unit)+' · '+display('station',u.station);
  const note=[u.path.length+' 次测试','额外 '+(u.path.length-1)+' 次'];
  if(crossesDate(u)) note.push('跨日复测');
  if(changedFixture(u)) note.push('换治具复测');
  if(!raw) note.push('已隐藏时间和原始标识');
  $('timelineNote').textContent=note.join(' · ');
  for(const [i,event] of u.path.entries()){
    const item=make('li'), detail=make('div');
    const labels=['第 '+(i+1)+' 次','源文件第 '+event.line+' 行'];
    if(report.hasFixture) labels.push(event.fixtureConflict?'治具冲突':
      '治具 '+(display('fixture',event.fixture)||'未记录'));
    if(event.result==='FAIL') labels.push(display('failure',event.failure)||'未记录失败项');
    detail.append(make('b',raw?event.time:'测试 '+(i+1)),make('p',labels.slice(raw?0:1).join(' · ')));
    item.append(make('span',event.result,'pill'+(event.result==='PASS'?'':' bad')),detail);
    $('attempts').append(item);
  }
  $('attempts').scrollTop=0;
  $('timeline').hidden=false;
  $('timelineTitle').focus();
}
$('closeTrace').onclick=()=>closeTrace(true);
$('timeline').onkeydown=e=>{if(e.key==='Escape') closeTrace(true);};
function draw() {
  closeTrace();
  $('body').replaceChildren();
  for(const u of filtered.slice(page*size,(page+1)*size)) {
    const tr=make('tr'), path=make('td',null,'path');
    u.path.forEach((e,i)=>{
      const pill=make('span',e.result,'pill'+(e.result==='PASS'?'':' bad'));
      pill.title=$('reveal').checked?e.time+' '+e.failure:display('failure',e.failure);
      if(i) path.append(' → ');
      path.append(pill);
    });
    const cell=make('td'), inspect=make('button',display('unit',u.unit),'unitLink');
    inspect.ariaExpanded='false';
    inspect.title='查看逐次测试记录';
    inspect.onclick=()=>openTrace(u,inspect);
    cell.append(inspect);
    tr.append(cell,make('td',display('station',u.station)),path,make('td',display('failure',u.first.failure)||'—'),
      make('td',display('failure',u.last.failure)||'—'),make('td',$('reveal').checked?u.last.time:'已隐藏','mono'));
    $('body').append(tr);
  }
  $('page').textContent=filtered.length?'共 '+filtered.length+' 组 · 第 '+(page+1)+' / '+Math.ceil(filtered.length/size)+' 页':'没有匹配的记录';
  $('prev').disabled=!page; $('next').disabled=(page+1)*size>=filtered.length;
  $('export').disabled=!filtered.length;
}
$('station').onchange=()=>render(); $('filter').onchange=search; $('query').oninput=search;
$('prev').onclick=()=>{page--; draw();}; $('next').onclick=()=>{page++; draw();};
$('reveal').onchange=()=>{
  const selection=stations[$('station').selectedIndex-1];
  redrawStations(selection); render(true);
};
$('pin').onclick=()=>{
  if(!report?.units.length || baseline) return;
  baseline={id:currentId,synthetic:report.synthetic,units:YieldTrail.snapshot(report.units),warnings:report.warnings.length};
  drawComparison(); refreshBrief();
};
$('overlap').onchange=()=>{resetFocus();search();drawComparison();renderFixtures();refreshBrief();};
$('unpin').onclick=()=>{
  const station=selectedStation();
  baseline=null; $('source').textContent=$('source').textContent.replace(/^当前 B · /,'');
  prepareAliases(); redrawStations(station); render();
};
function save(text,name,ext='csv',mime='text/csv') {
  const url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
  const a=make('a'); a.href=url; a.download='YieldTrail-'+name+'.'+ext; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$('export').onclick=()=>{
  if($('reveal').checked && filtered.length && confirm('原始明细含机器号、工站、时间和失败项。确定保存到本机？'))
    save(YieldTrail.toCSV(filtered),'raw');
};
$('summary').onclick=()=>save(YieldTrail.summaryCSV(scope),'summary');
$('audit').onclick=()=>save(YieldTrail.auditCSV(report),'audit');
$('exportDiff').onclick=()=>{if(comparison) save(YieldTrail.comparisonCSV(comparison),'comparison');};
$('clear').onclick=()=>{
  version++; baseline=null; discardMapping(); dropCurrent();
  $('goal').value='90'; $('minimum').value='30'; $('period').value='day';
  $('raw').value=''; $('file').value=''; $('manual').checked=false; $('overlap').checked=false;
  $('err').hidden=true; $('paste').open=false; $('compare').hidden=true;
  for(const id of ['quality','source','compareText','compareHelp','insight','paretoNote','page','err']) $(id).textContent='';
  $('privacy').textContent='数据已清空 · 请导入或恢复示例';
};
function canLoadExample(){
  const hasData=baseline || pending || (report && !report.synthetic) || $('raw').value.trim();
  return !hasData || confirm('载入虚构示例会清除当前数据、粘贴内容和基准。继续吗？');
}
$('demo').onclick=()=>{
  if(!canLoadExample()) return;
  $('clear').click();
  load(DEMO,'演示数据 · 虚构样例',true);
};
$('run').onclick=()=>load($('raw').value,'粘贴的数据');
$('upload').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file) return;
  const id=++version;
  dropCurrent(); discardMapping(); $('privacy').textContent='正在读取文件…';
  $('file').value='';
  if(file.size>12*1024*1024) {problem('超过 12 MiB，请用命令行分析。');return;}
  try {
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(id===version) load(text,'本地文件');
  } catch {if(id===version) problem('读取失败。请另存为 UTF-8 CSV，或直接从 Excel 粘贴。');}
};
const flags={small:'样本少',alert:'需排查',watch:'待观察',met:'达到目标'};
let buckets=[], focusGroup=null, focusHeading=null;
function trendOptions(){
  const target=Number($('goal').value), min=Number($('minimum').value);
  if($('goal').value==='' || $('minimum').value==='' || !Number.isFinite(target) ||
    target<0 || target>100 || min<1 || !Number.isSafeInteger(min)) return null;
  return {period:$('period').value||'day',target:target/100,min};
}
function resetFocus(){
  focusGroup=null; focusHeading=null;
  $('clearFocus').hidden=true;
  $('traceTitle').textContent='测试轨迹';
}
function drawTrends(keepView=false){
  if(!keepView) resetFocus();
  const opts=trendOptions();
  buckets=opts?YieldTrail.trends(scope,opts):[];
  $('trendCSV').disabled=!buckets.length;
  $('trendRows').replaceChildren();
  $('moreBins').hidden=buckets.length<=30;
  if(!keepView) binStart=Math.max(0,Math.floor((buckets.length-1)/30)*30);
  $('trendMsg').textContent=!opts?'目标须为 0 到 100，最少组数须为正整数。':
    !buckets.length?'暂无有效记录':
    buckets.length+' 个有数据的时段 · '+buckets.filter(b=>b.flag==='alert').length+' 个需排查 · '+
    buckets.filter(b=>b.flag==='small').length+' 个样本不足';
  if(opts) drawBins(opts);
  refreshBrief();
}
function drawBins(opts){
  const box=$('trendRows');
  box.replaceChildren();
  // Bound the rendered list even when timestamps span years.
  const start=binStart;
  const end=Math.min(start+30,buckets.length);
  $('binRange').textContent=buckets.length?(start+1)+'–'+end+' / '+buckets.length:'';
  $('binBack').disabled=start===0;
  $('binNext').disabled=end>=buckets.length;
  for(const b of buckets.slice(start,end)){
    const line=make('button',null,'bin '+b.flag);
    const periodLabel=()=>$('reveal').checked?b.key.replace('T',' ')+(opts.period==='hour'?':00':''):'#'+b.index;
    const label=periodLabel();
    const rail=make('span',null,'interval');
    for(const [cls,x,w] of [['band',b.low,b.high-b.low],['guide',opts.target],['dot',b.fpy]]){
      const part=make('i',null,cls);
      part.style.left=x*100+'%';
      if(w!=null) part.style.width=w*100+'%';
      rail.append(part);
    }
    line.append(make('b',label,'periodLabel'),rail,make('b',pct(b.fpy),'estimate'),
      make('span',b.firstPass+' / '+b.total,'ratio'),make('span',pct(b.low)+' – '+pct(b.high),'limits'),
      make('span',flags[b.flag],'state'));
    line.onclick=()=>{
      focusGroup=b.group;
      focusHeading=()=>'测试轨迹 · '+periodLabel();
      $('traceTitle').textContent=focusHeading();
      $('clearFocus').hidden=false;
      $('query').value=''; $('filter').selectedIndex=0; search();
      $('traceTitle').focus();
    };
    box.append(line);
  }
}
let binStart=0;
function moveBins(step){
  binStart=Math.max(0,Math.min(Math.floor((buckets.length-1)/30)*30,binStart+step));
  drawBins(trendOptions());
}
$('binBack').onclick=()=>moveBins(-30);
$('binNext').onclick=()=>moveBins(30);
$('clearFocus').onclick=()=>{resetFocus();search();};
$('period').onchange=()=>{drawTrends();search();};
for(const k of ['goal','minimum']) $(k).oninput=()=>{drawTrends();search();};
$('trendCSV').onclick=()=>{if(buckets.length) save(YieldTrail.trendCSV(scope,trendOptions()),'trend');};
$('week').onclick=()=>{
  if(!canLoadExample()) return;
  $('clear').click();
  load(Reports.weekDemo(),'七日示例 · 虚构样例',true);
};
function reportModel(){
  const opts=trendOptions();
  if(!report || !scope.length || !opts) return null;
  return Reports.build(scope,{...opts,comparison,single:Boolean(selectedStation()),
    synthetic:report.synthetic,syntheticBase:comparison&&baseline.synthetic,
    warnings:report.warnings.length,baseWarnings:comparison?baseline.warnings:0,
    english:$('language').value==='en'});
}
function refreshBrief(){
  $('preview').textContent='';
  if(!$('brief').open) return;
  const model=reportModel();
  $('saveHtml').disabled=$('saveMd').disabled=!model;
  $('preview').textContent=model?Reports.markdown(model):'请检查趋势参数和有效组数。';
}
$('brief').ontoggle=refreshBrief;
$('language').onchange=refreshBrief;
$('saveMd').onclick=()=>{
  const model=reportModel();
  if(model) save(Reports.markdown(model),'report','md','text/markdown');
};
$('saveHtml').onclick=()=>{
  const model=reportModel();
  if(model) save(Reports.html(model),'report','html','text/html');
};
let fixtureRows=[], fixtureFaults=[];
function clearFixtures(){
  fixtureRows=[]; fixtureFaults=[];
  $('fixturePanel').hidden=true;
  $('fixtureRows').replaceChildren();
  $('fixtureFault').replaceChildren();
  $('fixtureNote').textContent='';
}
function drawFixtures(keepView=false){
  const previous=keepView?$('fixtureFault').value:'-1';
  clearFixtures();
  if(!report.hasFixture) return;
  $('fixturePanel').hidden=false;
  $('fixtureFault').add(new Option('全部首测失败','-1'));
  fixtureFaults=YieldTrail.summarize(scope).pareto.map(([name])=>name);
  fixtureFaults.forEach((v,i)=>$('fixtureFault').add(new Option(display('failure',v)||'未记录失败项',String(i))));
  $('fixtureFault').value=previous;
  renderFixtures();
}
function renderFixtures(){
  if(!report?.hasFixture) return;
  const excluded=Boolean(comparison && !comparison.includeOverlap);
  const fault=fixtureFaults[Number($('fixtureFault').value)]??null;
  fixtureRows=YieldTrail.fixtureSummary(scope,{all:report.units,failure:fault,exclude:excluded?baseline.units:[]});
  const body=$('fixtureRows'); body.replaceChildren();
  let pairs=0,hits=0,unknown=0,conflicts=0;
  for(const row of fixtureRows){
    pairs+=row.total; hits+=row.hits.length; conflicts+=row.conflicts;
    if(!row.fixture) unknown+=row.total;
    const label=$('reveal').checked?(row.fixture||'未归属'):row.fixtureCode;
    const tr=make('tr'), cell=make('td');
    const inspect=make('button',row.hits.length+' / '+row.total,'minor');
    inspect.disabled=!row.hits.length;
    inspect.onclick=()=>{
      focusGroup=row.hits;
      focusHeading=()=>'首测失败 · '+display('station',row.station)+' / '+
        ($('reveal').checked?(row.fixture||'未归属'):row.fixtureCode);
      $('traceTitle').textContent=focusHeading();
      $('clearFocus').hidden=false;
      $('query').value=''; $('filter').selectedIndex=0; search();
      $('traceTitle').focus();
    };
    cell.append(inspect);
    tr.append(make('td',display('station',row.station)),make('td',label),cell,
      make('td',(row.rate*100).toFixed(2)+'%'),make('td',pct(row.low)+' – '+pct(row.high)),make('td',row.moved));
    body.append(tr);
  }
  $('fixtureExport').disabled=!pairs;
  $('fixtureNote').textContent=(comparison?(excluded?'当前 B 批 · 剔除重叠组':'当前 B 批 · 含重叠组'):'当前批次')+
    ' · 选中首测失败 '+hits+' / '+pairs+' 组 · 未归属 '+unknown+' 组（含治具冲突 '+conflicts+' 组）';
}
$('fixtureFault').onchange=()=>{resetFocus();search();renderFixtures();};
$('fixtureExport').onclick=()=>{if(fixtureRows.length) save(YieldTrail.fixtureCSV(fixtureRows),'fixtures');};
$('night').onclick=()=>{
  if(!canLoadExample()) return;
  $('clear').click();
  const shifts=nightShift();
  load(shifts.a,'模拟夜班 A',true);
  $('pin').click();
  load(shifts.b,'模拟夜班 B · 已核对',true);
  const index=fixtureFaults.indexOf('Pressure drift');
  if(index>=0) $('fixtureFault').value=String(index);
  renderFixtures();
  $('fixtureTitle').focus();
};
$('minimum').value='30'; $('goal').value='90';
$('demo').click();
