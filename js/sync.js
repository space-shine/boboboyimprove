/* boboboy 提分工作台 · sync.js —— Supabase 云同步 + 账号 */
/* ===== 21 SUPABASE 云同步 ===== */
const SB={root:'https://iazxmisuejweeoinquub.supabase.co',key:'sb_publishable_jfn_zzKpEg8lEkeT26jc7w_CiNW8dZy'};
let Sess=null;
try{Sess=JSON.parse(localStorage.getItem(LS+'.sess')||'null')}catch(e){}
const syncStamp=()=>{try{return JSON.parse(localStorage.getItem(LS+'.sync')||'{}')}catch(e){return{}}};
function renderAuthBtns(){
  const on=!!(Sess&&Sess.token);
  $('#btnAuth').textContent=on?'账号信息':'登录 / 注册';
  $('#btnSync').hidden=!on;$('#btnPull').hidden=!on;$('#btnLogout').hidden=!on;
  $('#brandUser').textContent=on?('已登录：'+(Sess.user&&Sess.user.email||'')):'游客 · 数据仅存本机';
  updateAvatar();
}
async function sbFetch(path,opts){
  opts=opts||{};
  if(Sess&&Sess.refresh&&Sess.exp&&Date.now()/1000>Sess.exp-60){
    try{
      const rr=await fetch(SB.root+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{'Content-Type':'application/json','apikey':SB.key},body:JSON.stringify({refresh_token:Sess.refresh})});
      if(rr.ok){const j=await rr.json();Sess={token:j.access_token,refresh:j.refresh_token,exp:Math.floor(Date.now()/1000)+(j.expires_in||3600),user:j.user};sessSave();}
    }catch(e){}
  }
  const h=Object.assign({'apikey':SB.key},opts.headers||{});
  if(Sess&&Sess.token)h['Authorization']='Bearer '+Sess.token;
  return fetch(SB.root+path,Object.assign({},opts,{headers:h}));
}
function sessSave(){
  try{Sess?localStorage.setItem(LS+'.sess',JSON.stringify(Sess)):localStorage.removeItem(LS+'.sess');}catch(e){}
  renderAuthBtns();
}
let authMode='login';
function setAuthMode(m){
  authMode=m;
  const t1=$('#atLogin'),t2=$('#atSignup');
  if(!t1)return;
  t1.classList.toggle('on',m==='login');t2.classList.toggle('on',m==='signup');
  $('#auBtnL').hidden=m!=='login';$('#auBtnS').hidden=m!=='signup';
  auMsg('');
}
/* 常见报错翻译成中文 */
function cnErr(j,status){
  const s=(j&&(j.msg||j.error_description||j.error||''))+' '+status;
  if(/invalid login credentials/i.test(s))return '邮箱或密码不对，再试试';
  if(/email.?not.?confirmed|not confirmed/i.test(s))return '这个邮箱还没验证：去邮箱点开确认链接，再回来登录';
  if(/email_address_invalid|invalid email/i.test(s))return '邮箱格式不对（要真实邮箱，QQ 邮箱就行）';
  if(/already registered|user already/i.test(s))return '这个邮箱已经注册过，直接登录';
  if(/rate.?limit|too many/i.test(s))return '操作太频繁，等一两分钟再试';
  if(/password.*should|at least/i.test(s))return '密码至少 6 位';
  if(/signups? not allowed/i.test(s))return '该项目关闭了注册，找管理员开';
  if(status>=500)return '服务器抽风了（'+status+'），等会儿再试';
  return '失败（'+status+'）：'+((j&&(j.msg||j.error_description))||'未知');
}
function regCount(){try{return JSON.parse(localStorage.getItem(LS+'.reg')||'{"n":0,"mails":[]}')}catch(e){return{n:0,mails:[]}}}
function regCountInc(m){const rc=regCount();rc.n++;if(!rc.mails.includes(m))rc.mails.push(m);localStorage.setItem(LS+'.reg',JSON.stringify(rc));}
async function sbLogin(){
  const m=fv('auMail'),p=fv('auPw');
  if(!m||!p)return auMsg('填邮箱和密码',1);
  auMsg('登录中…');
  try{
    const r=await fetch(SB.root+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json','apikey':SB.key},body:JSON.stringify({email:m,password:p})});
    const j=await r.json();
    if(!r.ok)return auMsg(cnErr(j,r.status),1);
    Sess={token:j.access_token,refresh:j.refresh_token,exp:Math.floor(Date.now()/1000)+(j.expires_in||3600),user:j.user};
    sessSave();authView();renderAll();toast('已登录：'+m);
  }catch(e){auMsg('网络错误：检查一下网络',1);}
}
async function sbSignup(){
  const m=fv('auMail'),p=fv('auPw');
  if(!m||!p)return auMsg('填邮箱和密码',1);
  if(p.length<6)return auMsg('密码至少 6 位',1);
  const rc=regCount();
  if(rc.n>=2&&!rc.mails.includes(m))return auMsg('注册账号已到达上限，不能再注册新的账号',1);
  auMsg('注册中…验证邮件马上发到你的邮箱');
  try{
    const r=await fetch(SB.root+'/auth/v1/signup',{method:'POST',headers:{'Content-Type':'application/json','apikey':SB.key},body:JSON.stringify({email:m,password:p})});
    const j=await r.json();
    if(!r.ok)return auMsg(cnErr(j,r.status),1);
    if(j.access_token){/* 项目关了邮箱验证时直接发会话 */
      Sess={token:j.access_token,refresh:j.refresh_token,exp:Math.floor(Date.now()/1000)+(j.expires_in||3600),user:j.user};
      regCountInc(m);
      sessSave();authView();renderAll();toast('注册成功，已登录');
    }else{
      regCountInc(m);
      auMsg('验证邮件已发到 '+m+'。去邮箱点确认链接，账号才正式生效；点完回来直接登录。收不到就翻垃圾邮件箱。');
    }
  }catch(e){auMsg('网络错误：检查一下网络',1);}
}
function auMsg(m,err){const el=$('#auMsg');if(el){el.textContent=m;el.style.color=err?'var(--bad)':'var(--dim)';}}
function closeAuthView(){const v=$('#authView');v.classList.remove('on');v.innerHTML='';document.body.style.overflow='';}
function authView(){
  const on=!!(Sess&&Sess.token);
  $('#authView').innerHTML='<div class="avtop"><button class="btn ghost sm" onclick="closeAuthView()">← 返回工作台</button></div>'
    +'<div class="authcard">'
    +(on
      ?'<h1>云端账号</h1><div class="asub">数据按账号隔离，互相看不到。换设备：登录 → 拉取 → 用 → 推送。</div>'
        +'<div class="syncinfo"><b>当前账号</b><span>'+esc(Sess.user&&Sess.user.email||'')+'</span>'
        +'<b>上次推送</b><span>'+(syncStamp().up||'—')+'</span>'
        +'<b>上次拉取</b><span>'+(syncStamp().down||'—')+'</span></div>'
        +'<div class="wvops"><button class="btn" onclick="sbPush()">⬆ 推送到云端</button><button class="btn ghost" onclick="sbPull()">⬇ 从云端拉取</button><button class="btn bad sm" onclick="sbLogout()">退出登录</button></div>'
        +'<div class="fld"><label>改密码（填新密码后点「改」，立即生效，不用邮件）</label><div style="display:flex;gap:8px"><input id="acPw" type="password" placeholder="新密码，至少 6 位"><button class="btn sm" onclick="sbChangePw()">改</button></div></div>'
        +'<div class="fld"><label>换绑邮箱（填新邮箱后点「换」，会发确认邮件到新邮箱，点了才生效）</label><div style="display:flex;gap:8px"><input id="acMail" type="email" placeholder="新邮箱"><button class="btn sm" onclick="sbChangeMail()">换</button></div></div>'
        +'<div class="mini" id="acMsg"></div>'
        +'<div class="mini">推送=本机全部数据覆盖云端；拉取=云端数据覆盖本机。不推送的改动只存在本机。</div>'
      :'<h1>云端账号</h1><div class="asub">每人一个账号，数据按账号隔离。不登录也能一直用，数据只存本机。</div>'
        +'<div class="atabs"><button id="atLogin" class="on" onclick="setAuthMode(\'login\')">登录</button><button id="atSignup" onclick="setAuthMode(\'signup\')">注册新账号</button></div>'
        +'<div class="fld"><label>邮箱（QQ 邮箱就行）</label><input id="auMail" type="email"></div>'
        +'<div class="fld"><label>密码（至少 6 位，服务端加密存储，谁都看不到明文）</label><input id="auPw" type="password"></div>'
        +'<div class="wvops"><button class="btn" id="auBtnL" onclick="sbLogin()">登录</button><button class="btn" id="auBtnS" hidden onclick="sbSignup()">发送验证邮件，注册</button></div>'
        +'<div class="mini" style="margin-bottom:6px"><a href="javascript:void(0)" onclick="sbForgot()">忘记密码？先在上面填注册邮箱，再点这发重置邮件</a></div>'
        +'<div class="mini" id="auMsg">注册会先发验证邮件，点了邮箱里的确认链接账号才生效。</div>')
    +'</div>';
  $('#authView').classList.add('on');
  document.body.style.overflow='hidden';
}
async function sbLogout(){try{await sbFetch('/auth/v1/logout',{method:'POST'});}catch(e){}Sess=null;sessSave();authView();}
function acMsg(m,err){const el=$('#acMsg');if(el){el.textContent=m;el.style.color=err?'var(--bad)':'var(--dim)';}}
async function sbChangePw(){
  const p=fv('acPw');
  if(!p||p.length<6)return acMsg('新密码至少 6 位',1);
  acMsg('保存中…');
  try{
    const r=await sbFetch('/auth/v1/user',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:p})});
    if(!r.ok){const j=await r.json().catch(()=>null);return acMsg(cnErr(j,r.status),1);}
    $('#acPw').value='';acMsg('密码已改好，下次登录用新密码');toast('密码已改');
  }catch(e){acMsg('网络错误：检查一下网络',1);}
}
async function sbChangeMail(){
  const m=fv('acMail');
  if(!m)return acMsg('填新邮箱',1);
  acMsg('发送中…');
  try{
    const r=await sbFetch('/auth/v1/user',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:m})});
    if(!r.ok){const j=await r.json().catch(()=>null);return acMsg(cnErr(j,r.status),1);}
    $('#acMail').value='';acMsg('确认邮件已发到 '+m+'：去新邮箱点确认链接才生效（旧邮箱若收到通知邮件不用管）。生效后用新邮箱+原密码登录。');toast('确认邮件已发');
  }catch(e){acMsg('网络错误：检查一下网络',1);}
}
async function sbForgot(){
  const m=fv('auMail');
  if(!m)return auMsg('先在上面填你的注册邮箱，再点「忘记密码」',1);
  auMsg('发送中…');
  try{
    await fetch(SB.root+'/auth/v1/recover',{method:'POST',headers:{'Content-Type':'application/json','apikey':SB.key},body:JSON.stringify({email:m})});
    auMsg('重置邮件已发到 '+m+'（这个邮箱注册过才会收到）。去邮箱点链接，回来设新密码。收不到翻垃圾箱。');
  }catch(e){auMsg('网络错误：检查一下网络',1);}
}
/* 重置密码邮件落地：靠邮件链接 fragment 里的 access_token 直接调改密接口，不伪造登录态 */
let _recoveryTok=null;
function resetPwView(){
  $('#authView').innerHTML='<div class="avtop"><button class="btn ghost sm" onclick="closeAuthView()">← 返回工作台</button></div>'
    +'<div class="authcard"><h1>设置新密码</h1><div class="asub">邮件验证通过。给账号设一个新密码（至少 6 位），设完用它登录。</div>'
    +'<div class="fld"><label>新密码</label><input id="rpPw" type="password"></div>'
    +'<div class="fld"><label>再输一遍</label><input id="rpPw2" type="password"></div>'
    +'<div class="wvops"><button class="btn" onclick="sbResetPw()">保存新密码</button></div>'
    +'<div class="mini" id="auMsg"></div></div>';
  $('#authView').classList.add('on');
  document.body.style.overflow='hidden';
}
async function sbResetPw(){
  const p1=fv('rpPw'),p2=fv('rpPw2');
  if(!p1||p1.length<6)return auMsg('新密码至少 6 位',1);
  if(p1!==p2)return auMsg('两次输入不一致',1);
  auMsg('保存中…');
  try{
    const r=await fetch(SB.root+'/auth/v1/user',{method:'PUT',headers:{'Content-Type':'application/json','apikey':SB.key,'Authorization':'Bearer '+_recoveryTok},body:JSON.stringify({password:p1})});
    if(!r.ok){const j=await r.json().catch(()=>null);return auMsg(cnErr(j,r.status),1);}
    _recoveryTok=null;
    closeAuthView();authView();setAuthMode('login');toast('密码已重置，用新密码登录');
  }catch(e){auMsg('网络错误：检查一下网络',1);}
}
async function sbPush(){
  if(!(Sess&&Sess.token))return toast('先登录',1);
  toast('推送中…');
  try{
    const r=await sbFetch('/rest/v1/app_data',{method:'POST',headers:{'Content-Type':'application/json','Prefer':'resolution=merge-duplicates'},body:JSON.stringify({user_id:Sess.user.id,data:DB,updated_at:new Date().toISOString()})});
    if(!r.ok){const t=await r.text();return toast('推送失败：'+r.status+' '+t.slice(0,120),1);}
    localStorage.setItem(LS+'.sync',JSON.stringify(Object.assign(syncStamp(),{up:new Date().toISOString().slice(0,16).replace('T',' ')})));
    authView();toast('已推送到云端');
  }catch(e){toast('网络错误：'+e.message,1);}
}
async function sbPull(){
  if(!(Sess&&Sess.token))return toast('先登录',1);
  try{
    const r=await sbFetch('/rest/v1/app_data?user_id=eq.'+Sess.user.id+'&select=data,updated_at');
    if(!r.ok){const t=await r.text();return toast('拉取失败：'+r.status+' '+t.slice(0,120),1);}
    const rows=await r.json();
    if(!rows.length)return toast('云端还没有数据，先推一次',1);
    const row=rows[0];
    if(!confirm('用云端数据覆盖本机？（云端更新时间：'+row.updated_at+'；本机未推送的改动会被覆盖）'))return;
    const d=row.data;
    DB={ver:d.ver||3,goal:d.goal||SEED.goal,exams:d.exams||[],wrongs:d.wrongs||[],topics:d.topics||[],patterns:Array.isArray(d.patterns)&&d.patterns.length?d.patterns:PATTERNS.map(p=>({id:uid(),name:p,note:''})),profile:d.profile||{name:'',phone:''},kp:d.kp||{},suggests:d.suggests||[]};
    DB.exams.forEach(e=>e.total=examTotal(e));
    rebuildSubs();
    save();renderAll();
    localStorage.setItem(LS+'.sync',JSON.stringify(Object.assign(syncStamp(),{down:new Date().toISOString().slice(0,16).replace('T',' ')})));
    closeWrongView();toast('已从云端拉取');
  }catch(e){toast('网络错误：'+e.message,1);}
}
