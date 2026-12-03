// Chinese view: translates fixed UI text on screen when the language is set to 中文.
// Things people typed (titles, places, notes) are left as they are.
// To remove the language switch: delete this file's <script> tag and the #langBtn button in index.html.
(function () {
  let lang = 'en'; try { lang = localStorage.getItem('lang') === 'zh' ? 'zh' : 'en'; } catch (e) {}
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  window.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('langBtn'); if (!btn) return;
    btn.innerHTML = `<span class="${lang === 'zh' ? 'on' : ''}">中</span><span class="${lang === 'en' ? 'on' : ''}">EN</span>`;
    btn.onclick = () => { try { localStorage.setItem('lang', lang === 'zh' ? 'en' : 'zh'); } catch (e) {} location.reload(); };
  });
  if (lang !== 'zh') return;

  const D = {
    'Sign in with your email and password.': '用邮箱和密码登录。', 'Signing in…': '正在登录…', "Can't reach the server. Check the internet and try again.": '连不上服务器，请检查网络后再试。',
    "Can't reach the server. Showing saved data; changes won't save until it reconnects.": '连不上服务器。现在显示的是上次保存的内容，连上之前改动不会保存。',
    "Can't reach the server": '连不上服务器', 'Check the internet and try again.': '请检查网络后再试。', 'Try again': '再试一次', 'Sign in': '登录', 'No password yet? Email me a sign-in link': '还没有密码？给我发登录链接',
    'Try with sample data': '用示例数据试试', 'Email or password is not right.': '邮箱或密码不对。', 'Too many emails just now. Wait about an hour.': '刚才发的邮件太多了，请等大约一小时。',
    'Check your email and open the link in Safari. Then set a password under + Add, and use it here.': '请查收邮件，在 Safari 打开链接。然后在“+ 添加”里设置密码，再回来这里登录。',
    'Today': '今天', 'Tomorrow': '明天', 'This week': '本周', 'Seesaw': 'Seesaw', 'Weekly books': '每周阅读', '+ Add': '+ 添加', 'Edit': '编辑', 'To confirm': '待确认',
    'Reading English': '英文阅读', 'Math': '数学', 'Reading': '阅读', 'Homework': '作业', 'Daily': '每日', 'Special': '特别', 'Late': '已过期', 'Due': '到期',
    'Activities': '活动', 'Pickup': '接送', 'Pack for Tomorrow': '明天要带', 'Nothing to pack.': '不用带东西。', 'No activities.': '没有活动。',
    'No pickup set. Add one in + Add.': '还没设置接送，在“+ 添加”里加。', 'Add homework in + Add.': '在“+ 添加”里加作业。', 'Back to today': '回到今天',
    'Swimming bag': '游泳包', 'Piano bag': '钢琴包', 'Library': '图书馆', 'Overdue': '已逾期', 'Reading this week': '本周阅读',
    'English': '英文', 'Mandarin': '中文', 'Music': '音乐', 'Photo': '照片', 'Save': '保存', 'Undo': '撤销', 'Sure?': '确定？', '+ Add another book': '+ 再加一本书',
    'Free': '空闲', 'To change or delete something, use Edit.': '要修改或删除，请到“编辑”。', 'Seesaw homework': 'Seesaw 作业', 'Open Seesaw': '打开 Seesaw',
    'Add something': '添加', 'Type': '类型', 'Activity': '活动', 'Special event': '特别活动', 'Library book': '图书馆的书', 'What': '内容', 'Where': '地点',
    'Repeat': '重复', 'Just once': '只一次', 'Weekly on chosen days': '每周（选星期几）', 'Due date': '截止日期', 'Date': '日期', 'Every': '每周',
    'From': '开始', 'Until (optional)': '结束（可不填）', 'Start time (optional)': '开始时间（可不填）', 'End time (optional)': '结束时间（可不填）',
    'Bring / wear the day of (comma separated)': '当天要带 / 要穿（用逗号分开）', 'Place / notes': '地点 / 备注',
    'Sample data mode: changes stay on this device only.': '示例数据模式：改动只保存在这台设备上。', 'Reset sample data': '重置示例数据', 'Leave sample mode': '退出示例模式',
    'Signed in.': '已登录。', 'Sign out': '退出登录', 'Password': '密码', 'Set password': '设置密码',
    'Set a password once, then sign in with email and password on any device, including the Home Screen app.': '设置一次密码，之后在任何设备（包括主屏幕 app）都用邮箱和密码登录。',
    'Password saved. Use it with your email to sign in.': '密码已保存，以后用邮箱和这个密码登录。',
    'Tap anything to change or delete it.': '点任意一项可以修改或删除。', 'Nothing': '没有安排', 'Found in Gmail': 'Gmail 里找到的', 'Add': '添加', 'Ignore': '忽略', 'All caught up.': '都处理完了。',
    'Change': '修改范围', 'The whole series': '整个系列', 'Save changes': '保存修改', 'Delete': '删除', 'Cancel': '取消', 'Close': '关闭',
    'No reading logged this week yet.': '这周还没有阅读记录。', 'Pick at least one day.': '请至少选一天。', '"Until" is before "From".': '“结束”早于“开始”。',
    'Bring an umbrella': '带伞', 'Wear a warm coat': '穿厚外套', 'Bring water and a hat': '带水和帽子',
    'Sunny': '晴', 'Partly cloudy': '多云', 'Cloudy': '阴', 'Foggy': '雾', 'Drizzle': '毛毛雨', 'Rain': '雨', 'Snow': '雪', 'Thunderstorm': '雷雨',
    'Due today': '今天到期', 'Due tomorrow': '明天到期', 'All handed in!': '全部交了！', 'Daily': '每日',
    'Previous day': '前一天', 'Next day': '后一天', 'Pick a date': '选日期', 'Previous week': '上一周', 'Next week': '下一周', 'Language': '语言',
    'Book title (optional)': '书名（可不填）', 'Pages': '页数', 'Done': '完成', 'Done reading': '读完了', 'Math done': '数学完成',
    'New password (6+ characters)': '新密码（至少 6 位）', 'Where, e.g. School, Online': '地点，例如 School、Online', 'Who picks up, e.g. Dad': '谁去接，例如爸爸',
    'Swim bag, uniform': '泳包、校服', 'Math workbook p.24': '数学练习册 第24页', 'Swimming': '游泳', 'Sports day': '运动会', 'School gate 3': '学校3号门', 'Return: Magic Tree House #3': '还书：神奇树屋 #3', 'Weekly books': '每周阅读', 'Last week': '上周'
  };
  const KIND = { 'Homework': '作业', 'Activity': '活动', 'Special event': '特别活动', 'Pickup': '接送', 'Library': '图书馆' };
  const R = [
    [/^(.+)'s week$/, '$1 的一周'], [/^(.+)'s books$/, '$1 的阅读'],
    [/^(.+?) · Today$/, '$1 · 今天'],
    [/^(Homework|Activity|Special event|Pickup|Library) · repeats$/, (m, k) => KIND[k] + ' · 重复'],
    [/^Only this one \((.+)\)$/, '只改这一次（$1）'],
    [/^· (\d+) days left$/, '· 还剩 $1 天'], [/^· (Late|Due today|Due tomorrow|All handed in!)$/, (m, k) => '· ' + D[k]],
    [/^Posted (.+)\. Tick each subject when it is handed in on Seesaw\.$/, '$1 发布。每科在 Seesaw 上交了以后，在这里打勾。'],
    [/^(This week|Last week): (.+) to (.+)$/, (m, a, b, c) => D[a] + '：' + b + ' 至 ' + c], [/^(.*\d+月\d+日.*) to (.*\d+月\d+日.*)$/, '$1 至 $2'],
    [/^Nothing here reaches (.+)'s list until you tap Add\.$/, '点“添加”之前，这些不会出现在 $1 的清单里。'],
    [/^(Math|Music|Mandarin|English) handed in on Seesaw$/, (m, k) => D[k] + ' 已在 Seesaw 交'], [/^From (.+?): (.+)$/, '来自 $1：$2'], [/^(\d+) pages$/, '$1 页'],
    [/^Could not save: (.+)$/, '保存失败：$1'], [/^Could not set: (.+)$/, '设置失败：$1'], [/^Could not sign in: (.+)$/, '登录失败：$1'],
  ];
  const tr = s => {
    const t = s.trim(); if (!t) return s;
    let out = D[t];
    if (out == null && t.includes(' · ') && t.split(' · ').every(p => D[p])) out = t.split(' · ').map(p => D[p]).join(' · ');
    if (out == null) for (const [re, rep] of R) if (re.test(t)) { out = t.replace(re, rep); break; }
    return out == null ? s : s.replace(t, out);
  };
  const ATTR = ['placeholder', 'aria-label', 'title'];
  function walk(root) {
    if (root.nodeType === 3) { const v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
    if (root.nodeType !== 1 || root.closest?.('script,style')) return;
    for (const a of ATTR) if (root.hasAttribute?.(a)) { const v = root.getAttribute(a), n = tr(v); if (n !== v) root.setAttribute(a, n); }
    root.querySelectorAll?.('[placeholder],[aria-label],[title]').forEach(el => ATTR.forEach(a => { if (el.hasAttribute(a)) { const v = el.getAttribute(a), n = tr(v); if (n !== v) el.setAttribute(a, n); } }));
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (n.parentElement?.closest('script,style')) continue; const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  }
  const obs = new MutationObserver(list => {
    obs.disconnect();
    for (const m of list) { if (m.type === 'characterData') walk(m.target); else m.addedNodes.forEach(walk); if (m.type === 'attributes') walk(m.target); }
    start();
  });
  const start = () => obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  window.addEventListener('DOMContentLoaded', () => { document.title = tr(document.title); walk(document.body); start(); });
})();
