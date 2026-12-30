'use strict';
// Rebuild the public example from the same deterministic fixture as the app.
// No input path is accepted. Never generate public examples from local logs.
const fs=require('node:fs');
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
fs.writeFileSync('preview.svg',svg+'</g></svg>\n');
fs.writeFileSync('example-report.md',reports.markdown(model));
