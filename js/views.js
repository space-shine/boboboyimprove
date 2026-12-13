/* boboboy 提分工作台 · views.js —— 各页面渲染 */
/* ===== 15 RENDER: EXAM ===== */
function renderExam(){
  const le=latestExam(),d=daysToGK();
  $('#examHero').innerHTML=le
    ?'<div><div class="mini">最新模考</div><div class="big mono">'+le.total+'<small> / 750</small></div><div class="meta">'+esc(le.name)+' · '+examLabel(le)+(le.rank?' · 校排 '+le.rank:'')+'</div></div>'
     +'<div><div class="mini">距目标 '+DB.goal.total+'</div><div class="big mono">'+Math.max(0,DB.goal.total-le.total)+'<small> 分</small></div><div class="meta">需要补的分数</div></div>'
     +'<div><div class="mini">距高考</div><div class="big mono">'+d+'<small> 天</small></div><div class="meta">2027-06-07</div></div>'
    :'<div><div class="big" style="font-size:20px">还没有模考记录</div><div class="meta">手动记一次，或把我在聊天里给你的 JSON 粘进「导入 JSON」</div></div>';
  $('#examChart').innerHTML=lineChartSVG(sortedExams());
  const tr=trendCalc();
  $('#examTrend').innerHTML=tr?('趋势预测：日均 '+(tr.slope>=0?'+':'')+tr.slope.toFixed(2)+' 分 · 按当前斜率外推，高考日 ≈ <b style="color:var(--acc2)">'+Math.round(tr.pred)+'</b> 分 · 要到 670 需日均 <b>'+((DB.goal.total-tr.last)/Math.max(1,tr.gkT-tr.lastT)).toFixed(2)+'</b> 分'+(sortedExams().length<5?' <span style="color:var(--warn)">(仅 '+sortedExams().length+' 场样本，斜率噪声大，预测仅供弱参考)</span>':'')):'';
  $('#sparkRow').innerHTML=SUBS.map(sub=>{
    const exams=sortedExams().filter(e=>e.scores[sub]!=null&&e.scores[sub]!=='');
    const last=exams.length?+exams[exams.length-1].scores[sub]:null;
    const gap=last==null?null:DB.goal.sub[sub]-last;
    return '<div class="spark" data-act="zoomSub" data-id="'+sub+'" title="点击放大看 '+sub+' 的走势"><div class="t"><span>'+sub+' <span class="mini">目标 '+DB.goal.sub[sub]+'</span></span><b>'+(last==null?'—':last)+'</b></div>'
      +(sparkSVG(sub)||'<div class="mini" style="padding:14px 0;text-align:center">暂无该科分数</div>')
      +(gap==null?'':'<div class="mini">差目标 <b>'+(gap<=0?'已过线 +'+(-gap):gap+' 分')+'</b></div>')+'</div>';
  }).join('');
  const ex=[...DB.exams].sort((a,b)=>a.date<b.date?1:-1);
  const rc=rankChartSVG();
  $('#rankHead').hidden=!rc;$('#rankChart').hidden=!rc;
  $('#rankChart').innerHTML=rc;
  $('#examTable').innerHTML=ex.length
    ?'<table><tr><th>日期</th><th>考试</th>'+SUBS.map(s=>'<th>'+s[0]+'</th>').join('')+'<th>总分</th><th>校排</th><th></th></tr>'
      +ex.map(e=>'<tr><td class="mono">'+examLabel(e)+'</td><td>'+esc(e.name)+'</td>'+SUBS.map(s=>'<td class="mono">'+(e.scores[s]==null||e.scores[s]===''?'—':e.scores[s])+'</td>').join('')+'<td class="mono" style="color:var(--acc);font-weight:700">'+e.total+'</td><td class="mono">'+(e.rank||'—')+'</td><td><button class="btn bad sm" data-act="delExam" data-id="'+e.id+'">删</button></td></tr>').join('')
      +'</table>'
    :'<div class="empty">暂无记录</div>';
}

/* ===== 16 RENDER: WRONG ===== */
let FW={sub:'',cause:'',status:'',q:''};
let WSEL=new Set(); // 组卷页手动选题的已勾选集合
function wrongCard(w,opts){
  opts=opts||{};
  const due=w.status<2&&w.next&&w.next<=today();
  const nd=w.next?Math.ceil((Date.parse(w.next)-Date.parse(today()))/864e5):null;
  const nRv=(w.review||[]).length;
  const nextTxt=w.status<2&&w.next?(due?'⚠ 今日复习'+(nd<0?'（过期 '+(-nd)+' 天）':''):'下次 '+w.next.slice(5)+(nd>0?' · '+nd+'天后':'')):'已巩固归档';
  return '<div class="wrow" data-act="openWrong" data-id="'+w.id+'" title="点开看详情">'
    +'<div class="r1"><span class="tag">'+esc(w.subject)+'</span>'+esc(w.topic||'未命名')+'</div>'
    +'<div class="r2"><span class="sttx s'+w.status+'">'+STATUS[w.status]+'</span><span>'+nextTxt+(nRv?' · 已复习 '+nRv+' 次':'')+'</span><span>'+esc(w.cause||'')+(w.pattern?' · '+esc(w.pattern):'')+'</span></div>'
    +'<div class="ops">'+(due
      ?'<button class="btn sm" data-act="passIndep" data-id="'+w.id+'" title="独立完成">✔</button><button class="btn ghost sm" data-act="passRef" data-id="'+w.id+'" title="看了答案才会">△</button><button class="btn bad sm" data-act="failWrong" data-id="'+w.id+'" title="又错了">✘</button>'
      :'')
    +'<button class="btn ghost sm" data-act="editWrong" data-id="'+w.id+'">编辑</button><button class="btn bad sm" data-act="delWrong" data-id="'+w.id+'">删</button></div>'
    +'</div>';
}
/* 艾宾浩斯复习时间轴：一条横线；空心点=艾宾浩斯计划日（下方标 R几+日期），✔/△/✘ 实点=实际复习（上方标日期） */
function reviewLineSVG(w){
  const planned=[];let d=w.date;
  for(let i=0;i<REIV.length;i++){d=addDays(d,REIV[i]);planned.push({r:i+1,d});}
  const events=(w.review||[]).map(r=>typeof r==='string'?{d:r.slice(0,10),ok:'✔'}:{d:r.d,ok:r.ok?(r.indep?'✔':'△'):'✘'});
  const t0=Date.parse(w.date);
  let tMax=Date.parse(planned[planned.length-1].d);
  events.forEach(e=>{const t=Date.parse(e.d);if(t>tMax)tMax=t;});
  if(Date.parse(today())>tMax)tMax=Date.parse(today());
  const span=Math.max(tMax-t0,864e5);
  const mob=window.innerWidth<640;
  const W=mob?640:920,H=mob?150:180,L=34,R=34,Y=74;
  const x=t=>L+(t-t0)/span*(W-L-R);
  let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;background:var(--panel2);border-radius:10px">';
  s+='<line x1="'+L+'" y1="'+Y+'" x2="'+(W-R)+'" y2="'+Y+'" stroke="var(--acc)" stroke-width="2"/>';
  /* 计划日：空心点 + 下方 R几/日期 */
  planned.forEach(p=>{
    const px=x(Date.parse(p.d)).toFixed(1);
    const future=Date.parse(p.d)>Date.parse(today());
    s+='<circle cx="'+px+'" cy="'+Y+'" r="6" fill="var(--panel2)" stroke="'+(future?'var(--acc)':'var(--dim)')+'" stroke-width="1.5"/>'
      +'<text x="'+px+'" y="'+(Y+24)+'" fill="'+(future?'var(--acc)':'var(--dim)')+'" font-size="10" text-anchor="middle">R'+p.r+'</text>'
      +'<text x="'+px+'" y="'+(Y+38)+'" fill="var(--dim)" font-size="9" text-anchor="middle" font-family="monospace">'+p.d.slice(5)+'</text>';
  });
  /* 实际复习：实心标记 + 上方日期；日期和计划日挤在一起时往上错开一档 */
  events.sort((a,b)=>Date.parse(a.d)-Date.parse(b.d));
  let lastX=-999,lastY=0;
  events.forEach(e=>{
    const px=x(Date.parse(e.d));
    const c=e.ok==='✘'?'var(--bad)':'var(--acc)';
    let ly=Y-20;
    if(Math.abs(px-lastX)<46){ly=lastY===Y-20?Y-38:Y-20;}
    s+='<line x1="'+px+'" y1="'+(Y-12)+'" x2="'+px+'" y2="'+(Y+12)+'" stroke="'+c+'" stroke-width="1"/>'
      +'<circle cx="'+px.toFixed(1)+'" cy="'+Y+'" r="10" fill="var(--panel)" stroke="'+c+'" stroke-width="2"/>'
      +'<text x="'+px.toFixed(1)+'" y="'+(Y+4)+'" fill="'+c+'" font-size="11" font-weight="700" text-anchor="middle">'+e.ok+'</text>'
      +'<text x="'+px.toFixed(1)+'" y="'+ly+'" fill="'+c+'" font-size="9" text-anchor="middle" font-family="monospace">'+e.d.slice(5)+'</text>';
    lastX=px;lastY=ly;
  });
  s+='<text x="'+(W-R)+'" y="'+(H-10)+'" fill="var(--dim)" font-size="10" text-anchor="end">间隔 1→2→4→7→15 天</text>';
  s+='</svg>';
  return s;
}
function openWrongView(id){
  const w=DB.wrongs.find(x=>x.id===id);if(!w)return;
  const due=w.status<2&&w.next&&w.next<=today();
  const imgHtml=d=>d?'<img src="'+d+'" onclick="zoomImg(this.src)" alt="图片">':'';
  const backTxt=$('#kpView').classList.contains('on')?'← 返回考点':'← 返回错题本';
  $('#wview').innerHTML='<div class="wvwrap">'
    +'<div class="wvtop"><button class="btn ghost sm" onclick="closeWrongView()">'+backTxt+'</button><span class="wvtitle">'+esc((w.subject)+' · '+(w.topic||'未命名知识点'))+'</span></div>'
    +'<div class="kv">'
    +'<b>状态</b><span class="sttx s'+w.status+'">'+STATUS[w.status]+'</span>'
    +'<b>错因</b><span>'+esc(w.cause||'未分类')+'</span>'
    +'<b>思维模式</b><span>'+esc(w.pattern||'—')+'</span>'
    +'<b>入库日期</b><span>'+w.date+'</span>'
    +(w.status<2&&w.next
      ?'<b>下次复习</b><span>'+(due?'⚠ 今天该复习（'+w.next+'）':w.next)+'</span>'
      :'<b>复习进度</b><span>5 轮完成，已归档</span>')
    +(w.qimg||w.ansimg?'<b>图片</b><span></span><b>题目图</b><span>'+imgHtml(w.qimg)+'</span><b>解法图</b><span>'+imgHtml(w.ansimg)+'</span>':'')
    +'</div>'
    +'<div class="wvops">'+(due
      ?'<button class="btn" data-act="passIndep" data-id="'+w.id+'">✔ 独立通过</button> <button class="btn ghost" data-act="passRef" data-id="'+w.id+'">△ 参考后通过</button> <button class="btn bad" data-act="failWrong" data-id="'+w.id+'">✘ 又错了</button> <button class="btn ghost sm" data-act="editWrong" data-id="'+w.id+'">编辑</button> <button class="btn bad sm" data-act="delWrong" data-id="'+w.id+'">删除</button>'
      :'<span class="mini" style="align-self:center">艾宾浩斯还没排到你复习（'+(w.next?'下次 '+w.next:'')+'），到期那天按钮才会出现</span> <button class="btn ghost sm" data-act="editWrong" data-id="'+w.id+'">编辑</button> <button class="btn bad sm" data-act="delWrong" data-id="'+w.id+'">删除</button>')+'</div>'
    +(w.q?'<div class="blk"><b>题目原文</b>'+esc(w.q)+imgHtml(w.qimg)+'</div>':'')
    +(w.ans?'<div class="blk" style="border-left:3px solid var(--acc)"><b>正确解法</b>'+esc(w.ans)+imgHtml(w.ansimg)+'</div>':'')
    +(w.mine?'<div class="blk" style="border-left:3px solid var(--bad)"><b>我的错解</b>'+esc(w.mine)+'</div>':'')
    +'<h2>艾宾浩斯复习时间轴 <small>空心点=计划日（下方标日期）· 实心点=实际复习（上方标日期）</small></h2>'
    +'<div class="rlinebox">'+reviewLineSVG(w)+'</div>'
    +'</div>';
  $('#wview').classList.add('on');
  document.body.style.overflow='hidden';
}
function closeWrongView(){const v=$('#wview');v.classList.remove('on');v.innerHTML='';if(!$('#kpView').classList.contains('on'))document.body.style.overflow='';}
function zoomImg(src){const lb=$('#lightbox');lb.innerHTML='<img src="'+src+'">';lb.classList.add('on');}
$('#lightbox')?.addEventListener('click',function(){this.classList.remove('on');this.innerHTML='';});
function filterWrongs(){
  FW={sub:$('#fSub').value,cause:$('#fCause').value,status:$('#fStatus').value,q:$('#fQ').value.trim().toLowerCase()};
  let list=[...DB.wrongs].sort((a,b)=>a.date<b.date?1:-1);
  if(FW.sub)list=list.filter(w=>w.subject===FW.sub);
  if(FW.cause)list=list.filter(w=>w.cause===FW.cause);
  if(FW.status==='due')list=list.filter(w=>w.next&&w.next<=today()&&w.status<2);
  else if(FW.status!=='')list=list.filter(w=>String(w.status)===FW.status);
  if(FW.q)list=list.filter(w=>(w.topic+' '+w.q+' '+(w.ans||'')).toLowerCase().includes(FW.q));
  return list;
}
function renderWrong(){
  const dueN=DB.wrongs.filter(w=>w.next&&w.next<=today()&&w.status<2).length;
  const mode=(DB.profile||{}).phone||'';
  $('#wrongHero').innerHTML='<div><div class="mini">错题总量 / 未掌握</div><div class="big mono">'+DB.wrongs.length+'<small> / '+DB.wrongs.filter(w=>w.status===0).length+'</small></div></div>'
    +'<div><div class="mini">今日到期重做</div><div class="big mono" style="color:'+(dueN?'var(--warn)':'var(--acc)')+'">'+dueN+'</div></div>'
    +'<div><div class="mini">距高考</div><div class="big mono">'+daysToGK()+'<small> 天</small></div></div>'
    +'<span style="flex:0 0 auto"><button class="btn" data-act="addWrong">＋ 记错题</button> <button class="btn ghost sm" data-act="aiWrong" title="粘贴 AI 整理好的错题 JSON，可连带图片一起导入">AI 导入错题</button> <button class="btn ghost sm" data-act="printDue">打印'+(mode==='no'?'本周':'今日')+'复习清单</button></span>';
  const dayDue=DB.wrongs.filter(w=>w.next&&w.next<=today()&&w.status<2).sort((a,b)=>(a.next||'')<(b.next||'')?-1:1);
  /* phone=no（在校拿不到手机）时，本周列表要包含已到期和今日到期的，否则这些题哪儿都看不到 */
  const weekDue=(mode==='no'
    ?DB.wrongs.filter(w=>w.next&&w.next<=addDays(today(),7)&&w.status<2)
    :DB.wrongs.filter(w=>w.next&&w.next>today()&&w.next<=addDays(today(),7)&&w.status<2)).sort((a,b)=>(a.next||'')<(b.next||'')?-1:1);
  const weekN=weekDue.length;
  let h='';
  if(mode!=='no')h+='<h2>今日需复习 <small>'+dayDue.length+' 道 · 做完点「✔ 独立通过」</small></h2><div id="dueToday">'+(dayDue.length?dayDue.map(w=>wrongCard(w,{open:true})).join(''):'<div class="empty">今天没有到期的错题。</div>')+'</div>';
  if(mode!=='yes')h+='<h2>本周需复习 <small>'+weekN+' 道 · '+(mode==='no'?'你在校拿不到手机，周末集中处理':'未来 7 天内到期')+'</small></h2><div id="dueWeek">'+(weekDue.length?weekDue.map(w=>wrongCard(w,{})).join(''):'<div class="empty">本周没有将到期的错题。</div>')+'</div>';
  $('#wrongSections').innerHTML=h;
  const fs=$('#fSub'),fc=$('#fCause');
  if(fs.options.length<=1){fs.innerHTML='<option value="">全部学科</option>'+SUBS.map(s=>'<option>'+s+'</option>').join('');}
  if(fc.options.length<=1){fc.innerHTML='<option value="">全部错因</option>'+CAUSES.map(c=>'<option>'+c+'</option>').join('');}
  const list=filterWrongs();
  $('#wrongList').innerHTML=list.length?list.map(w=>wrongCard(w,{})).join(''):'<div class="empty">'+(FW.status==='due'?'今天没有到期的错题，去刷别的。':'没有匹配的错题。记错题的推荐流程：拍照 → AI 对话整理成 JSON → 错题本顶部「AI 导入错题」。')+'</div>';
}

/* ===== 18 RENDER: DIAG ===== */
function renderDiag(){
  const le=latestExam();
  $('#diagHero').innerHTML=le
    ?'<div><div class="mini">最新总分</div><div class="big mono">'+le.total+'</div></div>'
     +'<div><div class="mini">目标 '+DB.goal.total+'（理想 '+DB.goal.ideal+'）</div><div class="big mono">'+Math.max(0,DB.goal.total-le.total)+'<small> 分</small></div><div class="meta">距高考 '+daysToGK()+' 天 · '+(DB.goal.total-le.total<=0?'已过目标线':'按剩余天数每周约需 '+(Math.ceil((DB.goal.total-le.total)/Math.max(1,daysToGK()/7))+' 分')+'的爬升')+'</div></div>'
    :'<div><div class="big" style="font-size:20px">先在「成绩曲线」里录入一次模考</div><div class="meta">有了分数才能对比目标</div></div>';
  $('#diagTable').innerHTML=le?'<table><tr><th>学科</th><th>最新</th><th>目标</th><th>差距</th><th>判定</th></tr>'
    +SUBS.map(s=>{
      const v=le.scores[s],g=DB.goal.sub[s],gap=v==null||v===''?null:g-+v;
      const judge=gap==null?'<span class="mini">无分</span>':gap<=0?'<span class="chip acc">达标</span>':gap<=10?'<span class="chip">接近</span>':'<span class="chip'+(Math.round(gap/10)*10>=30?' bad':'')+'">落后 '+(Math.round(gap/10)*10>=30?'重灾区':gap>20?'重点':'需要补')+'</span>';
      return '<tr><td>'+s+'</td><td class="mono">'+(v==null||v===''?'—':v)+'</td><td class="mono">'+g+'</td><td class="mono">'+(gap==null?'—':(gap>0?'-'+gap:'+'+(-gap)))+'</td><td>'+judge+'</td></tr>';
    }).join('')+'<tr><td><b>总分</b></td><td class="mono"><b>'+le.total+'</b></td><td class="mono"><b>'+DB.goal.total+'</b></td><td class="mono"><b>-'+Math.max(0,DB.goal.total-le.total)+'</b></td><td>'+(DB.goal.total-le.total<=0?'<span class="chip acc">达标</span>':'<span class="chip">未达标</span>')+'</td></tr></table>'
    :'<div class="empty">暂无模考数据</div>';
  $('#diagCause').innerHTML=causeBars();
  const byTop={};
  DB.wrongs.forEach(w=>{if(w.topic){const k=w.subject+'·'+w.topic;(byTop[k]=byTop[k]||[]).push(w);}});
  const weak=Object.keys(byTop).map(k=>({k,ws:byTop[k],un:byTop[k].filter(w=>w.status===0).length,card:DB.topics.find(t=>t.subject+'·'+t.name===k)}))
    .sort((a,b)=>b.un-a.un||b.ws.length-a.ws.length||((a.card?a.card.lv:9)-(b.card?b.card.lv:9)))
    .slice(0,6);
  $('#diagWeak').innerHTML=weak.length?weak.map((x,i)=>'<div class="trow"><span class="n">'+(i+1)+'. '+esc(x.k)+(x.card?' <span class="chip bad">Lv'+x.card.lv+'</span>':'')+'</span><div class="bar">'+[0,1,2,3,4].map(i2=>'<i class="'+(i2<(x.card?x.card.lv:0)?'h':'')+'"></i>').join('')+'</div><span class="mini">'+x.ws.length+' 道错题 · '+x.un+' 未掌握'+(x.card&&x.card.note?' · '+esc(x.card.note):'')+'</span></div>').join(''):'<div class="empty">还没有错题归堆数据，错题进来了这里自动长出来。</div>';
  const bySP={};
  DB.wrongs.forEach(w=>{(bySP[w.subject]=bySP[w.subject]||[]).push(w);});
  $('#diagPat').innerHTML=Object.keys(bySP).length?Object.keys(bySP).map(s=>{
    const m={};
    bySP[s].forEach(w=>{const p=w.pattern||'未标注';if(!m[p])m[p]={n:0,u:0};m[p].n++;if(w.status===0)m[p].u++;});
    const parts=Object.keys(m).map(p=>'<span class="chip '+(m[p].u?'bad':'acc')+'">'+esc(p)+' '+m[p].n+' 道'+(m[p].u?'（'+m[p].u+' 未掌握）':'')+'</span>').join(' ');
    return '<div class="trow"><span class="n">'+esc(s)+'</span><span>'+parts+'</span></div>';
  }).join(''):'<div class="empty">还没有错题，思维短板分析等错题进来后自动生成。</div>';
  $('#diagWeekly').innerHTML=buildWeekly();
}

/* ===== 18b 周报（最近 7 天自动汇总） ===== */
function weeklyStats(){
  const t=Date.parse(today());
  const in7=d=>d&&Date.parse(d)>=t-7*864e5;
  const nw=DB.wrongs.filter(w=>in7(w.date));
  const rvs=[];DB.wrongs.forEach(w=>(w.review||[]).forEach(r=>{if(in7(r.d))rvs.push(r);}));
  const pass=rvs.filter(r=>r.ok).length;
  const due=DB.wrongs.filter(w=>w.status<2&&w.next&&w.next<=today()).length;
  const next7=DB.wrongs.filter(w=>w.status<2&&w.next&&w.next>today()&&w.next<=addDays(today(),7)).length;
  const bySub={};nw.forEach(w=>{bySub[w.subject]=(bySub[w.subject]||0)+1;});
  const topics={};nw.forEach(w=>{if(w.topic){const k=w.subject+'·'+w.topic;topics[k]=(topics[k]||0)+1;}});
  return {nw,rvs,pass,fail:rvs.length-pass,due,next7,bySub,topics,le:latestExam()};
}
function buildWeekly(){
  const s=weeklyStats();
  const rate=s.rvs.length?Math.round(s.pass/s.rvs.length*100)+'%':'—';
  const topT=Object.keys(s.topics).sort((a,b)=>s.topics[b]-s.topics[a]).slice(0,5);
  let h='<table><tr><th>指标</th><th>数值</th></tr>'
    +'<tr><td>本周录入错题</td><td class="mono"><b>'+s.nw.length+'</b> 道'+(Object.keys(s.bySub).length?'（'+Object.keys(s.bySub).map(k=>k+' '+s.bySub[k]).join(' · ')+'）':'')+'</td></tr>'
    +'<tr><td>本周复习</td><td class="mono">'+s.rvs.length+' 次 · 通过 '+s.pass+' / 失败 '+s.fail+'（通过率 '+rate+'）</td></tr>'
    +'<tr><td>当前到期未复习</td><td class="mono" style="color:'+(s.due?'var(--bad)':'var(--tx)')+'">'+s.due+' 道</td></tr>'
    +'<tr><td>未来 7 天将到期</td><td class="mono">'+s.next7+' 道</td></tr>'
    +(s.le?'<tr><td>最新模考</td><td>'+esc(s.le.name)+' '+examLabel(s.le)+' · 总分 <b>'+s.le.total+'</b>'+(s.le.rank?' · 校排 '+s.le.rank:'')+' · 距目标 '+Math.max(0,DB.goal.total-s.le.total)+'</td></tr>':'')
    +'</table>';
  h+=topT.length?'<div class="mini" style="margin-top:10px">本周错题集中考点：'+topT.map(k=>'<span class="chip bad">'+esc(k)+' ×'+s.topics[k]+'</span>').join(' ')+'</div>'
    :'<div class="mini" style="margin-top:10px">本周没有录入错题——这周系统在空转，先把积压的错题补进来。</div>';
  return h;
}
function buildWeeklyText(){
  const s=weeklyStats();
  const rate=s.rvs.length?Math.round(s.pass/s.rvs.length*100)+'%':'—';
  const topT=Object.keys(s.topics).sort((a,b)=>s.topics[b]-s.topics[a]).slice(0,5);
  const lines=['【角色】你是学习教练，说话直接，给可执行安排，不讲空话。','',
    '【周报】截至 '+today()+'，距高考 '+daysToGK()+' 天。',
    '- 本周录入错题 '+s.nw.length+' 道'+(Object.keys(s.bySub).length?'（'+Object.keys(s.bySub).map(k=>k+' '+s.bySub[k]).join('、')+'）':''),
    '- 本周复习 '+s.rvs.length+' 次：通过 '+s.pass+'，失败 '+s.fail+'，通过率 '+rate,
    '- 当前到期未复习 '+s.due+' 道；未来 7 天将到期 '+s.next7+' 道'];
  if(s.le)lines.push('- 最新模考：'+s.le.name+' '+examLabel(s.le)+'，总分 '+s.le.total+'/750'+(s.le.rank?'，校排 '+s.le.rank:'')+'，距目标 '+DB.goal.total+' 还差 '+Math.max(0,DB.goal.total-s.le.total));
  if(topT.length)lines.push('- 本周错题集中考点：'+topT.map(k=>k+'（'+s.topics[k]+' 道）').join('、'));
  lines.push('','【任务】1) 用两三句话点评本周状态（数据说话，不安慰）；2) 指出下周最该优先的 1-2 件事（考虑住校拿不到手机）；3) 如果本周录入为 0，直接批评并给最低可行的录入习惯。');
  return lines.join('\n');
}
function doPrint(list,head,note,extra){
  $('#printArea').innerHTML=buildPrint(list,head,note,extra);
  setTimeout(()=>{
    try{window.print();toast('若刚才没弹出打印预览，请用 Edge/Chrome 直接打开本文件再点打印');}
    catch(e){toast('此浏览器不支持打印，请用 Edge/Chrome 打开本文件后再试',1);}
  },60);
}
function buildPrint(list,head,note,extra){
  list=list||[];
  const le=latestExam();
  let s='<h1>'+(head||'重做清单')+' · '+today()+'</h1><div class="pmeta">'+(DB.profile&&DB.profile.name?DB.profile.name+' · ':'')+'距高考 '+daysToGK()+' 天'+(note?' · '+note:'')+' · 共 '+list.length+' 道</div>'+(extra||'');
  s+='<h2>一、错题重做（只印题目，答案在家里的网页里核对）</h2>';
  s+=list.length?'<ol>'+list.map(w=>'<li><b>'+esc(w.subject)+'</b> <span class="tag">'+esc(w.topic||'')+(w.pattern?' · '+esc(w.pattern):'')+(w.next?' · 原定 '+w.next:'')+'</span><div class="q">'+(esc(w.q)||'（题目未录：回忆该知识点的一道典型题做一遍）')+'</div></li>').join('')+'</ol>':'<p>没有待重做的错题。</p>';
  s+='<h2>二、薄弱知识点（上课和自习时留意）</h2>';
  const byTop={};
  DB.wrongs.forEach(w=>{if(w.topic){const k=w.subject+'·'+w.topic;(byTop[k]=byTop[k]||[]).push(w);}});
  const weak=Object.keys(byTop).map(k=>({k,un:byTop[k].filter(w=>w.status===0).length,card:DB.topics.find(t=>t.subject+'·'+t.name===k)})).sort((a,b)=>b.un-a.un).slice(0,6);
  s+=weak.length?'<ol>'+weak.map(x=>'<li><b>'+esc(x.k)+'</b> <span class="tag">'+x.un+' 道未掌握'+(x.card&&x.card.note?' · '+esc(x.card.note):'')+'</span></li>').join('')+'</ol>':'<p>暂无归堆数据。</p>';
  if(le){
    s+='<h2>三、各科差距（最新 '+le.date+' '+esc(le.name)+'）</h2><table><tr><th>学科</th><th>最新</th><th>目标</th><th>差</th></tr>'
      +SUBS.map(x=>{const v=le.scores[x];return '<tr><td>'+x+'</td><td>'+(v==null||v===''?'—':v)+'</td><td>'+DB.goal.sub[x]+'</td><td>'+(v==null||v===''?'—':(DB.goal.sub[x]-+v))+'</td></tr>';}).join('')
      +'<tr><td><b>总分</b></td><td><b>'+le.total+'</b></td><td><b>'+DB.goal.total+'</b></td><td><b>'+(DB.goal.total-le.total)+'</b></td></tr></table>';
  }
  s+='<div class="pnote">重做完回家在网页里点「✔ 通过 / ✘ 又错了」，下一轮复习间隔（1/2/4/7/15 天）自动排。</div>';
  return s;
}
function buildDiagBrief(){
  const le=latestExam();
  if(!le)return '还没有模考记录。';
  const lines=['【角色】你是一名高考提分教练。说话直接、给可执行安排、不讲空话套话。','',
    '【学生背景】高三在读，平时住校，上课和晚自习期间基本拿不到手机，能用的主要是晚自习和周末。不要建议需要手机或长期在线的方案。',
    '今天是 '+today()+'，距高考 '+daysToGK()+' 天。','','【数据】最新模考：'+le.name+' '+examLabel(le)+'，总分 '+le.total+' / 750'+(le.rank?'，校排 '+le.rank:'')+'，目标 '+DB.goal.total+'（理想 '+DB.goal.ideal+'），差 '+Math.max(0,DB.goal.total-le.total)+' 分。','','各科：目标 / 最新 / 差距'];
  SUBS.forEach(s=>{const v=le.scores[s],g=DB.goal.sub[s];if(v==null||v==='')return;lines.push('- '+s+'：目标 '+g+' / '+v+' / 差 '+(g-+v));});
  const byTopB={};
  DB.wrongs.forEach(w=>{if(w.topic){const k=w.subject+'·'+w.topic;(byTopB[k]=byTopB[k]||[]).push(w);}});
  const weak=Object.keys(byTopB).map(k=>({k,ws:byTopB[k],un:byTopB[k].filter(w=>w.status===0).length,card:DB.topics.find(t=>t.subject+'·'+t.name===k)}))
    .sort((a,b)=>b.un-a.un||b.ws.length-a.ws.length).slice(0,5);
  if(weak.length){lines.push('','薄弱知识点（按未掌握错题数）：');weak.forEach(x=>lines.push('- '+x.k+'：'+x.ws.length+' 道错题，'+x.un+' 道未掌握'+(x.card&&x.card.note?'，'+x.card.note:'')+(x.card?'，当前 Lv'+x.card.lv:'')));}
  const c=DB.wrongs.reduce((m,w)=>{m[w.cause||'未分类']=(m[w.cause||'未分类']||0)+1;return m;},{});
  const cs=Object.keys(c);if(cs.length){lines.push('','错因分布：'+cs.map(k=>k+' '+c[k]+' 次').join('，'));}
  const un=DB.wrongs.filter(w=>w.status===0).length;
  if(un)lines.push('','错题本：共 '+DB.wrongs.length+' 道，未掌握 '+un+' 道。','');
  lines.push('【任务】请基于以上数据回答：','1) 最值得投入的 2 个学科及理由（算投入产出比，不要只看差得多）','2) 本周可执行的一件事（具体到晚自习每天做什么，考虑拿不到手机）','3) 从数据里指出最大的一个风险或盲点。','不许讲空话，不许说“保持心态”“继续努力”这种话。');
  return lines.join('\n');
}

/* ===== 19b 组卷重做（筛选 → 勾选 → 生成） ===== */
let PAPER=[];
/* 表头分级：单科单考点=专项卷；单科多考点=学科综合卷；多科混杂=混合砸题卷 */
function paperMeta(){
  const by={};
  PAPER.forEach(w=>{const s=w.subject||'未分类',t=w.topic||'未命名';by[s]=by[s]||{};by[s][t]=by[s][t]||{n:0,un:0};by[s][t].n++;if((w.status||0)===0)by[s][t].un++;});
  const subs=Object.keys(by);
  let title='混合砸题卷';
  if(subs.length===1){
    const ts=Object.keys(by[subs[0]]);
    title=ts.length===1?'专项卷 · '+subs[0]+' · '+ts[0]:'学科综合卷 · '+subs[0]+'（'+ts.length+' 个考点）';
  }else if(subs.length>1)title='混合砸题卷 · '+subs.length+' 科混编';
  return {by,subs,title};
}
/* 打印用的表头（分类名 + 学科/考点/题数/未掌握表） */
function paperHeadHtml(){
  const m=paperMeta();
  return '<table><tr><th colspan="4" style="text-align:left">'+esc(m.title)+'</th></tr><tr><th>学科</th><th>考点</th><th>题数</th><th>未掌握</th></tr>'
    +m.subs.map(s=>Object.keys(m.by[s]).map(t=>'<tr><td>'+esc(s)+'</td><td>'+esc(t)+'</td><td>'+m.by[s][t].n+'</td><td>'+m.by[s][t].un+'</td></tr>').join('')).join('')+'</table>';
}
/* 组卷页手动选题池：筛选口径与错题本一致，勾选后一键生成试卷 */
let PKF={sub:'',topic:'',status:'',q:''};
function renderPick(){
  const pk=$('#pkSub');if(!pk)return;
  if(pk.options.length<=1){pk.innerHTML='<option value="">全部学科</option>'+SUBS.map(s=>'<option>'+s+'</option>').join('');fillPKTopic();}
  const list=DB.wrongs.filter(w=>(!PKF.sub||w.subject===PKF.sub)
      &&(!PKF.topic||w.topic===PKF.topic||w.subject+'·'+w.topic===PKF.topic)
      &&(PKF.status==='due'?(!!(w.next&&w.next<=today()&&w.status<2)):(PKF.status===''||String(w.status)===PKF.status))
      &&(!PKF.q||(w.topic+' '+(w.q||'')).toLowerCase().includes(PKF.q.toLowerCase())))
    .sort((a,b)=>a.date<b.date?1:-1);
  $('#pickList').innerHTML=list.length?list.map(w=>'<div class="wrow" style="cursor:default"><div class="r1"><input type="checkbox" class="selbox" data-act="selWrong" data-id="'+w.id+'"'+(WSEL.has(w.id)?' checked':'')+' title="选入试卷"><b>'+esc(w.subject)+'</b> · '+esc(w.topic||'未命名')+' <span class="sttx s'+(w.status||0)+'">'+STATUS[w.status||0]+'</span><span class="mini" style="margin-left:auto">'+w.date+'</span></div>'+(w.q?'<div class="mini" style="margin-top:4px;color:var(--dim)">'+esc(w.q.slice(0,60))+(w.q.length>60?'…':'')+'</div>':'')+'</div>').join(''):'<div class="empty">没有匹配的错题。放宽筛选条件，或先去记错题。</div>';
  const go=$('#selGoBtn'),cl=$('#pickClear');
  if(go)go.textContent='用所选 '+WSEL.size+' 道生成试卷';
  if(cl)cl.hidden=!WSEL.size;
}
/* 考点下拉随学科联动：选定学科=展开知识库全部考点（含库外错题考点）；全部学科=有错题的 科·考点 */
function fillPKTopic(){
  const sel=$('#pkTopic');if(!sel)return;
  const sub=$('#pkSub')?$('#pkSub').value:'';
  let pts=[];
  if(sub&&LEARN[sub]&&LEARN[sub].modules){
    LEARN[sub].modules.forEach(m=>(m.points||[]).forEach(p=>pts.push(p.name)));
    DB.wrongs.forEach(w=>{if(w.subject===sub&&w.topic&&!pts.includes(w.topic))pts.push(w.topic);});
  }else{
    DB.wrongs.forEach(w=>{if(w.topic&&!pts.includes(w.subject+'·'+w.topic))pts.push(w.subject+'·'+w.topic);});
  }
  sel.innerHTML='<option value="">全部考点</option>'+pts.map(p=>'<option>'+esc(p)+'</option>').join('');
}
function renderPaper(){
  const hero=$('#paperHero');if(!hero)return;
  hero.innerHTML='<div><div class="mini">错题池</div><div class="big mono">'+DB.wrongs.length+'<small> 道</small></div><div class="meta">筛选 → 勾选 → 生成试卷；可打印重做</div></div>'
    +'<div><div class="mini">当前试卷</div><div class="big mono">'+PAPER.length+'<small> 题</small></div><div class="meta">生成后可打印；答案默认折叠</div></div>'
    +'<div><div class="mini">距高考</div><div class="big mono">'+daysToGK()+'<small> 天</small></div></div>';
  if(!PAPER.length){$('#paperList').innerHTML='<div class="empty">还没生成试卷。在上面筛选并勾选错题，点「用所选生成试卷」。</div>';renderPick();return;}
  const m=paperMeta();
  const head='<div class="card" style="margin-bottom:14px"><b>'+esc(m.title)+'</b><table style="margin-top:8px"><tr><th>学科</th><th>考点</th><th>题数</th><th>未掌握</th></tr>'
    +m.subs.map(s=>Object.keys(m.by[s]).map(t=>'<tr><td>'+esc(s)+'</td><td>'+esc(t)+'</td><td class="mono">'+m.by[s][t].n+'</td><td class="mono" style="color:'+(m.by[s][t].un?'var(--bad)':'var(--tx)')+'">'+m.by[s][t].un+'</td></tr>').join('')).join('')
    +'</table></div>';
  $('#paperList').innerHTML=head
    +'<h2>试卷预览 <small>共 '+PAPER.length+' 题</small> <button class="btn sm" data-act="printPaper" style="margin-left:auto">打印这张卷子</button> <button class="btn ghost sm" data-act="clearPaper">清空</button></h2>'
    +'<div class="card">'+PAPER.map((w,i)=>'<div class="wrow"><div class="r1"><span class="tag mono">'+(i+1)+'</span><b>'+esc(w.subject)+'</b> · '+esc(w.topic||'未命名')+' <span class="sttx s'+(w.status||0)+'">'+STATUS[w.status||0]+'</span></div>'
      +(w.qimg?'<img class="wqimg" src="'+w.qimg+'" alt="题目图">':'')
      +'<div class="pq">'+(esc(w.q)||'（未录题干：图片题凭图作答）')+'</div>'
      +(w.ans?'<details class="pans"><summary>看答案</summary><div>'+esc(w.ans)+'</div></details>':'')
      +(w.mine?'<div class="mini" style="margin-top:6px">上次错在：'+esc(w.mine)+'</div>':'')
      +'</div>').join('')+'</div>';
  renderPick();
}

/* ===== 19 RENDER ALL & TABS ===== */
function updateAvatar(){
  const el=$('#avatarChar'),head=$('#userHead');if(!el)return;
  const on=!!(Sess&&Sess.user);
  if(head)head.textContent=on?('已登录：'+(Sess.user.email||'')):'游客 · 数据仅存本机';
  if(on)el.textContent=(Sess.user.email||'?')[0];
  else{const n=((DB.profile&&DB.profile.name)||'').trim();el.textContent=n?n[0]:'?';}
}
function renderAll(){renderExam();renderWrong();renderDiag();updateAvatar();if(curTab==='learn')renderLearn();if(curTab==='paper')renderPaper();}
let curTab='exam';
function switchTab(v){
  curTab=v;
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  ['exam','wrong','learn','diag','paper'].forEach(k=>{$('#v-'+k).hidden=k!==v;});
  if(v==='learn')renderLearn();
  if(v==='paper')renderPaper();
}

