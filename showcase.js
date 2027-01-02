'use strict';
// Rebuild the public example from the same deterministic fixture as the app.
// No input path is accepted. Never generate public examples from local logs.
const yt=require('./src/core.js');
const reports=require('./src/report.js');
const units=yt.analyze(reports.weekDemo()).units;
const model=reports.build(units,{english:true,synthetic:true});
const days=yt.trends(units);
const s=yt.summarize(units);
const pct=x=>(x*100).toFixed(1)+'%';
const x=i=>375+100*i;
const y=v=>Math.round(335-(v-.5)*390);
const line=days.map((d,i)=>x(i)+','+y(d.fpy)).join(' ');
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 410" width="1080" height="410" role="img" aria-labelledby="heading">'+
  '<title id="heading">Seven synthetic days of first-pass yield with 95% Wilson intervals</title>'+
  '<rect width="1080" height="410" rx="20" fill="#0b3039"/>'+
  '<path d="M45 55h10l6-19 8 29 6-18h11" stroke="#71e6c7" stroke-width="4" fill="none" stroke-linejoin="round"/>'+
  '<g font-family="system-ui, sans-serif" fill="#ffffff">';
const text=(a,b,v,size,color='#ffffff',weight=500,anchor='start')=>{
  svg+='<text x="'+a+'" y="'+b+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+v+'</text>';
};
text(100,60,'YieldTrail',27,'white',700);
text(45,123,'FIRST-PASS YIELD',15,'#a5cdc9',650);
text(42,191,pct(s.fpy),62,'#71e6c7',700);
text(46,224,s.firstPass+' / '+s.total+' pairs',20);
text(46,285,'Final yield',16,'#a5cdc9');
text(46,315,pct(s.finalYield)+' after retests',21);
text(46,367,'SYNTHETIC DATA',14,'#a5cdc9',650);
svg+='<rect x="302" y="28" width="750" height="354" rx="16" fill="#f5faf9"/>';
text(333,71,'First pass by day',24,'#0b3039',700);
text(1015,69,'95% Wilson intervals',16,'#385e64',500,'end');
for(const v of [.5,.7,.9,1]){
  svg+='<path d="M360 '+y(v)+'H1016" stroke="'+(v===.9?'#b86431':'#dbe6e7')+'" stroke-dasharray="'+(v===.9?'6 5':'0')+'"/>';
  text(353,y(v)+5,v*100+'%',13,'#446369',500,'end');
}
text(1015,109,'Target 90%  ·  50 pairs per day',15,'#824617',500,'end');
svg+='<polyline points="'+line+'" stroke="#127570" stroke-width="3" fill="none"/>';
days.forEach((d,i)=>{
  const color=d.flag==='alert'?'#ad4325':'#00796c';
  svg+='<path d="M'+x(i)+' '+y(d.low)+'V'+y(d.high)+'" stroke="'+color+'" stroke-opacity=".26" stroke-width="14" stroke-linecap="round"/>'+
       '<circle cx="'+x(i)+'" cy="'+y(d.fpy)+'" r="7" stroke="#fff" stroke-width="2" fill="'+color+'"/>';
  text(x(i)+13,y(d.fpy)+(i===3||i===4?23:-9),Math.round(d.fpy*100)+'%',15,color,700);
  text(x(i),362,'D'+(i+1),15,'#385e64',500,'middle');
});
require('./scripts/artifact.js')('preview.svg',svg+'</g></svg>\n');
require('./scripts/artifact.js')('example-report.md',reports.markdown(model));

// The public comparison must match the English preview with default settings.
const shifts=require('./night-shift.js').nightShift();
const base=yt.analyze(shifts.a), current=yt.analyze(shifts.b);
const night=reports.build(current.units,{english:true,synthetic:true,
  comparison:yt.compare(base.units,current.units),
  warnings:current.warnings.length,baseWarnings:base.warnings.length});
require('./scripts/artifact.js')('night-shift-report.md',reports.markdown(night));

// Render the night-shift case directly from the same comparison as the CLI tour.
const {a,b,focus,rest,overlap}=require('./examples/run.js').tour();
const rate=r=>100*r.hits/r.pairs;
const comparisonBar=(r,name,top,color)=>`
  <text x="446" y="${top}" font-size="21" font-weight="600">${name}</text>
  <text x="728" y="${top}" font-size="20" text-anchor="end">${r.hits} / ${r.pairs}</text>
  <text x="970" y="${top}" font-size="24" font-weight="700" text-anchor="end">${rate(r).toFixed(2)}%</text>
  <rect x="446" y="${top+15}" width="524" height="15" rx="7" fill="#dbe8e8"/>
  <rect x="446" y="${top+15}" width="${524*rate(r)/15}" height="15" rx="7" fill="${color}"/>`;
const chart=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 364" width="1040" height="364" role="img" aria-labelledby="title desc">
  <title id="title">Synthetic night shifts · Extra attempts and first-test pressure drift</title>
  <desc id="desc">Extra attempts rose from ${a.extra} to ${b.extra}. The two bars share a 0 to 15 percent scale.</desc>
  <rect width="1040" height="364" rx="22" fill="#0b3039"/>
  <g font-family="DejaVu Sans, sans-serif" fill="#fff">
    <text x="40" y="54" fill="#8ee6d3" font-size="16" font-weight="700" letter-spacing="2">SYNTHETIC SHIFTS</text>
    <text x="40" y="114" font-size="24">Extra attempts</text>
    <text x="36" y="185" font-size="66" font-weight="700" fill="#83ecd2">${a.extra} → ${b.extra}</text>
    <text x="40" y="243" font-size="19">Final yield</text>
    <text x="40" y="281" font-size="25" font-weight="700">${a.final} → ${b.final}</text>
    <text x="40" y="327" fill="#b4d2d4" font-size="16">${overlap} shared pairs excluded per shift</text>
    <rect x="398" y="20" width="622" height="324" fill="#f5fbfa" rx="16"/>
    <g fill="#103840">
      <text x="446" y="72" font-size="25" font-weight="700">Shift B · First-test pressure drift</text>
${comparisonBar(focus,focus.name,134,'#bf552a')}
${comparisonBar(rest,'Other rigs',225,'#00796c')}
      <text x="446" y="300" fill="#496669" font-size="16">0%</text>
      <text x="970" y="300" fill="#496669" font-size="16" text-anchor="end">15%</text>
    </g>
  </g>
</svg>\n`;
require('./scripts/artifact.js')('examples/night-shift.svg',chart);
