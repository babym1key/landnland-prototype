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
