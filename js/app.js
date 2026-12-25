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
    const device = $(".device"), old = $("#view");
    const prevScroll = old.scrollTop;
    /* 화면마다 새 스크롤 컨테이너로 교체 → 이전 화면이 단 리스너가 쌓이지 않음 */
    const view = old.cloneNode(false);
    old.replaceWith(view);
    this.current = name;
    view.className = "view" + (screen.sub ? " is-sub" : "") + (screen.locked ? " is-locked" : "");
    view.style.scrollBehavior = "auto";
    view.innerHTML = screen.render(params);
    view.scrollTop = keepScroll ? prevScroll : 0;
    view.style.scrollBehavior = "";
    device.classList.toggle("no-tabbar", !!screen.sub);
    $$(".tabbar a").forEach(a => { if (a.dataset.tab === screen.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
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
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (this.current === "map") this.render(true); }, 150); });
    const device = $(".device");
    UI.bindFav(device);
    device.addEventListener("click", e => {
      const back = e.target.closest("[data-back]");
      if (back) { e.preventDefault(); if (this.history > 0) history.back(); else location.hash = "#/list"; return; }
      const t = e.target.closest("[data-toast]");
      if (t) { e.preventDefault(); UI.toast(t.dataset.toast); }
    });
    this.render();
  }
};
document.addEventListener("DOMContentLoaded", () => App.init());
