/* boboboy 提分工作台 · main.js —— 启动入口（最后加载） */
/* ===== 22 INIT ===== */
document.documentElement.dataset.theme=localStorage.getItem(THEME)||'dark';
load();renderAll();renderAuthBtns();
loadLearn().then(()=>{if(curTab==='learn')renderLearn();});
const _regok=location.hash.includes('regok')||location.search.includes('regok');
if(!DB.profile.subs&&!_regok)setTimeout(setupView,400);

/* 邮件链接跳回本页：Supabase 会在 redirect_to（=Site URL，带 ?regok=1）后面加 #access_token=…&type=…，按 type 分流 */
const _hf=new URLSearchParams(location.hash.replace(/^#/,''));
const _htype=_hf.get('type');
if(_htype==='recovery'){
  history.replaceState(null,'',location.pathname);
  _recoveryTok=_hf.get('access_token');
  if(!_recoveryTok){toast('链接无效或已过期，重新发一封重置邮件',1);}
  else resetPwView();
}else if(_htype==='signup'){
  /* 注册确认链接：fragment 里有 access_token，直接建立会话实现「点了就登录」 */
  history.replaceState(null,'',location.pathname);
  const at=_hf.get('access_token'),rt=_hf.get('refresh_token'),ex=+(_hf.get('expires_in')||3600);
  if(!at){toast('链接无效或已过期，请重新注册或直接登录',1);}
  else{
    (async()=>{
      let user=null;
      try{
        const r=await fetch(SB.root+'/auth/v1/user',{headers:{'apikey':SB.key,'Authorization':'Bearer '+at}});
        if(r.ok)user=(await r.json())||null;
      }catch(e){}
      if(user){Sess={token:at,refresh:rt,exp:Math.floor(Date.now()/1000)+ex,user};sessSave();}
      $('#authView').innerHTML='<div class="avtop"><button class="btn ghost sm" onclick="closeAuthView()">← 返回工作台</button></div>'
        +'<div class="authcard"><h1>邮箱确认成功 ✓</h1><div class="asub">账号已生效'+(user?'，并已自动登录':'，用注册的邮箱和密码登录即可')+'。</div>'
        +'<div class="mini">登录后：推送=把本机数据传上云端；拉取=把云端数据下到本机。换设备按「登录 → 拉取 → 用 → 推送」走。</div>'
        +'<div class="wvops"><button class="btn" onclick="closeRegOk()">'+(user?'进入工作台':'去登录')+'</button><button class="btn ghost sm" onclick="closeRegOk()">先返回工作台</button></div>'
        +'<div class="mini" id="auMsg"></div></div>';
      $('#authView').classList.add('on');
      document.body.style.overflow='hidden';
    })();
  }
}else if(_htype==='email_change'){
  history.replaceState(null,'',location.pathname);
  $('#authView').innerHTML='<div class="avtop"><button class="btn ghost sm" onclick="closeAuthView()">← 返回工作台</button></div>'
    +'<div class="authcard"><h1>邮箱换绑成功 ✓</h1><div class="asub">以后用新邮箱和原来的密码登录。</div>'
    +'<div class="wvops"><button class="btn" onclick="closeRegOk()">去登录</button></div></div>';
  $('#authView').classList.add('on');
  document.body.style.overflow='hidden';
}
/* 注册确认链接跳回本页（#regok 或 ?regok=1，且不是上面两种邮件）时，显示注册完成页 */
else if(_regok){
  history.replaceState(null,'',location.pathname);
  $('#authView').innerHTML='<div class="avtop"><button class="btn ghost sm" onclick="closeAuthView()">← 返回工作台</button></div>'
    +'<div class="authcard">'
    +'<h1>邮箱确认成功 ✓</h1><div class="asub">注册全部完成，账号已生效，可以登录了。</div>'
    +'<div class="mini">用你注册的邮箱和密码登录。登录后：拉取=把云端数据下到本机；推送=把本机数据传上云端。换设备时按「登录 → 拉取 → 用 → 推送」的顺序走。</div>'
    +'<div class="wvops"><button class="btn" onclick="closeRegOk()">去登录</button><button class="btn ghost sm" onclick="closeRegOk()">先返回工作台</button></div>'
    +'</div>';
  $('#authView').classList.add('on');
  document.body.style.overflow='hidden';
}
function closeRegOk(){closeAuthView();authView();setAuthMode('login');}

