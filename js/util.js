/* =========================================================
   공통 유틸 · 포맷 · 상태 저장
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

function icon(name, cls = "") {
  return `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const PY = 0.3025; /* 1㎡ = 0.3025평 */

const fmt = {
  n: v => Number(v).toLocaleString("ko-KR"),
  /* 만원 → "2억 500만원" */
  man(v) {
    const e = Math.floor(v / 10000), r = Math.round(v % 10000);
    if (e && r) return `${e}억 ${fmt.n(r)}만원`;
    if (e) return `${e}억원`;
    return `${fmt.n(r)}만원`;
  },
  /* 만원 → 지도 핀용 "2.05억" / "9,800만" */
  short(v) {
    if (v >= 10000) return `${(v / 10000).toFixed(2).replace(/\.?0+$/, "")}억`;
    return `${fmt.n(v)}만`;
  },
  py: m2 => Math.round(m2 * PY * 10) / 10,
  pyText: m2 => `${fmt.n(fmt.py(m2))}평`,
  m2: m2 => `${fmt.n(m2)}㎡`,
  /* 매물 평당가 (만원, 소수 1자리) */
  perPy: l => Math.round(l.price / fmt.py(l.areaM2) * 10) / 10,
  won: v => `${fmt.n(v)}원`
};

/* ---------- 점수 → 상태 (단일 100점 척도) ---------- */
const TONE = {
  of: s => (s >= 65 ? "good" : s >= 50 ? "fair" : "risk"),
  label: { good: "좋음", fair: "보통", risk: "주의" },
  icon: { good: "check", fair: "minus-circle", risk: "alert" },
  /* 세부 항목도 같은 규칙: 원점수를 100점으로 환산한 뒤 65/50 기준 */
  ofItem: it => TONE.of(Math.round(it.r / it.m * 100))
};
/* 활용 가능성 4단계: 색(3단) + 아이콘 + 채움 여부로 구분 */
const USE = {
  "가능":   { tone: "good", icon: "check",        solid: true },
  "조건부": { tone: "fair", icon: "minus-circle", solid: false },
  "제한적": { tone: "risk", icon: "alert",        solid: false },
  "어려움": { tone: "risk", icon: "x-circle",     solid: true }
};
function useBadge(level, extra = "") {
  const u = USE[level];
  return `<span class="badge tone-${u.tone} ${u.solid ? "solid" : ""} ${extra}">${icon(u.icon)}${esc(level)}</span>`;
}
function grade(score) {
  return DATA.report.grades.find(g => score >= g.min);
}
function toneBadge(tone, text, extra = "") {
  return `<span class="badge tone-${tone} ${extra}">${icon(TONE.icon[tone])}${esc(text)}</span>`;
}
function aiChip(score) {
  const t = TONE.of(score);
  return `<span class="ai-chip tone-${t}" title="AI 종합 ${score}점 · ${TONE.label[t]}">${icon("sparkle")}AI ${score}</span>`;
}

/* ---------- 리포트 점수 계산 (원본 가중점수 → 100점 환산) ---------- */
const Score = {
  axis: a => Math.round(a.raw / a.max * 100),
  total: r => Math.round(r.axes.reduce((s, a) => s + a.raw, 0)),
  weight: (r, a) => {
    const sum = r.axes.reduce((s, x) => s + x.max, 0);
    return Math.round(a.max / sum * 1000) / 10;
  }
};

/* ---------- 관심(저장) · localStorage ---------- */
const Store = {
  key: "ll_saved_v1",
  get() {
    try {
      const v = JSON.parse(localStorage.getItem(this.key));
      return Array.isArray(v) ? v : [1, 2, 6];
    } catch (e) { return [1, 2, 6]; }
  },
  inquiries() { try { return Number(localStorage.getItem("ll_inq_v1")) || 0; } catch (e) { return 0; } },
  addInquiry() { try { localStorage.setItem("ll_inq_v1", this.inquiries() + 1); } catch (e) {} },
  set(v) { try { localStorage.setItem(this.key, JSON.stringify(v)); } catch (e) {} },
  has(id) { return this.get().includes(id); },
  toggle(id) {
    const v = this.get();
    const i = v.indexOf(id);
    if (i >= 0) v.splice(i, 1); else v.unshift(id);
    this.set(v);
    return i < 0;
  }
};

const byId = id => DATA.listings.find(l => l.id === Number(id));

/* 시드 기반 의사난수 (일러스트 생성용) */
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/* ---------- 도로 접근성 (v1.3) ----------
   tone: 6m 이상 + 포장 = 좋음 / 4m 이상 = 보통 / 4m 미만 · 맹지 = 주의
   (건축법상 건축하려면 보통 폭 4m 이상 도로에 2m 이상 접해야 함) */
const ROAD = {
  tone(r) {
    if (!r.width) return "risk";
    if (r.width < 4) return "risk";
    return r.width >= 6 && r.paved === "포장" ? "good" : "fair";
  },
  label: { good: "도로 좋음", fair: "도로 보통", risk: "도로 주의" },
  /* 목록 카드용 짧은 글: "도로 8m · 포장" / "맹지 · 도로 없음" */
  short: r => r.width ? `도로 ${r.width}m · ${r.paved}` : "맹지 · 도로 없음",
  /* 폭 등급 5칸 (0 맹지 · 1 4m 미만 · 2 4~6m · 3 6~8m · 4 8m 이상) */
  steps: ["맹지", "4m 미만", "4~6m", "6~8m", "8m 이상"],
  step: r => !r.width ? 0 : r.width < 4 ? 1 : r.width < 6 ? 2 : r.width < 8 ? 3 : 4,
  /* 이 땅의 도로가 가격에 주는 의미 (쉬운 말) */
  meaning(r) {
    const t = ROAD.tone(r);
    if (!r.width) return "도로가 없어 건축 허가를 받기 어렵고, 되팔 때도 사려는 사람이 적어요. 진입로를 확보할 수 있는지 계약 전에 꼭 확인하세요.";
    if (t === "risk") return "폭 4m 미만이라 지금 상태로는 건축 허가가 어려울 수 있어요. 도로를 넓히거나 이웃 땅 사용승낙을 받는 비용까지 가격에 넣어 검토하세요.";
    if (t === "fair") return "건축 기준(폭 4m)은 충족하지만 큰 차량은 드나들기 불편할 수 있어요. 현장에서 실제 도로 폭과 포장 상태를 확인하세요.";
    return "차량이 쉽게 드나들고 건축 기준(폭 4m)을 넉넉히 충족해요. 같은 지역에서도 시세를 받쳐 주는 조건이에요.";
  },
  why: "도로는 땅값을 크게 좌우해요. 집이나 창고를 지으려면 보통 폭 4m 이상 도로에 2m 이상 접해야 하고(건축법), 도로가 좁거나 없으면(맹지) 건축이 어려워 같은 동네라도 시세가 낮게 형성돼요."
};
function roadBadge(r, extra = "") {
  const t = ROAD.tone(r);
  return `<span class="badge road-badge tone-${t} ${extra}" title="${ROAD.label[t]} · 도로접면 ${esc(r.face)}">${icon("road")}${esc(ROAD.short(r))}</span>`;
}

/* ---------- 글씨 크기 설정 (보통 / 크게) · localStorage ----------
   크게 = 루트 글자 112.5% → rem 으로 만든 모든 글자가 함께 커짐. OS·브라우저 글씨 크기 설정 위에 곱해짐 */
const TextSize = {
  key: "ll_text_v1",
  get() { try { return localStorage.getItem(this.key) === "lg" ? "lg" : "md"; } catch (e) { return "md"; } },
  set(v) {
    try { localStorage.setItem(this.key, v); } catch (e) {}
    if (v === "lg") document.documentElement.dataset.text = "lg"; else delete document.documentElement.dataset.text;
    document.dispatchEvent(new CustomEvent("textsize:change"));
  }
};

/* =========================================================
   v1.4 · 가상 계정 상태 (모두 localStorage, 실제 결제·서버 없음)
   ========================================================= */
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const emit = name => document.dispatchEvent(new CustomEvent(name));
fmt.today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };

/* 권리 신호등 낱말 (v1.4): 점수의 좋음/보통/주의와 따로, 권리에는 더 직관적인 말 */
const RIGHTS = {
  label: { good: "안심", fair: "확인 필요", risk: "위험" },
  mean: { good: "문제 없어요", fair: "계약 전에 알아보세요", risk: "그대로 사면 손해 볼 수 있어요" },
  icon: { good: "shield", fair: "help", risk: "alert" }
};

/* 멤버십 (시연용): 회원이면 AI 리포트 전체, 비회원이면 4축 평가까지 */
const Member = {
  key: "ll_member_v1",
  price: 9900,
  is() { return LS.get(this.key, false) === true; },
  set(on) { LS.set(this.key, !!on); emit("member:change"); },
  benefits: [
    ["sparkle", "AI 진단 더 받기", "한 달 10번까지 (무료는 1번)"],
    ["file", "AI 리포트 전체 보기", "시세·권리 신호등·세금·현장 체크리스트까지"],
    ["download", "리포트 PDF 저장", "가족과 나눠 보거나 인쇄해서 들고 가기"],
    ["bell", "관심 매물 가격 알림", "값이 내리면 바로 알려 드려요"],
    ["heart", "관심 폴더 무제한", "무료는 폴더 3개까지"],
    ["chat", "전문가 상담 10% 할인", "법무사·세무사·토목설계 상담"]
  ]
};

/* 결제 카드 (가상): 카드 번호 전체는 저장하지 않고 끝 4자리·카드사만 */
const Cards = {
  key: "ll_cards_v1",
  seed: [{ id: "c1", brand: "국민카드", last4: "4821", exp: "08/29", nick: "생활비 카드", main: true }],
  get() { const v = LS.get(this.key, null); return Array.isArray(v) ? v : this.seed.slice(); },
  set(v) { if (v.length && !v.some(c => c.main)) v[0].main = true; LS.set(this.key, v); emit("cards:change"); },
  brand(num) {
    const d = num.replace(/\D/g, "");
    return /^4/.test(d) ? "비자(VISA)" : /^5[1-5]/.test(d) ? "마스터카드" : /^3[47]/.test(d) ? "아멕스" : /^35/.test(d) ? "JCB" : /^9/.test(d) ? "국내 전용 카드" : "신용·체크카드";
  },
  add({ num, exp, nick }) {
    const d = num.replace(/\D/g, ""), v = this.get();
    const c = { id: "c" + Date.now(), brand: this.brand(d), last4: d.slice(-4), exp, nick: nick || "", main: !v.length };
    v.push(c); this.set(v); return c;
  },
  remove(id) { this.set(this.get().filter(c => c.id !== id)); },
  makeMain(id) { this.set(this.get().map(c => ({ ...c, main: c.id === id }))); },
  masked: c => `•••• •••• •••• ${c.last4}`
};

/* 관심 폴더 (네이버 지도 ‘저장’ 폴더처럼): 만들기·이름 바꾸기·지우기·옮기기, 폴더마다 색·아이콘 */
const FOLDER_COLORS = [["blue", "#2F5BEA", "파랑"], ["green", "#147A3A", "초록"], ["orange", "#B45309", "주황"], ["red", "#C62828", "빨강"], ["purple", "#6D3FC0", "보라"], ["navy", "#16233F", "남색"]];
const FOLDER_ICONS = [["heart", "하트"], ["pin", "장소"], ["home", "집"], ["tree", "산"], ["sprout", "농지"], ["road", "도로"], ["calendar", "답사"], ["target", "투자"]];
const Folders = {
  key: "ll_folders_v1",
  seed() {
    return { list: [{ id: "f0", name: "기본 폴더", color: "blue", icon: "heart" }, { id: "f1", name: "주말 답사 갈 곳", color: "green", icon: "pin" }, { id: "f2", name: "투자 검토", color: "orange", icon: "target" }],
             of: { 2: "f1", 6: "f2" } };
  },
  get() {
    const v = LS.get(this.key, null);
    const d = v && Array.isArray(v.list) && v.of ? v : this.seed();
    if (!d.list.some(f => f.id === "f0")) d.list.unshift({ id: "f0", name: "기본 폴더", color: "blue", icon: "heart" });
    return d;
  },
  set(d) { LS.set(this.key, d); emit("saved:change"); },
  list() { return this.get().list; },
  byId(fid) { return this.list().find(f => f.id === fid) || this.list()[0]; },
  color: key => (FOLDER_COLORS.find(c => c[0] === key) || FOLDER_COLORS[0])[1],
  of(id) { const d = this.get(), f = d.of[id]; return d.list.some(x => x.id === f) ? f : "f0"; },
  items(fid) { return Store.get().filter(id => fid === "all" || this.of(id) === fid); },
  add(f) { const d = this.get(), id = "f" + Date.now(); d.list.push({ id, ...f }); this.set(d); return id; },
  update(fid, patch) { const d = this.get(); d.list = d.list.map(f => f.id === fid ? { ...f, ...patch } : f); this.set(d); },
  remove(fid) {
    if (fid === "f0") return;
    const d = this.get();
    d.list = d.list.filter(f => f.id !== fid);
    Object.keys(d.of).forEach(k => { if (d.of[k] === fid) delete d.of[k]; }); /* 안에 있던 매물은 기본 폴더로 */
    this.set(d);
  },
  move(id, fid) { const d = this.get(); if (fid === "f0") delete d.of[id]; else d.of[id] = fid; this.set(d); },
  /* 폴더 아이콘 동그라미 (색 + 아이콘, 색만으로 구분하지 않도록 이름과 함께 씀) */
  dot(f, cls = "") { return `<span class="fd-dot ${cls}" style="--fd:${Folders.color(f.color)}" aria-hidden="true">${icon(f.icon)}</span>`; }
};

/* 매물 댓글: 예시 댓글(DATA.comments) + 내가 쓴 댓글(localStorage) */
const Comments = {
  key: "ll_comments_v1",
  mine() { const v = LS.get(this.key, {}); return v && typeof v === "object" ? v : {}; },
  of(id) { return [...(this.mine()[id] || []).map(c => ({ ...c, mine: true })).reverse(), ...((DATA.comments || {})[id] || [])]; },
  count(id) { return this.of(id).length; },
  add(id, text) { const m = this.mine(); (m[id] = m[id] || []).push({ cid: "m" + Date.now(), who: "땅찾는사람", date: fmt.today(), text }); LS.set(this.key, m); },
  remove(id, cid) { const m = this.mine(); m[id] = (m[id] || []).filter(c => c.cid !== cid); LS.set(this.key, m); }
};

/* 지금 보고 있는 사람 수 (가상: 최근 조회수에 비례) */
const Watch = { n: l => Math.max(3, Math.round(l.views / 100)) };

/* 알림 설정 (가상) */
const Prefs = {
  key: "ll_prefs_v1",
  items: [["price", "관심 매물 가격이 바뀌면", true], ["new", "관심 지역에 새 매물이 올라오면", true], ["news", "토지 정책 뉴스", false], ["event", "혜택·이벤트 소식", false]],
  get() { const d = Object.fromEntries(this.items.map(i => [i[0], i[2]])); return { ...d, ...LS.get(this.key, {}) }; },
  toggle(k) { const v = this.get(); v[k] = !v[k]; LS.set(this.key, v); return v[k]; }
};
