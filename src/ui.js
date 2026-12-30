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
function problem(text) {
  $('err').textContent=text; $('err').hidden=false; $('panel').hidden=true;
  report=null; scope=[]; filtered=[];
}
function load(data,name,demo=false) {
  version++;
  let next;
  try { next=YieldTrail.analyze(data); }
  catch(e) {
    const [key,detail]=e.message.split(' ');
    problem((messages[key]||'解析失败')+' '+(detail||'')); return;
  }
  report=next;
  $('raw').value=''; $('err').hidden=true; $('panel').hidden=false;
  $('paste').open=false; $('source').textContent=name; $('source').className=demo?'demo':'';
  $('quality').textContent='文件共 '+report.rows+' 行 · 合并 '+report.duplicates+' 条重复 · 排除 '+report.excluded+' 组冲突';
  const codes=report.warnings;
  $('warn').hidden=!codes.length;
  $('warn').textContent='全文件共 '+codes.length+' 处异常。以下为部分有效数据的统计，请修正后重导。\n'+
    codes.slice(0,100).map(w=>'行 '+w.line+(w.other?' 与 '+w.other:'')+'　'+messages[w.code]).join('\n')+
    (codes.length>100?'\n仅列出前 100 处异常。':'');
  $('station').replaceChildren(new Option('全部工站',''));
  for(const s of [...new Set(report.units.map(u=>u.station))].sort()) $('station').add(new Option(s,s));
  render();
}
function bar(el,name,n,total,color) {
  const box=make('div'), label=make('label'), track=make('div',null,'bar '+color);
  label.append(make('span',name),make('b',n+'  ·  '+pct(total?n/total:null)));
  const fill=make('i'); fill.style.width=(total?n/total*100:0)+'%';
  track.append(fill); box.append(label,track); el.append(box);
}
function render() {
  if(!report) return;
  scope=report.units.filter(u=>!$('station').value || u.station===$('station').value);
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
  for(const [name,n] of s.pareto.slice(0,20)) bar($('pareto'),name||'未记录失败项',n,failures,'amber');
  $('filter').selectedIndex=0; $('query').value=''; search();
}
function search() {
  const q=$('query').value.trim().toLowerCase();
  filtered=scope.filter(({unit,path,first,last})=>{
    const pass=first.result==='PASS', final=last.result==='PASS';
    return [true,path.length>1,!pass&&final,!final,pass&&!final][$('filter').selectedIndex] &&
      (!q || unit.toLowerCase().includes(q) || path.some(e=>e.failure.toLowerCase().includes(q)));
  });
  page=0; draw();
}
function draw() {
  $('body').replaceChildren();
  for(const u of filtered.slice(page*size,(page+1)*size)) {
    const tr=make('tr'), path=make('td',null,'path');
    u.path.forEach((e,i)=>{
      const pill=make('span',e.result,'pill'+(e.result==='PASS'?'':' bad'));
      pill.title=e.time+' '+e.failure;
      if(i) path.append(' → ');
      path.append(pill);
    });
    tr.append(make('td',u.unit),make('td',u.station),path,make('td',u.first.failure||'—'),
      make('td',u.last.failure||'—'),make('td',u.last.time,'mono'));
    $('body').append(tr);
  }
  $('page').textContent=filtered.length?'共 '+filtered.length+' 组 · 第 '+(page+1)+' / '+Math.ceil(filtered.length/size)+' 页':'没有匹配的记录';
  $('prev').disabled=!page; $('next').disabled=(page+1)*size>=filtered.length;
  $('export').disabled=!filtered.length;
}
$('station').onchange=render; $('filter').onchange=search; $('query').oninput=search;
$('prev').onclick=()=>{page--; draw();}; $('next').onclick=()=>{page++; draw();};
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([YieldTrail.toCSV(filtered)],{type:'text/csv;charset=utf-8'}));
  const a=make('a'); a.href=url; a.download='YieldTrail-details.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$('demo').onclick=()=>load(DEMO,'演示数据 · 虚构样例',true);
$('run').onclick=()=>load($('raw').value,'粘贴的数据');
$('upload').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  if(!file) return;
  const id=++version;
  $('file').value='';
  if(file.size>12*1024*1024) {problem('超过 12 MiB，请用命令行分析。');return;}
  try {
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(id===version) load(text,file.name);
  } catch {if(id===version) problem('读取失败。请另存为 UTF-8 CSV，或直接从 Excel 粘贴。');}
};
$('demo').click();
