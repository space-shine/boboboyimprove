/* boboboy 提分工作台 · charts.js —— 纯 SVG 图表 */
/* ===== 14 CHARTS (pure SVG) ===== */
function trendCalc(){
  const ex=sortedExams();
  if(ex.length<2)return null;
  const t0=examT(ex[0]);
  const ts=ex.map(e=>(examT(e)-t0)/864e5);
  const vs=ex.map(e=>e.total);
  const n=ts.length,mt=ts.reduce((a,b)=>a+b)/n,mv=vs.reduce((a,b)=>a+b)/n;
  let sxy=0,sxx=0;
  ts.forEach((t,i)=>{sxy+=(t-mt)*(vs[i]-mv);sxx+=(t-mt)*(t-mt);});
  const slope=sxx?sxy/sxx:0;
  const gkT=(Date.parse(GK)-t0)/864e5;
  const pred=Math.max(0,Math.min(750,mv+slope*(gkT-mt)));
  return {slope,pred,last:vs[vs.length-1],lastT:ts[ts.length-1],gkT};
}
function lineChartSVG(exams,big){
  if(exams.length<2)return '<div class="empty">至少两次模考才能画曲线。手动记一次，或把我给你的 JSON 粘进「导入」。</div>';
  const W=big?740:700,H=big?340:300,L=48,R=64,T=26,B=46;
  const n=exams.length,vals=exams.map(e=>e.total),tgt=DB.goal.total;
  /* 槽位制 X 轴：每场模考一格均匀排开（第 0..n-1 槽），高考线占第 n 槽（最右） */
  const slot=(W-L-R)/n;
  const x=i=>L+i*slot;
  let hi=Math.min(750,Math.ceil((Math.max(...vals)+30)/25)*25);
  let lo=Math.max(0,Math.floor((Math.min(...vals)-30)/25)*25);
  if(hi-lo<60)hi=lo+60;
  const step=hi-lo>=400?100:hi-lo>=200?50:hi-lo>=100?25:20;
  const y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const pts=exams.map((e,i)=>x(i).toFixed(1)+','+y(e.total).toFixed(1)).join(' ');
  /* 按考试次数做趋势回归（每场一场的斜率），外推到高考槽 */
  const mi=(n-1)/2,mv=vals.reduce((a,b)=>a+b)/n;
  let sxy=0,sxx=0;
  vals.forEach((v,i)=>{sxy+=(i-mi)*(v-mv);sxx+=(i-mi)*(i-mi);});
  const slope=sxx?sxy/sxx:0;
  const pred=Math.max(lo,Math.min(hi,Math.max(0,Math.min(750,mv+slope*(n-mi)))));
  let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;background:var(--panel);border:1px solid var(--line);border-radius:12px">';
  for(let v=lo;v<=hi;v+=step){s+='<line x1="'+L+'" y1="'+y(v)+'" x2="'+(W-R)+'" y2="'+y(v)+'" stroke="var(--grid)" stroke-width="1"/><text x="'+(L-8)+'" y="'+(y(v)+4)+'" fill="var(--dim)" font-size="12" text-anchor="end" font-family="monospace">'+v+'</text>';}
  if(tgt>=lo&&tgt<=hi){
    s+='<line x1="'+L+'" y1="'+y(tgt)+'" x2="'+(W-R)+'" y2="'+y(tgt)+'" stroke="var(--dim)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="'+(W-R)+'" y="'+(y(tgt)-6)+'" fill="var(--dim)" font-size="12" text-anchor="end">目标 '+tgt+'</text>';
  }else{
    s+='<text x="'+(W-R)+'" y="'+(T+2)+'" fill="var(--dim)" font-size="12" text-anchor="end">目标 '+tgt+' ↑（图外，差距 '+Math.max(0,tgt-Math.max(...vals))+' 分）</text>';
  }
  const gkX=(W-R).toFixed(1);
  s+='<line x1="'+gkX+'" y1="'+T+'" x2="'+gkX+'" y2="'+(H-B)+'" stroke="var(--warn)" stroke-width="1" stroke-dasharray="3 3"/><text x="'+(W-R-4)+'" y="'+(H-B-8)+'" fill="var(--warn)" font-size="11" text-anchor="end">高考 6/07</text>';
  s+='<line x1="'+x(n-1).toFixed(1)+'" y1="'+y(vals[n-1]).toFixed(1)+'" x2="'+gkX+'" y2="'+y(pred).toFixed(1)+'" stroke="var(--acc2)" stroke-width="1.5" stroke-dasharray="5 4"/>'
    +'<circle cx="'+gkX+'" cy="'+y(pred).toFixed(1)+'" r="4" fill="none" stroke="var(--acc2)" stroke-width="1.5"/>'
    +'<text x="'+(W-R-6)+'" y="'+(y(pred)+15).toFixed(1)+'" fill="var(--acc2)" font-size="11" text-anchor="end">预测 '+Math.round(pred)+(slope>0?' ↑':'')+'</text>';
  exams.forEach((e,i)=>{
    s+='<circle cx="'+x(i).toFixed(1)+'" cy="'+y(e.total).toFixed(1)+'" r="4" fill="var(--acc)"/>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(y(e.total)-10).toFixed(1)+'" fill="var(--tx)" font-size="12" text-anchor="middle" font-family="monospace">'+e.total+'</text>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(H-26)+'" fill="var(--tx)" font-size="11" font-weight="600" text-anchor="middle">'+esc(e.name.length>8?e.name.slice(0,8)+'…':e.name)+'</text>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(H-12)+'" fill="var(--dim)" font-size="10" text-anchor="middle">'+examLabel(e)+'</text>';
  });
  s+='<polyline points="'+pts+'" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  return s;
}
function sparkSVG(sub){
  const exams=sortedExams().filter(e=>e.scores[sub]!=null&&e.scores[sub]!=='');
  const tgt=DB.goal.sub[sub];
  if(!exams.length)return '';
  const vals=exams.map(e=>+e.scores[sub]);
  let hi=Math.min(SUBMAX[sub],Math.ceil((Math.max(...vals)+8)/10)*10);
  let lo=Math.max(0,Math.floor((Math.min(...vals)-8)/10)*10);
  if(hi-lo<20)hi=lo+20;
  const W=220,H=72,L=8,R=8,T=12,B=10;
  const x=i=>L+(exams.length===1?(W-L-R)/2:i*(W-L-R)/(exams.length-1));
  const y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  const pts=vals.map((v,i)=>x(i)+','+y(v).toFixed(1)).join(' ');
  let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%">';
  if(tgt>=lo&&tgt<=hi)s+='<line x1="'+L+'" y1="'+y(tgt)+'" x2="'+(W-R)+'" y2="'+y(tgt)+'" stroke="var(--dim)" stroke-width="1" stroke-dasharray="4 3"/>';
  exams.forEach((e,i)=>s+='<circle cx="'+x(i)+'" cy="'+y(vals[i])+'" r="3" fill="var(--acc)"/>');
  s+='<polyline points="'+pts+'" fill="none" stroke="var(--acc2)" stroke-width="2" stroke-linejoin="round"/></svg>';
  return s;
}
function causeBars(){
  const rows=DB.wrongs.reduce((m,w)=>{const c=w.cause||'未分类';m[c]=(m[c]||0)+1;return m;},{});
  const keys=Object.keys(rows);if(!keys.length)return '<div class="empty">错题本还空着，先记错题才有错因分布。</div>';
  const max=Math.max(...keys.map(k=>rows[k]));
  return keys.map(k=>'<div class="trow"><span>'+esc(k)+'</span><div class="bar" style="max-width:280px"><i class="'+(k==='知识缺漏'||k==='方法不会'?'h':'f')+'" style="flex:'+(rows[k]/max*100)+'"></i></div><b class="mono">'+rows[k]+' 次</b></div>').join('');
}
/* 校排名走势：纵轴排名值，排名越小越靠上；至少两场有校排的模考才画 */
function rankChartSVG(){
  const ex=sortedExams().filter(e=>e.rank);
  if(ex.length<2)return '';
  const W=700,H=210,L=48,R=40,T=22,B=42,n=ex.length;
  const slot=(W-L-R)/n,x=i=>L+i*slot;
  let hi=Math.max(...ex.map(e=>e.rank)),lo=Math.min(...ex.map(e=>e.rank));
  const pad=Math.max(5,Math.round((hi-lo)*0.15));
  hi=hi+pad;lo=Math.max(1,lo-pad);
  const step=Math.max(1,Math.round((hi-lo)/5));
  const y=v=>T+(H-T-B)*((v-lo)/(hi-lo));
  let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;background:var(--panel);border:1px solid var(--line);border-radius:12px">';
  for(let v=lo;v<=hi;v+=step){
    s+='<line x1="'+L+'" y1="'+y(v).toFixed(1)+'" x2="'+(W-R)+'" y2="'+y(v).toFixed(1)+'" stroke="var(--grid)" stroke-width="1"/>'
      +'<text x="'+(L-8)+'" y="'+(y(v)+4).toFixed(1)+'" fill="var(--dim)" font-size="12" text-anchor="end" font-family="monospace">'+v+'</text>';
  }
  s+='<text x="'+(L-8)+'" y="'+(T-8)+'" fill="var(--faint)" font-size="10" text-anchor="end">校排</text>';
  ex.forEach((e,i)=>{
    s+='<circle cx="'+x(i).toFixed(1)+'" cy="'+y(e.rank).toFixed(1)+'" r="4" fill="var(--info)"/>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(y(e.rank)-10).toFixed(1)+'" fill="var(--tx)" font-size="12" text-anchor="middle" font-family="monospace">'+e.rank+'</text>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(H-26)+'" fill="var(--tx)" font-size="11" font-weight="600" text-anchor="middle">'+esc(e.name.length>8?e.name.slice(0,8)+'…':e.name)+'</text>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(H-12)+'" fill="var(--dim)" font-size="10" text-anchor="middle">'+examLabel(e)+'</text>';
  });
  s+='<polyline points="'+ex.map((e,i)=>x(i).toFixed(1)+','+y(e.rank).toFixed(1)).join(' ')+'" fill="none" stroke="var(--info)" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  return s;
}

