/* boboboy 提分工作台 · learn.js —— 学习模块：考点体系 + 掌握度 + 考点详情页
   知识库数据来自 data/learn/<科目>.json，格式见 data/README.md
   掌握度 = 基础分(lv*20 或人工 base) − 10×未掌握错题数 + 5×已巩固错题数，钳制在 0-100
   错题挂靠考点：错题的 topic 与考点 name 完全一致（后续会加 kpId 精确挂靠）
   考点详情页：点考点名 → 全屏新页面，展示详尽知识点 + 该考点关联的所有错题 */
let LEARN = {};    // {科目: 知识库 json 对象}
let learnSub = ''; // 当前查看的科目
let curKpSub = '', curKpId = ''; // 当前打开的考点详情页（供「补一条」抽屉保存后刷新）
const LEARN_SUBS = ['语文', '数学', '英语', '物理', '化学', '生物'];

async function loadLearn() {
  for (const s of LEARN_SUBS) {
    if (LEARN[s]) continue;
    try {
      const r = await fetch('data/learn/' + encodeURIComponent(s) + '.json', { cache: 'no-store' });
      if (r.ok) LEARN[s] = await r.json();
    } catch (e) { /* file:// 直开时 fetch 被浏览器禁止，页面里会给出提示 */ }
  }
}

function kpMastery(sub, kp) {
  const key = sub + '·' + kp.id;
  const ms = (DB.kp && DB.kp[key]) || {};
  const hasEval = ms.base != null; /* 有 AI / 人工掌握度调整才算有评估 */
  const base = hasEval ? ms.base : (kp.lv != null ? kp.lv * 20 : 60);
  const ws = DB.wrongs.filter(w => w.subject === sub && w.topic === kp.name);
  const un = ws.filter(w => w.status === 0).length;
  const doing = ws.filter(w => w.status === 1).length;
  const done = ws.filter(w => w.status === 2).length;
  /* 没有评估也没有关联错题 → 未了解，不给任何初步百分比 */
  const unknown = !hasEval && ws.length === 0;
  return { m: Math.max(0, Math.min(100, base - un * 10 + done * 5)), ws, un, doing, done, n: ws.length, unknown, hasEval };
}

function modMastery(sub, mod) {
  const pts = mod.points || [];
  if (!pts.length) return { m: 0, un: 0, unknown: true };
  let sum = 0, un = 0, allUnknown = true;
  pts.forEach(kp => { const r = kpMastery(sub, kp); sum += r.m; un += r.un; if (!r.unknown) allUnknown = false; });
  return { m: Math.round(sum / pts.length), un, unknown: allUnknown };
}

function masteryBar(m, unknown) {
  if (unknown) return '<span class="mbar"><span class="mt"><i class="h" style="width:0%"></i></span><b>未了解</b></span>';
  return '<span class="mbar"><span class="mt"><i class="' + (m < 60 ? 'h' : 'f') + '" style="width:' + m + '%"></i></span><b>' + m + '%</b></span>';
}

/* ===== 学习主页面（科目 → 模块 → 考点列表） ===== */
function renderLearn() {
  const hero = $('#learnHero');
  if (!hero) return;
  const has = LEARN_SUBS.filter(s => LEARN[s]);
  if (!learnSub) learnSub = LEARN_SUBS.includes('数学') ? '数学' : LEARN_SUBS[0];
  hero.innerHTML = '<div><div class="mini">知识库覆盖</div><div class="big mono">' + has.length + '<small> / ' + LEARN_SUBS.length + ' 科</small></div><div class="meta">点考点名进详情页看详尽知识点和关联错题</div></div>'
    + '<div><div class="mini">未掌握错题（自动压低考点掌握度）</div><div class="big mono">' + DB.wrongs.filter(w => w.status === 0).length + '</div></div>'
    + '<div><div class="mini">距高考</div><div class="big mono">' + daysToGK() + '<small> 天</small></div></div>';
  $('#learnSubs').innerHTML = LEARN_SUBS.map(s =>
    '<span class="chip' + (s === learnSub ? ' acc2' : '') + '" data-learnsub="' + s + '">' + s + (LEARN[s] ? '' : ' ·未建') + '</span>').join('');
  const body = $('#learnBody');
  const d = LEARN[learnSub];
  if (!d) {
    body.innerHTML = '<div class="empty">' + (location.protocol === 'file:'
      ? '「' + esc(learnSub) + '」的知识库还没建（data/learn/' + esc(learnSub) + '.json）。<br>另外注意：直接双击打开 index.html（file://）时浏览器禁止读取本地 JSON 文件——用项目文件夹里的「启动.bat」以 http:// 方式打开才能加载知识库。'
      : '「' + esc(learnSub) + '」的知识库还没建（data/learn/' + esc(learnSub) + '.json 不存在）。等你把资料发我，整理好就会生成。') + '</div>';
    return;
  }
  const mods = d.modules || [];
  const sugs = (DB.suggests || []).filter(s => s.sub === learnSub);
  const sugCard = '<div class="wcard" style="padding:12px 14px">'
    + '<div style="display:flex;align-items:center;gap:10px">'
    + '<div style="flex:1;min-width:0"><b>想补知识点 / 知识条目？</b><div class="mini">写一条攒着或让 AI 批量整理，复制提示词发我，合并进知识库后永久生效</div></div>'
    + '<span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="suggestOpen">＋ 手动增补</button><button class="btn ghost sm" data-act="suggestImport">⬇ AI 导入</button></span></div>'
    + (sugs.length
      ? sugs.map(s => '<div class="kprow" style="align-items:flex-start"><div style="flex:1;min-width:0;overflow-wrap:anywhere"><b>' + esc(s.type === 'newkp' ? '［新考点］' + s.name : s.name) + '</b>'
        + '<div class="mini" style="white-space:pre-wrap">' + esc(s.content.length > 120 ? s.content.slice(0, 120) + '…' : s.content) + '</div></div>'
        + '<span class="kpright"><button class="btn ghost sm" data-act="suggestCopy" data-id="' + s.id + '">复制</button><button class="btn bad sm" data-act="suggestDel" data-id="' + s.id + '">删</button></span></div>').join('')
        + '<div class="mini" style="margin-top:8px"><button class="btn sm" data-act="suggestCopyAll">复制全部 ' + sugs.length + ' 条（发给 AI）</button></div>'
      : '<div class="mini" style="margin-top:8px">还没有攒下的建议。</div>')
    + '</div>';
  body.innerHTML = mods.length ? sugCard + mods.map(mod => {
    const r = modMastery(learnSub, mod);
    const pts = (mod.points || []).map(kp => {
      const km = kpMastery(learnSub, kp);
      const imp = kp.importance === '重要' ? '<span class="chip bad">重要</span>'
        : kp.importance === '常考' ? '<span class="chip warn">常考</span>'
        : '<span class="chip">了解</span>';
      return '<div class="kprow" data-kpopen="' + learnSub + '|' + kp.id + '" title="点开看详尽知识点和关联错题">'
        + imp + ' <b>' + esc(kp.name) + '</b>'
        + '<span class="kpright">' + masteryBar(km.m, km.unknown)
        + (km.n ? '<span class="chip ' + (km.un ? 'bad' : km.doing ? 'warn' : 'acc') + '">' + km.n + ' 道错题</span>' : '')
        + '<span class="kpgo">›</span></span>'
        + '</div>';
    }).join('');
    return '<div class="wcard"><div class="head"><b>' + esc(mod.name) + '</b>'
      + (mod.weight ? '<span class="chip ' + (mod.weight === '高' ? 'bad' : mod.weight === '中' ? 'warn' : '') + '">考频 ' + esc(mod.weight) + '</span>' : '')
      + '<span style="margin-left:auto">' + masteryBar(r.m, r.unknown) + '</span>'
      + (r.un ? '<span class="chip bad">' + r.un + ' 个考点有未掌握错题</span>' : '')
      + '</div>' + pts + '</div>';
  }).join('') : sugCard + '<div class="empty">这个科目的知识库文件存在但没有内容。</div>';
}

/* ===== 考点详情页（全屏新页面） ===== */
function openKp(sub, kpId) {
  const d = LEARN[sub];
  if (!d) return;
  let kp = null, mod = null;
  for (const m of (d.modules || [])) {
    const found = (m.points || []).find(p => p.id === kpId);
    if (found) { kp = found; mod = m; break; }
  }
  if (!kp) return;
  curKpSub = sub; curKpId = kpId;
  const km = kpMastery(sub, kp);
  const ws = km.ws.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const imp = kp.importance === '重要' ? '<span class="chip bad">重要</span>'
    : kp.importance === '常考' ? '<span class="chip warn">常考</span>'
    : '<span class="chip">了解</span>';

  const wrongRows = ws.length ? ws.map(w => {
    const due = w.status < 2 && w.next && w.next <= today();
    return '<div class="wrow" data-act="openWrong" data-id="' + w.id + '" title="点开看这道错题详情">'
      + '<div class="r1"><span class="tag">' + esc(w.subject) + '</span>' + esc(w.topic || '未命名') + '</div>'
      + '<div class="r2"><span class="sttx s' + w.status + '">' + STATUS[w.status] + '</span>'
      + '<span>' + (due ? '⚠ 今日复习' : w.status === 2 ? '已巩固' : '下次 ' + (w.next || '').slice(5)) + '</span>'
      + '<span>' + esc(w.cause || '') + (w.pattern ? ' · ' + esc(w.pattern) : '') + '</span>'
      + '<span class="mini mono">' + w.date + '</span></div>'
      + '</div>';
  }).join('') : '<div class="empty">还没有错题挂靠到这个考点。记错题时把「知识点标签」填成「' + esc(kp.name) + '」就会自动关联。</div>';

  $('#kpView').innerHTML = '<div class="wvwrap">'
    + '<div class="wvtop"><button class="btn ghost sm" onclick="closeKp()">← 返回 ' + esc(sub) + '</button>'
    + '<span class="wvtitle">' + imp + ' ' + esc(kp.name) + '</span>'
    + '<span style="margin-left:auto">' + masteryBar(km.m, km.unknown) + '</span></div>'
    + '<div class="kv">'
    + '<b>所属模块</b><span>' + esc(mod.name) + '</span>'
    + '<b>考频</b><span>' + esc(mod.weight || '—') + '</span>'
    + (km.unknown
      ? '<b>掌握度</b><span>未了解（还没有错题挂靠、也没有 AI / 人工评估，暂不打分）</span>'
      : '<b>掌握度</b><span>' + km.m + '%（' + (km.hasEval ? '含评估调整' : '基础 ' + (kp.lv != null ? kp.lv * 20 : 60)) + '，未掌握错题 −' + (km.un * 10) + '，已巩固 +' + (km.done * 5) + '）</span>')
    + '<b>关联错题</b><span>' + km.n + ' 道（未掌握 ' + km.un + ' · 重做中 ' + km.doing + ' · 已巩固 ' + km.done + '）</span>'
    + '</div>'
    + (kp.defs ? '<div class="blk"><b>定义 / 概念 / 公式</b>' + esc(kp.defs) + '</div>' : '')
    + (kp.infer ? '<div class="blk" style="border-left:3px solid var(--info)"><b>推论 / 二级结论</b>' + esc(kp.infer) + '</div>' : '')
    + (kp.pitfalls ? '<div class="blk" style="border-left:3px solid var(--bad)"><b>易错点</b>' + esc(kp.pitfalls) + '</div>' : '')
    + (kp.exam ? '<div class="blk" style="border-left:3px solid var(--acc)"><b>常考点 / 考项</b>' + esc(kp.exam) + '</div>' : '')
    + ((DB.kp[sub + '·' + kp.id] && DB.kp[sub + '·' + kp.id].addDefs)
      ? '<div class="blk" style="border-left:3px solid var(--warn)"><b>我的增补 <small>（点右上按钮随时改）</small></b>' + esc(DB.kp[sub + '·' + kp.id].addDefs) + '</div>'
      : '')
    + '<div class="wvops"><button class="btn ghost sm" data-act="kpAddEntry" data-id="' + sub + '·' + kp.id + '">＋ 补一条知识条目</button></div>'
    + '<h2>关联错题 <small>' + km.n + ' 道 · 点开看详情 / 到期可重做</small></h2>'
    + '<div>' + wrongRows + '</div>'
    + '</div>';
  $('#kpView').classList.add('on');
  document.body.style.overflow = 'hidden';
}

function closeKp() {
  const v = $('#kpView');
  v.classList.remove('on');
  v.innerHTML = '';
  document.body.style.overflow = '';
  renderLearn(); // 刷新主页面（掌握度可能因错题操作变化）
}

/* ===== 事件绑定 ===== */
$('#learnSubs').addEventListener('click', e => {
  const b = e.target.closest('[data-learnsub]');
  if (b) { learnSub = b.dataset.learnsub; renderLearn(); }
});

$('#learnBody').addEventListener('click', e => {
  const row = e.target.closest('[data-kpopen]');
  if (row) {
    const parts = row.dataset.kpopen.split('|');
    openKp(parts[0], parts[1]);
  }
});
