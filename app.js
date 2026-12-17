'use strict';
/* 쓸만큼(통장별 계획 가계부) — 기록은 이 기기의 localStorage에만 저장됩니다. */

const KEY = 'budget-app-v1';
const MAX_PER_CAT = 10;
const CATS = [
  { id: 'bank', label: '입출금' },
  { id: 'save', label: '저축' },
  { id: 'invest', label: '투자' },
  { id: 'etc', label: '기타' }
];
// 저축·투자 통장의 세부 종류 (통장의 sub 값). 없으면 '종류 미정'
const SUBS = {
  save: ['적금', '예금', '청약', '그 외'],
  invest: ['주식', 'ISA', '연금저축', 'IRP', 'CMA', '펀드', '채권', '금', '가상자산', '그 외']
};
const subOf = (a) => SUBS[a.cat] ? (SUBS[a.cat].includes(a.sub) ? a.sub : '종류 미정') : '';
const INST = {
  bank: ['신한은행', '국민은행', '하나은행', '농협은행', '우리은행', '기업은행', '카카오뱅크', '토스뱅크', '케이뱅크', 'SC제일은행', '수협은행', '우체국', '새마을금고', '신협', '부산은행', 'iM뱅크', '광주은행', '경남은행'],
  sec: ['미래에셋증권', '삼성증권', '한국투자증권', 'KB증권', 'NH투자증권', '키움증권', '신한투자증권', '토스증권', '카카오페이증권', '대신증권', '하나증권', '메리츠증권'],
  etc: ['네이버페이', '카카오페이', '토스페이', '페이코', '현금', '기타']
};
// 각 회사의 대표색(근사값)
const BRAND = {
  '신한은행': '#0046FF', '국민은행': '#FFBC00', '하나은행': '#009490', '농협은행': '#00853F', '우리은행': '#0067AC', '기업은행': '#0055A5',
  '카카오뱅크': '#FFE300', '토스뱅크': '#0064FF', '케이뱅크': '#232176', 'SC제일은행': '#0473EA', '수협은행': '#0068B7', '우체국': '#E60012',
  '새마을금고': '#0B5DB7', '신협': '#0089CF', '부산은행': '#E60028', 'iM뱅크': '#00A3B4', '광주은행': '#003C8F', '경남은행': '#E60028',
  '미래에셋증권': '#F58220', '삼성증권': '#1428A0', '한국투자증권': '#6B4C3B', 'KB증권': '#FFBC00', 'NH투자증권': '#005BAC', '키움증권': '#D6006E',
  '신한투자증권': '#0046FF', '토스증권': '#0064FF', '카카오페이증권': '#FFE300', '대신증권': '#003876', '하나증권': '#009490', '메리츠증권': '#D7282F',
  '네이버페이': '#03C75A', '카카오페이': '#FFE300', '토스페이': '#0064FF', '페이코': '#FA2828', '현금': '#6B7280', '기타': '#5F6368'
};
const WD = ['일', '월', '화', '수', '목', '금', '토'];

/* ---------- 작은 도우미 ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = (n) => (n || 0).toLocaleString('ko-KR') + '원';
const neg = (n) => n ? '−' + won(n) : '0원';
const pos = (n) => n ? '+' + won(n) : '0원';
const signed = (n) => (n < 0 ? '−' : '') + won(Math.abs(n));
const num = (v) => parseInt(String(v).replace(/[^0-9]/g, ''), 10) || 0;
const pad = (n) => String(n).padStart(2, '0');
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const addMonth = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const monthName = (key) => { const [y, m] = key.split('-').map(Number); return y + '년 ' + m + '월'; };
const monthOnly = (key) => Number(key.split('-')[1]) + '월';
const dayLabel = (key, day) => { const [y, m] = key.split('-').map(Number); return m + '월 ' + day + '일 (' + WD[new Date(y, m - 1, day).getDay()] + ')'; };
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const instOf = (name) => {
  const bg = BRAND[name] || '#8790A3';
  const fg = lum(bg) > 0.3 ? '#141B2D' : '#FFFFFF';
  const mark = /^[A-Za-z]/.test(name) ? name.replace(/[^A-Za-z]/g, '').slice(0, 2) : String(name).slice(0, 1);
  return { mark, bg, fg };
};
const markHtml = (name, cls) => { const i = instOf(name); return `<span class="mark ${cls || ''}" style="background:${i.bg};color:${i.fg}" aria-hidden="true">${esc(i.mark)}</span>`; };
const ico = {
  left: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#47546C" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0D7552" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  up: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#47546C" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  pencil: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M8 14h2M12 14h2M16 14h2M8 17h2M12 17h2"/></svg>',
  tHome: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  tPlan: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M8 11h8M8 15h5"/></svg>',
  tAsset: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  tMore: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>',
  repeat: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  share: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  load: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 11l4 4 4-4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  trash: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  warn: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  tick: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'
};

/* ---------- 데이터 ---------- */
// entry: { t: 'in' | 'out' | 'plan', memo, amt, day, fromPlan }
// plan : { memo, amt, day, rep?, left? }  (다음달 계획표)
//   rep: true  = 매달 반복 → 달이 바뀌면 새 달 계획표에도 그대로 들어감
//   left: 숫자 = 앞으로 몇 번 더 반복할지 (없으면 계속). 둘 다 없어도 되는 값이라 기존 데이터 변환 불필요
const E = (t, memo, amt, day, fromPlan) => ({ t, memo, amt, day: day || 0, fromPlan: !!fromPlan });
const P = (memo, amt, day) => ({ memo, amt, day: day || 0 });
const emptyRec = () => ({ balance: 0, entries: [], plans: [] });
const isRepeating = (p) => p.rep && (p.left === undefined || p.left > 0);
const nextRepeat = (p) => { const c = P(p.memo, p.amt, p.day); c.rep = true; if (p.left !== undefined) c.left = p.left - 1; return c; };
const BACKUP_KEY = 'budget-app-backup-at';  // 마지막 백업 시각 (가계부 데이터와 별개)

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.accounts) && d.months && typeof d.months === 'object') return d;
  } catch (e) { /* 처음 실행 */ }
  return { accounts: [], months: {} };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { alert('저장하지 못했어요. 휴대폰 저장 공간을 확인해 주세요.'); }
}
// 새 달이 되면: 잔액은 그대로, 지난달 '다음달 계획'은 이번달 '나갈 예정'으로
function rollForward() {
  const t = todayKey();
  const keys = Object.keys(db.months).sort();
  if (!keys.length) db.months[t] = {};
  else {
    let last = keys[keys.length - 1];
    while (last < t) {
      const next = addMonth(last, 1);
      const rec = {};
      db.accounts.forEach((a) => {
        const p = db.months[last][a.id] || emptyRec();
        rec[a.id] = { balance: p.balance, entries: (p.plans || []).map((x) => E('plan', x.memo, x.amt, x.day, 1)), plans: (p.plans || []).filter(isRepeating).map(nextRepeat) };
      });
      db.months[next] = rec;
      last = next;
    }
  }
  const latest = Object.keys(db.months).sort().pop();
  db.accounts.forEach((a) => { if (!db.months[latest][a.id]) db.months[latest][a.id] = emptyRec(); });
  return latest;
}

let db = load();
let today = rollForward();
save();

const ui = {
  month: today, cat: 'bank', sub: '', screen: 'home', acc: null, dTab: 'history', filter: 'all',
  tab: 'home', pTab: 'next', range: 6, trendSel: -1, allPend: false, pick: { y: 0, m: 0 },
  sheet: null, bankTab: 'bank', fType: 'out',
  f: { memo: '', amt: '', day: '', name: '', bank: '', cat: 'bank', sub: '', edit: '', acc: '', rep: false, left: '', pi: -1, pacc: '' },
  lastKey: ''
};
const clearForm = () => { ui.f.memo = ''; ui.f.amt = ''; ui.f.day = ''; };
const isCurrent = () => ui.month === today;
const rec = (id) => (db.months[ui.month] || {})[id] || emptyRec();
const countOf = (cat) => db.accounts.filter((a) => a.cat === cat).length;
const catLabel = (id) => CATS.find((c) => c.id === id).label;

function sums(id) {
  const r = rec(id);
  const s = { balance: r.balance, inS: 0, outS: 0, plS: 0, next: 0, nextN: r.plans.length };
  r.entries.forEach((e) => { if (e.t === 'in') s.inS += e.amt; else if (e.t === 'out') s.outS += e.amt; else s.plS += e.amt; });
  r.plans.forEach((p) => { s.next += p.amt; });
  s.avail = s.balance - s.plS;
  return s;
}
const addUp = (list) => list.reduce((t, x) => ({ b: t.b + x.s.balance, i: t.i + x.s.inS, o: t.o + x.s.outS, p: t.p + x.s.plS, n: t.n + x.s.next }), { b: 0, i: 0, o: 0, p: 0, n: 0 });
function updateRec(fn, accId) {
  const m = db.months[ui.month];
  const id = accId || ui.acc;
  if (!m[id]) m[id] = emptyRec();
  fn(m[id]);
  save();
  clearForm();
}
const monthKeys = () => Object.keys(db.months).sort();
const monthTotal = (key) => db.accounts.reduce((t, a) => t + (((db.months[key] || {})[a.id] || {}).balance || 0), 0);
const shortWon = (n) => {
  const a = Math.abs(n), sg = n < 0 ? '−' : '';
  if (a >= 100000000) return sg + (Math.round(a / 10000000) / 10).toLocaleString('ko-KR') + '억';
  if (a >= 10000) return sg + Math.round(a / 10000).toLocaleString('ko-KR') + '만';
  return sg + a.toLocaleString('ko-KR');
};
const repTag = (p) => p.rep ? `<span class="rep-tag">${p.left === undefined ? '매달' : '매달 · ' + (p.left + 1) + '번 남음'}</span>` : '';

/* ---------- 화면 ---------- */
function header() {
  const badge = isCurrent() ? '' : '<span class="badge">지난달 기록</span>';
  if (ui.screen === 'detail') {
    const a = db.accounts.find((x) => x.id === ui.acc);
    return `<header><div class="hrow">
      <button class="icon-btn" data-act="home" aria-label="뒤로" style="margin-left:-10px">${ico.left}</button>
      <div style="min-width:0"><div style="font-size:18px;font-weight:800">${esc(a.name)}</div><div class="sm muted">${catLabel(a.cat)}${subOf(a) ? ' · ' + subOf(a) : ''} · ${monthName(ui.month)}</div></div>
    </div>${badge || (isCurrent() ? `<button class="icon-btn" data-act="editAcc" aria-label="통장 정보 수정" style="margin-right:-10px">${ico.pencil}</button>` : '')}</header>`;
  }
  if (ui.tab === 'plan') return `<header><div style="min-width:0"><h1 class="title">계획</h1><div class="sm muted">${monthName(ui.month)} 기준 · 모든 통장의 계획을 한곳에서 봐요</div></div>${badge}</header>`;
  if (ui.tab === 'assets') { const d = new Date(); return `<header><div><h1 class="title">자산</h1><div class="sm muted">${d.getMonth() + 1}월 ${d.getDate()}일 기준</div></div></header>`; }
  if (ui.tab === 'more') return `<header><h1 class="title">더보기</h1></header>`;
  const keys = monthKeys();
  return `<header><div class="hrow">
      <button class="icon-btn" data-act="prevMonth" aria-label="이전 달" style="margin-left:-10px" ${keys.indexOf(ui.month) <= 0 ? 'disabled' : ''}>${ico.left}</button>
      <h1>${monthName(ui.month)}</h1>
      <button class="icon-btn" data-act="nextMonth" aria-label="다음 달" ${ui.month >= today ? 'disabled' : ''}>${ico.right}</button>
    </div>
    <div class="hrow">${badge}<button class="cal-btn" data-act="openMonth" aria-label="달 고르기">${ico.cal}</button></div>
  </header>`;
}

function home() {
  const visible = db.accounts.filter((a) => (db.months[ui.month] || {})[a.id]);
  const all = visible.map((a) => ({ a, s: sums(a.id) }));
  const tot = addUp(all);
  const inCat = all.filter((x) => x.a.cat === ui.cat);
  const ct = addUp(inCat);
  const nextLabel = monthOnly(addMonth(ui.month, 1));
  const full = countOf(ui.cat) >= MAX_PER_CAT;
  const subs = SUBS[ui.cat] ? SUBS[ui.cat].concat('종류 미정').filter((n) => inCat.some((x) => subOf(x.a) === n)) : [];
  if (ui.sub && !subs.includes(ui.sub)) ui.sub = '';
  const subSums = subs.map((n) => ({ n, b: inCat.filter((x) => subOf(x.a) === n).reduce((t, x) => t + x.s.balance, 0) }));
  const shown = ui.sub ? inCat.filter((x) => subOf(x.a) === ui.sub) : inCat;
  const cc = `--cc:var(--c-${ui.cat})`;

  const accounts = shown.map(({ a, s }) => `
    <button class="acc" data-act="openAcc" data-arg="${esc(a.id)}">
      <div class="between" style="width:100%;align-items:flex-start">
        <div class="hrow" style="gap:10px">${markHtml(a.bank)}<div style="min-width:0"><div style="font-size:15px;font-weight:700">${esc(a.name)}</div><div class="sm muted" style="margin-top:2px">${esc(a.bank)}${subOf(a) ? ' · ' + subOf(a) : ''}</div></div></div>
        <div style="text-align:right"><div class="num" style="font-size:18px;font-weight:800">${won(s.balance)}</div><div class="num sm in" style="font-weight:700;margin-top:2px">쓸 수 있는 돈 ${signed(s.avail)}</div></div>
      </div>
      <div class="amts num"><span class="in">${pos(s.inS)}</span><span>${neg(s.outS)}</span><span class="pl">예정 ${neg(s.plS)}</span></div>
      <div class="plan" style="width:100%"><span style="color:#47546C">${s.nextN ? nextLabel + ' 계획 ' + s.nextN + '건' : nextLabel + ' 계획 아직 없음'}</span><span class="num nx" style="font-weight:700">${s.nextN ? won(s.next) : '작성하기'}</span></div>
    </button>`).join('');

  return `
  <section class="dark">
    <div class="between"><span class="sub">통장 전체 금액</span><span class="num" style="font-size:22px;font-weight:800">${won(tot.b)}</span></div>
    <div class="between"><span class="sub">나갈 예정인 돈</span><span class="num" style="font-size:14px;font-weight:700;color:#FFCBA4">${neg(tot.p)}</span></div>
    <div class="line"></div>
    <div class="between"><span style="font-size:14px;font-weight:700">예정 빼고 쓸 수 있는 돈</span><span class="num" style="font-size:17px;font-weight:800;color:#8AF0CA">${signed(tot.b - tot.p)}</span></div>
  </section>
  ${isCurrent() ? upcoming(visible) : ''}
  <nav class="seg" style="grid-template-columns:repeat(4,minmax(0,1fr))" aria-label="통장 종류">
    ${CATS.map((c) => `<button class="${c.id === ui.cat ? 'on' : ''}" style="--cc:var(--c-${c.id})" data-act="cat" data-arg="${c.id}"><span class="cat-name">${c.label}</span><small class="num">${countOf(c.id)}/${MAX_PER_CAT}</small></button>`).join('')}
  </nav>
  <section class="card cat-card" style="padding:20px;display:flex;flex-direction:column;gap:14px;${cc}">
    <div><div class="cat-title">${catLabel(ui.cat)} 통장 합계</div><div class="big num">${won(ct.b)}</div>${subSums.length ? `<div class="sub-sums num">${subSums.map((x) => `<span>${x.n} <b>${won(x.b)}</b></span>`).join('')}</div>` : ''}</div>
    <div class="grid3">
      <div class="stat"><div class="k">이번달 들어옴</div><div class="v num in">${pos(ct.i)}</div></div>
      <div class="stat"><div class="k">이번달 나감</div><div class="v num">${neg(ct.o)}</div></div>
      <div class="stat o"><div class="k">나갈 예정</div><div class="v num pl">${neg(ct.p)}</div></div>
    </div>
    <div class="between" style="border-top:1px solid #E6EDFC;padding-top:12px"><span style="font-size:14px;font-weight:700">예정 빼고 쓸 수 있는 돈</span><span class="num in" style="font-size:17px;font-weight:800">${signed(ct.b - ct.p)}</span></div>
    <div class="next-box"><span>${nextLabel} 사용 계획</span><span class="num" style="font-size:14px;font-weight:800">${won(ct.n)}</span></div>
  </section>
  ${inCat.length ? '' : `<div class="empty" style="border:1.5px dashed #B7C3DB;border-radius:18px">${isCurrent() ? '아직 추가한 통장이 없어요.<br>아래 버튼으로 첫 통장을 추가해 보세요.' : '이 달에는 기록된 통장이 없어요'}</div>`}
  ${subs.length > 1 ? `<div class="chips sub-chips" style="${cc}">${['', ...subs].map((n) => `<button class="chip ${ui.sub === n ? 'on' : ''}" data-act="sub" data-arg="${n}">${n || '전체'}</button>`).join('')}</div>` : ''}
  <div style="display:flex;flex-direction:column;gap:10px">${accounts}</div>
  ${isCurrent() ? `<button class="btn-dash" data-act="openAccount" ${full ? 'disabled' : ''}>${ico.plus}${full ? catLabel(ui.cat) + ' 통장은 ' + MAX_PER_CAT + '개까지예요' : catLabel(ui.cat) + ' 통장 추가 (' + countOf(ui.cat) + '/' + MAX_PER_CAT + ')'}</button>` : ''}`;
}

function detail() {
  const a = db.accounts.find((x) => x.id === ui.acc);
  const r = rec(ui.acc);
  const s = sums(ui.acc);
  const cur = isCurrent();
  const mShort = monthOnly(ui.month);
  const nextLabel = monthOnly(addMonth(ui.month, 1));
  let body = '';

  if (ui.dTab === 'history') {
    const idx = r.entries.map((e, i) => ({ e, i })).filter((x) => x.e.t !== 'plan');
    idx.sort((x, y) => (y.e.day - x.e.day) || (y.i - x.i));
    let after = r.balance;
    const rows = idx.map(({ e, i }) => {
      const row = { e, i, after };
      after -= e.t === 'in' ? e.amt : -e.amt;
      return row;
    }).filter((x) => ui.filter === 'all' || x.e.t === ui.filter);
    let lastDay = null;
    const list = rows.map(({ e, i, after: af }) => {
      const label = e.day ? dayLabel(ui.month, e.day) : '날짜 없음';
      const head = label !== lastDay ? `<div class="day-h">${label}</div>` : '';
      lastDay = label;
      const isIn = e.t === 'in';
      return head + `<button class="tx" ${cur ? `data-act="delEntry" data-arg="${i}"` : 'disabled style="opacity:1;cursor:default"'}>
        <span class="ic" style="background:${isIn ? '#E1F3EB' : '#E6EDFC'}">${isIn ? ico.down : ico.up}</span>
        <span class="m"><div>${esc(e.memo)}</div><div class="sm muted">${isIn ? '입금' : (e.fromPlan ? '출금 · 계획한 지출' : '출금')}</div></span>
        <span class="r"><div class="a num ${isIn ? 'in' : ''}">${isIn ? '+' : '−'}${won(e.amt)}</div><div class="sm muted num">잔액 ${signed(af)}</div></span>
      </button>`;
    }).join('');
    const pend = r.entries.map((e, i) => ({ e, i })).filter((x) => x.e.t === 'plan');
    body = `
    <div class="between">
      <div class="chips">${[['all', '전체'], ['in', '입금'], ['out', '출금']].map(([id, l]) => `<button class="chip ${ui.filter === id ? 'on' : ''}" data-act="filter" data-arg="${id}">${l}</button>`).join('')}</div>
      ${cur ? `<button class="chip on" data-act="openEntry" style="display:flex;align-items:center;gap:4px">${ico.plus}기록</button>` : ''}
    </div>
    <div class="grid2">
      <div class="stat w"><div class="k">${mShort} 들어온 돈</div><div class="v num in" style="font-size:16px">${pos(s.inS)}</div></div>
      <div class="stat w"><div class="k">${mShort} 나간 돈</div><div class="v num" style="font-size:16px">${neg(s.outS)}</div></div>
    </div>
    ${pend.length && ui.filter !== 'in' ? `<div class="pend">
      <div class="sm" style="font-weight:700;color:#8F3A05;padding:8px 0 2px">나갈 예정 · 아직 안 나간 돈</div>
      ${pend.map(({ e, i }) => `<div class="prow">
        <div style="flex:1;min-width:0"><div class="t">${esc(e.memo)}</div><div class="sm" style="color:#8F3A05">${e.day ? mShort + ' ' + e.day + '일 예정' : '날짜 미정'}</div></div>
        <span class="num pl" style="font-size:14px;font-weight:700">${neg(e.amt)}</span>
        ${cur ? `<button class="small-btn" data-act="donePlan" data-arg="${i}">나감</button><button class="x-btn" data-act="delPending" data-arg="${i}" aria-label="예정 지우기">${ico.x}</button>` : ''}
      </div>`).join('')}
    </div>` : ''}
    <div class="card" style="padding:4px 16px 8px">
      ${list || '<div class="empty">거래내역이 없어요</div>'}
    </div>
    ${cur && list ? '<div class="note" style="text-align:center">잘못 적은 내역은 눌러서 지울 수 있어요</div>' : ''}`;
  } else {
    const planned = r.entries.filter((e) => e.fromPlan);
    const doneSum = planned.filter((e) => e.t === 'out').reduce((t, e) => t + e.amt, 0);
    const allSum = planned.reduce((t, e) => t + e.amt, 0);
    const pct = allSum ? Math.round(doneSum / allSum * 100) : 0;
    const nextSum = r.plans.reduce((t, p) => t + p.amt, 0);
    const order = r.plans.map((p, i) => ({ p, i })).sort((x, y) => (x.p.day || 99) - (y.p.day || 99));
    body = `
    <section class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="between"><h2>${mShort} 계획 진행</h2><span class="sm muted num">${planned.filter((e) => e.t === 'out').length} / ${planned.length}건 완료</span></div>
      <div class="bar"><div style="width:${pct}%"></div></div>
      <div class="between num" style="font-size:13px"><span style="color:#47546C">쓴 돈 <b>${won(doneSum)}</b></span><span class="pl">남은 예정 <b>${won(allSum - doneSum)}</b></span></div>
      ${planned.length ? planned.slice().sort((x, y) => (x.day || 99) - (y.day || 99)).map((e) => {
        const ok = e.t === 'out';
        return `<div class="prow"><span class="check ${ok ? 'on' : ''}">${ok ? ico.tick : ''}</span>
          <div style="flex:1;min-width:0"><div class="t" style="${ok ? 'color:#47546C' : ''}">${esc(e.memo)}</div><div class="sm muted">${(e.day ? e.day + '일' : '날짜 미정') + (ok ? ' · 나감' : ' · 남음')}</div></div>
          <span class="num" style="font-size:14px;font-weight:700;${ok ? 'color:#47546C' : ''}">${won(e.amt)}</span></div>`;
      }).join('') : '<div class="empty" style="padding:10px 0;font-size:13px">이번달에 넘어온 계획이 없어요</div>'}
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:4px;border:2px solid #2C55C9">
      <div class="between" style="align-items:flex-start">
        <div><h2>${nextLabel} 계획표</h2><div class="sm muted" style="margin-top:2px">어디에 얼마 쓸지 미리 적어두기</div></div>
        <div style="text-align:right"><div style="font-size:11px" class="muted">계획 합계</div><div class="num nx" style="font-size:20px;font-weight:800">${won(nextSum)}</div></div>
      </div>
      <div class="next-box num" style="margin:8px 0 4px;font-weight:500"><span>지금 잔액에서 예정·계획을 빼면</span><b>${signed(r.balance - s.plS - nextSum)}</b></div>
      ${order.length ? order.map(({ p, i }) => `<div class="prow">
        <span class="daytag num">${p.day ? p.day + '일' : '미정'}</span>
        ${cur ? `<button class="plain-btn" data-act="editPlan" data-arg="${esc(ui.acc)}|${i}">` : '<span class="plain-btn">'}<span class="t">${esc(p.memo)}</span>${repTag(p)}${cur ? '</button>' : '</span>'}
        <span class="num" style="font-size:14px;font-weight:700">${won(p.amt)}</span>
        ${cur ? `<button class="x-btn" data-act="delPlan" data-arg="${i}" aria-label="계획 지우기">${ico.x}</button>` : ''}
      </div>`).join('') : '<div class="empty" style="padding:14px 0;font-size:13px">아직 적어둔 계획이 없어요</div>'}
      ${cur ? `<form data-form="plan" style="border-top:1px dashed #B7C3DB;margin-top:6px;padding-top:12px;display:flex;flex-direction:column;gap:8px">
        <div class="frow">
          <label class="f" style="flex:1.5">어디에<input data-f="memo" value="${esc(ui.f.memo)}" placeholder="예: 관리비" autocomplete="off"></label>
          <label class="f" style="flex:1.2">얼마(원)<input data-f="amt" value="${esc(ui.f.amt)}" inputmode="numeric" placeholder="0"></label>
          <label class="f" style="flex:.7">날짜(일)<input data-f="day" value="${esc(ui.f.day)}" inputmode="numeric" placeholder="25"></label>
        </div>
        <button type="submit" class="btn blue">계획표에 추가</button>
      </form>
      <div class="note" style="padding-top:8px">${nextLabel}이 되면 이 계획이 그달의 ‘나갈 예정’으로 넘어가요. 항목을 누르면 고치거나 ‘매달 반복’을 켤 수 있어요.</div>` : ''}
    </section>`;
  }

  return `
  <section class="card" style="padding:20px;display:flex;flex-direction:column;gap:12px">
    <div class="hrow" style="gap:8px">${markHtml(a.bank, 's')}<span class="sm muted" style="font-size:13px">${esc(a.bank)} · ${esc(a.name)}${subOf(a) ? ' · ' + subOf(a) : ''}</span></div>
    <div class="num" style="font-size:32px;font-weight:800;letter-spacing:-0.8px">${won(s.balance)}</div>
    <div class="grid2">
      <div class="stat o"><div class="k">나갈 예정</div><div class="v num pl" style="font-size:14px">${neg(s.plS)}</div></div>
      <div class="stat g"><div class="k">예정 빼고 쓸 수 있는 돈</div><div class="v num in" style="font-size:14px">${signed(s.avail)}</div></div>
    </div>
  </section>
  <div class="seg" role="tablist" style="grid-template-columns:repeat(2,minmax(0,1fr))">
    ${[['history', '거래내역'], ['plan', '계획표']].map(([id, l]) => `<button class="${ui.dTab === id ? 'on' : ''}" data-act="dTab" data-arg="${id}">${l}</button>`).join('')}
  </div>
  ${body}
  ${cur ? `<button class="btn danger" data-act="delAccount" style="margin-top:12px">이 통장 삭제</button>` : ''}`;
}

/* 홈: 모든 통장의 '나갈 예정'을 날짜순으로 */
function upcoming(visible) {
  const d = new Date().getDate();
  const list = [];
  visible.forEach((a) => rec(a.id).entries.forEach((e, i) => { if (e.t === 'plan') list.push({ a, e, i }); }));
  if (!list.length) return '';
  list.sort((x, y) => (x.e.day || 99) - (y.e.day || 99));
  const soon = list.filter((x) => x.e.day >= d && x.e.day <= d + 6).length;
  const late = list.filter((x) => x.e.day && x.e.day < d).length;
  const shown = ui.allPend ? list : list.slice(0, 3);
  const [y, m] = ui.month.split('-').map(Number);
  return `<section class="card" style="display:flex;flex-direction:column;gap:2px">
    <div class="between"><h2>다가오는 예정</h2>${late ? `<span class="pill o">지난 예정 ${late}건</span>` : (soon ? `<span class="pill o">7일 안에 ${soon}건</span>` : '')}</div>
    <div class="sm" style="color:var(--text3);padding-bottom:4px">모든 통장의 ‘나갈 예정’을 날짜순으로 모았어요</div>
    ${shown.map(({ a, e, i }) => `<div class="up-row">
      <div class="up-day">${e.day ? `<small>${WD[new Date(y, m - 1, e.day).getDay()]}</small><b class="num">${e.day}</b>` : '<small>날짜<br>미정</small>'}</div>
      <div style="flex:1;min-width:0"><div class="t" style="font-size:14px;font-weight:700;overflow-wrap:anywhere">${esc(e.memo)}</div><div class="sm" style="color:var(--text3)">${esc(a.name)}${e.day && e.day < d ? ' · <b class="pl">날짜 지남</b>' : ''}</div></div>
      <span class="num pl" style="font-size:14px;font-weight:800">${neg(e.amt)}</span>
      <button class="go-btn" data-act="donePend" data-arg="${esc(a.id)}|${i}">나감</button>
    </div>`).join('')}
    ${list.length > 3 ? `<button class="more-btn" data-act="allPend">${ui.allPend ? '접기' : '이번달 예정 전체 보기 (' + list.length + '건)'}</button>` : ''}
  </section>`;
}

/* 계획 탭 */
function planTab() {
  const cur = isCurrent();
  const mShort = monthOnly(ui.month);
  const nextLabel = monthOnly(addMonth(ui.month, 1));
  const accs = db.accounts.filter((a) => (db.months[ui.month] || {})[a.id]);
  let done = 0, all = 0;
  accs.forEach((a) => rec(a.id).entries.forEach((e) => { if (e.fromPlan) { all += e.amt; if (e.t === 'out') done += e.amt; } }));
  const pct = all ? Math.round(done / all * 100) : 0;
  const seg = `<div class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr))">
    <button class="${ui.pTab === 'next' ? 'on' : ''}" data-act="pTab" data-arg="next">${nextLabel} 계획표 (다음달)</button>
    <button class="${ui.pTab === 'progress' ? 'on' : ''}" data-act="pTab" data-arg="progress">${mShort} 진행 ${all ? pct + '%' : ''}</button>
  </div>`;
  if (!accs.length) return seg + `<div class="empty">${cur ? '홈에서 통장을 먼저 추가해 주세요' : '이 달에는 기록된 통장이 없어요'}</div>`;

  if (ui.pTab === 'progress') {
    const groups = accs.map((a) => {
      const items = rec(a.id).entries.filter((e) => e.fromPlan).sort((x, y) => (x.day || 99) - (y.day || 99));
      if (!items.length) return '';
      return `<section class="card" style="padding:14px 16px 6px">
        <div class="hrow" style="gap:8px;padding-bottom:4px">${markHtml(a.bank, 'xs')}<b style="flex:1;font-size:14px">${esc(a.name)}</b></div>
        ${items.map((e) => { const ok = e.t === 'out'; return `<div class="prow"><span class="check ${ok ? 'on' : ''}">${ok ? ico.tick : ''}</span>
          <div style="flex:1;min-width:0"><div class="t" style="${ok ? 'color:#47546C' : ''}">${esc(e.memo)}</div><div class="sm muted">${(e.day ? e.day + '일' : '날짜 미정') + (ok ? ' · 나감' : ' · 남음')}</div></div>
          <span class="num" style="font-size:14px;font-weight:700;${ok ? 'color:#47546C' : ''}">${won(e.amt)}</span></div>`; }).join('')}
      </section>`;
    }).join('');
    return seg + `<section class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="between"><h2>${mShort} 계획 진행</h2><b class="num nx" style="font-size:20px">${pct}%</b></div>
      <div class="bar"><div style="width:${pct}%"></div></div>
      <div class="between num" style="font-size:13px"><span style="color:#47546C">쓴 돈 <b>${won(done)}</b></span><span class="pl">남은 예정 <b>${won(all - done)}</b></span></div>
    </section>${groups || `<div class="empty">${mShort}에 넘어온 계획이 없어요</div>`}`;
  }

  let n = 0, sum = 0, rn = 0, rs = 0;
  const groups = accs.map((a) => {
    const ps = rec(a.id).plans.map((p, i) => ({ p, i })).sort((x, y) => (x.p.day || 99) - (y.p.day || 99));
    if (!ps.length) return '';
    const t = ps.reduce((s2, x) => s2 + x.p.amt, 0);
    ps.forEach(({ p }) => { n++; sum += p.amt; if (p.rep) { rn++; rs += p.amt; } });
    const [ny, nm] = addMonth(ui.month, 1).split('-').map(Number);
    return `<section class="card" style="padding:14px 16px 6px">
      <div class="hrow" style="gap:8px;padding-bottom:4px">${markHtml(a.bank, 'xs')}<b style="flex:1;font-size:14px">${esc(a.name)}</b><span class="num sm" style="font-weight:700;color:var(--text2)">${won(t)}</span></div>
      ${ps.map(({ p, i }) => `<${cur ? `button class="plan-row" data-act="editPlan" data-arg="${esc(a.id)}|${i}"` : 'div class="plan-row"'}>
        <span class="up-day">${p.day ? `<small>${WD[new Date(ny, nm - 1, p.day).getDay()]}</small><b class="num">${p.day}</b>` : '<small>날짜<br>미정</small>'}</span>
        <span style="flex:1;min-width:0"><span class="t" style="font-size:14px;font-weight:700;overflow-wrap:anywhere">${esc(p.memo)}</span>${repTag(p)}</span>
        <span class="num nx" style="font-size:14px;font-weight:800">${won(p.amt)}</span>
      </${cur ? 'button' : 'div'}>`).join('')}
    </section>`;
  }).join('');
  const prev = db.months[addMonth(ui.month, -1)];
  return seg + `<section class="card" style="display:flex;flex-direction:column;gap:8px">
    <div class="between" style="align-items:baseline"><span style="font-size:13px;color:var(--text2)">${nextLabel} 계획 합계 · ${n}건</span><b class="num nx" style="font-size:22px">${won(sum)}</b></div>
    <div class="between" style="font-size:13px;color:var(--text2)"><span>그중 매달 반복</span><b class="num" style="color:var(--text)">${rn}건 · ${won(rs)}</b></div>
    ${cur ? `<div class="grid2" style="margin-top:4px">
      <button class="btn ghost" data-act="importPrev" style="font-size:13px" ${prev ? '' : 'disabled'}>지난달 계획 불러오기</button>
      <button class="btn" data-act="newPlan" style="font-size:13px">+ 계획 추가</button>
    </div>` : ''}
  </section>
  ${groups || `<div class="empty">${cur ? '아직 적어둔 계획이 없어요.<br>‘+ 계획 추가’로 다음달에 쓸 돈을 적어 보세요.' : '이 달에 적어둔 계획이 없어요'}</div>`}
  ${cur && n ? `<div class="note" style="text-align:center">‘매달’ 표시가 있는 계획은 다음달 계획표에 저절로 들어가요.<br>항목을 누르면 고칠 수 있어요.</div>` : ''}`;
}

/* 자산 탭 */
function assetsTab() {
  if (!db.accounts.length) return '<div class="empty">홈에서 통장을 추가하면 자산이 여기에 보여요</div>';
  const keys = monthKeys();
  const now = monthTotal(today);
  const prevKey = addMonth(today, -1);
  const diff = db.months[prevKey] ? now - monthTotal(prevKey) : null;
  const curRec = db.months[today] || {};
  const catSum = CATS.map((c) => ({ c, v: db.accounts.filter((a) => a.cat === c.id).reduce((t, a) => t + ((curRec[a.id] || {}).balance || 0), 0) }));
  const pos0 = catSum.filter((x) => x.v > 0);
  const posTot = pos0.reduce((t, x) => t + x.v, 0);
  const pct = (v) => posTot && v > 0 ? (Math.round(v / posTot * 1000) / 10).toFixed(1) + '%' : '−';
  const comp = `<section class="card" style="display:flex;flex-direction:column;gap:12px">
    <div><div class="sm muted" style="font-size:13px">총 자산</div><div class="num" style="font-size:30px;font-weight:800;letter-spacing:-1px">${signed(now)}</div>
    ${diff !== null ? `<div class="num" style="font-size:13px;font-weight:700;color:${diff < 0 ? 'var(--pl)' : 'var(--in)'}">지난달보다 ${diff < 0 ? '−' + won(-diff) : '+' + won(diff)}</div>` : ''}</div>
    ${posTot ? `<div class="stack" role="img" aria-label="종류별 자산 비율">${pos0.map((x) => `<div style="flex:${x.v} 1 0;background:var(--c-${x.c.id})"></div>`).join('')}</div>` : ''}
    <div style="display:flex;flex-direction:column;gap:8px">${catSum.map((x) => `<div class="leg"><span class="sw" style="background:var(--c-${x.c.id})"></span><b style="flex:1">${x.c.label}</b><span class="num muted">${pct(x.v)}</span><b class="num" style="min-width:110px;text-align:right">${signed(x.v)}</b></div>`).join('')}</div>
  </section>`;

  // 월별 자산 변화
  const rk = ui.range ? keys.slice(-ui.range) : keys;
  let trend;
  if (rk.length < 2) trend = '<div class="note">두 달 이상 기록이 쌓이면 달마다 자산이 어떻게 바뀌었는지 보여요.</div>';
  else {
    const vals = rk.map(monthTotal);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (lo === hi) { lo -= Math.max(10000, Math.abs(lo) * 0.05); hi += Math.max(10000, Math.abs(hi) * 0.05); }
    const padv = (hi - lo) * 0.12; lo -= padv; hi += padv;
    const X0 = 44, X1 = 308, Y0 = 14, Y1 = 128;
    const xs = (i) => X0 + (X1 - X0) * i / (rk.length - 1);
    const ys = (v) => Y1 - (v - lo) / (hi - lo) * (Y1 - Y0);
    const sel = ui.trendSel >= 0 && ui.trendSel < rk.length ? ui.trendSel : rk.length - 1;
    const every = Math.ceil(rk.length / 7);
    const sx = xs(sel), sy = ys(vals[sel]);
    const lbl = monthOnly(rk[sel]) + ' ' + shortWon(vals[sel]) + '원';
    const anchor = sx > 250 ? 'end' : (sx < 90 ? 'start' : 'middle');
    trend = `<svg class="chart" viewBox="0 0 320 150" role="img" aria-label="월별 자산 변화: ${rk.map((k, i) => monthName(k) + ' ' + won(vals[i])).join(', ')}">
      ${[hi - padv, (hi + lo) / 2, lo + padv].map((v) => `<line x1="${X0}" x2="${X1 + 6}" y1="${ys(v).toFixed(1)}" y2="${ys(v).toFixed(1)}" class="gl"/><text x="${X0 - 6}" y="${(ys(v) + 3.5).toFixed(1)}" text-anchor="end" class="ax">${shortWon(v)}</text>`).join('')}
      <polyline points="${vals.map((v, i) => xs(i).toFixed(1) + ',' + ys(v).toFixed(1)).join(' ')}" fill="none" stroke="#2C55C9" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <line x1="${sx.toFixed(1)}" x2="${sx.toFixed(1)}" y1="${Y0}" y2="${Y1}" stroke="#2C55C9" stroke-width="1" stroke-dasharray="2 3" opacity=".5"/>
      ${vals.map((v, i) => `<circle cx="${xs(i).toFixed(1)}" cy="${ys(v).toFixed(1)}" r="${i === sel ? 5 : 3.5}" fill="#2C55C9" stroke="#fff" stroke-width="2"/>`).join('')}
      <text x="${sx.toFixed(1)}" y="${Math.max(10, sy - 10).toFixed(1)}" text-anchor="${anchor}" class="vl">${lbl}</text>
      ${rk.map((k, i) => (i % every === 0 || i === rk.length - 1) ? `<text x="${xs(i).toFixed(1)}" y="146" text-anchor="middle" class="ax">${monthOnly(k)}</text>` : '').join('')}
      ${rk.map((k, i) => `<rect x="${(xs(i) - (X1 - X0) / (rk.length - 1) / 2).toFixed(1)}" y="0" width="${((X1 - X0) / (rk.length - 1)).toFixed(1)}" height="150" fill="transparent" data-act="trendSel" data-arg="${i}"/>`).join('')}
    </svg>
    <div class="sm" style="color:var(--text2)">${rk.length}개월 동안 <b class="num" style="color:${vals[vals.length - 1] < vals[0] ? 'var(--pl)' : 'var(--in)'}">${vals[vals.length - 1] < vals[0] ? '−' + won(vals[0] - vals[vals.length - 1]) : '+' + won(vals[vals.length - 1] - vals[0])}</b> ${vals[vals.length - 1] < vals[0] ? '줄었어요' : '늘었어요'} · 그래프를 누르면 그달 금액이 보여요</div>`;
  }
  const trendCard = `<section class="card" style="display:flex;flex-direction:column;gap:10px">
    <div class="between"><h2>월별 자산 변화</h2><div class="mini-seg">${[[6, '6개월'], [12, '1년'], [0, '전체']].map(([v, l]) => `<button class="${ui.range === v ? 'on' : ''}" data-act="range" data-arg="${v}">${l}</button>`).join('')}</div></div>
    ${trend}
  </section>`;

  // 저축·투자 자세히
  const detailCats = ['save', 'invest'].map((cid) => {
    const accs = db.accounts.filter((a) => a.cat === cid);
    if (!accs.length) return '';
    const rows = SUBS[cid].concat('종류 미정').map((n) => ({ n, v: accs.filter((a) => subOf(a) === n).reduce((t, a) => t + ((curRec[a.id] || {}).balance || 0), 0), has: accs.some((a) => subOf(a) === n) })).filter((x) => x.has).sort((p, q) => q.v - p.v);
    const tot = rows.reduce((t, x) => t + x.v, 0);
    const max = Math.max(1, ...rows.map((x) => x.v));
    return `<div class="cat-title" style="--cc:var(--c-${cid});margin-top:4px">${catLabel(cid)} <span class="num" style="color:var(--text)">${signed(tot)}</span></div>
      ${rows.map((x) => `<div class="hb"><span class="hb-n">${x.n}</span><div class="hb-t"><div style="width:${Math.max(0, x.v) / max * 100}%;background:var(--c-${cid})"></div></div><b class="num">${signed(x.v)}</b></div>`).join('')}`;
  }).join('');
  const subCard = detailCats ? `<section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>저축·투자 자세히</h2>${detailCats}</section>` : '';

  // 계획 대비 실제
  const pk = keys.slice(-4);
  const pv = pk.map((k) => {
    let plan = 0, out = 0, extra = 0;
    db.accounts.forEach((a) => ((db.months[k] || {})[a.id] || emptyRec()).entries.forEach((e) => {
      if (e.fromPlan) plan += e.amt;
      if (e.t === 'out') { out += e.amt; if (!e.fromPlan) extra++; }
    }));
    return { k, plan, out, extra };
  });
  let pvCard = '';
  if (pv.some((x) => x.plan || x.out)) {
    const max = Math.max(...pv.map((x) => Math.max(x.plan, x.out))) * 1.1;
    const B0 = 44, BY = 112, BH = 98, gw = (316 - B0) / pv.length;
    const bars = pv.map((x, i) => {
      const gx = B0 + gw * i + gw / 2;
      const hp = x.plan / max * BH, ho = x.out / max * BH;
      const r = x.k === today ? '진행 중' : (x.plan ? Math.round(x.out / x.plan * 100) + '%' : '계획 없음');
      const over = x.k !== today && x.plan && x.out > x.plan;
      return `${x.plan ? `<rect x="${(gx - 24).toFixed(1)}" y="${(BY - hp + 0.75).toFixed(1)}" width="22" height="${Math.max(0, hp - 0.75).toFixed(1)}" rx="3" fill="#E6EDFC" stroke="#2C55C9" stroke-width="1.5"/>` : ''}
        ${x.out ? `<rect x="${(gx + 2).toFixed(1)}" y="${(BY - ho).toFixed(1)}" width="22" height="${ho.toFixed(1)}" rx="3" fill="#2C55C9"/>` : ''}
        <text x="${gx.toFixed(1)}" y="${BY + 15}" text-anchor="middle" class="ax">${monthOnly(x.k)}</text>
        <text x="${gx.toFixed(1)}" y="${BY + 29}" text-anchor="middle" class="ax" style="font-weight:700;fill:${over ? '#C2510A' : '#47546C'}">${r}</text>`;
    }).join('');
    const ticks = [0, max / 1.1 / 2, max / 1.1].map((v) => `<line x1="${B0}" x2="316" y1="${(BY - v / max * BH).toFixed(1)}" y2="${(BY - v / max * BH).toFixed(1)}" class="gl"/><text x="${B0 - 6}" y="${(BY - v / max * BH + 3.5).toFixed(1)}" text-anchor="end" class="ax">${shortWon(v)}</text>`).join('');
    const worst = pv.filter((x) => x.k !== today && x.plan && x.out > x.plan).sort((p, q) => (q.out - q.plan) - (p.out - p.plan))[0];
    const msg = worst ? `${monthOnly(worst.k)}은 계획보다 <b class="num pl">${won(worst.out - worst.plan)}</b> 더 썼어요.${worst.extra ? ' 계획에 없던 지출이 ' + worst.extra + '건 있었어요.' : ''}`
      : (pv.some((x) => x.k !== today && x.plan) ? '지난 달들은 모두 계획 안에서 썼어요.' : '');
    pvCard = `<section class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="between"><h2>계획 대비 실제</h2><div class="hrow sm" style="gap:10px;color:var(--text2)"><span class="hrow" style="gap:4px"><span class="sw" style="background:#E6EDFC;border:1.5px solid #2C55C9"></span>계획</span><span class="hrow" style="gap:4px"><span class="sw" style="background:#2C55C9"></span>실제 나감</span></div></div>
      <svg class="chart" viewBox="0 0 320 146" role="img" aria-label="계획 대비 실제: ${pv.map((x) => monthName(x.k) + ' 계획 ' + won(x.plan) + ', 실제 ' + won(x.out)).join('; ')}">${ticks}${bars}</svg>
      <div class="note" style="margin-top:-4px">실제 나감은 그달 출금 전체예요. 계획에 없던 지출도 들어가요.</div>
      ${msg ? `<div class="sm" style="color:var(--text2);background:var(--fill);border-radius:10px;padding:10px 12px;line-height:1.5">${msg}</div>` : ''}
    </section>`;
  }
  return comp + trendCard + subCard + pvCard;
}

/* 더보기 탭 */
function backupAge() {
  let at = null;
  try { at = localStorage.getItem(BACKUP_KEY); } catch (e) {}
  if (!at) return { at: null, days: null };
  return { at: new Date(at), days: Math.floor((Date.now() - new Date(at).getTime()) / 86400000) };
}
function moreTab() {
  const b = backupAge();
  const warn = db.accounts.length && (b.days === null || b.days >= 30);
  const item = (act, icon, t, sub, cls) => `<button class="menu-item ${cls || ''}" data-act="${act}"><span class="mi">${icon}</span><span style="flex:1;min-width:0"><span class="mt">${t}</span>${sub ? `<span class="ms">${sub}</span>` : ''}</span>${cls ? '' : ico.right}</button>`;
  const reps = [];
  const cm = db.months[today] || {};
  db.accounts.forEach((a) => ((cm[a.id] || {}).plans || []).forEach((p) => { if (p.rep) reps.push(p); }));
  return `${warn ? `<section class="warn-card">
      <div class="hrow" style="gap:10px;align-items:flex-start"><span style="color:#C2510A;flex:none">${ico.warn}</span>
      <div><div style="font-size:15px;font-weight:800">${b.days === null ? '아직 백업한 적이 없어요' : '마지막 백업이 ' + b.days + '일 전이에요'}</div>
      <div style="font-size:13px;margin-top:2px;line-height:1.5">기록은 이 휴대폰에만 있어요. 휴대폰을 바꾸거나 잃어버리면 사라지니, 백업 파일을 받아 두세요.</div></div></div>
      <button class="btn" data-act="exportData" style="background:#C2510A">지금 백업 파일 받기</button>
    </section>` : ''}
    <div class="menu-h">계획</div>
    <div class="menu">${item('openReps', ico.repeat, '반복 계획 관리', reps.length ? '매달 저절로 들어가는 계획 ' + reps.length + '건' : '아직 반복 계획이 없어요')}</div>
    <div class="menu-h">백업</div>
    <div class="menu">${item('exportData', ico.share, '백업 파일 내보내기', b.at ? '마지막 백업 ' + (b.at.getFullYear() !== new Date().getFullYear() ? b.at.getFullYear() + '년 ' : '') + (b.at.getMonth() + 1) + '월 ' + b.at.getDate() + '일' : '아직 백업한 적이 없어요')}${item('importData', ico.load, '백업 파일 불러오기', '지금 기록을 백업 파일의 기록으로 바꿔요')}</div>
    <div class="menu">${item('resetAll', ico.trash, '모든 기록 지우기', '', 'danger')}</div>
    <div class="note" style="text-align:center">쓸만큼 · 내 기록은 이 기기의 브라우저에만 저장돼요.</div>`;
}

function tabbar() {
  if (ui.screen === 'detail') return '';
  return `<nav class="tabbar" aria-label="메뉴">${[['home', '홈', ico.tHome], ['plan', '계획', ico.tPlan], ['assets', '자산', ico.tAsset], ['more', '더보기', ico.tMore]]
    .map(([id, l, ic]) => `<button class="${ui.tab === id ? 'on' : ''}" data-act="tab" data-arg="${id}" ${ui.tab === id ? 'aria-current="page"' : ''}>${ic}<span>${l}</span></button>`).join('')}</nav>`;
}

function sheet() {
  const closeBtn = `<button type="button" class="icon-btn" data-act="closeSheet" aria-label="닫기" style="margin-right:-10px">${ico.close}</button>`;
  if (ui.sheet === 'account') {
    const ed = ui.f.edit ? db.accounts.find((x) => x.id === ui.f.edit) : null;
    const isFull = (id) => countOf(id) >= MAX_PER_CAT && !(ed && ed.cat === id);
    return `<div class="sheet-bg" data-act="bgClose"><form class="sheet" data-form="account">
      <div class="between"><h2>${ed ? '통장 정보 수정' : '통장 추가'}</h2>${closeBtn}</div>
      <div class="grid3" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        ${CATS.map((c) => `<button type="button" class="opt ${ui.f.cat === c.id ? 'on' : ''}" style="--cc:var(--c-${c.id})" data-act="pickCat" data-arg="${c.id}" ${isFull(c.id) ? 'disabled' : ''}>${c.label}<small class="num">${countOf(c.id)}/${MAX_PER_CAT}</small></button>`).join('')}
      </div>
      ${SUBS[ui.f.cat] ? `<div class="f" style="display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--text2)">${catLabel(ui.f.cat)} 종류
        <div class="chips" style="--cc:var(--c-${ui.f.cat});flex-wrap:wrap">${SUBS[ui.f.cat].map((n) => `<button type="button" class="chip ${ui.f.sub === n ? 'on' : ''}" data-act="pickSub" data-arg="${n}">${n}</button>`).join('')}</div>
      </div>` : ''}
      <label class="f">통장 이름<input data-f="name" value="${esc(ui.f.name)}" placeholder="예: 여행 적금" autocomplete="off"></label>
      <div class="f" style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#47546C">은행·증권사
        <button type="button" class="field" data-act="openBank">${ui.f.bank ? markHtml(ui.f.bank, 's') : ''}<span style="flex:1;font-size:15px;color:${ui.f.bank ? '#141B2D' : '#8790A3'}">${ui.f.bank ? esc(ui.f.bank) : '눌러서 선택하기'}</span>${ico.right}</button>
      </div>
      ${ed ? '<div class="note">잔액은 거래내역으로 계산돼서 여기서는 바꾸지 않아요. 입금·출금 기록으로 맞춰 주세요.</div>' : `<label class="f">현재 잔액(원)<input data-f="amt" value="${esc(ui.f.amt)}" inputmode="numeric" placeholder="0"></label>`}
      <button type="submit" class="btn" style="min-height:52px">${ed ? '저장하기' : '추가하기'}</button>
    </form></div>`;
  }
  if (ui.sheet === 'bank') {
    return `<div class="sheet-bg" data-act="bgClose"><div class="sheet tall">
      <div class="between" style="padding:16px 20px 6px">
        <div class="hrow"><button type="button" class="icon-btn" data-act="openAccountBack" aria-label="돌아가기" style="margin-left:-12px">${ico.left}</button><h2>은행/증권사 선택</h2></div>${closeBtn}
      </div>
      <div class="btabs" role="tablist">${[['bank', '은행'], ['sec', '증권사'], ['etc', '페이·기타']].map(([id, l]) => `<button class="${ui.bankTab === id ? 'on' : ''}" data-act="bankTab" data-arg="${id}">${l}</button>`).join('')}</div>
      <div class="tiles">${INST[ui.bankTab].map((n) => `<button class="tile ${ui.f.bank === n ? 'on' : ''}" data-act="pickBank" data-arg="${esc(n)}">${markHtml(n)}<span>${esc(n)}</span></button>`).join('')}</div>
    </div></div>`;
  }
  if (ui.sheet === 'entry') {
    const a = db.accounts.find((x) => x.id === ui.acc);
    return `<div class="sheet-bg" data-act="bgClose"><form class="sheet" data-form="entry">
      <div class="between"><h2>${esc(a.name)} 기록하기</h2>${closeBtn}</div>
      <div class="grid3">${[['in', '입금'], ['out', '출금'], ['plan', '나갈 예정']].map(([id, l]) => `<button type="button" class="opt ${ui.fType === id ? 'on' : ''}" data-act="fType" data-arg="${id}" style="font-size:14px">${l}</button>`).join('')}</div>
      <label class="f">내용<input data-f="memo" value="${esc(ui.f.memo)}" placeholder="예: 점심, 월급" autocomplete="off"></label>
      <div class="frow">
        <label class="f" style="flex:2">금액(원)<input data-f="amt" value="${esc(ui.f.amt)}" inputmode="numeric" placeholder="0"></label>
        <label class="f" style="flex:1">날짜(일)<input data-f="day" value="${esc(ui.f.day)}" inputmode="numeric" placeholder="${ui.fType === 'plan' ? '미정' : new Date().getDate()}"></label>
      </div>
      <button type="submit" class="btn" style="min-height:52px">저장하기</button>
    </form></div>`;
  }
  if (ui.sheet === 'month') {
    const keys = monthKeys();
    const years = [...new Set(keys.map((k) => Number(k.slice(0, 4))))];
    const ms = keys.filter((k) => Number(k.slice(0, 4)) === ui.pick.y).map((k) => Number(k.slice(5)));
    const target = ui.pick.y + '-' + pad(ui.pick.m);
    return `<div class="sheet-bg" data-act="bgClose"><div class="sheet">
      <div class="between"><h2>어느 달을 볼까요?</h2>${closeBtn}</div>
      <div class="frow">
        <label class="f" style="flex:1">연도<span class="sel"><select data-chg="pickY">${years.map((y) => `<option value="${y}" ${y === ui.pick.y ? 'selected' : ''}>${y}년</option>`).join('')}</select></span></label>
        <label class="f" style="flex:1">월<span class="sel"><select data-chg="pickM">${ms.map((m) => `<option value="${m}" ${m === ui.pick.m ? 'selected' : ''}>${m}월</option>`).join('')}</select></span></label>
      </div>
      <div class="note" style="background:var(--fill);border-radius:12px;padding:10px 12px">기록은 <b style="color:var(--text)">${monthName(keys[0])}</b>부터 있어요.</div>
      <div class="frow">
        <button class="btn ghost" data-act="goToday" style="flex:1">이번 달</button>
        <button class="btn" data-act="goPick" style="flex:2">${monthName(target)} 보기</button>
      </div>
    </div></div>`;
  }
  if (ui.sheet === 'plan') {
    const editing = ui.f.pi >= 0;
    const accs = db.accounts.filter((a) => (db.months[ui.month] || {})[a.id] || ui.month === today);
    const nextLabel = monthOnly(addMonth(ui.month, 1));
    let keepNote = '';
    if (editing && ui.f.left === 'keep') { const p = rec(ui.f.pacc).plans[ui.f.pi]; if (p && p.left !== undefined) keepNote = `앞으로 ${p.left}번 더 들어가요`; }
    return `<div class="sheet-bg" data-act="bgClose"><form class="sheet" data-form="planEdit">
      <div class="between"><h2>${editing ? '계획 수정' : nextLabel + ' 계획 추가'}</h2>${closeBtn}</div>
      <label class="f">통장<span class="sel"><select data-f="acc">${accs.map((a) => `<option value="${esc(a.id)}" ${a.id === ui.f.acc ? 'selected' : ''}>${esc(a.name)} · ${esc(a.bank)}</option>`).join('')}</select></span></label>
      <label class="f">어디에<input data-f="memo" value="${esc(ui.f.memo)}" placeholder="예: 월세" autocomplete="off"></label>
      <div class="frow">
        <label class="f" style="flex:1.4">얼마(원)<input data-f="amt" value="${esc(ui.f.amt)}" inputmode="numeric" placeholder="0"></label>
        <label class="f" style="flex:1">날짜(일)<input data-f="day" value="${esc(ui.f.day)}" inputmode="numeric" placeholder="미정"></label>
      </div>
      <div class="rep-box">
        <div class="hrow" style="gap:10px">
          <div style="flex:1"><div style="font-size:15px;font-weight:700">매달 반복</div><div class="sm" style="color:var(--text3)">다음달 계획표에 저절로 들어가요</div></div>
          <button type="button" class="switch ${ui.f.rep ? 'on' : ''}" role="switch" aria-checked="${ui.f.rep}" aria-label="매달 반복" data-act="toggleRep"><span></span></button>
        </div>
        ${ui.f.rep ? `<div class="grid3">${[['', '계속'], ['6', '6개월'], ['12', '12개월']].map(([v, l]) => `<button type="button" class="opt ${ui.f.left === v ? 'on' : ''}" data-act="repLen" data-arg="${v}">${l}</button>`).join('')}</div>
        ${keepNote ? `<div class="sm" style="color:var(--text2)">${keepNote}</div>` : ''}` : ''}
      </div>
      <div class="frow">
        ${editing ? '<button type="button" class="btn danger" data-act="delPlanEdit" style="flex:1">삭제</button>' : ''}
        <button type="submit" class="btn" style="flex:2;min-height:52px">${editing ? '저장' : '계획표에 추가'}</button>
      </div>
    </form></div>`;
  }
  if (ui.sheet === 'reps') {
    const cm = db.months[today] || {};
    const rows = [];
    db.accounts.forEach((a) => ((cm[a.id] || {}).plans || []).forEach((p, i) => { if (p.rep) rows.push({ a, p, i }); }));
    return `<div class="sheet-bg" data-act="bgClose"><div class="sheet">
      <div class="between"><h2>반복 계획 관리</h2>${closeBtn}</div>
      <div class="note">매달 반복으로 켠 계획이에요. 누르면 금액을 고치거나 반복을 끌 수 있어요.</div>
      <div>${rows.length ? rows.map(({ a, p, i }) => `<button class="plan-row" data-act="editPlanFromReps" data-arg="${esc(a.id)}|${i}">
        <span class="daytag num">${p.day ? p.day + '일' : '미정'}</span>
        <span style="flex:1;min-width:0"><span class="t" style="font-size:14px;font-weight:700;overflow-wrap:anywhere">${esc(p.memo)}</span>${repTag(p)}<span class="sm" style="display:block;color:var(--text3)">${esc(a.name)}</span></span>
        <span class="num nx" style="font-size:14px;font-weight:800">${won(p.amt)}</span></button>`).join('') : '<div class="empty">아직 반복 계획이 없어요.<br>계획 항목을 눌러 ‘매달 반복’을 켜 보세요.</div>'}</div>
    </div></div>`;
  }
  return '';
}

function render() {
  const key = ui.screen + '|' + ui.tab + '|' + ui.acc + '|' + ui.dTab + '|' + ui.month;
  const old = document.querySelector('.scroll');
  const top = old && key === ui.lastKey ? old.scrollTop : 0;
  const focusF = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
  const body = ui.screen === 'detail' ? detail() : ({ home, plan: planTab, assets: assetsTab, more: moreTab }[ui.tab] || home)();
  document.getElementById('app').innerHTML = `<div class="app">${header()}<main class="scroll${ui.screen === 'detail' ? '' : ' with-tabs'}">${body}</main>${tabbar()}${sheet()}</div>`;
  document.querySelector('.scroll').scrollTop = top;
  ui.lastKey = key;
  if (focusF) { const el = document.querySelector(`[data-f="${focusF}"]`); if (el) el.focus(); }
}

/* ---------- 동작 ---------- */
const act = {
  prevMonth: () => { ui.month = addMonth(ui.month, -1); },
  nextMonth: () => { ui.month = addMonth(ui.month, 1); },
  cat: (id) => { ui.cat = id; ui.sub = ''; },
  sub: (n) => { ui.sub = n || ''; },
  openAcc: (id) => { ui.screen = 'detail'; ui.acc = id; ui.dTab = 'history'; ui.filter = 'all'; clearForm(); },
  home: () => { ui.screen = 'home'; clearForm(); },
  dTab: (id) => { ui.dTab = id; clearForm(); },
  filter: (id) => { ui.filter = id; },
  tab: (id) => { ui.tab = id; ui.screen = 'home'; if (id === 'assets') ui.trendSel = -1; },
  pTab: (id) => { ui.pTab = id; },
  range: (v) => { ui.range = Number(v); ui.trendSel = -1; },
  trendSel: (i) => { ui.trendSel = Number(i); },
  allPend: () => { ui.allPend = !ui.allPend; },
  donePend: (arg) => {
    const [id, i] = arg.split('|');
    updateRec((r) => { const e = r.entries[i]; if (!e || e.t !== 'plan') return; e.t = 'out'; if (!e.day) e.day = new Date().getDate(); r.balance -= e.amt; }, id);
  },
  openMonth: () => { const [y, m] = ui.month.split('-').map(Number); ui.pick = { y, m }; ui.sheet = 'month'; },
  pickY: (v) => {
    ui.pick.y = Number(v);
    const ms = monthKeys().filter((k) => Number(k.slice(0, 4)) === ui.pick.y).map((k) => Number(k.slice(5)));
    if (!ms.includes(ui.pick.m)) ui.pick.m = ms[ms.length - 1];
  },
  pickM: (v) => { ui.pick.m = Number(v); },
  goPick: () => { const k = ui.pick.y + '-' + pad(ui.pick.m); if (db.months[k]) ui.month = k; ui.sheet = null; },
  goToday: () => { ui.month = today; ui.sheet = null; },
  newPlan: () => {
    const first = db.accounts.find((a) => a.cat === ui.cat) || db.accounts[0];
    if (!first) return alert('홈에서 통장을 먼저 추가해 주세요.');
    Object.assign(ui.f, { memo: '', amt: '', day: '', acc: first.id, rep: false, left: '', pi: -1, pacc: '' });
    ui.sheet = 'plan';
  },
  editPlan: (arg) => {
    const [id, i] = arg.split('|');
    const p = rec(id).plans[i];
    if (!p) return;
    Object.assign(ui.f, { memo: p.memo, amt: String(p.amt), day: p.day ? String(p.day) : '', acc: id, rep: !!p.rep, left: p.left !== undefined ? 'keep' : '', pi: Number(i), pacc: id });
    ui.sheet = 'plan';
  },
  editPlanFromReps: (arg) => { ui.month = today; act.editPlan(arg); },
  toggleRep: () => { ui.f.rep = !ui.f.rep; if (ui.f.rep && ui.f.left === 'keep') return; if (ui.f.rep) ui.f.left = ''; },
  repLen: (v) => { ui.f.left = v; },
  delPlanEdit: () => {
    const p = rec(ui.f.pacc).plans[ui.f.pi];
    if (!p || !confirm(`'${p.memo}' 계획을 지울까요?`)) return false;
    updateRec((r) => { r.plans.splice(ui.f.pi, 1); }, ui.f.pacc);
    ui.sheet = null; ui.f.pi = -1;
  },
  importPrev: () => {
    const prev = db.months[addMonth(ui.month, -1)];
    if (!prev) return false;
    let n = 0;
    const m = db.months[ui.month];
    db.accounts.forEach((a) => {
      const from = (prev[a.id] || {}).plans || [];
      if (!from.length) return;
      if (!m[a.id]) m[a.id] = emptyRec();
      const to = m[a.id].plans;
      from.forEach((p) => {
        if (to.some((q) => q.memo === p.memo && q.amt === p.amt && q.day === p.day)) return;
        const c = P(p.memo, p.amt, p.day); if (p.rep) { c.rep = true; if (p.left !== undefined) c.left = p.left; }
        to.push(c); n++;
      });
    });
    if (!n) { alert('불러올 계획이 없어요. 지난달 계획이 이미 다 들어 있어요.'); return false; }
    save();
    setTimeout(() => alert(`지난달 계획 ${n}건을 불러왔어요.
항목을 눌러 금액을 고칠 수 있어요.`), 50);
  },
  openReps: () => { ui.sheet = 'reps'; },
  openAccount: () => { ui.sheet = 'account'; ui.f = { memo: '', amt: '', day: '', name: '', bank: '', cat: ui.cat, sub: ui.sub && ui.sub !== '종류 미정' ? ui.sub : '', edit: '' }; },
  editAcc: () => {
    const a = db.accounts.find((x) => x.id === ui.acc);
    ui.sheet = 'account'; ui.f = { memo: '', amt: '', day: '', name: a.name, bank: a.bank, cat: a.cat, sub: a.sub || '', edit: a.id };
  },
  openAccountBack: () => { ui.sheet = 'account'; },
  openEntry: () => { ui.sheet = 'entry'; ui.fType = 'out'; clearForm(); },
  closeSheet: () => { ui.sheet = null; clearForm(); },
  bgClose: (arg, e) => { if (e.target.classList.contains('sheet-bg')) { ui.sheet = null; clearForm(); } else return false; },
  pickCat: (id) => { ui.f.cat = id; if (!SUBS[id] || !SUBS[id].includes(ui.f.sub)) ui.f.sub = ''; },
  pickSub: (n) => { ui.f.sub = ui.f.sub === n ? '' : n; },
  openBank: () => { ui.sheet = 'bank'; ui.bankTab = ui.f.cat === 'invest' ? 'sec' : (ui.f.cat === 'etc' ? 'etc' : 'bank'); },
  bankTab: (id) => { ui.bankTab = id; },
  pickBank: (name) => { ui.f.bank = name; ui.sheet = 'account'; },
  fType: (id) => { ui.fType = id; },
  donePlan: (i) => updateRec((r) => { const e = r.entries[i]; e.t = 'out'; if (!e.day) e.day = new Date().getDate(); r.balance -= e.amt; }),
  delPending: (i) => { if (!confirm('이 예정 항목을 지울까요?')) return false; updateRec((r) => { r.entries.splice(i, 1); }); },
  delPlan: (i) => updateRec((r) => { r.plans.splice(i, 1); }),
  delEntry: (i) => {
    const e = rec(ui.acc).entries[i];
    if (!e || !confirm(`'${e.memo}' ${won(e.amt)} 내역을 지울까요?\n잔액도 함께 되돌려요.`)) return false;
    updateRec((r) => { const x = r.entries.splice(i, 1)[0]; r.balance += x.t === 'in' ? -x.amt : x.amt; });
  },
  delAccount: () => {
    const a = db.accounts.find((x) => x.id === ui.acc);
    if (!confirm(`'${a.name}' 통장을 삭제할까요?\n이번달과 지난달 기록이 모두 지워지고 되돌릴 수 없어요.`)) return false;
    db.accounts = db.accounts.filter((x) => x.id !== ui.acc);
    Object.values(db.months).forEach((m) => { delete m[ui.acc]; });
    save(); ui.screen = 'home'; ui.acc = null;
  },
  exportData: async () => {
    const name = '쓸만큼-백업-' + new Date().toISOString().slice(0, 10) + '.json';
    const blob = new Blob([JSON.stringify({ app: 'budget-app', version: 1, savedAt: new Date().toISOString(), data: db }, null, 2)], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); markBackup(); return false; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    markBackup();
    return false;
  },
  importData: () => { document.getElementById('importFile').click(); return false; },
  resetAll: () => {
    if (!confirm('모든 통장과 기록을 지울까요?\n되돌릴 수 없어요. 먼저 백업을 내보내 두는 걸 추천해요.')) return false;
    if (!confirm('정말 모두 지울까요?')) return false;
    db = { accounts: [], months: {} }; today = rollForward(); save();
    ui.month = today; ui.screen = 'home'; ui.tab = 'home'; ui.sheet = null;
  }
};

function markBackup() {
  try { localStorage.setItem(BACKUP_KEY, new Date().toISOString()); } catch (e) {}
  if (ui.tab === 'more' && ui.screen === 'home') render();
}

const forms = {
  planEdit: () => {
    const amt = num(ui.f.amt);
    const memo = ui.f.memo.trim();
    if (!memo || !amt) return alert('어디에, 얼마를 적어주세요.');
    if (!db.accounts.some((a) => a.id === ui.f.acc)) return alert('통장을 골라주세요.');
    const p = P(memo, amt, Math.min(31, num(ui.f.day)));
    const m = db.months[ui.month];
    const old = ui.f.pi >= 0 ? (m[ui.f.pacc] || emptyRec()).plans[ui.f.pi] : null;
    if (ui.f.rep) {
      p.rep = true;
      if (ui.f.left === 'keep') { if (old && old.left !== undefined) p.left = old.left; }
      else if (ui.f.left) p.left = Number(ui.f.left) - 1;
    }
    if (!m[ui.f.acc]) m[ui.f.acc] = emptyRec();
    if (old && ui.f.pacc === ui.f.acc) m[ui.f.acc].plans[ui.f.pi] = p;
    else {
      if (old) m[ui.f.pacc].plans.splice(ui.f.pi, 1);
      m[ui.f.acc].plans.push(p);
    }
    save(); clearForm();
    ui.sheet = null; ui.f.pi = -1;
  },
  account: () => {
    const name = ui.f.name.trim();
    if (!name) return alert('통장 이름을 적어주세요.');
    if (!ui.f.bank) return alert('은행·증권사를 골라주세요.');
    const sub = SUBS[ui.f.cat] && SUBS[ui.f.cat].includes(ui.f.sub) ? ui.f.sub : '';
    const ed = ui.f.edit ? db.accounts.find((x) => x.id === ui.f.edit) : null;
    if ((!ed || ed.cat !== ui.f.cat) && countOf(ui.f.cat) >= MAX_PER_CAT) return alert(catLabel(ui.f.cat) + ' 통장은 ' + MAX_PER_CAT + '개까지 만들 수 있어요.');
    if (ed) {
      ed.name = name; ed.bank = ui.f.bank; ed.cat = ui.f.cat;
      if (sub) ed.sub = sub; else delete ed.sub;
      save();
      ui.cat = ed.cat; ui.sub = ''; ui.sheet = null; ui.f.edit = ''; ui.f.name = ''; ui.f.bank = '';
      return;
    }
    const id = 'a' + Date.now().toString(36);
    db.accounts.push(sub ? { id, cat: ui.f.cat, name, bank: ui.f.bank, sub } : { id, cat: ui.f.cat, name, bank: ui.f.bank });
    db.months[today][id] = { balance: num(ui.f.amt), entries: [], plans: [] };
    save();
    ui.cat = ui.f.cat; ui.sub = ''; ui.sheet = null; ui.f.name = ''; ui.f.bank = ''; ui.f.amt = '';
  },
  entry: () => {
    const amt = num(ui.f.amt);
    const memo = ui.f.memo.trim();
    if (!memo || !amt) return alert('내용과 금액을 적어주세요.');
    const day = Math.min(31, num(ui.f.day)) || (ui.fType === 'plan' ? 0 : new Date().getDate());
    const t = ui.fType;
    updateRec((r) => {
      r.entries.push(E(t, memo, amt, day));
      if (t === 'in') r.balance += amt;
      if (t === 'out') r.balance -= amt;
    });
    ui.sheet = null;
  },
  plan: () => {
    const amt = num(ui.f.amt);
    const memo = ui.f.memo.trim();
    if (!memo || !amt) return alert('어디에, 얼마를 적어주세요.');
    const day = Math.min(31, num(ui.f.day));
    updateRec((r) => { r.plans.push(P(memo, amt, day)); });
  }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = act[el.dataset.act];
  if (!fn) return;
  const res = fn(el.dataset.arg, e);
  if (res === false) return;
  if (res && typeof res.then === 'function') return;
  render();
});
document.addEventListener('input', (e) => {
  const n = e.target.dataset && e.target.dataset.f;
  if (!n) return;
  let v = e.target.value;
  if (n === 'amt') v = v.replace(/[^0-9]/g, '').slice(0, 13);
  if (n === 'day') v = v.replace(/[^0-9]/g, '').slice(0, 2);
  if (v !== e.target.value) e.target.value = v;
  ui.f[n] = v;
});
document.addEventListener('change', (e) => {
  const n = e.target.dataset && e.target.dataset.chg;
  if (n && act[n]) { act[n](e.target.value, e); render(); }
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const fn = forms[e.target.dataset.form];
  if (fn) { fn(); render(); }
});
document.getElementById('importFile').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const d = parsed && parsed.data ? parsed.data : parsed;
    if (!d || !Array.isArray(d.accounts) || !d.months) throw new Error('형식');
    if (!confirm(`백업 파일의 통장 ${d.accounts.length}개로 지금 기록을 바꿀까요?\n지금 휴대폰의 기록은 지워져요.`)) return;
    db = d; today = rollForward(); save();
    ui.month = today; ui.screen = 'home'; ui.tab = 'home'; ui.sheet = null;
    render();
    alert('백업을 불러왔어요.');
  } catch (err) {
    alert('이 파일은 가계부 백업 파일이 아니에요.');
  }
});
// 앱을 켜둔 채 달이 바뀌면 자동으로 넘기기
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const before = today;
  today = rollForward();
  if (today !== before) { save(); if (ui.month === before) ui.month = today; render(); }
});

render();

// 앱 표지 화면: 처음엔 '시작하기'를 눌러야 닫히고, 그 뒤로는 잠깐 보였다가 저절로 닫힘(누르면 바로 닫힘)
(function splash() {
  const el = document.getElementById('splash');
  if (!el) return;
  const SEEN = 'budget-app-intro-seen';
  let seen = false;
  try { seen = localStorage.getItem(SEEN) === '1'; } catch (e) {}
  let gone = false;
  const hide = () => {
    if (gone) return; gone = true;
    try { localStorage.setItem(SEEN, '1'); } catch (e) {}
    el.classList.add('hide'); setTimeout(() => el.remove(), 400);
  };
  document.getElementById('splashStart').addEventListener('click', hide);
  if (seen) { el.classList.add('quick'); el.addEventListener('click', hide); setTimeout(hide, 1300); }
})();
