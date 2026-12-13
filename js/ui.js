/* boboboy 提分工作台 · ui.js —— 弹层/表单/事件绑定/引导页 */
/* ===== 20 DRAWER ===== */
let drawerSave=null;
function openDrawer(title,body,onSave){$('#dTitle').textContent=title;$('#dBody').innerHTML=body;$('#drawer').classList.add('on');drawerSave=onSave;document.body.style.overflow='hidden';}
function closeDrawer(){$('#drawer').classList.remove('on');drawerSave=null;
  if(!['wview','authView','setupView','chartView'].some(id=>$('#'+id).classList.contains('on')))document.body.style.overflow='';}
const fv=id=>{const el=$('#'+id);return el?el.value.trim():'';};
function lvsel(name,val){return '<div class="lvsel" data-name="'+name+'">'+[0,1,2,3,4,5].map(v=>'<button type="button" data-v="'+v+'" class="'+(+val===v?'on':'')+'">'+v+'</button>').join('')+'</div>';}
function selOpt(list,cur){return list.map(o=>'<option'+(o===cur?' selected':'')+'>'+o+'</option>').join('');}

function drawerProfile(){
  const p=DB.profile||{};
  const cur=Array.isArray(p.subs)?p.subs:null;
  openDrawer('个人设置',
    '<div class="fld"><label>你的名字（打印清单抬头用，以后跟云端账号走）</label><input id="pfName" value="'+esc(p.name||'')+'"></div>'
    +'<div class="fld"><label>在学校能不能拿到手机？</label><select id="pfPhone">'
    +'<option value=""'+(p.phone===''?' selected':'')+'>未设置（今日和本周都显示）</option>'
    +'<option value="yes"'+(p.phone==='yes'?' selected':'')+'>能（错题本显示「今日需复习」）</option>'
    +'<option value="no"'+(p.phone==='no'?' selected':'')+'>不能（错题本显示「本周需复习」，周末集中做）</option>'
    +'</select></div>'
    +'<div class="fld"><label>选考科目（6 选 3，语数英固定；改了以后单科走势/目标/表格都跟着变）</label>'
    +'<div class="mini" style="margin-bottom:6px">当前分科：'+(cur?cur.join(' / '):'未设置')+'</div>'
    +'<div class="elecbox">'+ELECS.map(s=>'<button data-s="'+s+'" class="'+(cur&&cur.includes(s)?'on':'')+'" onclick="toggleElec(this)">'+s+' · 满分 100</button>').join('')+'</div>'
    +'<div class="mini elecmsg">已选 '+(cur?cur.length:0)+' / 3 门</div></div>',
    ()=>{
      DB.profile.name=fv('pfName');DB.profile.phone=fv('pfPhone');
      const sel=[...document.querySelectorAll('#dBody .elecbox button.on')].map(b=>b.dataset.s);
      if(sel.length!==3)return toast('选考科目要选满 3 门，现在是 '+sel.length+' 门',1),false;
      if(!cur||sel.join()!==cur.join()){
        DB.profile.subs=sel;rebuildSubs();
        sel.forEach(s=>{if(DB.goal.sub[s]==null)DB.goal.sub[s]=95;});
        DB.goal.total=SUBS.reduce((a,s)=>a+(DB.goal.sub[s]||0),0);
      }
      save();renderAll();toast('已保存');return true;
    });
}
function drawerExam(){
  const d=new Date().toISOString().slice(0,10);
  /* 再选科目才有"赋分前原始分"（首选科目物理/历史成绩即原始分） */
  const RAW_SUBS=((DB.profile&&DB.profile.subs)||[]).filter(s=>s!=='物理'&&s!=='历史');
  openDrawer('记一次模考',
    '<div class="frow">'
    +'<div class="fld"><label>开始日期</label><input id="eD0" type="date" value="'+d+'"></div>'
    +'<div class="fld"><label>结束日期</label><input id="eD1" type="date"></div></div>'
    +'<div class="mini" style="margin:-6px 0 12px">连考 2–3 天就填结束日期；单日考试结束日期留空。</div>'
    +'<div class="frow">'
    +'<div class="fld"><label>考试名称</label><input id="eName" placeholder="如：市一模 / 月考"></div>'
    +'<div class="fld"><label>校排名（可选）</label><input id="eRank" type="number" inputmode="numeric" placeholder="如 170"></div></div>'
    +'<div class="frow">'+SUBS.map(s=>'<div class="fld"><label>'+s+'（满分 '+SUBMAX[s]+'）</label><input id="e_'+s+'" type="number" inputmode="numeric" placeholder="'+DB.goal.sub[s]+'为目标"></div>').join('')+'</div>'
    +(RAW_SUBS.length?'<div class="mini" style="margin:-6px 0 4px">再选科目赋分前原始分（可选，只存档不参与总分和曲线）</div><div class="frow">'+RAW_SUBS.map(s=>'<div class="fld"><label>'+s+' 原始分</label><input id="r_'+s+'" type="number" inputmode="numeric"></div>').join('')+'</div>':''),
    ()=>{
      const sc={};let bad=false;
      SUBS.forEach(s=>{const v=fv('e_'+s);if(v===''){bad=true;return;}const n=+v;if(isNaN(n)||n<0||n>SUBMAX[s]){bad=true;return;}sc[s]=n;});
      if(bad||Object.keys(sc).length<1)return toast('六科分数都要填，且不超过对应满分',1),false;
      if(!fv('eName'))return toast('填一下考试名称',1),false;
      const d0=fv('eD0')||today(),d1=fv('eD1');
      if(d1&&d1<d0)return toast('结束日期不能早于开始日期',1),false;
      const rankV=fv('eRank'),rank=(rankV!==''&&!isNaN(+rankV))?+rankV:null;
      const raw={};RAW_SUBS.forEach(s=>{const v=fv('r_'+s);if(v!==''&&!isNaN(+v))raw[s]=+v;});
      DB.exams.push({id:uid(),date:d0,d1:d1||null,name:fv('eName'),scores:sc,rank:rank,raw:Object.keys(raw).length?raw:null,total:0});
      DB.exams.forEach(e=>e.total=examTotal(e));
      save();renderAll();toast('已记录，曲线按'+(d1?'考试区间中点':'当天')+'落位');return true;
    });
}
function drawerAIExam(){
  openDrawer('AI 导入模考',
    '<div class="fld"><label>把 AI 识别成绩单后输出的 JSON 粘到这里（可一次粘数组）</label>'
    +'<textarea id="iJson" style="min-height:170px;font-family:ui-monospace,monospace" placeholder=\'[{"type":"exam","date":"2026-12-05","name":"市一模","rank":123,"scores":{"语文":110,"数学":100,"英语":105,"物理":70,"化学":75,"生物":80}}]+\'></textarea></div>'
    +'<div class="fld"><label>还没让 AI 识别？先把提示词复制去聊天</label><button type="button" class="btn" data-act="copyAIExamPrompt">复制 AI 识别考试录入提示词</button>'
    +'<div class="mini" style="margin-top:6px">连着成绩单照片一起发给 AI，它逐格识别并算术校验，输出 JSON——粘回上面保存。</div></div>',
    ()=>{const t=fv('iJson');if(!t)return toast('先粘贴 JSON',1),false;parseImport(t);return true;});
}
function drawerAIWrong(){
  openDrawer('AI 导入错题',
    '<div class="fld"><label>把 AI 整理好的错题 JSON 粘到这里（可一次粘数组）</label>'
    +'<textarea id="iJson" style="min-height:160px;font-family:ui-monospace,monospace" placeholder=\'[{"type":"wrong","subject":"数学","topic":"…","q":"…","qimg":"题目简称.jpg"}]+\'></textarea></div>'
    +'<div class="fld"><label>题目带图 / 图表 / 几何图？把图片文件和 JSON 一起选进来（文件名要和 JSON 里写的 qimg/ansimg 对上）</label>'
    +'<input type="file" id="iImgs" multiple accept="image/*" style="font-size:12px"><div id="imgList" class="mini" style="margin-top:4px"></div></div>'
    +'<div class="fld"><label>还没让 AI 整理？先把提示词复制去聊天</label><button type="button" class="btn" data-act="copyAIPrompt">复制 AI 错题录入提示词</button>'
    +'<div class="mini" style="margin-top:6px">连着错题照片发给 AI，它按考点清单归类、逐条问细节，输出 JSON——粘回上面保存。</div></div>',
    ()=>{
      const t=fv('iJson');if(!t)return toast('先粘贴 JSON',1),false;
      const files=$('#iImgs')&&$('#iImgs').files?[...$('#iImgs').files]:[];
      if(!files.length){parseImport(t);return true;}
      /* 图片压缩转 base64 后按文件名（忽略扩展名）建立映射，再交给 parseImport 匹配 */
      Promise.all(files.map(f=>new Promise(res=>pickImg(f,d=>res({name:f.name,d:d}))))).then(list=>{
        const map={};
        list.forEach(x=>{map[x.name.toLowerCase()]=x.d;map[x.name.replace(/\.[^.]+$/,'').toLowerCase()]=x.d;});
        parseImport(t,map);
        closeDrawer();
      });
      return false;
    });
  $('#iImgs').addEventListener('change',e=>{
    const names=[...e.target.files].map(f=>f.name);
    $('#imgList').textContent=names.length?('已选 '+names.length+' 张：'+names.join('、')):'';
  });
}
/* AI 错题录入提示词：角色 + 工作流 + JSON 契约 + 全量考点清单（知识库更新后重新复制即为最新） */
function buildAIPrompt(){
  const lines=['【角色】你是错题录入助手。用户会发来一张或多张错题照片/截图，你的任务是把它们整理成「提分工作台」的导入 JSON。','','【工作流程（必须逐步执行）】',
    '1. 逐张读图：识别学科、题目原文、正确答案、用户的作答（如有）。看不清或识别不了的地方必须先问用户，不许编。',
    '2. 对每道题逐步向用户确认（一次只问一两个问题）：① 你卡在哪一步 / 当时是怎么想的？② 属于哪种错因（知识缺漏 / 方法不会 / 审题偏差 / 计算失误 / 粗心马虎 / 时间不够）？③ 这道题考的是哪个考点（从下面的考点清单里挑，拿不准就给 2-3 个候选让用户选）。',
    '3. 全部确认完后，只输出一个 JSON 代码块，不要附加解释文字。','',
    '【输出格式】一个数组，每项是以下类型之一：',
    '- 错题：{"type":"wrong","date":"YYYY-MM-DD","subject":"学科","topic":"考点清单里的原文名称（一字不差）","pattern":"思维模式（从这些里选：'+DB.patterns.map(p=>p.name).join(' / ')+'）","cause":"错因（从这些里选：'+CAUSES.join(' / ')+'）","q":"题目原文（太长可精简，但保留全部条件和问题）","ans":"正确解法的关键步骤","mine":"我的错法 / 错在哪一步"}',
    '- 题目含图 / 图表 / 几何图：让用户把图单独拍下来并按「题目简称.jpg」命名，在该条错题里加 "qimg":"文件名.jpg"（不带路径，和用户之后在导入框里选的图片文件名一致），q 里写清图的说明（如「如下图，△ABC 中…」）；纯文字题不要写 qimg。解答有配图同理用 "ansimg"。',
    '- 掌握度调整：{"type":"kp","subject":"学科","topic":"考点名","delta":-10}（delta 限制 -30~+30：概念不懂 / 完全不会 -15~-30；计算失误 / 粗心 -5~-10；弄懂补上 +5~+10）',
    '- 模考：{"type":"exam","date":"YYYY-MM-DD","name":"考试名","rank":校排名,"scores":{"语文":110,"数学":100,"英语":105,"物理":70,"化学":75,"生物":80},"raw":{"化学":45,"生物":71}}（rank 可选；raw=再选科目赋分前原始分，可选）','',
    '【考点清单（topic 只能从这里选；格式为 模块名: 考点1 / 考点2 …）】'];
  LEARN_SUBS.forEach(s=>{const d=LEARN[s];if(!d||!d.modules)return;
    lines.push('','# '+s);
    d.modules.forEach(m=>{lines.push(m.name+': '+(m.points||[]).map(p=>p.name).join(' / '));});
  });
  lines.push('','【注意】date 用今天 '+today()+' 或用户说的日期；一张照片多道题就输出多个条目；宁可多问一句，不要猜。');
  return lines.join('\n');
}
/* AI 成绩单识别提示词：读成绩单照片 → 逐格识别 → 算术交叉校验 → 输出 exam JSON */
function buildAIExamPrompt(){
  const raws=((DB.profile&&DB.profile.subs)||[]).filter(s=>s!=='物理'&&s!=='历史');
  return ['【角色】你是成绩单录入助手。用户会发来成绩单照片（可能是手写表格或官方成绩单），你的任务是转成「提分工作台」的导入 JSON。','',
    '【要求】',
    '1. 逐格识别：总分 / 校排名 / 各科分数（'+SUBS.map(s=>s+'（满分 '+SUBMAX[s]+'）').join('、')+'）。手写字看不清就问用户，不许猜。',
    '2. 算术交叉校验：六科相加应等于总分；如果有「原始分 / 赋分」两套分数，两套各自相加应等于各自的原始总分 / 赋分总分。校验对不上时明确指出哪个格子可疑，让用户拍板，不许擅自选一个。',
    '3. 分数口径：再选科目（'+(raws.length?raws.join('、'):'化学、生物')+'）用赋分后的分数进 scores，赋分前原始分放进 raw；首选科目（物理）直接用原始分。',
    '4. 日期：照片上通常没有考试日期，必须逐场问用户实际日期（精确到日），不许编。',
    '5. 最后只输出一个 JSON 代码块，不要附加解释：[{"type":"exam","date":"YYYY-MM-DD","name":"考试名","rank":校排名,"scores":{"语文":112,"数学":75,"英语":90.5,"物理":46,"化学":76,"生物":80},"raw":{"化学":45,"生物":71}}]（rank / raw 没有就省略该字段）。','',
    '【注意】照片里多余的列（班级排名、无关科目等）忽略；多张照片多场考试输出多个条目，按日期从早到晚排序。'].join('\n');
}
/* 图片压缩：最长边 900px，JPEG 0.72，够清晰且不撑爆 localStorage */
function pickImg(file,cb){
  if(!file)return;
  const fr=new FileReader();
  fr.onload=()=>{
    const img=new Image();
    img.onload=()=>{
      const k=Math.min(1,900/Math.max(img.width,img.height));
      const c=document.createElement('canvas');
      c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      cb(c.toDataURL('image/jpeg',0.72));
    };
    img.src=fr.result;
  };
  fr.readAsDataURL(file);
}
function imgPrev(id,img){
  $('#'+id).innerHTML=img?'<img src="'+img+'" style="max-width:140px;border-radius:6px;border:1px solid var(--line);display:block;margin-top:6px"> <button type="button" class="btn bad sm" onclick="this.parentNode.innerHTML=\'\';window[\'_clr'+id+'\']&&window[\'_clr'+id+'\']()">移除</button>':'';
}
function drawerWrong(id){
  const w=id?DB.wrongs.find(x=>x.id===id):null;
  let qImg=w&&w.qimg||null,aImg=w&&w.ansimg||null;
  window['_clrimgPrevQ']=()=>{qImg=null;};
  window['_clrimgPrevA']=()=>{aImg=null;};
  openDrawer(w?'编辑错题':'记一道错题',
    '<div class="frow">'
    +'<div class="fld"><label>学科</label><select id="wSub">'+selOpt(SUBS,w?w.subject:'')+'</select></div>'
    +'<div class="fld"><label>错因</label><select id="wCause">'+selOpt(CAUSES,w?w.cause:'知识缺漏')+'</select></div></div>'
    +'<div class="fld"><label>知识点标签（从知识库选，也可手填补充）</label><select id="wTopicSel" style="margin-bottom:4px"><option value="">— 先选学科再选考点 —</option></select><input id="wTopic" value="'+esc(w?w.topic:'')+'" placeholder="下拉选考点，或手填补充"></div>'
    +'<div class="fld"><label>思维模式（必选：这道题该用什么思维）</label><select id="wPat">'+(function(){
        const cur=w?w.pattern:'';const names=DB.patterns.map(p=>p.name);
        if(cur&&!names.includes(cur))names.push(cur);
        return '<option value="">— 必须选一个 —</option>'+names.map(n=>'<option'+(cur===n?' selected':'')+'>'+esc(n)+'</option>').join('');
      })()+'</select></div>'
    +'<div class="fld"><label>题目原文（必填，和题目图片至少有一样）</label><textarea id="wQ">'+esc(w?w.q:'')+'</textarea>'
      +'<label style="margin-top:8px">题目图片（拍照/截图，可选）</label><input type="file" accept="image/*" id="wQImgF" style="font-size:12px"><div id="imgPrevQ"></div></div>'
    +'<div class="fld"><label>正确解法</label><textarea id="wAns">'+esc(w?w.ans:'')+'</textarea>'
      +'<label style="margin-top:8px">解法图片（可选）</label><input type="file" accept="image/*" id="wAImgF" style="font-size:12px"><div id="imgPrevA"></div></div>'
    +'<div class="fld"><label>我的错解 / 错在哪</label><textarea id="wMine">'+esc(w?w.mine:'')+'</textarea></div>'
    +'<div class="fld"><label>日期</label><input id="wDate" type="date" value="'+(w?w.date:today())+'"></div>'
    +'<div class="fld"><label>想拍照录错题，不想手写这些字段？</label><button type="button" class="btn" data-act="copyAIPrompt">复制 AI 错题录入提示词</button>'
    +'<div class="mini" style="margin-top:6px">复制提示词 → 和错题照片一起发给 AI → AI 逐步问你细节 → 输出 JSON → 去「导入 JSON」粘贴保存。</div></div>',
    ()=>{
      const o={subject:fv('wSub'),cause:fv('wCause'),topic:fv('wTopic'),pattern:fv('wPat'),q:fv('wQ'),ans:fv('wAns'),mine:fv('wMine'),date:fv('wDate')||today(),qimg:qImg,ansimg:aImg};
      if(!o.subject)return toast('选学科',1),false;
      if(!o.topic)return toast('知识点标签必填',1),false;
      if(!o.pattern)return toast('思维模式必选——这是这套系统的核心',1),false;
      if(!o.q&&!o.qimg)return toast('题目原文和题目图片至少填一样',1),false;
      if(w)Object.assign(w,o);else DB.wrongs.push(Object.assign({id:uid(),status:0,stage:0,next:addDays(o.date||today(),REIV[0]),review:[]},o));
      save();renderAll();if($('#wview').classList.contains('on'))openWrongView(w?w.id:null);toast('错题已入库');return true;
    });
  $('#wQImgF').addEventListener('change',e=>pickImg(e.target.files[0],d=>{qImg=d;imgPrev('imgPrevQ',d);}));
  $('#wAImgF').addEventListener('change',e=>pickImg(e.target.files[0],d=>{aImg=d;imgPrev('imgPrevA',d);}));
  if(qImg)imgPrev('imgPrevQ',qImg);
  if(aImg)imgPrev('imgPrevA',aImg);
  /* 知识点标签联动：学科变了 → 考点下拉选项变 */
  function fillKpSel(){
    const sub=$('#wSub').value;
    const sel=$('#wTopicSel');
    const d=LEARN[sub];
    if(!d||!d.modules){sel.innerHTML='<option value="">该科知识库未建</option>';return;}
    const cur=w?w.topic:'';
    let opts='<option value="">— 从知识库选考点 —</option>';
    d.modules.forEach(m=>{
      opts+='<optgroup label="'+esc(m.name)+'">';
      (m.points||[]).forEach(p=>{opts+='<option value="'+esc(p.name)+'"'+(cur===p.name?' selected':'')+'>'+esc(p.name)+'</option>';});
      opts+='</optgroup>';
    });
    sel.innerHTML=opts;
  }
  $('#wSub').addEventListener('change',fillKpSel);
  $('#wTopicSel').addEventListener('change',e=>{if(e.target.value)$('#wTopic').value=e.target.value;});
  fillKpSel();
}
function drawerGoal(){
  openDrawer('目标分数拆分',
    '<div class="mini" style="margin-bottom:12px">总分目标拆到每科。六科之和就是总分目标。</div>'
    +'<div class="frow">'+SUBS.map(s=>'<div class="fld"><label>'+s+' 目标（满分 '+SUBMAX[s]+'）</label><input id="g_'+s+'" type="number" value="'+DB.goal.sub[s]+'"></div>').join('')+'</div>'
    +'<div class="fld"><label>理想总分</label><input id="gIdeal" type="number" value="'+DB.goal.ideal+'"></div>',
    ()=>{
      let sum=0,bad=false;
      SUBS.forEach(s=>{const n=+fv('g_'+s);if(isNaN(n)||n<0||n>SUBMAX[s]){bad=true;return;}DB.goal.sub[s]=n;sum+=n;});
      if(bad)return toast('每科目标要在 0 到满分之间',1),false;
      DB.goal.total=sum;DB.goal.ideal=+fv('gIdeal')||DB.goal.ideal;
      save();renderAll();toast('目标已更新：总分 '+sum);return true;
    });
}

/* ===== 21b 建议增补（学习页 → 攒条目 → 复制提示词发 AI 合并进知识库） ===== */
function skFillMods(){
  const sub=fv('skSub'),sel=$('#skMod');
  if(!sel)return;
  const mods=(LEARN[sub]&&LEARN[sub].modules)||[];
  sel.innerHTML=mods.length?mods.map(m=>'<option>'+esc(m.name)+'</option>').join(''):'<option value="">（该科知识库未加载）</option>';
  skFillKps();
}
function skFillKps(){
  const sub=fv('skSub'),modName=fv('skMod'),sel=$('#skKp');
  if(!sel)return;
  const mod=((LEARN[sub]&&LEARN[sub].modules)||[]).find(m=>m.name===modName);
  sel.innerHTML=mod&&mod.points.length?mod.points.map(p=>'<option>'+esc(p.name)+'</option>').join(''):'<option value="">（该模块暂无考点）</option>';
}
function skSyncType(){
  const t=fv('skType'),kpSel=$('#skKpWrap'),nameWrap=$('#skNameWrap');
  if(kpSel)kpSel.style.display=t==='addentry'?'':'none';
  if(nameWrap)nameWrap.style.display=t==='newkp'?'':'none';
}
function drawerSuggest(){
  openDrawer('建议增补知识点',
    '<div class="frow">'
    +'<div class="fld"><label>类型</label><select id="skType" onchange="skSyncType()">'
    +'<option value="addentry">给已有考点补条目</option>'
    +'<option value="newkp">新增一个考点</option></select></div>'
    +'<div class="fld"><label>科目</label><select id="skSub" onchange="skFillMods()">'+selOpt(LEARN_SUBS,learnSub||'数学')+'</select></div></div>'
    +'<div class="fld"><label>模块（考点挂在哪个模块下）</label><select id="skMod" onchange="skFillKps()"></select></div>'
    +'<div class="fld" id="skKpWrap"><label>已有考点（补条目时选这个）</label><select id="skKp"></select></div>'
    +'<div class="fld" id="skNameWrap" style="display:none"><label>新考点名称</label><input id="skName" placeholder="如：圆锥曲线第二定义"></div>'
    +'<div class="fld"><label>内容（定义/公式/推论/易错点/常考点都行，可以用小标题分行）</label>'
    +'<textarea id="skContent" style="min-height:150px" placeholder="例：&#10;【易错点】忽略判别式>0 的前提&#10;【二级结论】韦达定理配直线过定点…"></textarea></div>'
    +'<div class="mini">保存后攒在学习页顶部，随时点「复制增补提示词」发给我，我合并进知识库文件后再推送就永久生效。</div>',
    ()=>{
      const type=fv('skType'),sub=fv('skSub'),mod=fv('skMod'),kp=fv('skKp'),name=fv('skName'),content=fv('skContent');
      if(!content)return toast('内容不能为空',1),false;
      if(type==='newkp'&&!name)return toast('新增考点要填考点名称',1),false;
      if(type==='addentry'&&(!kp||kp==='（该模块暂无考点）'||kp==='（该科知识库未加载）'))return toast('补条目要选一个已有考点',1),false;
      DB.suggests.push({id:uid(),date:today(),type:type,sub:sub,mod:mod,name:type==='newkp'?name:kp,content:content});
      save();renderLearn();toast('已加入增补建议，攒够了一起发我');return true;
    });
  skFillMods();skSyncType();
}
function buildSuggestPrompt(list){
  const L=['【知识库增补申请】请把下面的条目合并进「提分工作台」的知识库（data/learn/<科目>.json），输出修改后的完整 JSON 文件或给出需要粘贴的具体片段。','','【条目】共 '+list.length+' 条：'];
  list.forEach((s,i)=>{
    L.push('',(i+1)+'. ['+s.sub+' · '+s.mod+'] '+(s.type==='newkp'?('新增考点「'+s.name+'」'):(s.name+' 补条目')));
    L.push(s.content);
  });
  L.push('','【要求】合并时保持知识库 JSON 结构和考点 name 一字不差；易错点写进 pitfalls，公式定义写进 defs，推论写进 infer，常考方向写进 exam；新考点合理估 importance 和 lv。');
  return L.join('\n');
}
/* AI 把零散条目整理成建议增补 JSON 的提示词（学习页「AI 导入」用） */
function buildSuggestImportPrompt(){
  return ['【知识条目整理助手】我会给你几段零散的知识内容（定义 / 公式 / 推论 / 易错点 / 常考点，可能来自笔记、截图转文字或聊天记录），请把它们整理成「提分工作台」的建议增补导入 JSON，最后只输出一个 JSON 代码块，不要附加解释文字。',
    '',
    '【工作流程】1. 逐条归类：判断科目；判断是「往已有考点补内容」还是「值得新建一个考点」；拿不准模块 / 考点归属就先问我，不许编。2. 内容用小标题分行组织（【定义】【公式】【推论】【易错点】【常考点】等），宁全勿简。3. 全部确认后输出 JSON。',
    '',
    '【输出格式】一个 JSON 对象：',
    '{"type":"suggests","items":[{"type":"addentry 或 newkp","sub":"科目（语文/数学/英语/物理/化学/生物）","mod":"所属模块名","name":"考点名","content":"整理后的内容"}]}',
    '- type=addentry：往已有考点补内容，name 必须用我告诉你的已有考点名，一字不差；',
    '- type=newkp：新建考点，name 是新考点名，mod 填它该归入的模块名。',
    '',
    '【注意】只整理我发来的内容，不要自己扩写知识点正文；宁可多问一句，不要猜。'].join('\n');
}
/* AI 导入增补：粘贴 AI 输出的 JSON → 批量进建议列表（自动去重） */
function drawerSuggestImport(){
  openDrawer('AI 导入增补建议',
    '<div class="mini" style="margin-bottom:8px">三步：① 点下面按钮复制提示词 → ② 连同你的知识条目一起发给任意 AI，让它输出 JSON → ③ 把 JSON 粘到下面框里保存。和已有建议重复的条目会自动跳过。</div>'
    +'<div class="wvops" style="margin:8px 0"><button class="btn sm" data-act="suggestCopyImportPrompt">复制 AI 增补导入提示词</button></div>'
    +'<div class="fld"><label>粘贴 AI 输出的 JSON</label><textarea id="sugImp" style="min-height:180px" placeholder="粘贴这里，形如 {type:‘suggests’, items:[…]} 的对象，或直接一个数组"></textarea></div>',
    ()=>{
      let raw=fv('sugImp').trim();
      if(!raw)return toast('先把 AI 输出的 JSON 粘进来',1),false;
      raw=raw.replace(/^```(json)?\s*/m,'').replace(/```\s*$/m,'').trim();
      let d;
      try{d=JSON.parse(raw)}catch(e){
        const m=raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
        if(!m)return toast('不是合法 JSON，检查一下 AI 的输出',1),false;
        try{d=JSON.parse(m[0])}catch(e2){return toast('不是合法 JSON，检查一下 AI 的输出',1),false}
      }
      const items=Array.isArray(d)?d:(d.items||d.suggests);
      if(!Array.isArray(items)||!items.length)return toast('JSON 里没找到 items 数组',1),false;
      let ok=0,skip=0;
      items.forEach(it=>{
        if(!it||!it.name||!it.content)return skip++;
        const type=it.type==='addentry'?'addentry':'newkp';
        const sub=LEARN_SUBS.includes(it.sub)?it.sub:(learnSub||'数学');
        const name=String(it.name),content=String(it.content),mod=String(it.mod||'');
        if(DB.suggests.some(s=>s.sub===sub&&s.type===type&&s.name===name&&s.content===content))return skip++;
        DB.suggests.push({id:uid(),date:today(),type:type,sub:sub,mod:mod,name:name,content:content});ok++;
      });
      save();renderLearn();
      toast('导入 '+ok+' 条'+(skip?'，跳过重复/无效 '+skip+' 条':''));
      return ok>0;
    });
}
/* ===== 21c 考点详情页：立即补一条个人知识条目（存本机，随账号云同步） ===== */
function drawerKpEntry(key){
  const cur=(DB.kp[key]&&DB.kp[key].addDefs)||'';
  openDrawer('补一条知识条目',
    '<div class="mini" style="margin-bottom:8px">这条会立即显示在该考点详情页「我的增补」里，只存在你的账号数据里（可随云端同步），不改知识库文件。</div>'
    +'<div class="fld"><label>内容（定义/结论/易错提醒都行）</label><textarea id="keAdd" style="min-height:150px" placeholder="例：见到斜率为 ±1 的直线要讨论截距是否为 0">'+esc(cur)+'</textarea></div>',
    ()=>{
      const t=fv('keAdd');
      DB.kp[key]=DB.kp[key]||{};
      if(t)DB.kp[key].addDefs=t;else delete DB.kp[key].addDefs;
      save();
      if(typeof curKpSub!=='undefined'&&curKpSub&&curKpId)openKp(curKpSub,curKpId); /* 重开详情页刷新显示 */
      toast(t?'已保存到「我的增补」':'已清空该条增补');return true;
    });
}

/* ===== 21 BINDINGS ===== */
document.body.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(!b)return;
  const act=b.dataset.act,id=b.dataset.id;
  const acts={
    'closeDrawer':closeDrawer,
    'addExam':drawerExam,'aiExam':drawerAIExam,'addWrong':()=>drawerWrong(),'aiWrong':drawerAIWrong,'editWrong':()=>drawerWrong(id),
    'copyAIPrompt':()=>{copyText(buildAIPrompt()).then(()=>toast('AI 录入提示词已复制，去聊天里连同错题照片一起发'));},
    'copyAIExamPrompt':()=>{copyText(buildAIExamPrompt()).then(()=>toast('考试录入提示词已复制，去聊天里连同成绩单照片一起发'));},
    'selWrong':()=>{if(WSEL.has(id))WSEL.delete(id);else WSEL.add(id);const go=$('#selGoBtn'),cl=$('#pickClear');if(go)go.textContent='用所选 '+WSEL.size+' 道生成试卷';if(cl)cl.hidden=!WSEL.size;},
    'selClear':()=>{WSEL.clear();renderPick();toast('已清空选择');},
    'paperFromSel':()=>{if(!WSEL.size)return toast('先在上方勾选要组卷的错题',1);PAPER=DB.wrongs.filter(w=>WSEL.has(w.id)).slice().sort((a,b)=>a.subject<b.subject?-1:a.subject>b.subject?1:(a.date<b.date?-1:1));WSEL.clear();renderPaper();toast('已把所选 '+PAPER.length+' 道题组成试卷，表头按学科/考点自动分级');},
    'goal':drawerGoal,
    'delExam':()=>{if(confirm('删除这条模考记录？曲线会重画。')){DB.exams=DB.exams.filter(x=>x.id!==id);save();renderAll();toast('已删除');}},
    'delWrong':()=>{if(confirm('删除这道错题？')){closeWrongView();DB.wrongs=DB.wrongs.filter(x=>x.id!==id);save();renderAll();toast('已删除');}},
    'openWrong':()=>openWrongView(id),
    'zoomTotal':()=>chartView('total'),
    'zoomSub':()=>chartView('sub',id),
    'passIndep':()=>{const w=DB.wrongs.find(x=>x.id===id);if(w)passWrong(w,true,true);},
    'passRef':()=>{const w=DB.wrongs.find(x=>x.id===id);if(w)passWrong(w,true,false);},
    'failWrong':()=>{const w=DB.wrongs.find(x=>x.id===id);if(w)passWrong(w,false,false);},
    'profile':()=>drawerProfile(),
    'printSheet':()=>doPrint(),
    'printDue':()=>{const mode=(DB.profile||{}).phone||'';const t=today();
      const list=DB.wrongs.filter(w=>w.status<2&&w.next&&(mode==='no'?w.next<=addDays(t,7):w.next<=t)).sort((a,b)=>(a.next||'')<(b.next||'')?-1:1);
      doPrint(list,mode==='no'?'本周复习清单':'今日复习清单',mode==='no'?'在校拿不到手机，周末集中做':'到期错题，只印题目不印答案');},
    'printFiltered':()=>{doPrint(filterWrongs(),'筛选结果清单','当前筛选条件下的错题');},
    'copyDiag':()=>{copyText(buildDiagBrief()).then(()=>toast('诊断简报已复制，去聊天里贴给我'));},
    'copyWeekly':()=>{copyText(buildWeeklyText()).then(()=>toast('周报已复制，去聊天里贴给我'));},
    'clearPaper':()=>{PAPER=[];renderPaper();},
    'printPaper':()=>{if(!PAPER.length)return toast('先生成试卷',1);doPrint(PAPER,'组卷重做 · '+paperMeta().title,'答案折叠在网页里，按表头考点集中重做',paperHeadHtml());},
    'suggestOpen':()=>drawerSuggest(),
    'suggestDel':()=>{if(confirm('删除这条增补建议？')){DB.suggests=DB.suggests.filter(x=>x.id!==id);save();renderLearn();toast('已删除');}},
    'suggestCopy':()=>{const s=DB.suggests.find(x=>x.id===id);if(!s)return;copyText(buildSuggestPrompt([s])).then(()=>toast('增补提示词已复制，去聊天里贴给我'));},
    'suggestCopyAll':()=>{if(!DB.suggests.length)return toast('还没有攒下的增补建议',1);copyText(buildSuggestPrompt(DB.suggests)).then(()=>toast(DB.suggests.length+' 条建议的提示词已复制，去聊天里贴给我'));},
    'kpAddEntry':()=>drawerKpEntry(id),
    'suggestImport':()=>drawerSuggestImport(),
    'suggestCopyImportPrompt':()=>{copyText(buildSuggestImportPrompt()).then(()=>toast('增补导入提示词已复制，去聊天里连同知识条目一起发'));},
  };
  if(acts[act])acts[act]();
});
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)switchTab(b.dataset.v);});
['#fSub','#fCause','#fStatus'].forEach(s=>$(s).addEventListener('change',renderWrong));
$('#fQ').addEventListener('input',renderWrong);
$('#pkSub').addEventListener('change',()=>{PKF.sub=$('#pkSub').value;PKF.topic='';fillPKTopic();renderPick();});
$('#pkTopic').addEventListener('change',()=>{PKF.topic=$('#pkTopic').value;renderPick();});
$('#pkStatus').addEventListener('change',()=>{PKF.status=$('#pkStatus').value;renderPick();});
$('#pkQ').addEventListener('input',()=>{PKF.q=$('#pkQ').value;renderPick();});
$('#dSave').addEventListener('click',()=>{if(drawerSave&&drawerSave()!==false)closeDrawer();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!userMenu.hidden)userMenu.hidden=true;const lb=$('#lightbox');if(lb&&lb.classList.contains('on')){lb.classList.remove('on');lb.innerHTML='';}else if($('#authView').classList.contains('on'))closeAuthView();else if($('#wview').classList.contains('on'))closeWrongView();else if($('#kpView').classList.contains('on'))closeKp();else closeDrawer();}});
$('#dBody').addEventListener('click',e=>{
  const b=e.target.closest('.lvsel button');if(!b)return;
  b.parentElement.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
});
$('#btnTheme').addEventListener('click',()=>{
  const r=document.documentElement,n=r.dataset.theme==='dark'?'light':'dark';
  r.dataset.theme=n;localStorage.setItem(THEME,n);
});
$('#btnProfile').addEventListener('click',()=>drawerProfile());
$('#btnExport').addEventListener('click',()=>{exportJSON();toast('已导出 JSON 文件');});
$('#btnRestore').addEventListener('click',()=>$('#fileRestore').click());
$('#fileRestore').addEventListener('change',ev=>{
  const f=ev.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{const d=JSON.parse(r.result);
    if(!d||!Array.isArray(d.exams))throw new Error('不是本页导出的 JSON 文件');
    if(!confirm('导入将覆盖当前全部存档，继续？'))return;
    DB={ver:d.ver||3,goal:d.goal||SEED.goal,exams:d.exams,wrongs:d.wrongs||[],topics:d.topics||[],patterns:Array.isArray(d.patterns)?d.patterns:PATTERNS.map(p=>({id:uid(),name:p,note:''})),profile:d.profile||{name:'',phone:''},kp:d.kp||{},suggests:d.suggests||[]};
    DB.exams.forEach(e=>e.total=examTotal(e));
    save();renderAll();toast('导入成功，已覆盖当前存档');
  }catch(err){toast('导入失败：'+err.message,1);}};
  r.readAsText(f);ev.target.value='';
});

/* ===== 23 选科引导 & 曲线放大页 ===== */
function setupView(){
  closeDrawer();
  /* 没选过分科=首次使用，强制选完才能走（无关闭按钮，Esc 也关不掉） */
  const force=!DB.profile.subs;
  const cur=(DB.profile&&Array.isArray(DB.profile.subs))?DB.profile.subs:['物理','化学','生物'];
  $('#setupView').innerHTML='<div class="avtop">'+(force?'<span class="wvtitle">首次使用 · 先选分科</span>':'<button class="btn ghost sm" onclick="closeSetup()">× 关闭</button>')+'</div>'
    +'<div class="authcard"><h1>选择你的选考科目</h1><div class="asub">语数英固定；下面 6 门里选 3 门（河南 3+1+2：物理/历史二选一做首选，再从剩下 4 门里选 2）'+(force?'。选满 3 门点「保存分科」后才能进入工作台。':'')+'</div>'
    +'<div class="elecbox">'+ELECS.map(s=>'<button data-s="'+s+'" class="'+(cur.includes(s)?'on':'')+'" onclick="toggleElec(this)">'+s+' · 满分 100</button>').join('')+'</div>'
    +'<div class="mini elecmsg">已选 '+cur.length+' / 3 门</div>'
    +'<div class="wvops"><button class="btn" onclick="saveSubs()">保存分科</button></div></div>';
  $('#setupView').classList.add('on');
  document.body.style.overflow='hidden';
}
function toggleElec(b){
  const box=b.parentElement;
  if(!b.classList.contains('on')&&box.querySelectorAll('button.on').length>=3){toast('最多选 3 门：先取消一个，再选新的',1);return;}
  b.classList.toggle('on');
  const n=box.querySelectorAll('button.on').length;
  const msg=box.parentElement.querySelector('.elecmsg');
  if(msg)msg.textContent='已选 '+n+' / 3 门';
}
function closeSetup(){const v=$('#setupView');v.classList.remove('on');v.innerHTML='';document.body.style.overflow='';}
function saveSubs(){
  const sel=[...$('#setupView').querySelectorAll('.elecbox button.on')].map(b=>b.dataset.s);
  if(sel.length!==3)return toast('要选满 3 门，现在是 '+sel.length+' 门',1);
  DB.profile.subs=sel;rebuildSubs();
  sel.forEach(s=>{if(DB.goal.sub[s]==null)DB.goal.sub[s]=95;});
  DB.goal.total=SUBS.reduce((a,s)=>a+(DB.goal.sub[s]||0),0);
  save();rebuildSubs();renderAll();closeSetup();toast('分科已保存：'+sel.join(' / ')+'，总分目标 '+DB.goal.total);
}
function closeChartView(){const v=$('#chartView');v.classList.remove('on');v.innerHTML='';document.body.style.overflow='';}
function chartView(kind,sub){
  let title='',body='';
  if(kind==='total'){
    const tr=trendCalc();
    title='总分曲线 · 详细';
    body='<div class="chartbig">'+lineChartSVG(sortedExams(),true)+'</div>'
      +(tr?'<div class="mini">日均 '+(tr.slope>=0?'+':'')+tr.slope.toFixed(2)+' 分 · 高考日预测 ≈ <b style="color:var(--acc2)">'+Math.round(tr.pred)+'</b> 分 · 目标 '+DB.goal.total+' 分（差 '+Math.max(0,DB.goal.total-(latestExam()?latestExam().total:0))+' 分）</div>':'')
      +'<div class="card" style="margin-top:14px">'+(function(){const ex=[...DB.exams].sort((a,b)=>a.date<b.date?1:-1);return ex.length?'<table><tr><th>日期</th><th>考试</th>'+SUBS.map(s=>'<th>'+s[0]+'</th>').join('')+'<th>总分</th></tr>'+ex.map(e=>'<tr><td class="mono">'+examLabel(e)+'</td><td>'+esc(e.name)+'</td>'+SUBS.map(s=>'<td class="mono">'+(e.scores[s]==null?'—':e.scores[s])+'</td>').join('')+'<td class="mono" style="color:var(--acc);font-weight:700">'+e.total+'</td></tr>').join('')+'</table>':'<div class="empty">暂无记录</div>';})()+'</div>';
  }else{
    const exams=sortedExams().filter(e=>e.scores[sub]!=null&&e.scores[sub]!=='');
    const last=exams.length?+exams[exams.length-1].scores[sub]:null;
    title=sub+' · 单科曲线详细';
    body='<div class="chartbig">'+subjectChartSVG(sub)+'</div>'
      +(last==null?'':'<div class="mini">最新 '+last+' / 满分 '+SUBMAX[sub]+' · 目标 '+DB.goal.sub[sub]+' · 差 '+(DB.goal.sub[sub]-last)+' 分</div>')
+(exams.length?'<div class="card" style="margin-top:14px"><table><tr><th>考试</th><th>日期</th><th>分数</th><th>差目标</th></tr>'+exams.map(e=>'<tr><td>'+esc(e.name)+'</td><td class="mono">'+examLabel(e)+'</td><td class="mono">'+e.scores[sub]+'</td><td class="mono">'+(DB.goal.sub[sub]-e.scores[sub])+'</td></tr>').join('')+'</table></div>':'');
  }
  $('#chartView').innerHTML='<div class="avtop"><button class="btn ghost sm" onclick="closeChartView()">← 返回</button><span class="wvtitle">'+esc(title)+'</span></div>'
    +'<div style="max-width:760px;margin:0 auto;padding:16px 20px 60px">'+body+'</div>';
  $('#chartView').classList.add('on');
  document.body.style.overflow='hidden';
}
/* 单科大图：槽位 X 轴 + 目标虚线 + 每点标分 */
function subjectChartSVG(sub){
  const exams=sortedExams().filter(e=>e.scores[sub]!=null&&e.scores[sub]!=='');
  if(exams.length<1)return '<div class="empty">该科还没有分数</div>';
  const W=780,H=350,L=48,R=40,T=26,B=46,max=SUBMAX[sub];
  const vals=exams.map(e=>+e.scores[sub]),tgt=DB.goal.sub[sub];
  let hi=Math.min(max,Math.ceil((Math.max(...vals,tgt)+8)/10)*10);
  let lo=Math.max(0,Math.floor((Math.min(...vals,tgt)-8)/10)*10);
  if(hi-lo<20)hi=lo+20;
  const n=exams.length,slot=(W-L-R)/Math.max(1,n);
  const x=i=>L+(n===1?(W-L-R)/2:i*slot);
  const y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;background:var(--panel2);border-radius:10px">';
  for(let v=lo;v<=hi;v+=10)s+='<line x1="'+L+'" y1="'+y(v)+'" x2="'+(W-R)+'" y2="'+y(v)+'" stroke="var(--grid)"/><text x="'+(L-8)+'" y="'+(y(v)+4)+'" fill="var(--dim)" font-size="12" text-anchor="end" font-family="monospace">'+v+'</text>';
  if(tgt>=lo&&tgt<=hi)s+='<line x1="'+L+'" y1="'+y(tgt)+'" x2="'+(W-R)+'" y2="'+y(tgt)+'" stroke="var(--dim)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="'+(W-R-4)+'" y="'+(y(tgt)-6)+'" fill="var(--dim)" font-size="12" text-anchor="end">目标 '+tgt+'</text>';
  const pts=vals.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ');
  exams.forEach((e,i)=>{
    s+='<circle cx="'+x(i).toFixed(1)+'" cy="'+y(vals[i]).toFixed(1)+'" r="5" fill="var(--acc)"/>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(y(vals[i])-11).toFixed(1)+'" fill="var(--tx)" font-size="13" font-weight="600" text-anchor="middle" font-family="monospace">'+vals[i]+'</text>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(H-26)+'" fill="var(--tx)" font-size="12" text-anchor="middle">'+esc(e.name.length>8?e.name.slice(0,8)+'…':e.name)+'</text>'
      +'<text x="'+x(i).toFixed(1)+'" y="'+(H-10)+'" fill="var(--dim)" font-size="11" text-anchor="middle">'+examLabel(e)+'</text>';
  });
  s+='<polyline points="'+pts+'" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  return s;
}
$('#btnAuth').addEventListener('click',()=>authView());
$('#btnSync').addEventListener('click',()=>sbPush());
$('#btnPull').addEventListener('click',()=>sbPull());
$('#btnLogout').addEventListener('click',()=>{if(confirm('退出登录？本地数据不受影响，云端存档保留。'))sbLogout();});
const userMenu=$('#userMenu');
let menuOpenedAt=0;
const canHover=window.matchMedia('(hover:hover) and (pointer:fine)').matches;
$('#btnAvatar').addEventListener('click',e=>{e.stopPropagation();userMenu.hidden=!userMenu.hidden;if(!userMenu.hidden)menuOpenedAt=Date.now();});
document.addEventListener('click',e=>{if(!userMenu.hidden&&!e.target.closest('#userMenu')&&Date.now()-menuOpenedAt>400)userMenu.hidden=true;});
userMenu.addEventListener('click',e=>{if(e.target.closest('button'))userMenu.hidden=true;});
if(canHover){
  const tools=document.querySelector('.tools');let hoverT;
  tools.addEventListener('mouseenter',()=>{clearTimeout(hoverT);userMenu.hidden=false;});
  tools.addEventListener('mouseleave',()=>{hoverT=setTimeout(()=>{userMenu.hidden=true;},200);});
  userMenu.addEventListener('mouseenter',()=>clearTimeout(hoverT));
}

