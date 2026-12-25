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
    [/^#\/me$/, MeScreen, "me"]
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
    $("#overlay-root").innerHTML = "";
    this.applyMode();
    this.render();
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
    $$(".tabbar a, .topnav [data-tab]").forEach(a => { if (a.dataset.tab === screen.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (screen.mount) screen.mount(view, params);
    /* 하단 고정 CTA는 스크롤 컨테이너 밖(device)으로 옮겨 항상 고정 */
    $$(".device > .cta-bar").forEach(e => e.remove());
    const cta = $(".cta-bar", view);
    if (cta) device.appendChild(cta);
    Charts.bind(view);
    const appbar = $(".appbar", view);
    if (appbar) view.addEventListener("scroll", () => appbar.classList.toggle("is-scrolled", view.scrollTop > 4), { passive: true });
    document.title = ({ home: "홈", list: "매물", map: "매물 지도", detail: "매물 상세", ai: "AI 진단", report: "AI 리포트", saved: "관심", me: "내 정보" }[name] || "") + " · 땅앤땅";
  },
  rerender(keep = false) { this.render(keep); },

  init() {
    window.addEventListener("hashchange", () => { this.history++; this.render(); });
    /* 전역 리스너는 여기서 한 번만 등록 */
    document.addEventListener("saved:change", () => { if (this.current === "saved" || this.current === "me") this.render(true); });
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (this.current === "map" && !this.wide) this.render(true); }, 150); });
    /* 폭이 768px 경계를 넘으면 모바일 ↔ PC 레이아웃 전환 */
    this.mq.addEventListener("change", () => { if (this.applyMode()) { $("#overlay-root").innerHTML = ""; this.render(); } });
    $$("[data-view]").forEach(b => b.addEventListener("click", () => this.setView(b.dataset.view)));
    /* PC 상단 검색: 필터를 초기화한 뒤 검색어로 매물 목록 */
    const ts = $("[data-top-search]");
    if (ts) ts.addEventListener("submit", e => {
      e.preventDefault(); resetFilters(); State.q = $("input", ts).value.trim(); $("input", ts).value = "";
      if (location.hash === "#/list") this.render(); else location.hash = "#/list";
    });
    const device = $(".device");
    UI.bindFav(device);
    device.addEventListener("click", e => {
      const back = e.target.closest("[data-back]");
      if (back) { e.preventDefault(); if (this.history > 0) history.back(); else location.hash = "#/list"; return; }
      const t = e.target.closest("[data-toast]");
      if (t) { e.preventDefault(); UI.toast(t.dataset.toast); }
    });
    this.applyMode();
    this.render();
  }
};
document.addEventListener("DOMContentLoaded", () => App.init());
