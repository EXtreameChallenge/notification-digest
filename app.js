(function () {
  'use strict';

  var KEY = 'notice_todos_v1';
  var $board = document.getElementById('board');
  var $raw = document.getElementById('rawText');
  var $counter = document.getElementById('counter');

  var SAMPLES = [
    '【教务处】今天下午 3 点在行政楼 302 会议室开期中检查会，请携带中期检查表和学生证，迟到需说明原因。',
    '【辅导员】本周五前把个人简历和成绩单交到学院办公室 A201，并在班级群接龙报名。',
    '【图书馆】12 月 28 日前归还借阅的图书，逾期每天 0.2 元，地点：图书馆一楼服务台。'
  ];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function extractTime(text) {
    var now = new Date();
    var base = dayStart(now);
    if (/今天|今日|今晚|今早/.test(text)) return { label: '今天', group: 'today' };
    if (/明天|明日|明早/.test(text)) return { label: '明天', group: 'week' };
    if (/后天/.test(text)) return { label: '后天', group: 'week' };
    if (/下周|下个月|下月/.test(text)) return { label: '下周', group: 'later' };
    var wd = text.match(/(?:本周|这周|周|星期)([一二三四五六日天])/);
    if (wd) return { label: '本周' + wd[1], group: 'week' };
    var md = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
    if (md) {
      var d = new Date(now.getFullYear(), parseInt(md[1], 10) - 1, parseInt(md[2], 10));
      var diff = Math.round((d - base) / 86400000);
      var g = diff <= 0 ? 'today' : (diff <= 7 ? 'week' : 'later');
      return { label: md[1] + '月' + md[2] + '日', group: g };
    }
    var hm = text.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
    if (hm) return { label: pad(parseInt(hm[1], 10)) + ':' + hm[2], group: 'today' };
    return { label: '', group: 'later' };
  }

  function extractPlace(text) {
    var m = text.match(/(?:在|地点[：:]?\s*)([\u4e00-\u9fa5A-Za-z0-9\-]{2,18}?(?:楼|室|厅|馆|场|中心|校区|教室|会议室|办公室)[A-Za-z0-9\-]{0,8})/);
    if (m) return m[1];
    m = text.match(/([\u4e00-\u9fa5]{2,12}(?:会议室|办公室|教室|报告厅|体育馆|图书馆|服务台|大厅)[A-Za-z0-9\-]{0,6})/);
    return m ? m[1] : '';
  }

  function extractMaterial(text) {
    var m = text.match(/(?:携带|带上|需带|请带|提交|上交|准备|交)([\u4e00-\u9fa5A-Za-z0-9、，,和及与\s]{2,40}?)(?:[。；;，,]|$)/);
    if (!m) return '';
    return m[1].replace(/\s+/g, '').replace(/^的/, '').trim();
  }

  function extractTitle(text) {
    var t = text.replace(/^[【\[][^】\]]{1,12}[】\]]\s*/, '');
    t = t.replace(/(\d{1,2}\s*月\s*\d{1,2}\s*[日号]|今天|明天|后天|本周|下周)[^，。；]{0,12}[，。；]?/, '');
    t = t.replace(/[。；;].*$/, '');
    if (t.length > 38) t = t.slice(0, 38) + '…';
    return t.trim() || '查看通知详情';
  }

  function splitNotices(raw) {
    var lines = raw.split(/\n+/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 4; });
    if (lines.length) return lines;
    return raw.split(/[。；;]/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 4; });
  }

  function parse(raw) {
    var items = [];
    splitNotices(raw).forEach(function (text) {
      var t = extractTime(text);
      items.push({
        id: 'n' + Date.now() + Math.random().toString(16).slice(2, 6),
        title: extractTitle(text),
        timeLabel: t.label,
        group: t.group,
        place: extractPlace(text),
        material: extractMaterial(text),
        done: false,
        createdAt: Date.now()
      });
    });
    return items;
  }

  function load() {
    try {
      var s = localStorage.getItem(KEY);
      return s ? JSON.parse(s) : [];
    } catch (e) { return []; }
  }
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  }

  var todos = load();

  function groupMeta(g) {
    if (g === 'today') return { name: '今天', cls: 'today' };
    if (g === 'week') return { name: '本周', cls: 'week' };
    return { name: '以后', cls: 'later' };
  }

  function render() {
    $counter.textContent = todos.filter(function (t) { return !t.done; }).length + ' 项待办';
    if (!todos.length) {
      $board.innerHTML = '<p class="empty">还没有待办，先在左边粘一段通知试试。</p>';
      return;
    }
    var order = ['today', 'week', 'later'];
    var html = '';
    order.forEach(function (g) {
      var list = todos.filter(function (t) { return t.group === g; });
      if (!list.length) return;
      var meta = groupMeta(g);
      html += '<div class="group-title"><span class="dot ' + meta.cls + '"></span>' + meta.name + ' · ' + list.length + ' 项</div>';
      list.forEach(function (t) {
        html += '<div class="card ' + meta.cls + (t.done ? ' done' : '') + '" data-id="' + t.id + '">';
        html += '<div class="card-head">';
        html += '<input type="checkbox" ' + (t.done ? 'checked' : '') + ' data-act="toggle">';
        html += '<span class="title">' + escapeHTML(t.title) + '</span>';
        html += '<button class="del" data-act="del" title="删除">×</button>';
        html += '</div><div class="meta">';
        if (t.timeLabel) html += '<span class="tag time">🕒 ' + escapeHTML(t.timeLabel) + '</span>';
        if (t.place) html += '<span class="tag place">📍 ' + escapeHTML(t.place) + '</span>';
        if (t.material) html += '<span class="tag mat">📄 ' + escapeHTML(t.material) + '</span>';
        html += '</div></div>';
      });
    });
    $board.innerHTML = html;
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  $board.addEventListener('click', function (e) {
    var tgt = e.target;
    var card = tgt.closest('.card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var item = todos.filter(function (t) { return t.id === id; })[0];
    if (!item) return;
    var act = tgt.getAttribute('data-act');
    if (act === 'toggle' || (tgt.tagName === 'INPUT')) {
      item.done = !item.done;
      save(todos); render();
    } else if (act === 'del') {
      todos = todos.filter(function (t) { return t.id !== id; });
      save(todos); render();
    }
  });

  document.getElementById('btnParse').addEventListener('click', function () {
    var raw = $raw.value.trim();
    if (!raw) { $raw.focus(); return; }
    var added = parse(raw);
    todos = added.concat(todos);
    save(todos); render();
    $raw.value = '';
    $board.scrollTop = 0;
  });

  document.getElementById('btnSample').addEventListener('click', function () {
    $raw.value = SAMPLES.join('\n');
    $raw.focus();
  });

  document.getElementById('btnClear').addEventListener('click', function () {
    $raw.value = '';
    $raw.focus();
  });

  document.getElementById('btnCopy').addEventListener('click', function () {
    if (!todos.length) return;
    var order = ['today', 'week', 'later'];
    var out = [];
    order.forEach(function (g) {
      var list = todos.filter(function (t) { return t.group === g; });
      if (!list.length) return;
      out.push('【' + groupMeta(g).name + '】');
      list.forEach(function (t) {
        var line = (t.done ? '[x] ' : '[ ] ') + t.title;
        var extra = [t.timeLabel, t.place, t.material].filter(Boolean).join(' | ');
        if (extra) line += '（' + extra + '）';
        out.push(line);
      });
      out.push('');
    });
    var text = out.join('\n').trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        document.getElementById('btnCopy').textContent = '已复制 ✓';
        setTimeout(function () { document.getElementById('btnCopy').textContent = '复制全部待办'; }, 1600);
      });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
    }
  });

  render();
})();
