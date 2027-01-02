'use strict';
// Reports use an allowlist of aggregate fields. Never serialize an input row,
// a filter label, a timestamp, a failure name or a copy of the dashboard.
const Reports = (function(yt) {
  function weekDemo() {
    const rows=['sn,station,time,result,failure'];
    [47,48,46,34,39,47,49].forEach((passes,i)=>{
      const day='2030-06-0'+(i+1);
      for(let n=0;n<50;n++) {
        const prefix=['Sample-'+i+'-'+n,'Demo',day].join(',');
        const fail=n>=passes;
        rows.push(prefix+' 08:'+String(n).padStart(2,'0')+(fail?',FAIL,'+(n%3?'Blue':'Amber'):',PASS,'));
        if(fail && n%2===0) rows.push(prefix+' 09:'+String(n).padStart(2,'0')+',PASS,');
      }
    });
    return rows.join('\n');
  }
  const pct=value=>value==null?'—':(100*value).toFixed(1)+'%';
  const number=value=>Number.isSafeInteger(value) && value>=0 ? value : 0;
  // Use raw deltas from the core, never subtract the rounded display rates.
  function comparisonRates({before,after,delta},english=false) {
    return [
      ['fpy','firstPass','首测良率','FPY'],
      ['finalYield','finalPass','末测良率','Final yield'],
      ['retestRate','retested','复测率','Retest rate']
    ].map(([metric,count,zh,en])=>{
      const rate=s=>s.total?(s[metric]*100).toFixed(2)+'% ('+s[count]+' / '+s.total+')':'—';
      const d=delta[metric]==null?null:Number(delta[metric].toFixed(2));
      const change=d==null?'—':(d>0?'+':'')+d.toFixed(2)+' pp';
      const direction=!d?0:metric==='retestRate'?-d:d;
      return {cells:[english?en:zh,rate(before),rate(after),change],direction};
    });
  }

  function build(units,options={}) {
    const {period='day',min=30,target=.9,comparison,english=false}=options;
    const t=(zh,en)=>english?en:zh;
    const bins=yt.trends(units,{period,min,target});
    const s=yt.summarize(units);
    const alerts=bins.filter(b=>b.flag==='alert').length;
    const small=bins.filter(b=>b.flag==='small').length;
    const example=options.synthetic||options.syntheticBase;
    const warning=number(options.warnings), baseWarning=number(options.baseWarnings);
    const scope=options.single?t('单个工站','One station'):t('全部工站','All stations');
    const title=t('良率与复测报告','Yield and retest review');
    const notes=[
      scope+' · '+t('当前批次全部有效组，忽略轨迹筛选。','All eligible pairs in the current batch, independent of trace filters.'),
      t('首测失败后恢复 ','Recoveries ')+s.recovered+t(' 组，首测通过后转为失败 ',' · Regressions ')+s.regressed+t(' 组。',''),
      t('本文件异常数 ','Current file warnings ')+warning+(comparison?t('，基准文件异常数 ',' · Baseline file warnings ')+baseWarning:'')+
        (warning||baseWarning?t('。有记录被排除，请复核后再使用。','. Partial data. Check excluded records before use.'):''),
    ];
    if(comparison){
      notes[0]=scope+' · '+(s.total?t('概览和趋势统计 B 批全部有效组，不受重叠开关和轨迹筛选影响。',
        'Summary and trends cover all valid B pairs, regardless of overlap or trace filters.'):
        t('当前范围内 B 批没有有效组，无法计算良率或趋势。','No valid pairs in B for this scope. Yield and trends are unavailable.'));
    }
    if(example) notes.unshift(t('含虚构示例数据 · 仅供演示','Includes synthetic data · Demonstration only'));
    const values=[[t('机器 × 工站','Station-unit pairs'),s.total,s.attempts+t(' 次测试',s.attempts===1?' attempt':' attempts')],
      ...[['首测良率','First-pass yield',s.fpy,s.firstPass],['末测良率','Final yield',s.finalYield,s.finalPass],['复测率','Retest rate',s.retestRate,s.retested]]
        .map(([zh,en,v,n])=>[t(zh,en),pct(v),s.total?n+' / '+s.total:'—'])];
    const sections=[];
    if(comparison){
      const {before,after,overlap,includeOverlap}=comparison;
      const removed=includeOverlap?0:overlap;
      const original='A '+(before.total+removed)+' · B '+(after.total+removed);
      const rule=includeOverlap?t('两侧计入','Included on both sides'):t('两侧剔除','Excluded on both sides');
      const explanation=before.total&&after.total?
        t('比率差值按未舍入的比率计算，单位为百分点。','Rate changes use unrounded rates and are in percentage points.'):
        t('至少一侧纳入组数为零，比率差值不可用。仍列出计数差值。','No rate difference is available when either side has zero eligible pairs. Count differences are shown.');
      const rows=[[t('纳入组数','Pairs'),before.total,after.total,after.total-before.total]];
      rows.push(...comparisonRates(comparison,english).map(r=>r.cells));
      const aExtra=yt.extraAttempts(before), bExtra=yt.extraAttempts(after);
      rows.push([t('额外测试次数','Extra attempts'),aExtra,bExtra,bExtra-aExtra]);
      sections.push({
        title:t('批次对比','Batch comparison'),
        note:t('处理重叠前的有效组数 ','Valid pairs before overlap filtering · ')+original+
          t(' · 重叠组数 ',' · Shared pairs ')+overlap+' · '+rule+' · '+explanation,
        head:[t('指标','Metric'),'A','B','B − A'],rows
      });
    }
    const status={small:t('样本少','Small'),alert:t('需排查','Review'),watch:t('待观察','Watch'),met:t('达到目标','Met')};
    const time=period==='hour'?t('小时','Hourly'):t('天','Daily');
    const outcomes=t('共 ','Observed periods ')+bins.length+t(' 个时段，需排查 ',' · Review ')+alerts+t(' 个，样本少 ',' · Small ')+small;
    const details=time+' · '+t('目标 ','Target ')+Number((target*100).toFixed(6))+'% · '+t('最少组数 ','Min. pairs ')+min;
    // Keep the latest eight periods in the brief. Counts cover the entire scope.
    if(s.total || !comparison) sections.push({title:t('首测趋势','First-pass trend'),note:details+' · '+outcomes,
      head:[t('时段','Period'),t('通过 / 组数','Passed / pairs'),'FPY',t('95% 区间','95% interval'),t('状态','Status')],
      rows:bins.slice(-8).map(b=>['#'+b.index,b.firstPass+' / '+b.total,pct(b.fpy),pct(b.low)+' – '+pct(b.high),status[b.flag]])});
    const footer=[
      t('按首测时间分组，表格只列最近 8 个有数据的时段。预警计数覆盖全部时段。','Grouped by first attempt. The table shows up to eight latest observed periods. Review counts cover all periods.'),
      t('达到最少组数且 Wilson 95% 区间上限低于目标时标为需排查。多工站混合可能影响解读。','Review means the minimum is met and the Wilson 95% upper bound is below target. Station mix can affect interpretation.'),
      t('汇总数字也可能敏感，分享前请复核。','Review aggregate values before sharing.')
    ];
    return {title,notes,values,sections,footer,english};
  }

  function markdown(r){
    const rows=(head,data)=>[head,head.map(()=>'---'),...data].map(c=>'| '+c.join(' | ')+' |').join('\n');
    const head=r.english?['Metric','Value','Count']:['指标','数值','计数'];
    return ['# YieldTrail · '+r.title,...r.notes,rows(head,r.values),
      ...r.sections.flatMap(s=>['## '+s.title,s.note,rows(s.head,s.rows)]),...r.footer].join('\n\n')+'\n';
  }

  // Static HTML with no scripts, resources, forms or hidden source data.
  function html(r){
    const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const tag=(name,v)=>'<'+name+'>'+esc(v)+'</'+name+'>';
    const row=(name,values)=>'<tr>'+values.map(v=>tag(name,v)).join('')+'</tr>';
    const cards=r.values.map(([name,value,hint])=>'<article>'+tag('small',name)+tag('b',value)+tag('small',hint)+'</article>').join('');
    const tables=r.sections.map(s=>'<section>'+tag('h2',s.title)+tag('p',s.note)+'<div><table><thead>'+row('th',s.head)+
      '</thead><tbody>'+s.rows.map(c=>row('td',c)).join('')+'</tbody></table></div></section>').join('');
    return '<!doctype html><html lang="'+(r.english?'en':'zh-CN')+'"><meta charset="utf-8">'+
      '<meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
      tag('title','YieldTrail · '+r.title)+'<style>'+
      'body{margin:28px auto;padding:0 5%;max-width:900px;font:14px/1.45 system-ui,sans-serif;color:#183742;font-variant-numeric:tabular-nums}'+
      'header{border-top:5px solid #017862;padding-top:14px;color:#007362;font-weight:bold;letter-spacing:2px}h1,h2{margin:8px 0}p{margin:5px 0}'+
      'main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:20px 0}article{background:#eef8f6;padding:14px;border-radius:9px}b{display:block;font-size:25px;color:#006b5e}'+
      'section{margin:16px 0;break-inside:avoid}div{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}td,th{text-align:left;border-bottom:1px solid #cedcdc;padding:6px}th{color:#216b67}footer{color:#465e67;font-size:12px}'+
      '@media screen and (max-width:650px){main{grid-template-columns:1fr 1fr}h1{font-size:22px}}'+
      '@page{size:A4;margin:13mm}@media print{body{margin:0;padding:0;font-size:10pt}h1{font-size:17pt}h2{font-size:12pt}article{padding:5px}b{font-size:16pt}main,section{margin:9px 0}td,th{padding:4px;white-space:normal;overflow-wrap:anywhere}div{overflow:visible}footer{font-size:8pt}}'+
      '</style><body><header>YieldTrail / 1.0.0-rc.3</header>'+tag('h1',r.title)+r.notes.map(v=>tag('p',v)).join('')+
      '<main>'+cards+'</main>'+tables+'<footer>'+r.footer.map(v=>tag('p',v)).join('')+'</footer></body></html>';
  }
  return {build,html,markdown,weekDemo,comparisonRates};
})(typeof module!=='undefined'?require('./core.js'):YieldTrail);
if(typeof module!=='undefined') module.exports=Reports;
