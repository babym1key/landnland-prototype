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
