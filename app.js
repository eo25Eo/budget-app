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
  tick: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'
};

/* ---------- 데이터 ---------- */
// entry: { t: 'in' | 'out' | 'plan', memo, amt, day, fromPlan }
// plan : { memo, amt, day }  (다음달 계획표)
const E = (t, memo, amt, day, fromPlan) => ({ t, memo, amt, day: day || 0, fromPlan: !!fromPlan });
const P = (memo, amt, day) => ({ memo, amt, day: day || 0 });
const emptyRec = () => ({ balance: 0, entries: [], plans: [] });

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
        rec[a.id] = { balance: p.balance, entries: (p.plans || []).map((x) => E('plan', x.memo, x.amt, x.day, 1)), plans: [] };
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
  sheet: null, bankTab: 'bank', fType: 'out',
  f: { memo: '', amt: '', day: '', name: '', bank: '', cat: 'bank', sub: '', edit: '' },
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
function updateRec(fn) {
  const m = db.months[ui.month];
  if (!m[ui.acc]) m[ui.acc] = emptyRec();
  fn(m[ui.acc]);
  save();
  clearForm();
}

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
  const keys = Object.keys(db.months).sort();
  return `<header><div class="hrow">
      <button class="icon-btn" data-act="prevMonth" aria-label="이전 달" style="margin-left:-10px" ${keys.indexOf(ui.month) <= 0 ? 'disabled' : ''}>${ico.left}</button>
      <h1>${monthName(ui.month)}</h1>
      <button class="icon-btn" data-act="nextMonth" aria-label="다음 달" ${ui.month >= today ? 'disabled' : ''}>${ico.right}</button>
    </div>
    <div class="hrow">${badge}<button class="icon-btn" data-act="openSettings" aria-label="설정과 백업" style="margin-right:-10px">${ico.gear}</button></div>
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
        <span class="t" style="flex:1;min-width:0">${esc(p.memo)}</span>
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
      <div class="note" style="padding-top:8px">${nextLabel}이 되면 이 계획이 그달의 ‘나갈 예정’으로 넘어가요.</div>` : ''}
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
  if (ui.sheet === 'settings') {
    return `<div class="sheet-bg" data-act="bgClose"><div class="sheet">
      <div class="between"><h2>설정과 백업</h2>${closeBtn}</div>
      <div class="note">기록은 이 휴대폰 안에만 저장돼요. 휴대폰을 바꾸거나 브라우저 데이터를 지우기 전에 백업 파일을 내보내 두세요.</div>
      <button class="btn" data-act="exportData">백업 파일 내보내기</button>
      <button class="btn ghost" data-act="importData">백업 파일 불러오기</button>
      <button class="btn danger" data-act="resetAll">모든 기록 지우기</button>
    </div></div>`;
  }
  return '';
}

function render() {
  const key = ui.screen + '|' + ui.acc + '|' + ui.dTab + '|' + ui.month;
  const old = document.querySelector('.scroll');
  const top = old && key === ui.lastKey ? old.scrollTop : 0;
  const focusF = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
  document.getElementById('app').innerHTML = `<div class="app">${header()}<main class="scroll">${ui.screen === 'detail' ? detail() : home()}</main>${sheet()}</div>`;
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
  openSettings: () => { ui.sheet = 'settings'; },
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
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return false; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return false;
  },
  importData: () => { document.getElementById('importFile').click(); return false; },
  resetAll: () => {
    if (!confirm('모든 통장과 기록을 지울까요?\n되돌릴 수 없어요. 먼저 백업을 내보내 두는 걸 추천해요.')) return false;
    if (!confirm('정말 모두 지울까요?')) return false;
    db = { accounts: [], months: {} }; today = rollForward(); save();
    ui.month = today; ui.screen = 'home'; ui.sheet = null;
  }
};

const forms = {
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
    ui.month = today; ui.screen = 'home'; ui.sheet = null;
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
