/* =========================================================
   라우터 (hash 기반 → GitHub Pages / file:// 모두 동작)
   ========================================================= */
const App = {
  routes: [
    [/^#\/?(home)?$/, HomeScreen, "home"],
    [/^#\/list$/, ListScreen, "list"],
    [/^#\/map$/, MapScreen, "map"],
    [/^#\/detail\/(\d+)$/, DetailScreen, "detail", m => ({ id: m[1] })],
    [/^#\/ai$/, AiScreen, "ai"],
    [/^#\/report\/(\d+)$/, ReportScreen, "report", m => ({ id: m[1] })],
    [/^#\/saved$/, SavedScreen, "saved"],
    [/^#\/me$/, MeScreen, "me"],
    [/^#\/news$/, NewsScreen, "news"],
    [/^#\/settings$/, SettingsScreen, "settings"],
    [/^#\/payment$/, PaymentScreen, "payment"],
    [/^#\/signup$/, SignupScreen, "signup"]
  ],
  current: null,
  history: 0,

  /* ---------- 화면 모드: 폭 768px 이상이면 PC(넓은) 레이아웃, ?view=mobile 이면 폰 프레임 고정 ---------- */
  wide: false,
  forceMobile: /[?&]view=mobile(&|$)/.test(location.search),
  mq: window.matchMedia ? window.matchMedia("(min-width: 768px)") : { matches: false, addEventListener() {} },
  applyMode() {
    const w = this.mq.matches && !this.forceMobile;
    const changed = w !== this.wide;
    this.wide = w;
    const html = document.documentElement;
    html.classList.toggle("wide", w);
    html.classList.toggle("force-mobile", this.forceMobile && this.mq.matches);
    html.classList.toggle("view-mobile", this.forceMobile); /* 폭과 상관없이 폰 프레임 요청 (501–767px 터치 기기용) */
    return changed;
  },
  /* 보기 전환 버튼: URL 의 ?view=mobile 을 넣고 빼서 새로고침해도 유지 */
  setView(mode) {
    this.forceMobile = mode === "mobile";
    try {
      const u = new URL(location.href);
      if (this.forceMobile) u.searchParams.set("view", "mobile"); else u.searchParams.delete("view");
      history.replaceState(history.state, "", u.href);
    } catch (e) { /* file:// 등에서 막히면 URL 은 그대로 두고 화면만 전환 */ }
    UI.closeSheets();
    this.applyMode();
    this.render();
    /* 누른 버튼이 사라지므로 키보드 위치를 반대쪽 전환 버튼으로 옮김 (768px 미만이면 본문으로) */
    const to = this.wide ? $(".topnav-mobile") : $(".view-switch");
    if (to && to.getClientRects().length) to.focus(); else $("#view").focus({ preventScroll: true });
  },

  resolve() {
    const h = location.hash || "#/home";
    for (const [re, screen, name, params] of this.routes) {
      const m = h.match(re);
      if (m) return { screen, name, params: params ? params(m) : {} };
    }
    return { screen: HomeScreen, name: "home", params: {} };
  },

  render(keepScroll = false) {
    const { screen, name, params } = this.resolve();
    const wide = this.wide && !!screen.renderWide;
    const device = $(".device"), old = $("#view");
    const prevScroll = old.scrollTop;
    /* 화면마다 새 스크롤 컨테이너로 교체 → 이전 화면이 단 리스너가 쌓이지 않음 */
    const view = old.cloneNode(false);
    old.replaceWith(view);
    this.current = name;
    view.className = "view" + (wide ? (screen.wideLocked ? " is-locked" : "") : (screen.sub ? " is-sub" : "") + (screen.locked ? " is-locked" : ""));
    view.style.scrollBehavior = "auto";
    view.innerHTML = wide ? screen.renderWide(params) : screen.render(params);
    document.documentElement.dataset.route = name;
    view.scrollTop = keepScroll ? prevScroll : 0;
    view.style.scrollBehavior = "";
    device.classList.toggle("no-tabbar", !!screen.sub);
    /* 하단 탭바에 없는 화면(뉴스)은 mobileTab 으로 가장 가까운 탭을 표시 */
    $$(".tabbar a, .topnav [data-tab]").forEach(a => {
      const tab = a.closest(".tabbar") ? (screen.mobileTab || screen.tab) : screen.tab;
      if (a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    /* 폰 프레임 보기 왼쪽 ‘화면 바로가기’: 지금 화면 표시 (상세·리포트는 번호와 상관없이 같은 항목) */
    $$(".stage-info nav a").forEach(a => {
      const href = a.getAttribute("href"), base = href.replace(/\/\d+$/, "");
      const on = href === location.hash || (base !== href && (location.hash || "").replace(/\/\d+$/, "") === base) || (name === "home" && href === "#/home");
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (screen.mount) screen.mount(view, params);
    /* 하단 고정 CTA는 스크롤 컨테이너 밖(device)으로 옮겨 항상 고정 */
    $$(".device > .cta-bar").forEach(e => e.remove());
    const cta = $(".cta-bar", view);
    if (cta) device.appendChild(cta);
    Charts.bind(view);
    const appbar = $(".appbar", view);
    if (appbar) {
      view.addEventListener("scroll", () => appbar.classList.toggle("is-scrolled", view.scrollTop > 4), { passive: true });
      /* 글씨가 커져 앱바가 두 줄이 되면, 그 아래 고정되는 섹션 칩(리포트)의 위치도 실제 높이에 맞춤 */
      const sync = () => view.style.setProperty("--appbar-real", appbar.offsetHeight + "px");
      sync();
      if (window.ResizeObserver) new ResizeObserver(sync).observe(appbar);
    }
    $$('[data-textsize=""]').forEach(b => b.setAttribute("aria-pressed", TextSize.get() === "lg"));
    document.title = ({ home: "홈", list: "매물", map: "매물 지도", detail: "매물 상세", ai: "AI 진단", report: "AI 리포트", saved: "관심", me: "내 정보", news: "부동산·토지 뉴스", settings: "설정", payment: "결제 정보 관리", signup: "회원가입" }[name] || "") + " · 땅앤땅";
  },
  rerender(keep = false) { this.render(keep); },

  init() {
    /* 브라우저 뒤로·앞으로·주소창 해시 변경: 열린 모달(문의·필터·상담)을 먼저 닫고 새 화면을 그림 */
    window.addEventListener("hashchange", () => { this.history++; UI.closeSheets(); this.render(); });
    /* 본문 바로가기: 해시를 바꾸지 않고(라우터가 홈으로 보내지 않도록) 본문에 포커스 */
    const skip = $(".skip-link");
    if (skip) skip.addEventListener("click", e => { e.preventDefault(); const v = $("#view"); v.focus({ preventScroll: true }); });
    /* 전역 리스너는 여기서 한 번만 등록 */
    document.addEventListener("saved:change", () => { if (this.current === "saved" || this.current === "me") this.render(true); });
    /* v1.4: 멤버십(시연 전환 포함)이 바뀌면 지금 화면을 다시 그림 (리포트 잠금·내 정보 배지) · 카드가 바뀌면 내 정보·결제 화면 */
    document.addEventListener("member:change", () => { UI.closeSheets(); this.render(true); });
    document.addEventListener("cards:change", () => { if (this.current === "payment" || this.current === "me") this.render(true); });
    /* 회원가입 링크를 누르면 처음 단계부터 */
    document.addEventListener("click", e => { if (e.target.closest('a[href="#/signup"]')) Signup.reset(); });
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (this.current === "map" && !this.wide) this.render(true); }, 150); });
    /* 폭이 768px 경계를 넘으면 모바일 ↔ PC 레이아웃 전환 */
    this.mq.addEventListener("change", () => { if (this.applyMode()) { UI.closeSheets(); this.render(); } });
    $$("[data-view]").forEach(b => b.addEventListener("click", () => this.setView(b.dataset.view)));
    /* PC 상단 검색: 필터를 초기화한 뒤 검색어로 매물 목록 */
    const ts = $("[data-top-search]");
    if (ts) ts.addEventListener("submit", e => {
      e.preventDefault(); resetFilters(); State.q = $("input", ts).value.trim(); $("input", ts).value = "";
      if (location.hash === "#/list") this.render(); else location.hash = "#/list";
    });
    /* 글씨 크게 (상단 버튼 · 내 정보): 어디서 바꿔도 같은 설정, 바꾼 뒤 지금 화면을 다시 그림 */
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-textsize]");
      if (!b) return;
      const next = b.dataset.textsize === "md" || b.dataset.textsize === "lg" ? b.dataset.textsize : (TextSize.get() === "lg" ? "md" : "lg");
      TextSize.set(next);
      const id = b.id;
      this.render(true);
      const again = id && document.getElementById(id);
      if (again && again.isConnected) again.focus({ preventScroll: true });
      UI.toast(next === "lg" ? "글씨를 크게 했어요" : "글씨를 보통 크기로 했어요");
    });
    const device = $(".device");
    UI.bindFav(device);
    device.addEventListener("click", e => {
      const back = e.target.closest("[data-back]");
      if (back) { e.preventDefault(); if (this.history > 0) history.back(); else location.hash = "#/list"; return; }
      const t = e.target.closest("[data-toast]");
      if (t) { e.preventDefault(); UI.toast(t.dataset.toast); }
    });
    /* PC 상단 내비 실제 높이 → 본문 시작 위치 (글씨가 커져 내비가 두 줄이 돼도 본문을 가리지 않게) */
    const tn = $(".topnav");
    const syncNav = () => document.documentElement.style.setProperty("--topnav-real", (tn && tn.offsetHeight ? tn.offsetHeight : 64) + "px");
    if (tn && window.ResizeObserver) new ResizeObserver(syncNav).observe(tn);
    this.applyMode();
    this.render();
    syncNav();
  }
};
document.addEventListener("DOMContentLoaded", () => App.init());
