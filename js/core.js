/* boboboy 提分工作台 · core.js —— 常量/工具/存档/导入导出（最先加载） */
/* ===== 10 SEED & CONFIG ===== */
const LS='boboboy.study.v3', THEME='boboboy.study.v3.theme', GK='2027-06-07';
const ELECS=['物理','化学','生物','政治','历史','地理'];
const SUBMAX={语文:150,数学:150,英语:150,物理:100,化学:100,生物:100,政治:100,历史:100,地理:100};
let SUBS=['语文','数学','英语','物理','化学','生物'];
function rebuildSubs(){
  const sel=(DB.profile&&Array.isArray(DB.profile.subs)&&DB.profile.subs.length===3)?DB.profile.subs:['物理','化学','生物'];
  SUBS=['语文','数学','英语'].concat(sel);
}
const CAUSES=['知识缺漏','方法不会','审题偏差','计算失误','粗心马虎','时间不够'];
const STATUS=['未掌握','重做通过','已巩固'];
const SEED={
  ver:3,
  goal:{total:670,ideal:680,sub:{语文:120,数学:135,英语:135,物理:90,化学:95,生物:95}},
  exams:[],   // {id,date,name,scores:{},total}
  wrongs:[],  // {id,date,subject,topic,pattern,cause,q,ans,mine,status,review:[]}
  topics:[],  // 归纳卡 {id,subject,name,pattern,lv,note}
  patterns:[] // 思维模式库 {id,name,note}
};

/* ===== 10b 思维模式常用词（可自由扩展） ===== */
const PATTERNS=['化归·把陌生变成熟悉','换元 / 代换','数形结合','分类讨论','特殊化与一般化','构造法','方程与函数思想','逆向推导','模型识别','先猜后证'];

/* ===== 11 UTILS ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=()=>new Date().toISOString().slice(0,10);
const daysToGK=()=>Math.max(0,Math.ceil((Date.parse(GK+'T09:00')-Date.now())/864e5));
const addDays=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const REIV=[1,2,4,7,15]; // 艾宾浩斯复习间隔（天）：通过第 n 次后隔 REIV[n] 天再复习
function passWrong(w,ok,indep){
  if(w.next&&w.next>today())return toast('艾宾浩斯还没排到你复习（'+w.next+' 才是复习日），到那天再点',1);
  (w.review=w.review||[]).push({d:today(),ok:ok,indep:!!indep});
  if(ok){
    w.stage=(w.stage||0)+1;
    if(w.stage>=REIV.length){w.status=2;w.next=null;toast('第 '+w.stage+' 次通过，已巩固归档');}
    else{w.status=1;w.next=addDays(today(),REIV[w.stage]);toast('通过，'+REIV[w.stage]+' 天后（'+w.next+'）再复习');}
  }else{
    w.stage=0;w.status=0;w.next=addDays(today(),REIV[0]);
    toast('重排：明天（'+w.next+'）再来一遍');
  }
  save();renderAll();
  if($('#wview').classList.contains('on'))openWrongView(w.id);
}
function toast(m,err){const t=$('#toast');t.textContent=m;t.classList.toggle('err',!!err);t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2200);}
async function copyText(s){try{await navigator.clipboard.writeText(s);}catch(e){const ta=document.createElement('textarea');ta.value=s;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}}

/* ===== 12 STORE ===== */
let DB;
function load(){
  try{DB=JSON.parse(localStorage.getItem(LS))||null;}catch(e){DB=null;}
  if(!DB)DB=JSON.parse(JSON.stringify(SEED));
  DB.goal=Object.assign({},SEED.goal,DB.goal||{});
  DB.goal.sub=Object.assign({},SEED.goal.sub,(DB.goal||{}).sub||{});
  ['exams','wrongs','topics'].forEach(k=>{if(!Array.isArray(DB[k]))DB[k]=SEED[k].map(x=>JSON.parse(JSON.stringify(x)));});
  if(!Array.isArray(DB.patterns)||!DB.patterns.length)DB.patterns=PATTERNS.map(p=>({id:uid(),name:p,note:''}));
  DB.profile=Object.assign({name:'',phone:''},DB.profile||{});
  if(!DB.kp)DB.kp={}; // 学习模块考点掌握度覆写，键=科目·考点id，值={base:0-100}
  if(!DB.suggests)DB.suggests=[]; // 学习页「建议增补」队列：攒着让 AI 合并进知识库
  rebuildSubs();
}
function save(){try{localStorage.setItem(LS,JSON.stringify(DB));}catch(e){toast('本地存储满了（图片太多），云端推送不受影响',1);}}
const examTotal=e=>SUBS.reduce((s,k)=>s+(+e.scores[k]||0),0);
const examT=e=>Date.parse(e.date)+(e.d1&&e.d1>e.date?(Date.parse(e.d1)-Date.parse(e.date))/2:0);
const examLabel=e=>e.date.slice(5)+(e.d1&&e.d1>e.date?'~'+e.d1.slice(8):'');
const sortedExams=()=>[...DB.exams].sort((a,b)=>examT(a)-examT(b));
const latestExam=()=>{const s=sortedExams();return s.length?s[s.length-1]:null;};

/* ===== 13 IMPORT / EXPORT ===== */
/* imgMap：文件名(小写,可含/不含扩展名)→dataURL，由导入抽屉从所选图片文件构建 */
function parseImport(text,imgMap){
  let d;try{d=JSON.parse(text);}catch(e){toast('JSON 解析失败：'+e.message,1);return;}
  const items=Array.isArray(d)?d:(Array.isArray(d.items)?d.items:[d]);
  let n={exam:0,wrong:0,topic:0,kp:0},miss=0;
  const getImg=v=>{if(!v)return '';if(/^data:/.test(v))return v;if(!imgMap)return '';return imgMap[String(v).toLowerCase()]||imgMap[String(v).replace(/\.[^.]+$/,'').toLowerCase()]||'';};
  for(const it of items){
    if(it.type==='exam'&&it.scores){const d0=it.d0||it.date||today();
      DB.exams.push({id:uid(),date:d0,d1:it.d1||null,name:it.name||'模考',
        scores:Object.assign({},it.scores),total:0,
        rank:(it.rank==null||it.rank==='')?null:+it.rank,
        raw:(it.raw&&typeof it.raw==='object')?Object.assign({},it.raw):null});n.exam++;}
    else if(it.type==='wrong'&&it.subject){
      const qi=getImg(it.qimg),ai=getImg(it.ansimg);
      if(it.qimg&&!qi)miss++;if(it.ansimg&&!ai)miss++;
      DB.wrongs.push({id:uid(),date:it.date||today(),subject:it.subject,topic:it.topic||'',pattern:it.pattern||'',cause:CAUSES.includes(it.cause)?it.cause:(it.cause||'知识缺漏'),q:it.q||'',ans:it.ans||'',mine:it.mine||'',qimg:qi,ansimg:ai,status:0,stage:0,next:addDays(it.date||today(),REIV[0]),review:[]});n.wrong++;}
    else if(it.type==='topic'&&it.subject&&it.name){DB.topics.push({id:uid(),subject:it.subject,name:it.name,pattern:it.pattern||'',lv:Math.min(5,Math.max(0,+it.lv||0)),note:it.note||''});n.topic++;}
    else if(it.type==='kp'&&it.subject&&it.topic){applyKpDelta(it.subject,it.topic,+it.delta||0);n.kp++;}
  }
  DB.exams.forEach(e=>e.total=examTotal(e));
  save();renderAll();
  toast('导入完成：模考 '+n.exam+' 条，错题 '+n.wrong+' 条，知识点 '+n.topic+' 条，掌握度调整 '+n.kp+' 条'+(miss?'（注意：'+miss+' 张图片没匹配到文件名）':''));
}
/* AI 录入流程里的掌握度增减：按考点名精确匹配知识库，把 delta 累加到人工基础分上 */
function applyKpDelta(sub,topic,delta){
  if(!delta)return;
  const d=(typeof LEARN!=='undefined')&&LEARN&&LEARN[sub];
  if(!d||!d.modules){toast('「'+sub+'」知识库未加载，考点「'+topic+'」的掌握度调整被跳过',1);return;}
  let kp=null;
  d.modules.forEach(m=>{(m.points||[]).forEach(p=>{if(p.name===topic)kp=p;});});
  if(!kp){toast('考点「'+topic+'」不在'+sub+'知识库里，掌握度调整被跳过（检查名称是否一字不差）',1);return;}
  const key=sub+'·'+kp.id;
  const cur=(DB.kp[key]&&DB.kp[key].base!=null)?DB.kp[key].base:(kp.lv!=null?kp.lv*20:60);
  DB.kp[key]=Object.assign({},DB.kp[key],{base:Math.max(0,Math.min(100,Math.round(cur+delta)))});
}
function exportJSON(){
  const blob=new Blob([JSON.stringify({ver:DB.ver,goal:DB.goal,exams:DB.exams,wrongs:DB.wrongs,topics:DB.topics,patterns:DB.patterns,profile:DB.profile,kp:DB.kp,suggests:DB.suggests},null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='boboboy-提分数据备份-'+today()+'.json';a.click();URL.revokeObjectURL(a.href);
}

