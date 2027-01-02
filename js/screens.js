/* =========================================================
   화면: 홈 · 매물(목록/지도) · 매물 상세 · AI 진단 · 관심 · 내 정보
   각 화면 = { tab, sub, locked, render(params) → html, mount(view, params) }
   ========================================================= */
const State = {
  q: "",
  sort: "latest",
  filters: {}, /* FILTERS 정의에서 채움 (모두 "전체") */
  aiPrefill: "",
  mapSelected: null,
  compare: [1, 2],
  noticeClosed: false,
  folder: "all" /* 관심 화면에서 보고 있는 폴더 */
};

const FILTERS = [
  { key: "jimok", name: "지목", opts: ["전체", "임야", "전", "답", "대"], test: (l, v) => l.jimok === v },
  { key: "area", name: "면적", opts: ["전체", "300평 미만", "300~1,000평", "1,000평 이상"],
    test: (l, v) => { const p = fmt.py(l.areaM2); return v === "300평 미만" ? p < 300 : v === "300~1,000평" ? p >= 300 && p < 1000 : p >= 1000; } },
  { key: "price", name: "가격", opts: ["전체", "1억 미만", "1~3억", "3억 이상"],
    test: (l, v) => v === "1억 미만" ? l.price < 10000 : v === "1~3억" ? l.price >= 10000 && l.price < 30000 : l.price >= 30000 },
  { key: "region", name: "지역", opts: ["전체", "경기", "강원", "충청", "경상", "전라"], test: (l, v) => l.region === v },
  /* v1.4 도로 조건 세부: 한 가지만 고르는 3묶음(폭·포장·큰길 거리) + 여러 개 고를 수 있는 추가 조건 3개.
     toggle 필터 값은 "전체"(끔) / "on"(켬) */
  { key: "roadWidth", group: "road", name: "도로 폭", opts: ["전체", "4m 미만", "4~8m", "8m 이상"],
    test: (l, v) => { const w = l.road.width; return v === "4m 미만" ? w > 0 && w < 4 : v === "4~8m" ? w >= 4 && w < 8 : w >= 8; } },
  { key: "roadPaved", group: "road", name: "포장", opts: ["전체", "포장 도로", "비포장·일부 포장"],
    test: (l, v) => v === "포장 도로" ? l.road.paved === "포장" : l.road.paved === "비포장" || l.road.paved === "일부 포장" },
  { key: "roadMain", group: "road", name: "큰길까지 거리", opts: ["전체", "1km 이내", "2km 이내", "3km 이내"],
    test: (l, v) => l.road.main.km <= parseFloat(v) },
  { key: "noBlind", group: "road", toggle: true, name: "맹지 제외", desc: "도로 없는 땅 빼기", test: l => l.road.width > 0 },
  { key: "car", group: "road", toggle: true, name: "차량 진입 가능", desc: "승용차가 땅 앞까지", test: l => !!l.road.car },
  { key: "corner", group: "road", toggle: true, name: "코너·2면 도로", desc: "두 면이 도로에 붙은 땅", test: l => l.road.sides >= 2 }
];
const ROAD_HELP = "집·창고를 지으려면 보통 폭 4m 이상 도로에 접해야 해요. 맹지는 접한 도로가 없는 땅이에요.";
FILTERS.forEach(f => { State.filters[f.key] = "전체"; });
/* 칩·안내 문장에 쓰는 짧은 이름 */
const filterText = f => { const v = State.filters[f.key]; return f.toggle ? f.name : f.key === "roadWidth" ? `도로 ${v}` : f.key === "roadMain" ? `큰길 ${v}` : v; };
const roadOn = (filters = State.filters) => FILTERS.filter(f => f.group === "road" && filters[f.key] !== "전체");
const SORTS = [
  { key: "latest", name: "최신 등록순", fn: (a, b) => b.updated.localeCompare(a.updated) },
  { key: "priceAsc", name: "낮은 가격순", fn: (a, b) => a.price - b.price },
  { key: "ai", name: "AI 점수 높은순", fn: (a, b) => b.ai - a.ai },
  { key: "area", name: "넓은 면적순", fn: (a, b) => b.areaM2 - a.areaM2 }
];

function filterListings(filters = State.filters, q = State.q) {
  const qq = q.trim();
  return DATA.listings
    .filter(l => FILTERS.every(f => filters[f.key] === "전체" || f.test(l, filters[f.key])))
    .filter(l => !qq || (l.title + l.addr + l.no + l.jimok).includes(qq))
    .sort(SORTS.find(s => s.key === State.sort).fn);
}
function resetFilters() { FILTERS.forEach(f => State.filters[f.key] = "전체"); State.q = ""; State.sort = "latest"; }
const activeFilterCount = () => FILTERS.filter(f => State.filters[f.key] !== "전체").length;

/* ---------- 공통: 매물 검색 헤더 (목록/지도 공용) ---------- */
function listHeader(mode) {
  const n = activeFilterCount();
  return `<div class="list-head">
    <div class="list-top">
      <h1>매물</h1>
      <div class="seg" role="tablist" aria-label="보기 방식">
        <a href="#/list" role="tab" aria-selected="${mode === "list"}">${icon("list")}목록</a>
        <a href="#/map" role="tab" aria-selected="${mode === "map"}">${icon("map")}지도</a>
      </div>
    </div>
    <form class="search compact" data-search role="search">
      ${icon("search", "ic-20")}
      <label class="sr-only" for="q-${mode}">매물 검색</label>
      <input id="q-${mode}" type="search" placeholder="지역, 지번, 매물번호" value="${esc(State.q)}" enterkeyhint="search">
      ${State.q ? `<button type="button" class="icon-btn" data-clear-q aria-label="검색어 지우기">${icon("x", "ic-18")}</button>` : ""}
    </form>
    <div class="chip-row filter-chips" style="padding-left:0;padding-right:0">
      <button class="chip icon-only ${n ? "has-count is-active" : ""}" data-filter="all" aria-label="전체 필터${n ? ` (${n}개 적용됨)` : ""}">${icon("sliders")}${n ? `<span class="count">${n}</span>` : ""}</button>
      ${FILTERS.filter(f => !f.group).map(f => {
        const v = State.filters[f.key], on = v !== "전체";
        return `<button class="chip ${on ? "is-active" : ""}" data-filter="${f.key}" aria-haspopup="dialog">${on ? v : f.name}${icon("chev-d")}</button>`;
      }).join("")}
      ${(() => { const r = roadOn(); return `<button class="chip ${r.length ? "is-active" : ""}" data-filter="road" aria-haspopup="dialog">${icon("road")}${r.length === 1 ? filterText(r[0]) : r.length ? `도로 조건 ${r.length}` : "도로 조건"}${icon("chev-d")}</button>`; })()}
    </div>
  </div>`;
}
function bindListHeader(view, rerender) {
  const form = $("[data-search]", view);
  form.addEventListener("submit", e => { e.preventDefault(); State.q = $("input", form).value; $("input", form).blur(); rerender(); });
  $("input", form).addEventListener("search", e => { State.q = e.target.value; rerender(); });
  const clr = $("[data-clear-q]", view);
  if (clr) clr.addEventListener("click", () => { State.q = ""; rerender(); });
  $$("[data-filter]", view).forEach(b => b.addEventListener("click", () => openFilterSheet(b.dataset.filter, rerender)));
}

/* 필터 시트 (매물 화면 · 홈 검색 공용)
   opts.search = true → 맨 위에 검색어 칸 (홈 검색창을 누르면 이 시트가 열림) */
function openFilterSheet(focusKey, onApply, opts = {}) {
  const draft = opts.fresh ? Object.fromEntries(FILTERS.map(f => [f.key, "전체"])) : { ...State.filters };
  let dq = opts.fresh ? "" : State.q;
  const count = (d = draft) => filterListings(d, dq).length;
  const opt = (f, o) => {
    const n = o === "전체" ? "" : count({ ...draft, [f.key]: o });
    return `<button type="button" class="opt" data-k="${f.key}" data-v="${o}" aria-pressed="${draft[f.key] === o}">${o}${o === "전체" ? "" : `<span class="opt-n num" data-n>${n}</span>`}</button>`;
  };
  const group = f => `<div class="opt-grid" role="group" aria-label="${f.name}">${f.opts.map(o => opt(f, o)).join("")}</div>`;
  const plain = FILTERS.filter(f => !f.group), road = FILTERS.filter(f => f.group === "road");
  const body = (opts.search ? `<div class="sheet-group sheet-search-group" id="fg-q">
      <h3><label for="fs-q">어디를 찾으세요?</label></h3>
      <div class="search compact">${icon("search", "ic-20")}<input id="fs-q" type="search" placeholder="지역, 지번, 매물번호 (예: 횡성)" value="${esc(dq)}" enterkeyhint="search"></div>
      <p class="sheet-help">${icon("info", "ic-16")}검색어 없이 아래 조건만 골라도 돼요</p>
    </div>` : "") +
    plain.map(f => `<div class="sheet-group" id="fg-${f.key}">
      <h3>${f.name}${f.key === "area" ? "<small>1평 = 3.3058㎡</small>" : ""}</h3>${group(f)}</div>`).join("") +
    `<div class="sheet-group" id="fg-road">
      <h3>${icon("road", "ic-20")}도로 조건</h3>
      <p class="sheet-help">${icon("info", "ic-16")}${ROAD_HELP}</p>
      ${road.filter(f => !f.toggle).map(f => `<h4 class="sheet-sub">${f.name}</h4>${group(f)}`).join("")}
      <h4 class="sheet-sub">더 고르기 <small>여러 개 골라도 돼요</small></h4>
      <div class="opt-grid opt-toggles" role="group" aria-label="도로 추가 조건">
        ${road.filter(f => f.toggle).map(f => `<button type="button" class="opt opt-toggle" data-k="${f.key}" data-toggle aria-pressed="${draft[f.key] === "on"}"><span class="opt-check" aria-hidden="true">${icon("check", "ic-16")}</span><span><b>${f.name}</b><small>${f.desc}</small></span><span class="opt-n num" data-n></span></button>`).join("")}
      </div>
    </div>`;
  UI.sheet({
    title: opts.title || "필터", label: opts.title || "필터", body, cls: opts.search ? "sheet-tall" : "",
    foot: `<button class="btn btn-secondary btn-lg" data-reset style="flex:0 0 auto">${icon("refresh", "ic-18")}초기화</button>
           <button class="btn btn-primary btn-lg" data-apply style="flex:1"></button>`,
    onMount(el, close) {
      const upd = () => {
        $$(".opt", el).forEach(o => {
          const k = o.dataset.k, tog = o.hasAttribute("data-toggle");
          o.setAttribute("aria-pressed", tog ? draft[k] === "on" : draft[k] === o.dataset.v);
          const nEl = $("[data-n]", o);
          if (nEl) { const n = count({ ...draft, [k]: tog ? "on" : o.dataset.v }); nEl.textContent = n; o.classList.toggle("is-zero", !n); }
        });
        const c = count();
        const ap = $("[data-apply]", el);
        ap.textContent = c ? `매물 ${c}건 보기` : "조건에 맞는 매물이 없어요";
        ap.disabled = !c;
      };
      const apply = () => { if (!count()) return; FILTERS.forEach(f => State.filters[f.key] = draft[f.key]); State.q = dq.trim(); close(false); onApply(); };
      el.addEventListener("click", e => {
        const o = e.target.closest(".opt");
        if (o) { const k = o.dataset.k; draft[k] = o.hasAttribute("data-toggle") ? (draft[k] === "on" ? "전체" : "on") : o.dataset.v; upd(); }
        if (e.target.closest("[data-reset]")) { FILTERS.forEach(f => draft[f.key] = "전체"); dq = ""; const qi = $("#fs-q", el); if (qi) qi.value = ""; upd(); }
        if (e.target.closest("[data-apply]")) apply();
      });
      const qi = $("#fs-q", el);
      if (qi) {
        qi.addEventListener("input", () => { dq = qi.value; upd(); });
        qi.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); apply(); } });
      }
      upd();
      if (focusKey && focusKey !== "all") {
        const g = $(`#fg-${focusKey}`, el);
        if (g) { setTimeout(() => g.scrollIntoView({ block: "start" }), 60); g.classList.add("is-focus"); }
      }
    }
  });
}

/* =========================================================
   1. 홈
   ========================================================= */
const HomeScreen = {
  tab: "home",
  render() {
    const L = DATA.listings, R = DATA.report;
    const hot = L.filter(l => l.hot);
    const reco = [...L].sort((a, b) => b.ai - a.ai).slice(0, 3);
    return `
    <header class="home-top">
      <a href="#/home" class="logo" aria-label="땅앤땅 홈">${icon("sprout")}<span>땅앤땅</span></a>
      <div class="home-top-actions">
        ${UI.textSizeBtn("compact")}
        <button class="icon-btn" data-toast="알림 3건 · 시제품에서는 알림함이 열리지 않아요" aria-label="알림 3건">${icon("bell")}<span class="dot"></span></button>
      </div>
    </header>

    <section class="home-hero">
      <h1>어떤 땅을 찾고 계세요?</h1>
      <p>전국 228개 시·군 토지 매물과 AI 진단을 한 곳에서</p>
<button type="button" class="search search-btn" data-home-search aria-haspopup="dialog">
            ${icon("search")}<span class="search-ph">지역, 지번, 매물번호 검색</span><span class="btn btn-navy" aria-hidden="true">검색</span>
          </button>
          <p class="search-note">${icon("sliders", "ic-16")}지목·가격·도로 조건도 함께 골라요</p>
      <div class="quick-chips chip-row" style="padding:0">
        ${[["임야", { jimok: "임야" }], ["전·답", { jimok: "전" }], ["대지", { jimok: "대" }], ["1억 미만", { price: "1억 미만" }], ["차량 진입 가능", { car: "on" }], ["강원", { region: "강원" }], ["경기", { region: "경기" }]]
          .map(([t, f]) => `<button class="chip" data-quick='${JSON.stringify(f)}'>${t}</button>`).join("")}
      </div>
    </section>

    ${State.noticeClosed ? "" : `<div class="notice" role="note">
      <a href="#/home" data-toast="공지 상세는 시제품 범위 밖이에요">${icon("megaphone", "ic-18")}<span><b>공지</b> 연말연시 고객센터 운영 안내 (12/31~1/1)</span>${icon("chev-r", "ic-16")}</a>
      <button class="icon-btn" data-close-notice aria-label="공지 닫기">${icon("x", "ic-18")}</button>
    </div>`}

    <section class="section">
      <a href="#/ai" class="ai-entry">
        <div class="ai-entry-text">
          <span class="ai-eyebrow">${icon("sparkle", "ic-16")}AI 토지진단</span>
          <h2>주소만 넣으면<br>이 땅의 점수가 나와요</h2>
          <p>입지 · 활용성 · 환경안전 · 시세 4축 평가<br>권리관계 신호등까지 모바일로 바로</p>
        </div>
        <div class="ai-entry-score">${UI.miniGauge(Score.total(R))}<span>샘플 리포트</span></div>
        <div class="ai-entry-cta"><span class="btn btn-primary">무료로 분석하기${icon("chev-r", "ic-18")}</span></div>
      </a>
      <div class="stats">
        <div><b class="num">228</b><span>분석 가능 시·군</span></div>
        <div><b class="num">200,000+</b><span>누적 AI 리포트</span></div>
        <div><b class="num">3종</b><span>공적문서 자동 조회</span></div>
      </div>
    </section>

    <section class="section" style="padding-left:0;padding-right:0">
      <div class="section-head" style="padding:0 var(--gutter)">
        <div><h2>지금 많이 보는 매물</h2><p>최근 7일 조회수 기준</p></div>
        <a class="text-link" href="#/list">전체보기${icon("chev-r")}</a>
      </div>
      <div class="hscroll">${hot.map(UI.listingCard).join("")}</div>
    </section>

    <section class="section" style="padding-left:0;padding-right:0">
      <div class="section-head" style="padding:0 var(--gutter)">
        <div><h2>AI 점수 높은 추천 매물</h2><p>AI 종합 점수 순</p></div>
        <a class="text-link" href="#/list" data-sort="ai">전체보기${icon("chev-r")}</a>
      </div>
      <div class="lrows">${reco.map(l => UI.listingRow(l)).join("")}</div>
    </section>

    <section class="section">
      <div class="section-head">
        <div><h2>부동산·토지 뉴스</h2><p>정책·시세·개발 소식</p></div>
        <a class="text-link" href="#/news">전체보기${icon("chev-r")}</a>
      </div>
      ${News.widget(3)}
    </section>

    <section class="section">
      <div class="section-head"><h2>정보 마당</h2></div>
      <div class="quick-grid">
        ${[["search-doc", "토지정보 조회"], ["file", "토지문서 발급"], ["calc", "세금 계산기"], ["news", "부동산 뉴스"]]
          .map(([i, t]) => i === "news" ? `<a class="quick" href="#/news"><span>${icon(i)}</span>${t}</a>` : `<button class="quick" data-toast="${t}: 시제품에서는 준비 중이에요"><span>${icon(i)}</span>${t}</button>`).join("")}
      </div>
    </section>

    <section class="section">
      <button class="sell-banner" data-toast="매물 등록: 시제품에서는 준비 중이에요">
        <span class="sell-ic">${icon("edit")}</span>
        <span><b>내 땅을 팔고 싶다면</b><small>AI가 매물 소개글과 시세를 함께 만들어 드려요</small></span>
        ${icon("chev-r", "ic-20")}
      </button>
    </section>

    <footer class="home-foot">
      <p>(주)러닝코리아 · 땅앤땅 | 고객센터 1600-0000 (평일 09:00~18:00)</p>
      <p>본 화면은 공모전용 시제품이며, 모든 매물·리포트 데이터는 가상입니다.</p>
    </footer>`;
  },
  /* PC: 넓은 히어로(검색 + AI 카드) → 매물 격자 → 정보 마당 */
  renderWide() {
    const L = DATA.listings, R = DATA.report;
    const popular = [...L].sort((a, b) => b.views - a.views).slice(0, 4);
    const reco = [...L].sort((a, b) => b.ai - a.ai).slice(0, 4);
    return `<section class="dk-hero">
      <div class="dk-container dk-hero-grid">
        <div class="dk-hero-main">
          <span class="dk-eyebrow">${icon("sprout", "ic-16")}토지 직거래 · AI 토지진단</span>
          <h1>어떤 땅을 찾고 계세요?</h1>
          <p>전국 228개 시·군 토지 매물과 AI 진단을 한 곳에서</p>
<button type="button" class="search search-btn dk-search-xl" data-home-search aria-haspopup="dialog">
            ${icon("search")}<span class="search-ph">지역, 지번, 매물번호 검색</span><span class="btn btn-navy" aria-hidden="true">검색</span>
          </button>
          <p class="search-note">${icon("sliders", "ic-16")}지목·가격·도로 조건도 함께 골라요</p>
          <div class="quick-chips dk-quick">
            <span class="dk-quick-label">빠른 찾기</span>
            ${[["임야", { jimok: "임야" }], ["전·답", { jimok: "전" }], ["대지", { jimok: "대" }], ["1억 미만", { price: "1억 미만" }], ["차량 진입 가능", { car: "on" }], ["강원", { region: "강원" }], ["경기", { region: "경기" }]]
              .map(([t, f]) => `<button class="chip" data-quick='${JSON.stringify(f)}'>${t}</button>`).join("")}
          </div>
          <div class="stats dk-stats">
            <div><b class="num">228</b><span>분석 가능 시·군</span></div>
            <div><b class="num">200,000+</b><span>누적 AI 리포트</span></div>
            <div><b class="num">3종</b><span>공적문서 자동 조회</span></div>
          </div>
        </div>
        <a href="#/ai" class="ai-entry dk-ai-entry">
          <div class="ai-entry-text">
            <span class="ai-eyebrow">${icon("sparkle", "ic-16")}AI 토지진단</span>
            <h2>주소만 넣으면<br>이 땅의 점수가 나와요</h2>
            <p>입지 · 활용성 · 환경안전 · 시세 4축 평가<br>권리관계 신호등까지 한 화면에</p>
          </div>
          <div class="ai-entry-score">${UI.miniGauge(Score.total(R))}<span>샘플 리포트</span></div>
          <ul class="dk-ai-points">
            <li>${icon("check", "ic-16")}100점 종합 점수 + 5단계 등급</li>
            <li>${icon("check", "ic-16")}인근 실거래 산점도로 시세 비교</li>
            <li>${icon("check", "ic-16")}근저당·압류 권리 신호등</li>
          </ul>
          <div class="ai-entry-cta"><span class="btn btn-primary">무료로 분석하기${icon("chev-r", "ic-18")}</span></div>
        </a>
      </div>
    </section>

    ${State.noticeClosed ? "" : `<div class="dk-container"><div class="notice" role="note">
      <a href="#/home" data-toast="공지 상세는 시제품 범위 밖이에요">${icon("megaphone", "ic-18")}<span><b>공지</b> 연말연시 고객센터 운영 안내 (12/31~1/1)</span>${icon("chev-r", "ic-16")}</a>
      <button class="icon-btn" data-close-notice aria-label="공지 닫기">${icon("x", "ic-18")}</button>
    </div></div>`}

    <section class="dk-container dk-section">
      <div class="section-head">
        <div><h2>지금 많이 보는 매물</h2><p>최근 7일 조회수 기준</p></div>
        <a class="text-link" href="#/list">전체보기${icon("chev-r")}</a>
      </div>
      <div class="dk-grid dk-grid-4">${popular.map(UI.listingCard).join("")}</div>
    </section>

    <section class="dk-container dk-section">
      <div class="section-head">
        <div><h2>AI 점수 높은 추천 매물</h2><p>AI 종합 점수 순</p></div>
        <a class="text-link" href="#/list" data-sort="ai">전체보기${icon("chev-r")}</a>
      </div>
      <div class="lrows dk-rows">${reco.map(l => UI.listingRow(l)).join("")}</div>
    </section>

    <section class="dk-container dk-section">
      <div class="section-head">
        <div><h2>부동산·토지 뉴스</h2><p>정책·규제 · 시세 · 개발호재 소식</p></div>
        <a class="text-link" href="#/news">뉴스 전체보기${icon("chev-r")}</a>
      </div>
      ${News.widget(4)}
    </section>

    <section class="dk-container dk-section dk-home-bottom">
      <div>
        <div class="section-head"><h2>정보 마당</h2></div>
        <div class="quick-grid">
          ${[["search-doc", "토지정보 조회"], ["file", "토지문서 발급"], ["calc", "세금 계산기"], ["news", "부동산 뉴스"]]
            .map(([i, t]) => i === "news" ? `<a class="quick" href="#/news"><span>${icon(i)}</span>${t}</a>` : `<button class="quick" data-toast="${t}: 시제품에서는 준비 중이에요"><span>${icon(i)}</span>${t}</button>`).join("")}
        </div>
      </div>
      <div>
        <div class="section-head"><h2>매물 등록</h2></div>
        <button class="sell-banner" data-toast="매물 등록: 시제품에서는 준비 중이에요">
          <span class="sell-ic">${icon("edit")}</span>
          <span><b>내 땅을 팔고 싶다면</b><small>AI가 매물 소개글과 시세를 함께 만들어 드려요</small></span>
          ${icon("chev-r", "ic-20")}
        </button>
      </div>
    </section>

    ${wideFooter()}`;
  },
  mount(view) {
    /* 홈 검색창: 누르면 매물 화면과 같은 필터(도로 조건 포함) + 검색어 칸이 열림 → 적용하면 매물 목록 */
    $("[data-home-search]", view).addEventListener("click", () => openFilterSheet(null, () => { State.sort = "latest"; location.hash = "#/list"; }, { search: true, fresh: true, title: "매물 찾기" }));
    $$("[data-quick]", view).forEach(b => b.addEventListener("click", () => {
      resetFilters(); Object.assign(State.filters, JSON.parse(b.dataset.quick));
      location.hash = "#/list";
    }));
    const sortLink = $("[data-sort]", view);
    if (sortLink) sortLink.addEventListener("click", () => { State.sort = "ai"; });
    const cn = $("[data-close-notice]", view);
    if (cn) cn.addEventListener("click", () => { State.noticeClosed = true; cn.parentElement.remove(); });
    News.mountWidget(view);
  }
};

/* =========================================================
   2-a. 매물 목록
   ========================================================= */
const ListScreen = {
  tab: "list", wideLocked: true,
  renderWide: () => SplitView.render("list"),
  why() {
    const on = FILTERS.filter(f => State.filters[f.key] !== "전체").map(f => f.toggle ? `‘${f.name}’` : `${f.name} ‘${State.filters[f.key]}’`);
    if (State.q) on.unshift(`검색어 ‘${esc(State.q)}’`);
    return on.length ? `${on.join(", ")} 조건 때문에 결과가 없어요.` : "다른 조건으로 찾아보세요.";
  },
  render() {
    const items = filterListings();
    return `${listHeader("list")}
      <div class="result-bar">
        <p>매물 <b class="num">${items.length}</b>건</p>
        <button class="text-link" data-sort-open aria-haspopup="dialog">${icon("sort", "ic-16")}${SORTS.find(s => s.key === State.sort).name}</button>
      </div>
      <div class="lrows">${items.length ? items.map(l => UI.listingRow(l)).join("") :
        `<div class="empty">${icon("search")}<b>조건에 맞는 매물이 없어요</b>${ListScreen.why()}<br><button class="btn btn-secondary" data-reset-all>필터 초기화</button></div>`}</div>`;
  },
  mount(view) {
    if (App.wide) return SplitView.mount(view);
    const rerender = () => App.rerender();
    bindListHeader(view, rerender);
    $("[data-sort-open]", view).addEventListener("click", () => {
      UI.sheet({
        title: "정렬",
        body: `<div class="radio-list" role="radiogroup" aria-label="정렬">${SORTS.map(s => `<button role="radio" aria-checked="${State.sort === s.key}" data-s="${s.key}">${s.name}${icon("check")}</button>`).join("")}</div>`,
        onMount(el, close) { el.addEventListener("click", e => { const b = e.target.closest("[data-s]"); if (b) { State.sort = b.dataset.s; close(); rerender(); } }); }
      });
    });
    const ra = $("[data-reset-all]", view);
    if (ra) ra.addEventListener("click", () => { FILTERS.forEach(f => State.filters[f.key] = "전체"); State.q = ""; rerender(); });
  }
};

/* =========================================================
   2-b. 지도 + 드래그 바텀시트
   ========================================================= */
const MapScreen = {
  tab: "list", locked: true, wideLocked: true,
  renderWide: () => SplitView.render("map"),
  render() {
    const items = filterListings();
    const sel = items.find(l => l.id === State.mapSelected);
    const ordered = sel ? [sel, ...items.filter(l => l !== sel)] : items;
    return `<div class="map-screen">
      <div class="map-canvas" aria-label="매물 지도 (시제품용 일러스트 지도)">
        ${MapScreen.art()}
        ${items.map(l => UI.pin(l, { sel: l.id === State.mapSelected, style: `left:clamp(84px, ${l.pinM.x}%, calc(100% - 84px)); top:calc(var(--mt, 150px) + (100% - var(--mt, 150px) - 230px) * ${l.pinM.y / 100})` })).join("")}
      </div>
      <div class="map-top">${listHeader("map")}</div>
      <button class="map-fab" data-toast="내 위치: 시제품에서는 위치 권한을 요청하지 않아요" aria-label="내 위치로 이동">${icon("locate")}</button>
      <section class="msheet" aria-label="지도 매물 목록">
        <div class="msheet-grab" role="button" tabindex="0" aria-label="목록 펼치기/접기">
          <div class="sheet-handle" aria-hidden="true"></div>
          <div class="msheet-head"><p>지도에 매물 <b class="num">${items.length}</b>건 모두 표시</p>
          ${sel ? `<span class="badge badge-accent">${icon("pin")}${esc(sel.sigungu)} 선택됨</span>` : `<span class="msheet-hint">핀을 누르면 댓글도 볼 수 있어요</span>`}</div>
        </div>
        <div class="msheet-list lrows">${ordered.map(l => UI.listingRow(l, { selected: l.id === State.mapSelected }) + (l === sel ? UI.pinActions(l) : "")).join("") ||
          `<div class="empty">${icon("map")}<b>이 지역에 매물이 없어요</b></div>`}</div>
      </section>
    </div>`;
  },
  art() {
    /* 스타일라이즈드 지도 (장식용) */
    return `<svg class="map-art" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="844" fill="#EEF0EA"/>
      <path d="M0 0 L46 0 C40 120 70 180 30 260 C0 330 40 420 14 520 C-4 600 30 700 0 844 Z" fill="#CFE0EE"/>
      <g fill="#DCE8D0">
        <path d="M160 90 C220 60 300 80 330 130 C360 190 300 230 250 220 C200 210 140 170 160 90 Z"/>
        <path d="M250 300 C310 270 380 300 390 360 L390 470 C350 480 300 450 270 420 C240 390 220 330 250 300 Z"/>
        <path d="M120 360 C170 340 220 380 210 430 C200 480 140 500 110 470 C80 440 80 380 120 360 Z"/>
        <path d="M230 560 C290 540 360 570 380 620 C390 680 330 700 280 690 C230 680 200 600 230 560 Z"/>
      </g>
      <g fill="#C9DDBF" opacity=".8">
        <path d="M200 120 C230 105 270 115 280 140 C285 165 250 175 225 168 C200 160 190 135 200 120 Z"/>
        <path d="M300 340 C330 330 360 345 362 370 C362 395 330 400 310 392 C290 384 284 350 300 340 Z"/>
        <path d="M270 600 C300 590 330 605 330 630 C328 650 300 655 285 648 C268 640 258 610 270 600 Z"/>
      </g>
      <path d="M40 210 C110 190 150 230 210 215 C270 200 300 240 390 225" stroke="#BFD9EE" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M120 520 C160 540 190 520 230 545 C270 570 300 560 330 590" stroke="#BFD9EE" stroke-width="6" fill="none" stroke-linecap="round"/>
      <ellipse cx="300" cy="170" rx="22" ry="12" fill="#BFD9EE"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M60 130 C120 260 140 380 150 520 C160 640 170 740 190 844" stroke="#D9D3C2" stroke-width="9"/>
        <path d="M60 130 C120 260 140 380 150 520 C160 640 170 740 190 844" stroke="#FFFFFF" stroke-width="6"/>
        <path d="M0 330 C120 320 220 300 390 280" stroke="#D9D3C2" stroke-width="9"/>
        <path d="M0 330 C120 320 220 300 390 280" stroke="#FFFFFF" stroke-width="6"/>
        <path d="M150 520 C230 500 300 480 390 500" stroke="#E3DDCD" stroke-width="5"/>
        <path d="M150 520 C230 500 300 480 390 500" stroke="#FFFFFF" stroke-width="3"/>
        <path d="M220 300 C240 200 270 120 300 0" stroke="#E3DDCD" stroke-width="5"/>
        <path d="M220 300 C240 200 270 120 300 0" stroke="#FFFFFF" stroke-width="3"/>
        <path d="M150 640 C110 700 80 760 60 844" stroke="#E3DDCD" stroke-width="5"/>
        <path d="M150 640 C110 700 80 760 60 844" stroke="#FFFFFF" stroke-width="3"/>
      </g>
      <g fill="none" stroke="#B9BFC9" stroke-width="1.2" stroke-dasharray="6 5">
        <path d="M70 420 C140 400 200 440 260 420 C300 405 340 420 390 410"/>
        <path d="M200 420 C190 520 210 620 200 844"/>
        <path d="M0 640 C80 650 140 660 200 650"/>
      </g>
    </svg>`;
  },
  mount(view) {
    if (App.wide) return SplitView.mount(view);
    const rerender = () => App.rerender();
    bindListHeader(view, rerender);
    const sheet = $(".msheet", view), grab = $(".msheet-grab", view), screen = $(".map-screen", view), list = $(".msheet-list", view);
    const H = () => screen.clientHeight;
    const SH = () => H() - 72;                      /* 시트 전체 높이 */
    const snaps = () => ({ full: 0, half: Math.round(SH() * 0.48), peek: SH() - 212 });
    /* 핀 영역은 검색 머리 아래부터 (글씨를 키워 머리가 높아져도 핀이 가려지지 않게) */
    const mt = () => {
      const h = $(".map-top", view).offsetHeight;
      $(".map-canvas", view).style.setProperty("--mt", Math.max(150, h + 28) + "px");
    };
    mt();
    let state = MapScreen._state || "peek", y = 0;
    sheet.style.height = SH() + "px";
    const go = (s, anim = true) => {
      state = s; MapScreen._state = s;
      y = snaps()[s];
      sheet.style.transition = anim ? "transform 300ms var(--ease)" : "none";
      sheet.style.transform = `translateY(${y}px)`;
      sheet.dataset.state = s;
      /* 시트가 y만큼 아래로 내려가 있으니 목록 끝에 같은 만큼 여백 → 마지막 매물까지 스크롤 가능 */
      list.style.paddingBottom = (y + 24) + "px";
      /* 내 위치 버튼은 시트 바로 위 오른쪽 (핀 3칸 격자의 빈 칸) */
      const fab = $(".map-fab", view);
      fab.style.transition = sheet.style.transition.replace("transform", "top");
      fab.style.top = Math.max(0, 72 + y - 64) + "px";
      grab.setAttribute("aria-expanded", s !== "peek");
    };
    go(state, false);
    /* 드래그 */
    let startY = 0, startT = 0, base = 0, dragging = false, moved = false;
    grab.addEventListener("pointerdown", e => {
      dragging = true; moved = false; startY = e.clientY; startT = performance.now(); base = y;
      grab.setPointerCapture(e.pointerId); sheet.style.transition = "none";
    });
    grab.addEventListener("pointermove", e => {
      if (!dragging) return;
      const dy = e.clientY - startY;
      if (Math.abs(dy) > 4) moved = true;
      y = Math.max(0, Math.min(snaps().peek + 40, base + dy));
      sheet.style.transform = `translateY(${y}px)`;
    });
    const end = e => {
      if (!dragging) return;
      dragging = false;
      const s = snaps();
      if (!moved) { go(state === "peek" ? "half" : state === "half" ? "full" : "peek"); return; }
      const v = (e.clientY - startY) / (performance.now() - startT); /* px/ms */
      if (v > 0.5) go(state === "full" ? "half" : "peek");
      else if (v < -0.5) go(state === "peek" ? "half" : "full");
      else go(Object.keys(s).reduce((a, k) => Math.abs(s[k] - y) < Math.abs(s[a] - y) ? k : a, "peek"));
    };
    grab.addEventListener("pointerup", end);
    grab.addEventListener("pointercancel", end);
    grab.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(state === "peek" ? "half" : state === "half" ? "full" : "peek"); }
    });
    /* 선택한 매물의 댓글 시트 (닫으면 댓글 수를 다시 그림) */
    view.addEventListener("click", e => { const b = e.target.closest("[data-open-cmt]"); if (b) openComments(byId(b.dataset.openCmt), () => { if (App.current === "map") App.rerender(true); }); });
    /* 핀 선택 */
    $$("[data-pin]", view).forEach(p => p.addEventListener("click", () => {
      const id = Number(p.dataset.pin);
      State.mapSelected = State.mapSelected === id ? null : id;
      MapScreen._state = "peek";
      rerender();
    }));
  }
};

/* =========================================================
   2-c. PC: 목록 + 지도 나란히 (#/list, #/map 공용)
   ========================================================= */
const SplitView = {
  render(mode) {
    const items = filterListings();
    const sel = items.find(l => l.id === State.mapSelected);
    /* 지도 핀 y 좌표: 위아래 여백 8% 안쪽으로 */
    const pos = l => `left:clamp(100px, ${l.pin.x}%, calc(100% - 100px)); top:calc(8% + ${l.pin.y} * 0.86%)`; /* 핀이 넓어져 가장자리에서 잘리지 않게 */
    return `<div class="dk-split" data-mode="${mode}">
      <section class="dk-split-list" aria-label="매물 목록">
        ${listHeader(mode)}
        <div class="result-bar">
          <p>매물 <b class="num">${items.length}</b>건</p>
          <button class="text-link" data-sort-open aria-haspopup="dialog">${icon("sort", "ic-16")}${SORTS.find(s => s.key === State.sort).name}</button>
        </div>
        <div class="lrows dk-split-rows">${items.length ? items.map(l => UI.listingRow(l, { selected: l.id === State.mapSelected })).join("") :
          `<div class="empty">${icon("search")}<b>조건에 맞는 매물이 없어요</b>${ListScreen.why()}<br><button class="btn btn-secondary" data-reset-all>필터 초기화</button></div>`}</div>
      </section>
      <section class="dk-split-map" aria-label="매물 지도 (시제품용 일러스트 지도)">
        <div class="map-canvas">
          ${SplitView.art()}
          ${[["강원", 70, 14], ["경기", 9, 40], ["충청", 42, 75], ["경상", 88, 77], ["전라", 10, 93]].map(([t, x, y]) => `<span class="dk-region" style="left:${x}%;top:${y}%" aria-hidden="true">${t}</span>`).join("")}
          ${items.map(l => UI.pin(l, { sel: l.id === State.mapSelected, full: true, pressed: true, style: pos(l) })).join("")}
        </div>
        <div class="dk-map-head">${icon("map", "ic-18")}<span>지도에 매물 <b class="num">${items.length}</b>건</span><span class="dk-map-hint">핀을 누르면 요약·댓글 · 목록에 마우스를 올리면 핀 강조</span></div>
        <button class="map-fab" data-toast="내 위치: 시제품에서는 위치 권한을 요청하지 않아요" aria-label="내 위치로 이동">${icon("locate")}</button>
        <div class="dk-map-pop" aria-live="polite">${sel ? SplitView.pop(sel) : ""}</div>
      </section>
    </div>`;
  },
  pop(l) {
    /* 닫기 버튼은 카드 안 머리줄에 (카드 밖으로 튀어나와 지도 글자를 가리지 않게) */
    return `<div class="card dk-pop-card">
      <div class="dk-pop-head"><span>${icon("pin", "ic-16")}선택한 매물</span><button class="icon-btn dk-pop-close" data-pop-close aria-label="요약 닫기">${icon("x", "ic-18")}</button></div>
      ${UI.listingRow(l)}
      ${UI.pinActions(l)}
    </div>`;
  },
  /* 가로로 넓은 장식용 지도: 비율 고정 없이 늘어나도 선 굵기는 그대로(non-scaling-stroke) */
  art() {
    const ns = `vector-effect="non-scaling-stroke"`;
    return `<svg class="map-art" viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true">
      <rect width="1000" height="800" fill="#EEF0EA"/>
      <path d="M0 0 L70 0 C60 120 110 200 60 300 C20 380 80 470 40 560 C10 640 60 720 30 800 L0 800 Z" fill="#CFE0EE"/>
      <path d="M1000 0 L960 0 C975 110 940 220 968 330 C990 420 950 520 975 620 C990 700 970 760 1000 800 Z" fill="#CFE0EE"/>
      <g fill="#DCE8D0">
        <path d="M330 40 C460 10 640 30 760 80 C860 130 900 220 840 270 C760 330 620 300 520 260 C420 220 300 150 330 40 Z"/>
        <path d="M640 400 C740 360 880 380 920 450 C950 520 900 600 820 600 C740 600 660 560 630 500 C610 460 610 420 640 400 Z"/>
        <path d="M240 470 C320 430 420 470 420 540 C420 610 330 650 260 620 C200 590 180 500 240 470 Z"/>
        <path d="M520 640 C600 610 720 640 740 700 C760 760 680 790 600 780 C530 770 480 690 520 640 Z"/>
      </g>
      <g fill="#C9DDBF" opacity=".8">
        <path d="M480 90 C540 70 620 85 640 120 C655 160 590 180 540 170 C490 160 460 115 480 90 Z"/>
        <path d="M720 440 C780 425 840 445 845 480 C848 515 790 525 750 515 C715 505 700 455 720 440 Z"/>
        <path d="M580 680 C630 665 690 680 692 712 C690 740 640 748 610 740 C580 732 560 695 580 680 Z"/>
      </g>
      <path d="M90 250 C220 225 320 290 460 270 C600 250 700 300 1000 280" stroke="#BFD9EE" stroke-width="10" fill="none" stroke-linecap="round" ${ns}/>
      <path d="M260 660 C340 690 420 660 500 690 C580 720 660 700 760 730" stroke="#BFD9EE" stroke-width="6" fill="none" stroke-linecap="round" ${ns}/>
      <ellipse cx="700" cy="200" rx="40" ry="16" fill="#BFD9EE"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M140 120 C260 260 300 400 330 540 C350 650 380 730 420 800" stroke="#D9D3C2" stroke-width="9" ${ns}/>
        <path d="M140 120 C260 260 300 400 330 540 C350 650 380 730 420 800" stroke="#FFFFFF" stroke-width="6" ${ns}/>
        <path d="M0 380 C260 370 520 340 1000 320" stroke="#D9D3C2" stroke-width="9" ${ns}/>
        <path d="M0 380 C260 370 520 340 1000 320" stroke="#FFFFFF" stroke-width="6" ${ns}/>
        <path d="M330 560 C520 540 720 520 1000 560" stroke="#E3DDCD" stroke-width="5" ${ns}/>
        <path d="M330 560 C520 540 720 520 1000 560" stroke="#FFFFFF" stroke-width="3" ${ns}/>
        <path d="M520 340 C560 230 620 130 680 0" stroke="#E3DDCD" stroke-width="5" ${ns}/>
        <path d="M520 340 C560 230 620 130 680 0" stroke="#FFFFFF" stroke-width="3" ${ns}/>
        <path d="M330 680 C260 720 200 760 160 800" stroke="#E3DDCD" stroke-width="5" ${ns}/>
        <path d="M330 680 C260 720 200 760 160 800" stroke="#FFFFFF" stroke-width="3" ${ns}/>
      </g>
      <g fill="none" stroke="#B9BFC9" stroke-width="1.2" stroke-dasharray="6 5">
        <path d="M100 460 C260 440 420 480 560 455 C700 430 820 450 1000 440" ${ns}/>
        <path d="M480 460 C470 560 500 680 480 800" ${ns}/>
        <path d="M0 700 C160 710 300 720 480 705" ${ns}/>
        <path d="M600 0 C580 120 560 250 560 450" ${ns}/>
      </g>
    </svg>`;
  },
  mount(view) {
    const rerender = () => App.rerender();
    bindListHeader(view, rerender);
    bindSortAndReset(view, rerender);
    const pop = $(".dk-map-pop", view), list = $(".dk-split-rows", view);
    const select = id => {
      State.mapSelected = id;
      $$("[data-pin]", view).forEach(p => { const on = Number(p.dataset.pin) === id; p.classList.toggle("is-selected", on); p.setAttribute("aria-pressed", on); });
      $$(".dk-split-rows .lrow", view).forEach(r => r.classList.toggle("is-selected", Number(r.dataset.id) === id));
      pop.innerHTML = id ? SplitView.pop(byId(id)) : "";
      place();
      const row = id && $(`.dk-split-rows .lrow[data-id="${id}"]`, view);
      if (row) list.scrollTo({ top: row.offsetTop - 8, behavior: "smooth" });
    };
    /* 요약 카드 위치: 네 모서리 중 선택한 핀(과 지명)을 가리지 않고, 다른 핀을 가장 적게 가리는 곳 */
    const place = () => {
      const opts = [[], ["is-flip"], ["is-top"], ["is-top", "is-flip"]];
      const set = o => { pop.classList.remove("is-flip", "is-top"); o.forEach(c => pop.classList.add(c)); };
      set([]);
      if (!State.mapSelected || !pop.firstElementChild) return;
      const ov = (a, b, pad = 8) => !(a.right + pad < b.left || a.left - pad > b.right || a.bottom + pad < b.top || a.top - pad > b.bottom);
      let best = null;
      opts.forEach((o, i) => {
        set(o);
        const b = pop.getBoundingClientRect();
        let cost = i * 0.1; /* 같으면 기본 위치 우선 */
        $$("[data-pin]", view).forEach(p => {
          const sel = Number(p.dataset.pin) === State.mapSelected, lab = p.nextElementSibling;
          const hit = ov(p.getBoundingClientRect(), b) || (lab && ov(lab.getBoundingClientRect(), b, 0));
          if (hit) cost += sel ? 100 : 1;
        });
        if (!best || cost < best.cost) best = { o, cost };
      });
      set(best.o);
    };
    place();
    let rt;
    const onResize = () => { if (!pop.isConnected) return window.removeEventListener("resize", onResize); clearTimeout(rt); rt = setTimeout(place, 120); };
    window.addEventListener("resize", onResize);
    $$("[data-pin]", view).forEach(p => p.addEventListener("click", () => {
      const id = Number(p.dataset.pin);
      select(State.mapSelected === id ? null : id);
    }));
    pop.addEventListener("click", e => {
      if (e.target.closest("[data-pop-close]")) select(null);
      const c = e.target.closest("[data-open-cmt]");
      if (c) openComments(byId(c.dataset.openCmt), () => { if (App.current === "list" || App.current === "map") App.rerender(true); });
    });
    /* 목록 ↔ 지도 연동: 행에 마우스를 올리면 핀 강조, 핀에 올리면 행 강조 */
    const hover = (id, on) => {
      const p = $(`[data-pin="${id}"]`, view), r = $(`.dk-split-rows .lrow[data-id="${id}"]`, view);
      if (p) p.classList.toggle("is-hover", on);
      if (r) r.classList.toggle("is-hover", on);
    };
    $$(".dk-split-rows .lrow", view).forEach(r => {
      r.addEventListener("mouseenter", () => hover(r.dataset.id, true));
      r.addEventListener("mouseleave", () => hover(r.dataset.id, false));
      r.addEventListener("focusin", () => hover(r.dataset.id, true));
      r.addEventListener("focusout", () => hover(r.dataset.id, false));
    });
    $$("[data-pin]", view).forEach(p => {
      p.addEventListener("mouseenter", () => hover(p.dataset.pin, true));
      p.addEventListener("mouseleave", () => hover(p.dataset.pin, false));
    });
  }
};

function bindSortAndReset(view, rerender) {
  $("[data-sort-open]", view).addEventListener("click", () => {
    UI.sheet({
      title: "정렬",
      body: `<div class="radio-list" role="radiogroup" aria-label="정렬">${SORTS.map(s => `<button role="radio" aria-checked="${State.sort === s.key}" data-s="${s.key}">${s.name}${icon("check")}</button>`).join("")}</div>`,
      onMount(el, close) { el.addEventListener("click", e => { const b = e.target.closest("[data-s]"); if (b) { State.sort = b.dataset.s; close(); rerender(); } }); }
    });
  });
  const ra = $("[data-reset-all]", view);
  if (ra) ra.addEventListener("click", () => { FILTERS.forEach(f => State.filters[f.key] = "전체"); State.q = ""; rerender(); });
}

/* PC 공통 푸터 */
function wideFooter() {
  return `<footer class="dk-foot"><div class="dk-container">
    <a href="#/home" class="logo" aria-label="땅앤땅 홈">${icon("sprout")}<span>땅앤땅</span></a>
    <p>(주)러닝코리아 · 땅앤땅 | 고객센터 1600-0000 (평일 09:00~18:00)</p>
    <p>본 화면은 공모전용 시제품이며, 모든 매물·리포트 데이터는 가상입니다.</p>
  </div></footer>`;
}

/* =========================================================
   3. 매물 상세
   ========================================================= */
const DetailScreen = {
  tab: "list", sub: true,
  render({ id }) {
    const l = byId(id);
    if (!l) return `${UI.appbar({ title: "매물" })}<div class="empty"><b>매물을 찾을 수 없어요</b></div>`;
    const officialPy = Math.round(l.official * 3.3058);
    const ratio = (l.price * 10000 / fmt.py(l.areaM2) / officialPy).toFixed(1);
    const hasReport = l.id === DATA.report.listingId;
    const similar = DATA.listings.filter(x => x.id !== l.id && (x.jimok === l.jimok || x.region === l.region)).slice(0, 4);
    return `
    <header class="appbar float-bar" inert>
      <button class="icon-btn" data-back aria-label="뒤로 가기">${icon("chev-l")}</button>
      <h1 class="appbar-title">${esc(l.title)}</h1>
      <button class="icon-btn" data-share aria-label="공유하기">${icon("share")}</button>
    </header>
    <div class="gallery">
      <div class="gallery-track" tabindex="0" aria-label="매물 사진 4장, 좌우로 넘겨 보세요">
        ${[0, 1, 2, 3].map(i => `<div class="gallery-slide">${UI.photo(l.photo, l.seed, i)}</div>`).join("")}
      </div>
      <div class="gallery-top">
        <button class="icon-btn on-image" data-back aria-label="뒤로 가기">${icon("chev-l")}</button>
        <span style="flex:1"></span>
        <button class="icon-btn on-image" data-share aria-label="공유하기">${icon("share")}</button>
        ${UI.fav(l.id, "on-image")}
      </div>
      <span class="gallery-count num" aria-live="polite"><b>1</b> / 4</span>
    </div>

    <section class="d-summary">
      <div class="d-badges">
        <span class="badge badge-outline num">매물번호 ${l.no}</span>
        <span class="badge ${l.status === "거래가능" ? "badge-accent" : ""}">${l.status}</span>
        ${l.hot ? `<span class="badge badge-hot">HOT</span>` : ""}
      </div>
      <h1>${esc(l.title)}</h1>
      <p class="d-addr">${icon("pin", "ic-16")}${esc(l.addr)}</p>
      <a class="d-social" href="#cmt-${l.id}" data-jump-road="cmt-${l.id}">${icon("eye", "ic-18")}<span>지금 <b class="num">${Watch.n(l)}명</b>이 보고 있어요</span><span class="d-social-cmt">${icon("chat", "ic-18")}댓글 <b class="num">${Comments.count(l.id)}</b></span></a>
      <div class="d-price">
        <b class="num">${fmt.man(l.price)}</b>
        <p class="num">평당 ${fmt.perPy(l).toFixed(1)}만원 <span aria-hidden="true">·</span> 공시지가의 ${ratio}배</p>
      </div>
      <dl class="d-facts">
        <div><dt>${icon("area", "ic-18")}면적</dt><dd class="num">${fmt.m2(l.areaM2)}<small>${fmt.pyText(l.areaM2)}</small></dd></div>
        <div><dt>${icon("tree", "ic-18")}지목</dt><dd>${l.jimok}<small>${l.landUse}</small></dd></div>
        <div><dt>${icon("layers", "ic-18")}용도지역</dt><dd>${l.zone}<small>${l.parcels.length}필지</small></dd></div>
      </dl>
      ${DetailScreen.roadStrip(l)}
    </section>

    <section class="section">
      ${hasReport ? `<a class="ai-preview card" href="#/report/${l.id}">
        ${UI.miniGauge(l.ai)}
        <div>
          <span class="section-eyebrow">AI 토지진단 리포트</span>
          <b>${TONE.label[TONE.of(l.ai)]} · 환경·안전 만점, 근저당 1건 확인 필요</b>
          <span class="text-link accent" style="min-height:0;padding:0">리포트 보기${icon("chev-r")}</span>
        </div>
      </a>` : `<a class="ai-preview card" href="#/ai" data-prefill="${esc(l.addr)}">
        ${UI.miniGauge(l.ai, "예상")}
        <div>
          <span class="section-eyebrow">AI 예상 점수 · 리포트 없음</span>
          <b>${TONE.label[TONE.of(l.ai)]} · 리포트를 만들면 4축 평가와 권리관계를 볼 수 있어요</b>
          <span class="text-link accent" style="min-height:0;padding:0">AI 리포트 만들기${icon("chev-r")}</span>
        </div>
      </a>`}
    </section>

    <section class="section" id="road-${l.id}">
      ${UI.roadCard(l.road)}
    </section>

    <section class="section">
      <h2 class="h-sec">매물 소개</h2>
      <p class="d-desc">${esc(l.desc)}</p>
    </section>

    <div class="section" id="cmt-${l.id}">${UI.comments(l)}</div>

    <section class="section">
      <details class="acc acc-plain" open>
        <summary>상세 정보 ${icon("chev-d", "chev")}</summary>
        <div class="acc-body" style="padding-top:4px">
          <dl class="kv">
            <div class="kv-row"><dt>매물번호</dt><dd class="num">${l.no}</dd></div>
            <div class="kv-row"><dt>소재지</dt><dd>${esc(l.addr)}</dd></div>
            <div class="kv-row"><dt>금액</dt><dd class="num">${fmt.man(l.price)}</dd></div>
            <div class="kv-row"><dt>지목</dt><dd>${l.jimok}</dd></div>
            <div class="kv-row"><dt>면적</dt><dd class="num">${fmt.m2(l.areaM2)} <small>${fmt.pyText(l.areaM2)}</small></dd></div>
            <div class="kv-row"><dt>용도지역</dt><dd>${l.zone}</dd></div>
            <div class="kv-row"><dt>평당단가</dt><dd class="num">${fmt.perPy(l).toFixed(1)}만원</dd></div>
            <div class="kv-row"><dt>개별공시지가</dt><dd class="num">${fmt.won(l.official)}/㎡ <small>평당 ${fmt.won(officialPy)} · 2026년 기준</small></dd></div>
            <div class="kv-row"><dt>토지이용상황</dt><dd>${l.landUse}</dd></div>
            <div class="kv-row"><dt>지형·도로</dt><dd>${l.terrain}</dd></div>
            <div class="kv-row"><dt>거래상태</dt><dd>${l.status}</dd></div>
            <div class="kv-row"><dt>등록일</dt><dd class="num">${l.updated}</dd></div>
          </dl>
        </div>
      </details>
    </section>

    <section class="section">
      <div class="section-head" style="min-height:0"><h2 class="h-sec" style="margin:0">필지 목록 <span class="h-count num">${l.parcels.length}</span></h2>
        <span class="muted num">합계 ${fmt.m2(l.parcels.reduce((s, p) => s + p.areaM2, 0))}</span></div>
      <ul class="parcels">
        ${l.parcels.map((p, i) => `<li class="parcel">
          <div class="parcel-head"><span class="parcel-idx num">${i + 1}</span><b class="num">${p.no}</b><span class="badge badge-navy">${p.jimok}</span></div>
          <dl class="parcel-grid">
            <div><dt>면적</dt><dd class="num">${fmt.m2(p.areaM2)}<small>${fmt.pyText(p.areaM2)}</small></dd></div>
            <div><dt>용도지역</dt><dd>${p.zone}</dd></div>
            <div><dt>공시지가</dt><dd class="num">${fmt.n(p.official)}원/㎡</dd></div>
            <div><dt>공시지가 합계</dt><dd class="num">${fmt.man(Math.round(p.official * p.areaM2 / 10000))}</dd></div>
          </dl>
          ${p.note ? `<p class="parcel-note">${icon("info", "ic-16")}${p.note}</p>` : ""}
        </li>`).join("")}
      </ul>
    </section>

    <section class="section">
      <h2 class="h-sec">위치</h2>
      <div class="mini-map card">${DetailScreen.miniMap()}<span class="mini-map-tag">${icon("pin", "ic-16")}${esc(l.parcels[0].no)} 지번 기준</span></div>
      <p class="muted" style="margin-top:8px">지도와 필지 경계는 시제품용 예시예요. 실제 서비스에서는 연속지적도로 표시합니다.</p>
    </section>

    <section class="section">
      <div class="agent card card-pad">
        <span class="agent-avatar" aria-hidden="true">${icon("user")}</span>
        <div><b>땅앤땅 직거래 매니저</b><p>평균 응답 2시간 · 평일 09~18시</p></div>
        <button class="icon-btn" data-toast="전화 연결: 시제품에서는 실제 연결되지 않아요" aria-label="전화 문의">${icon("phone")}</button>
      </div>
    </section>

    ${similar.length ? `<section class="section" style="padding-left:0;padding-right:0">
      <div class="section-head" style="padding:0 var(--gutter)"><h2 class="h-sec" style="margin:0">비슷한 매물</h2></div>
      <div class="hscroll">${similar.map(UI.listingCard).join("")}</div>
    </section>` : ""}

    <div class="cta-bar">
      ${UI.fav(l.id)}
      <button class="btn btn-secondary btn-lg" data-inquiry>${icon("chat", "ic-20")}문의하기</button>
      ${hasReport ? `<a class="btn btn-primary btn-lg" href="#/report/${l.id}">${icon("sparkle", "ic-20")}AI 리포트</a>`
        : `<a class="btn btn-primary btn-lg" href="#/ai" data-prefill="${esc(l.addr)}">${icon("sparkle", "ic-20")}리포트 만들기</a>`}
    </div>`;
  },
  /* PC: 사진 갤러리 → 왼쪽 정보 / 오른쪽 고정 요약·행동 */
  renderWide({ id }) {
    const l = byId(id);
    if (!l) return `<div class="dk-page"><div class="empty"><b>매물을 찾을 수 없어요</b><a class="btn btn-primary" href="#/list">매물 목록으로</a></div></div>`;
    const officialPy = Math.round(l.official * 3.3058);
    const ratio = (l.price * 10000 / fmt.py(l.areaM2) / officialPy).toFixed(1);
    const hasReport = l.id === DATA.report.listingId;
    const similar = DATA.listings.filter(x => x.id !== l.id && (x.jimok === l.jimok || x.region === l.region)).slice(0, 4);
    const on = Store.has(l.id);
    const terrain = l.terrain.split(" · "), single = l.parcels.length === 1;
    const parcelSum = l.parcels.reduce((s, p) => s + p.areaM2, 0);
    return `<div class="dk-page dk-detail">
      <div class="dk-pagebar">
        <button class="btn btn-ghost dk-back" data-back>${icon("chev-l", "ic-18")}뒤로</button>
        <nav class="dk-crumb" aria-label="현재 위치"><a href="#/list">매물</a>${icon("chev-r", "ic-16")}<span>${esc(l.sido)} ${esc(l.sigungu)}</span>${icon("chev-r", "ic-16")}<span aria-current="page" class="num">매물번호 ${l.no}</span></nav>
        <div class="dk-pagebar-actions">
          <button class="btn btn-secondary" data-share>${icon("share", "ic-18")}공유</button>
        </div>
      </div>

      <div class="dk-detail-grid">
        <!-- 읽는 순서: 제목 → 사진 → 요약·행동 카드 → 자세한 정보 (PC 는 요약 카드가 오른쪽에서 제목 윗선부터 따라옴) -->
        <section class="dk-detail-head" aria-label="매물 제목과 사진">
          <h1 class="dk-title">${esc(l.title)}</h1>
          <p class="d-addr">${icon("pin", "ic-16")}${esc(l.addr)}</p>
          <div class="dk-gallery">
            <div class="dk-gallery-main" data-main>${DetailScreen.widePhoto(l, 0)}<span class="gallery-count num" aria-live="polite"><b>1</b> / 4</span></div>
            <div class="dk-gallery-thumbs" role="group" aria-label="매물 사진 4장">
              ${[0, 1, 2, 3].map(i => `<button class="dk-thumb" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="사진 ${i + 1} 크게 보기">${UI.photo(l.photo, l.seed, i)}</button>`).join("")}
            </div>
          </div>
        </section>

        <aside class="dk-detail-aside" aria-label="매물 요약과 문의">
          <div class="dk-sticky">
            <div class="card dk-buy">
              <div class="d-badges">
                <span class="badge badge-outline num">매물번호 ${l.no}</span>
                <span class="badge ${l.status === "거래가능" ? "badge-accent" : ""}">${l.status}</span>
                ${l.hot ? `<span class="badge badge-hot">HOT</span>` : ""}
              </div>
              <p class="dk-buy-label">매매가</p>
              <b class="dk-buy-price num">${fmt.man(l.price)}</b>
              <p class="dk-buy-sub num">평당 ${fmt.perPy(l).toFixed(1)}만원 <span aria-hidden="true">·</span> 공시지가의 ${ratio}배</p>
              <dl class="dk-buy-kv">
                <div><dt>면적</dt><dd class="num">${fmt.m2(l.areaM2)} <small>${fmt.pyText(l.areaM2)}</small></dd></div>
                <div><dt>지목</dt><dd>${l.jimok}</dd></div>
                <div><dt>용도지역</dt><dd>${l.zone}</dd></div>
                <div><dt>도로</dt><dd>${roadBadge(l.road)}</dd></div>
                <div><dt>AI 점수</dt><dd>${aiChip(l.ai)}${hasReport ? "" : ` <small>예상</small>`}</dd></div>
              </dl>
              <div class="dk-buy-actions">
                ${hasReport ? `<a class="btn btn-primary btn-lg btn-block" href="#/report/${l.id}">${icon("sparkle", "ic-20")}AI 리포트 보기</a>`
                  : `<a class="btn btn-primary btn-lg btn-block" href="#/ai" data-prefill="${esc(l.addr)}">${icon("sparkle", "ic-20")}AI 리포트 만들기</a>`}
                <div class="dk-buy-row">
                  <button class="btn btn-secondary btn-lg" data-inquiry>${icon("chat", "ic-20")}문의하기</button>
                  <button class="btn btn-secondary btn-lg fav dk-fav" data-fav="${l.id}" aria-pressed="${on}" aria-label="관심 매물${on ? " 해제" : " 저장"}">${icon("heart", "ic-20")}관심</button>
                </div>
              </div>
            </div>
            <div class="agent card card-pad">
              <span class="agent-avatar" aria-hidden="true">${icon("user")}</span>
              <div><b>땅앤땅 직거래 매니저</b><p>평균 응답 2시간 · 평일 09~18시</p></div>
              <button class="icon-btn" data-toast="전화 연결: 시제품에서는 실제 연결되지 않아요" aria-label="전화 문의">${icon("phone")}</button>
            </div>
          </div>
        </aside>

        <div class="dk-detail-main">
          <!-- 요약 카드(면적·지목·용도지역)와 겹치지 않는 정보 4칸 -->
          <dl class="d-facts dk-facts dk-block">
            <div><dt>${icon("file", "ic-18")}개별공시지가</dt><dd class="num">${fmt.n(l.official)}원/㎡<small>평당 ${fmt.won(officialPy)}</small></dd></div>
            <div><dt>${icon("map", "ic-18")}지형 · 도로</dt><dd>${terrain[0]}<small>${terrain.slice(1).join(" · ")}</small></dd></div>
            <div><dt>${icon("area", "ic-18")}필지</dt><dd class="num">${l.parcels.length}필지<small>합계 ${fmt.m2(parcelSum)}</small></dd></div>
            <div><dt>${icon("calendar", "ic-18")}등록일</dt><dd class="num">${l.updated}<small>${l.status}</small></dd></div>
          </dl>

          <section class="dk-block">
            ${hasReport ? `<a class="ai-preview card" href="#/report/${l.id}">
              ${UI.miniGauge(l.ai)}
              <div>
                <span class="section-eyebrow">AI 토지진단 리포트</span>
                <b>${TONE.label[TONE.of(l.ai)]} · 환경·안전 만점, 근저당 1건 확인 필요</b>
                <span class="text-link accent" style="min-height:0;padding:0">리포트 보기${icon("chev-r")}</span>
              </div>
            </a>` : `<a class="ai-preview card" href="#/ai" data-prefill="${esc(l.addr)}">
              ${UI.miniGauge(l.ai, "예상")}
              <div>
                <span class="section-eyebrow">AI 예상 점수 · 리포트 없음</span>
                <b>${TONE.label[TONE.of(l.ai)]} · 리포트를 만들면 4축 평가와 권리관계를 볼 수 있어요</b>
                <span class="text-link accent" style="min-height:0;padding:0">AI 리포트 만들기${icon("chev-r")}</span>
              </div>
            </a>`}
          </section>

          <section class="dk-block" id="road-${l.id}">
            ${UI.roadCard(l.road, { cls: "road-wide" })}
          </section>

          <section class="dk-block">
            <h2 class="h-sec">매물 소개</h2>
            <p class="d-desc">${esc(l.desc)}</p>
          </section>

          <div class="dk-block card card-pad" id="cmt-${l.id}">${UI.comments(l)}</div>

          <section class="dk-block">
            <h2 class="h-sec">상세 정보</h2>
            <dl class="kv dk-kv card card-pad">
              <div class="kv-row"><dt>매물번호</dt><dd class="num">${l.no}</dd></div>
              <div class="kv-row"><dt>금액</dt><dd class="num">${fmt.man(l.price)}</dd></div>
              <div class="kv-row dk-kv-full"><dt>소재지</dt><dd>${esc(l.addr)}</dd></div>
              <div class="kv-row"><dt>지목</dt><dd>${l.jimok}</dd></div>
              <div class="kv-row"><dt>면적</dt><dd class="num">${fmt.m2(l.areaM2)} <small>${fmt.pyText(l.areaM2)}</small></dd></div>
              <div class="kv-row"><dt>용도지역</dt><dd>${l.zone}</dd></div>
              <div class="kv-row"><dt>평당단가</dt><dd class="num">${fmt.perPy(l).toFixed(1)}만원</dd></div>
              <div class="kv-row"><dt>개별공시지가</dt><dd class="num">${fmt.won(l.official)}/㎡ <small>평당 ${fmt.won(officialPy)} · 2026년 기준</small></dd></div>
              <div class="kv-row"><dt>토지이용상황</dt><dd>${l.landUse}</dd></div>
              <div class="kv-row"><dt>지형·도로</dt><dd>${l.terrain}</dd></div>
              <div class="kv-row"><dt>거래상태</dt><dd>${l.status}</dd></div>
            </dl>
          </section>

          <!-- 필지가 1개면 필지 카드와 위치 지도를 나란히 (빈 반쪽 없음) -->
          <div class="dk-block dk-parcel-loc${single ? " dk-2col" : ""}">
          <section class="dk-block">
            <div class="section-head" style="min-height:0"><h2 class="h-sec" style="margin:0">필지 목록 <span class="h-count num">${l.parcels.length}</span></h2>
              <span class="muted num">합계 ${fmt.m2(parcelSum)}</span></div>
            <ul class="parcels dk-parcels ${single ? "is-single" : ""}">
              ${l.parcels.map((p, i) => `<li class="parcel">
                <div class="parcel-head"><span class="parcel-idx num">${i + 1}</span><b class="num">${p.no}</b><span class="badge badge-navy">${p.jimok}</span></div>
                <dl class="parcel-grid">
                  <div><dt>면적</dt><dd class="num">${fmt.m2(p.areaM2)}<small>${fmt.pyText(p.areaM2)}</small></dd></div>
                  <div><dt>용도지역</dt><dd>${p.zone}</dd></div>
                  <div><dt>공시지가</dt><dd class="num">${fmt.n(p.official)}원/㎡</dd></div>
                  <div><dt>공시지가 합계</dt><dd class="num">${fmt.man(Math.round(p.official * p.areaM2 / 10000))}</dd></div>
                </dl>
                ${p.note ? `<p class="parcel-note">${icon("info", "ic-16")}${p.note}</p>` : ""}
              </li>`).join("")}
            </ul>
          </section>

          <section class="dk-block">
            <h2 class="h-sec">위치</h2>
            <div class="mini-map card dk-mini-map">${DetailScreen.miniMap()}<span class="mini-map-tag">${icon("pin", "ic-16")}${esc(l.parcels[0].no)} 지번 기준</span></div>
            <p class="muted" style="margin-top:8px">지도와 필지 경계는 시제품용 예시예요. 실제 서비스에서는 연속지적도로 표시합니다.</p>
          </section>
          </div>
        </div>
      </div>

      ${similar.length ? `<section class="dk-section">
        <div class="section-head"><h2>비슷한 매물</h2><a class="text-link" href="#/list">전체보기${icon("chev-r")}</a></div>
        <div class="dk-grid dk-grid-4">${similar.map(UI.listingCard).join("")}</div>
      </section>` : ""}
    </div>
    ${wideFooter()}`;
  },
  /* 요약 카드 안 도로 한 줄 → 아래 도로 접근성 카드로 이동 */
  roadStrip(l) {
    const r = l.road, t = ROAD.tone(r);
    return `<a class="road-strip tone-${t}" href="#road-${l.id}" data-jump-road="road-${l.id}">
      <span class="road-strip-ic">${icon("road", "ic-20")}</span>
      <span class="road-strip-text"><b>${r.width ? `도로 폭 약 ${r.width}m · ${esc(r.type)} · ${esc(r.paved)}` : "맹지 · 접한 도로 없음"}</b><small>${esc(r.access)}</small></span>
      <span class="badge tone-${t}">${icon(TONE.icon[t])}${ROAD.label[t]}</span>
    </a>`;
  },
  /* 가로로 긴 큰 사진: 아래(땅) 기준으로 잘라 하늘만 보이지 않게 */
  widePhoto: (l, i) => UI.photo(l.photo, l.seed, i).replace("xMidYMid slice", "xMidYMax slice"),
  miniMap() {
    return `<svg viewBox="0 0 350 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="350" height="170" fill="#EEF0EA"/>
      <path d="M0 60 C80 30 160 90 240 60 C290 40 320 50 350 40 L350 0 L0 0 Z" fill="#DCE8D0"/>
      <path d="M0 140 C90 120 170 150 350 120" stroke="#fff" stroke-width="8" fill="none"/>
      <path d="M210 170 C200 120 190 80 160 0" stroke="#fff" stroke-width="5" fill="none"/>
      <path d="M140 70 L196 58 L214 96 L188 122 L136 110 Z" fill="var(--accent-600)" fill-opacity=".16" stroke="var(--accent-600)" stroke-width="2" stroke-dasharray="5 3"/>
      <circle cx="174" cy="90" r="7" fill="var(--accent-600)" stroke="#fff" stroke-width="3"/>
    </svg>`;
  },
  mount(view, { id }) {
    const l = byId(id);
    if (!l) return;
    UI.bindComments(view);
    if (App.wide) {
      /* PC: 썸네일을 누르면 큰 사진 교체 */
      const main = $("[data-main]", view);
      $$("[data-thumb]", view).forEach(b => b.addEventListener("click", () => {
        const i = Number(b.dataset.thumb);
        main.innerHTML = DetailScreen.widePhoto(l, i) + `<span class="gallery-count num" aria-live="polite"><b>${i + 1}</b> / 4</span>`;
        $$("[data-thumb]", view).forEach(x => x.setAttribute("aria-pressed", x === b));
      }));
      $$("[data-prefill]", view).forEach(a => a.addEventListener("click", () => { State.aiPrefill = a.dataset.prefill; }));
      $$("[data-share]", view).forEach(b => b.addEventListener("click", () => UI.toast("링크를 복사했어요 (시제품)")));
      $("[data-inquiry]", view).addEventListener("click", () => openInquiry(l));
      return;
    }
    $$("[data-jump-road]", view).forEach(a => a.addEventListener("click", e => { e.preventDefault(); const s = $("#" + a.dataset.jumpRoad, view); if (s) { view.scrollTo({ top: s.offsetTop - 64, behavior: "smooth" }); s.setAttribute("tabindex", "-1"); s.focus({ preventScroll: true }); } }));
    const track = $(".gallery-track", view), cnt = $(".gallery-count b", view);
    track.addEventListener("scroll", () => { cnt.textContent = Math.round(track.scrollLeft / track.clientWidth) + 1; }, { passive: true });
    $$("[data-prefill]", view).forEach(a => a.addEventListener("click", () => { State.aiPrefill = a.dataset.prefill; }));
    $$("[data-share]", view).forEach(b => b.addEventListener("click", () => UI.toast("링크를 복사했어요 (시제품)")));
    /* 사진 영역을 지나면 흰 상단 바 표시 */
    const bar = $(".float-bar", view);
    view.addEventListener("scroll", () => { const on = view.scrollTop > 230; bar.classList.toggle("is-visible", on); bar.inert = !on; }, { passive: true });
    $("[data-inquiry]", view).addEventListener("click", () => openInquiry(l));
  }
};

function openInquiry(l) {
  UI.sheet({
    title: "매물 문의",
    body: `<p class="muted" style="margin-bottom:16px">${esc(l.title)} · <span class="num">매물번호 ${l.no}</span></p>
      <div class="stack">
        <div class="field"><label for="iq-name">이름 <span class="req-mark">필수</span></label><input id="iq-name" autocomplete="name" placeholder="홍길동" aria-describedby="iq-name-err"><p class="field-err" id="iq-name-err" hidden>이름을 입력해 주세요</p></div>
        <div class="field"><label for="iq-tel">연락처 <span class="req-mark">필수</span></label><input id="iq-tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" aria-describedby="iq-tel-err"><p class="field-err" id="iq-tel-err" hidden>휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)</p></div>
        <div class="field"><span class="label-like">문의 내용</span>
          <div class="opt-grid">${["현장 방문 희망", "가격 협의", "진입로 확인", "인허가 상담"].map((t, i) => `<button class="opt" aria-pressed="${i === 0}">${t}</button>`).join("")}</div>
        </div>
        <div class="field"><label for="iq-msg">추가 메모 (선택)</label><textarea id="iq-msg" placeholder="궁금한 점을 적어 주세요"></textarea></div>
      </div>`,
    foot: `<button class="btn btn-primary btn-lg btn-block" data-send>문의 보내기</button>`,
    onMount(el, close) {
      el.addEventListener("click", e => {
        const o = e.target.closest(".opt");
        if (o) o.setAttribute("aria-pressed", o.getAttribute("aria-pressed") !== "true");
        if (e.target.closest("[data-send]")) {
          const name = $("#iq-name", el), tel = $("#iq-tel", el);
          const okName = name.value.trim().length > 0;
          const okTel = /^01[016789]-?\d{3,4}-?\d{4}$/.test(tel.value.trim());
          [[name, okName], [tel, okTel]].forEach(([inp, ok]) => {
            inp.setAttribute("aria-invalid", !ok);
            $("#" + inp.id + "-err", el).hidden = ok;
          });
          if (!okName) return name.focus();
          if (!okTel) return tel.focus();
          Store.addInquiry(); close(); UI.toast("문의가 접수됐어요. 2시간 안에 연락드릴게요");
        }
      });
    }
  });
}

/* =========================================================
   4-a. AI 진단 (진입 화면)
   ========================================================= */
const AiScreen = {
  tab: "ai",
  render() {
    const R = DATA.report, s = Score.total(R);
    return `${UI.appbar({ title: "AI 진단", back: false, left: true })}
    <section class="section" style="padding-top:8px">
      <div class="ai-start card card-pad">
        <h2>어떤 땅을 분석할까요?</h2>
        <p>주소나 지번만 입력하면 공적문서 3종을 자동으로 조회해 4축 점수와 10개 챕터 리포트를 만들어요.</p>
        <form class="stack" data-analyze style="margin-top:16px">
          <div class="search compact" style="background:#fff;box-shadow:inset 0 0 0 1px var(--gray-300)">
            ${icon("pin", "ic-20")}<label for="ai-q" class="sr-only">주소 또는 지번</label>
            <input id="ai-q" placeholder="예) 횡성군 청일면 ○○리 산 374" value="${esc(State.aiPrefill || "")}">
          </div>
          <button class="btn btn-primary btn-lg btn-block" type="submit">${icon("sparkle", "ic-20")}AI 진단 시작</button>
        </form>
        <p class="caption">평균 2분 · 공적문서 3종(등기부등본, 토지·임야대장, 토지이용계획) 자동 조회</p>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2>내 리포트</h2></div>
      <a class="report-item card" href="#/report/${R.listingId}">
        ${UI.miniGauge(s)}
        <div>
          <span class="badge tone-${TONE.of(s)}">${icon(TONE.icon[TONE.of(s)])}${TONE.label[TONE.of(s)]}</span>
          <b>${R.short}</b>
          <p class="num">${R.jimok} · ${fmt.m2(R.areaM2)}</p><p class="num">${R.date.split(" ")[0]} 분석</p>
        </div>
        ${icon("chev-r", "ic-20")}
      </a>
    </section>

    <section class="section">
      <div class="section-head"><h2>리포트에서 알려드려요</h2></div>
      <div class="feature-grid">
        ${[["target", "종합 100점 + 4축", "입지·활용성·환경안전·시세를 하나의 100점 척도로"],
           ["trending", "시세 비교", "실거래 산점도에서 이 땅의 위치를 한눈에"],
           ["shield", "권리 신호등", "근저당·압류 등 권리관계를 초록·주황·빨강으로"],
           ["home", "활용 가능성", "농가주택·전원주택 등 지을 수 있는 것"]]
          .map(([i, t, d]) => `<div class="feature"><span>${icon(i)}</span><b>${t}</b><p>${d}</p></div>`).join("")}
      </div>
    </section>`;
  },
  /* PC: 왼쪽 분석 시작 / 오른쪽 내 리포트 + 리포트 구성 */
  renderWide() {
    const R = DATA.report, s = Score.total(R);
    return `<div class="dk-page">
      <header class="dk-head"><h1>AI 진단</h1><p>주소나 지번만 입력하면 공적문서 3종을 자동으로 조회해 4축 점수와 10개 챕터 리포트를 만들어요.</p></header>
      <div class="dk-ai-grid">
        <div class="ai-start card card-pad">
          <h2>어떤 땅을 분석할까요?</h2>
          <p>입력한 땅의 입지 · 활용성 · 환경안전 · 시세를 100점 하나의 척도로 평가하고, 권리관계를 신호등으로 보여 드려요.</p>
          <form class="stack" data-analyze style="margin-top:16px">
            <div class="search compact" style="background:#fff;box-shadow:inset 0 0 0 1px var(--gray-300)">
              ${icon("pin", "ic-20")}<label for="ai-q" class="sr-only">주소 또는 지번</label>
              <input id="ai-q" placeholder="예) 횡성군 청일면 ○○리 산 374" value="${esc(State.aiPrefill || "")}">
            </div>
            <button class="btn btn-primary btn-lg btn-block" type="submit">${icon("sparkle", "ic-20")}AI 진단 시작</button>
          </form>
          <p class="caption">평균 2분 · 공적문서 3종(등기부등본, 토지·임야대장, 토지이용계획) 자동 조회</p>
        </div>
        <div>
          <div class="section-head"><h2>내 리포트</h2></div>
          <a class="report-item card" href="#/report/${R.listingId}">
            ${UI.miniGauge(s)}
            <div>
              <span class="badge tone-${TONE.of(s)}">${icon(TONE.icon[TONE.of(s)])}${TONE.label[TONE.of(s)]}</span>
              <b>${R.short}</b>
              <p class="num">${R.jimok} · ${fmt.m2(R.areaM2)}</p><p class="num">${R.date.split(" ")[0]} 분석</p>
            </div>
            ${icon("chev-r", "ic-20")}
          </a>
        </div>
      </div>
      <section class="dk-section">
        <div class="section-head"><h2>리포트에서 알려드려요</h2></div>
        <div class="feature-grid dk-feature-grid">
          ${[["target", "종합 100점 + 4축", "입지·활용성·환경안전·시세를 하나의 100점 척도로"],
             ["trending", "시세 비교", "실거래 산점도에서 이 땅의 위치를 한눈에"],
             ["shield", "권리 신호등", "근저당·압류 등 권리관계를 초록·주황·빨강으로"],
             ["home", "활용 가능성", "농가주택·전원주택 등 지을 수 있는 것"]]
            .map(([i, t, d]) => `<div class="feature"><span>${icon(i)}</span><b>${t}</b><p>${d}</p></div>`).join("")}
        </div>
      </section>
    </div>
    ${wideFooter()}`;
  },
  mount(view) {
    $("[data-analyze]", view).addEventListener("submit", e => {
      e.preventDefault();
      const steps = ["등기부등본·토지대장 조회", "용도지역·규제 정보 확인", "인근 실거래 20건 수집", "4축 평가 · 리포트 생성"];
      const { el, close } = UI.sheet({
        title: "AI가 분석하고 있어요",
        body: `<ol class="progress-steps">${steps.map(s => `<li>${icon("check", "ic-18")}<span>${s}</span></li>`).join("")}</ol>
               <p class="muted" style="margin-top:12px">시제품에서는 샘플 리포트로 연결됩니다.</p>`
      });
      const lis = $$(".progress-steps li", el);
      lis.forEach((li, i) => setTimeout(() => { li.classList.add("is-done"); if (lis[i + 1]) lis[i + 1].classList.add("is-active"); }, 450 * (i + 1)));
      lis[0].classList.add("is-active");
      /* 분석 중에 닫거나 뒤로 가서 시트가 사라졌으면 리포트로 넘어가지 않음 */
      setTimeout(() => { if (!el.isConnected || !el.classList.contains("is-open")) return; close(); location.hash = `#/report/${DATA.report.listingId}`; }, 450 * steps.length + 500);
    });
  }
};

/* =========================================================
   5. 관심 (저장 목록 + 비교)
   ========================================================= */
const SavedScreen = {
  tab: "saved",
  /* 폴더 줄: 전체 + 폴더별(색·아이콘·개수) + 새 폴더 */
  folderBar() {
    const all = Store.get().length, cur = State.folder || "all";
    return `<div class="fd-bar">
      <div class="chip-row fd-chips" role="group" aria-label="관심 폴더">
        <button class="chip fd-chip" data-folder="all" aria-pressed="${cur === "all"}">${icon("folder", "ic-18")}전체 <span class="num">${all}</span></button>
        ${Folders.list().map(f => `<button class="chip fd-chip" data-folder="${f.id}" aria-pressed="${cur === f.id}">${Folders.dot(f, "sm")}${esc(f.name)} <span class="num">${Folders.items(f.id).length}</span></button>`).join("")}
        <button class="chip fd-chip fd-new" data-folder-new>${icon("plus", "ic-18")}새 폴더</button>
      </div>
      ${App.wide ? `<button class="btn btn-secondary fd-manage" data-folder-manage>${icon("settings", "ic-18")}폴더 관리</button>` : ""}
    </div>`;
  },
  /* 지금 보는 폴더 제목 (폴더를 골랐을 때만) */
  folderHead() {
    const cur = State.folder || "all";
    if (cur === "all") return "";
    const f = Folders.byId(cur);
    return `<div class="fd-head">${Folders.dot(f)}<div><b>${esc(f.name)}</b><span class="num">매물 ${Folders.items(cur).length}개</span></div>
      <button class="btn btn-secondary" data-folder-edit="${f.id}">${icon("edit", "ic-18")}이름·색 바꾸기</button></div>`;
  },
  /* 매물 아래 폴더 표시 + 옮기기 */
  folderTag(id) {
    const f = Folders.byId(Folders.of(id));
    return `<button class="fd-tag" data-move="${id}" aria-label="${esc(byId(id).title)} · 지금 ‘${esc(f.name)}’ 폴더 · 다른 폴더로 옮기기">${Folders.dot(f, "xs")}<span>${esc(f.name)}</span><span class="fd-tag-act">${icon("move", "ic-16")}옮기기</span></button>`;
  },
  emptyFolder: () => `<div class="empty">${icon("folder")}<b>이 폴더는 비어 있어요</b>‘전체’에서 매물 아래 ‘옮기기’를 눌러 넣어 보세요.</div>`,
  render() {
    const ids = Store.get();
    if (State.folder && State.folder !== "all" && !Folders.list().some(f => f.id === State.folder)) State.folder = "all";
    const items = Folders.items(State.folder || "all").map(byId).filter(Boolean);
    State.compare = State.compare.filter(id => ids.includes(id));
    const n = State.compare.length;
    return `${UI.appbar({ title: "관심", back: false, left: true, right: ids.length ? `<button class="btn btn-ghost appbar-act" data-folder-manage>${icon("folder", "ic-18")}폴더 관리</button>` : "" })}
    <div class="seg-wrap"><div class="seg" role="tablist"><button role="tab" aria-selected="true">관심 매물 <span class="num">${ids.length}</span></button><button role="tab" aria-selected="false" data-toast="저장한 리포트: 내 리포트 1건은 AI 진단 탭에 있어요">저장한 리포트</button></div></div>
    ${ids.length ? `${SavedScreen.folderBar()}${SavedScreen.folderHead()}
    ${items.length ? `<p class="saved-guide">${icon("compare", "ic-16")}최대 3개를 골라 나란히 비교할 수 있어요</p>
    <div class="lrows saved-list">${items.map(l => `<div class="saved-item">
        <button class="check-btn" data-cmp="${l.id}" role="checkbox" aria-checked="${State.compare.includes(l.id)}" aria-label="${esc(l.title)} 비교에 추가">${icon("check", "ic-18")}</button>
        ${UI.listingRow(l)}
        ${SavedScreen.folderTag(l.id)}
      </div>`).join("")}</div>` : SavedScreen.emptyFolder()}
    <div class="compare-bar">
      <button class="btn btn-navy btn-lg btn-block" data-compare ${n < 2 ? "disabled" : ""}>${icon("compare", "ic-20")}${n < 2 ? "2개 이상 선택하면 비교할 수 있어요" : `${n}개 매물 비교하기`}</button>
    </div>` :
    `<div class="empty">${icon("heart")}<b>아직 관심 매물이 없어요</b>매물의 하트를 눌러 저장해 보세요.<br><a class="btn btn-primary" href="#/map">매물 보러 가기</a></div>`}`;
  },
  /* PC: 폴더 줄 + 관심 매물 표 + 아래에 나란히 비교표 */
  renderWide() {
    const ids = Store.get();
    if (State.folder && State.folder !== "all" && !Folders.list().some(f => f.id === State.folder)) State.folder = "all";
    const items = Folders.items(State.folder || "all").map(byId).filter(Boolean);
    State.compare = State.compare.filter(id => ids.includes(id));
    const sel = State.compare.map(byId);
    const n = sel.length;
    const add = n === 2; /* 2개만 비교할 때: 열이 512px 로 늘어나지 않도록 세 번째 칸에 ‘매물 추가’ 안내 */
    if (!ids.length) return `<div class="dk-page"><header class="dk-head"><h1>관심 매물</h1></header>
      <div class="empty card">${icon("heart")}<b>아직 관심 매물이 없어요</b>매물의 하트를 눌러 저장해 보세요.<br><a class="btn btn-primary" href="#/list">매물 보러 가기</a></div></div>${wideFooter()}`;
    return `<div class="dk-page">
      <header class="dk-head dk-head-row">
        <div><h1>관심 매물 <span class="h-count num">${ids.length}</span></h1><p>${icon("folder", "ic-16")}폴더로 나눠 보관하고, 왼쪽 칸을 눌러 최대 3개를 고르면 아래 비교표에 나란히 보여요</p></div>
        <button class="btn btn-secondary" data-toast="저장한 리포트: 내 리포트 1건은 AI 진단 메뉴에 있어요">${icon("file", "ic-18")}저장한 리포트</button>
      </header>
      ${SavedScreen.folderBar()}${SavedScreen.folderHead()}
      ${items.length ? `<div class="card dk-table-card">
        <table class="dk-table">
          <caption class="sr-only">관심 매물 ${items.length}건</caption>
          <thead><tr>
            <th scope="col" class="c-check">비교</th><th scope="col">매물 · 폴더</th><th scope="col" class="c-num">가격</th><th scope="col" class="c-num c-wide">평당가</th>
            <th scope="col" class="c-num">면적</th><th scope="col" class="c-wide">지목 · 용도지역</th><th scope="col">AI 점수</th><th scope="col"><span class="sr-only">관심 해제</span></th>
          </tr></thead>
          <tbody>${items.map(l => `<tr class="${State.compare.includes(l.id) ? "is-picked" : ""}">
            <td class="c-check"><button class="check-btn" data-cmp="${l.id}" role="checkbox" aria-checked="${State.compare.includes(l.id)}" aria-label="${esc(l.title)} 비교에 추가">${icon("check", "ic-18")}</button></td>
            <td><a class="dk-tcell" href="#/detail/${l.id}"><span class="dk-tthumb">${UI.photo(l.photo, l.seed)}</span><span><b>${esc(l.title)}</b><small>${esc(l.sido)} ${esc(l.sigungu)} · <span class="num">매물번호 ${l.no}</span></small><span class="dk-t-tags"><span class="badge badge-navy">${l.jimok}</span><span class="badge">${l.zone}</span></span></span></a>${SavedScreen.folderTag(l.id)}</td>
            <td class="c-num num"><b>${fmt.man(l.price)}</b><small class="dk-t-sub">평당 ${fmt.perPy(l).toFixed(1)}만원</small></td>
            <td class="c-num num c-wide">${fmt.perPy(l).toFixed(1)}만원</td>
            <td class="c-num num">${fmt.pyText(l.areaM2)}<small>${fmt.m2(l.areaM2)}</small></td>
            <td class="c-wide"><span class="badge badge-navy">${l.jimok}</span> <span class="badge">${l.zone}</span></td>
            <td>${aiChip(l.ai)}</td>
            <td class="c-fav">${UI.fav(l.id)}</td>
          </tr>`).join("")}</tbody>
        </table>
      </div>` : `<div class="card">${SavedScreen.emptyFolder()}</div>`}

      <section class="dk-section">
        <div class="section-head"><div><h2>나란히 비교 <span class="h-count num">${n}</span></h2><p>‘최저·최대·최고’는 비교 중인 매물 안에서의 순위이며 좋고 나쁨을 뜻하지 않아요.</p></div></div>
        ${n < 2 ? `<div class="empty card">${icon("compare")}<b>2개 이상 고르면 비교표가 나타나요</b>위 표 왼쪽의 비교 칸을 눌러 주세요.</div>` : `<div class="card dk-table-card">
          <table class="dk-table dk-cmp">
            <caption class="sr-only">매물 ${n}개 비교</caption>
            <thead><tr><th scope="col" class="dk-cmp-label"><span class="sr-only">항목</span></th>${sel.map(l => `<th scope="col"><a class="dk-cmp-head" href="#/detail/${l.id}"><span class="dk-cmp-img">${DetailScreen.widePhoto(l, 0)}</span><b>${esc(l.title)}</b></a></th>`).join("")}${add ? `<th scope="col" class="dk-cmp-add"><span class="dk-cmp-add-box">${icon("compare")}<b>매물 추가</b><span>위 표에서 1개 더 고르면 여기에 나란히 보여요</span></span></th>` : ""}</tr></thead>
            <tbody>${compareRows(sel).map(([label, f, best, sub]) => `<tr><th scope="row" class="dk-cmp-label">${label}</th>${sel.map(l => { const b = best && best(l); return `<td class="num"><span class="dk-cmp-val">${f(l)}${b ? `<span class="badge badge-accent cmp-best">${b}</span>` : ""}</span>${sub ? `<small>${sub(l)}</small>` : ""}</td>`; }).join("")}${add ? `<td class="dk-cmp-empty"></td>` : ""}</tr>`).join("")}</tbody>
          </table>
        </div>`}
      </section>
    </div>
    ${wideFooter()}`;
  },
  mount(view) {
    $$("[data-cmp]", view).forEach(b => b.addEventListener("click", () => {
      const id = Number(b.dataset.cmp), i = State.compare.indexOf(id);
      if (i >= 0) State.compare.splice(i, 1);
      else if (State.compare.length >= 3) return UI.toast("비교는 최대 3개까지 가능해요");
      else State.compare.push(id);
      App.rerender(true);
    }));
    const cb = $("[data-compare]", view);
    if (cb) cb.addEventListener("click", () => openCompare(State.compare.map(byId)));
    view.addEventListener("click", e => {
      const f = e.target.closest("[data-folder]");
      if (f) { State.folder = f.dataset.folder; App.rerender(true); const again = $(`[data-folder="${State.folder}"]`); if (again) again.focus({ preventScroll: true }); return; }
      if (e.target.closest("[data-folder-new]")) return openFolderEditor(null, fid => { State.folder = fid; });
      const ed = e.target.closest("[data-folder-edit]");
      if (ed) return openFolderEditor(ed.dataset.folderEdit);
      if (e.target.closest("[data-folder-manage]")) return openFolderManager();
      const mv = e.target.closest("[data-move]");
      if (mv) openMoveSheet(Number(mv.dataset.move));
    });
  }
};

/* 폴더 만들기·고치기 시트: 이름 + 색 6가지 + 아이콘 8가지 (기본 폴더는 지울 수 없음) */
function openFolderEditor(fid, onSaved) {
  const isNew = !fid, f = isNew ? { name: "", color: "green", icon: "pin" } : Folders.byId(fid);
  if (isNew && !Member.is() && Folders.list().length >= 5) return Paywall.popup("무료 회원은 관심 폴더를 5개까지 만들 수 있어요");
  const draft = { ...f };
  UI.sheet({
    title: isNew ? "새 폴더 만들기" : "폴더 고치기", label: isNew ? "새 폴더 만들기" : "폴더 고치기",
    body: `<div class="fd-preview" data-fd-preview></div>
      <div class="field"><label for="fd-name">폴더 이름 <span class="req-mark">필수</span></label><input id="fd-name" maxlength="14" placeholder="예) 주말 답사 갈 곳" value="${esc(draft.name)}" aria-describedby="fd-name-err"><p class="field-err" id="fd-name-err" hidden>폴더 이름을 적어 주세요</p></div>
      <div class="field"><span class="label-like" id="fd-color-l">색</span>
        <div class="fd-swatches" role="radiogroup" aria-labelledby="fd-color-l">${FOLDER_COLORS.map(([k, c, name]) => `<button type="button" role="radio" class="fd-swatch" data-color="${k}" style="--fd:${c}" aria-checked="${draft.color === k}" aria-label="${name}">${icon("check", "ic-20")}</button>`).join("")}</div></div>
      <div class="field"><span class="label-like" id="fd-icon-l">아이콘</span>
        <div class="fd-icons" role="radiogroup" aria-labelledby="fd-icon-l">${FOLDER_ICONS.map(([k, name]) => `<button type="button" role="radio" class="fd-icon-opt" data-icon="${k}" aria-checked="${draft.icon === k}">${icon(k)}<span>${name}</span></button>`).join("")}</div></div>
      ${!isNew && fid !== "f0" ? `<div class="fd-danger"><button type="button" class="btn btn-ghost fd-del" data-fd-del>${icon("trash", "ic-18")}이 폴더 지우기</button><p class="caption">지우면 안에 있던 매물은 ‘기본 폴더’로 옮겨져요.</p></div>` : fid === "f0" ? `<p class="caption">기본 폴더는 지울 수 없어요. 이름·색·아이콘은 바꿀 수 있어요.</p>` : ""}`,
    foot: `<button class="btn btn-primary btn-lg btn-block" data-fd-save>${isNew ? "폴더 만들기" : "저장하기"}</button>`,
    onMount(el, close) {
      const prev = () => { $("[data-fd-preview]", el).innerHTML = `${Folders.dot(draft)}<b>${esc(draft.name || "새 폴더")}</b>`; };
      prev();
      $("#fd-name", el).addEventListener("input", e => { draft.name = e.target.value; e.target.removeAttribute("aria-invalid"); $("#fd-name-err", el).hidden = true; prev(); });
      el.addEventListener("click", e => {
        const c = e.target.closest("[data-color]"), ic = e.target.closest("[data-icon]");
        if (c) { draft.color = c.dataset.color; $$("[data-color]", el).forEach(x => x.setAttribute("aria-checked", x === c)); prev(); }
        if (ic) { draft.icon = ic.dataset.icon; $$("[data-icon]", el).forEach(x => x.setAttribute("aria-checked", x === ic)); prev(); }
        const del = e.target.closest("[data-fd-del]");
        if (del) {
          if (!del.classList.contains("is-confirm")) { del.classList.add("is-confirm"); del.innerHTML = `${icon("trash", "ic-18")}한 번 더 누르면 지워져요`; return; }
          Folders.remove(fid); if (State.folder === fid) State.folder = "all";
          close(false); UI.toast(`‘${f.name}’ 폴더를 지웠어요`); return;
        }
        if (e.target.closest("[data-fd-save]")) {
          const name = draft.name.trim();
          if (!name) { const i = $("#fd-name", el); i.setAttribute("aria-invalid", "true"); $("#fd-name-err", el).hidden = false; i.focus(); return; }
          let id = fid;
          if (isNew) id = Folders.add({ name, color: draft.color, icon: draft.icon });
          else Folders.update(fid, { name, color: draft.color, icon: draft.icon });
          if (onSaved) onSaved(id);
          close(false); App.rerender(true);
          UI.toast(isNew ? `‘${name}’ 폴더를 만들었어요` : "폴더를 고쳤어요");
        }
      });
    }
  });
}
/* 폴더 관리: 모든 폴더 한눈에 → 고치기 / 새 폴더 */
function openFolderManager() {
  UI.sheet({
    title: "폴더 관리", label: "폴더 관리",
    body: `<ul class="fd-manage-list">${Folders.list().map(f => `<li>${Folders.dot(f)}<div><b>${esc(f.name)}</b><span class="num">매물 ${Folders.items(f.id).length}개${f.id === "f0" ? " · 기본" : ""}</span></div><button type="button" class="btn btn-secondary" data-fm-edit="${f.id}">${icon("edit", "ic-18")}고치기</button></li>`).join("")}</ul>`,
    foot: `<button class="btn btn-primary btn-lg btn-block" data-fm-new>${icon("plus", "ic-20")}새 폴더 만들기</button>`,
    onMount(el, close) {
      el.addEventListener("click", e => {
        const ed = e.target.closest("[data-fm-edit]");
        if (ed) { close(false); setTimeout(() => openFolderEditor(ed.dataset.fmEdit), 0); }
        if (e.target.closest("[data-fm-new]")) { close(false); setTimeout(() => openFolderEditor(null, fid => { State.folder = fid; }), 0); }
      });
    }
  });
}
/* 매물을 다른 폴더로 옮기기 */
function openMoveSheet(id) {
  const l = byId(id), cur = Folders.of(id);
  UI.sheet({
    title: "어느 폴더로 옮길까요?", label: "폴더 옮기기",
    body: `<p class="muted" style="margin-bottom:8px">${esc(l.title)}</p>
      <div class="radio-list fd-move-list" role="radiogroup" aria-label="폴더">${Folders.list().map(f => `<button role="radio" aria-checked="${f.id === cur}" data-to="${f.id}">${Folders.dot(f, "sm")}<span class="fd-move-name">${esc(f.name)} <small class="num">${Folders.items(f.id).length}개</small></span>${icon("check")}</button>`).join("")}</div>
      <button type="button" class="btn btn-secondary btn-block" style="margin-top:16px" data-move-new>${icon("plus", "ic-18")}새 폴더 만들어서 옮기기</button>`,
    onMount(el, close) {
      el.addEventListener("click", e => {
        const b = e.target.closest("[data-to]");
        if (b) { Folders.move(id, b.dataset.to); close(false); App.rerender(true); UI.toast(`‘${Folders.byId(b.dataset.to).name}’ 폴더로 옮겼어요`); }
        if (e.target.closest("[data-move-new]")) { close(false); setTimeout(() => openFolderEditor(null, fid => Folders.move(id, fid)), 0); }
      });
    }
  });
}

/* 비교 항목: [라벨, 값, 순위 배지, 작은 보조 값] — 모바일 비교 시트와 PC 비교표가 같이 씀 */
function compareRows(items) {
  const min = (f) => Math.min(...items.map(f)), max = (f) => Math.max(...items.map(f));
  return [
    ["가격", l => fmt.man(l.price), l => l.price === min(x => x.price) ? "최저" : ""],
    ["평당가", l => `${fmt.perPy(l).toFixed(1)}만원`, l => fmt.perPy(l) === min(fmt.perPy) ? "최저" : ""],
    ["면적", l => fmt.pyText(l.areaM2), l => l.areaM2 === max(x => x.areaM2) ? "최대" : "", l => fmt.m2(l.areaM2)],
    ["지목", l => l.jimok], ["용도지역", l => l.zone],
    ["AI 점수", l => `<span class="ai-chip tone-${TONE.of(l.ai)}">${icon(TONE.icon[TONE.of(l.ai)])}${l.ai}점 ${TONE.label[TONE.of(l.ai)]}</span>`, l => l.ai === max(x => x.ai) ? "최고" : ""],
    ["도로", l => roadBadge(l.road), null, l => l.road.width ? `${l.road.type} · 큰 도로 ${UI.km(l.road.main.km)}` : `포장 도로까지 ${UI.km(l.road.entry.km)}`],
    ["공시지가", l => `${fmt.n(l.official)}원/㎡`],
    ["지형·도로접면", l => l.terrain],
    ["지역", l => `${l.sido.replace("특별자치도", "").replace("도", "")} ${l.sigungu}`]
  ];
}
function openCompare(items) {
  const rows = compareRows(items);
  const cols = `grid-template-columns: repeat(${items.length}, minmax(0,1fr))`;
  UI.sheet({
    title: `매물 비교 <span class="num muted">${items.length}</span>`, label: "매물 비교", cls: "sheet-tall",
    body: `<div class="cmp">
      <div class="cmp-head" style="${cols}">${items.map(l => `<a href="#/detail/${l.id}" data-close class="cmp-card"><div class="cmp-img">${UI.photo(l.photo, l.seed)}</div><b>${esc(l.title)}</b></a>`).join("")}</div>
      ${rows.map(([label, f, best, sub]) => `<div class="cmp-row"><div class="cmp-label">${label}</div>
        <div class="cmp-vals" style="${cols}">${items.map(l => { const b = best && best(l); return `<div class="num">${f(l)}${sub ? `<small>${sub(l)}</small>` : ""}${b ? `<span class="badge badge-accent cmp-best">${b}</span>` : ""}</div>`; }).join("")}</div></div>`).join("")}
      <p class="caption" style="margin-top:12px">‘최저·최대·최고’는 비교 중인 매물 안에서의 순위이며 좋고 나쁨을 뜻하지 않아요.</p>
    </div>`
  });
}

