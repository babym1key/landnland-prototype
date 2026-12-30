/* =========================================================
   부동산·토지 뉴스 (v1.3)
   - 서버가 없는 정적 사이트 → 브라우저에서 바로 불러옴
     Google 뉴스 RSS(검색어: 토지·땅 부동산) → rss2json.com (키 없이 CORS 허용되는 무료 변환기)
   - 7초 안에 못 불러오거나 3건 미만이면 ‘예시’ 뉴스로 대체 (가상 매체 · 실제 기사 검색 링크)
   - 카테고리(정책·규제 / 시세 / 개발호재)는 제목 낱말로 자동 분류
   ========================================================= */
const News = {
  CATS: {
    policy: { name: "정책·규제", icon: "shield", cls: "badge-navy" },
    price: { name: "시세", icon: "trending", cls: "badge-accent" },
    dev: { name: "개발호재", icon: "target", cls: "badge-outline" }
  },
  QUERIES: [
    { q: "토지 OR 땅 부동산", hint: "price" },
    { q: "땅값 OR 지가 OR 토지 시세 OR 토지 경매", hint: "price" },
    { q: "토지거래허가 OR 농지 규제 OR 산지전용", hint: "policy" },
    { q: "토지 개발 호재 OR 산업단지 OR 고속도로 IC 땅값", hint: "dev" }
  ],
  WORDS: {
    policy: ["규제", "허가", "정책", "법", "세금", "세제", "양도세", "취득세", "종부세", "국토부", "국토교통부", "대출", "해제", "지정", "개정", "시행", "단속", "정부", "공정", "제도", "조례", "기준"],
    price: ["시세", "가격", "땅값", "지가", "상승", "하락", "거래량", "경매", "낙찰", "공시지가", "실거래", "보합", "매매", "급등", "급락", "연체", "시장", "미분양", "거래"],
    dev: ["개발", "호재", "신도시", "철도", "역세권", "고속도로", "IC", "산업단지", "산단", "착공", "개통", "조성", "재개발", "재건축", "유치", "사업", "계획", "도로", "공항", "GTX"]
  },
  state: "idle",      /* idle · loading · live · sample */
  items: [],
  updated: null,
  cacheKey: "ll_news_v1",
  _p: null,

  classify(title, hint) {
    const score = k => News.WORDS[k].reduce((s, w) => s + (title.includes(w) ? 1 : 0), 0);
    const best = Object.keys(News.WORDS).map(k => [k, score(k)]).sort((a, b) => b[1] - a[1]);
    const top = best[0][1];
    if (!top) return hint || "price";
    if (top > best[1][1]) return best[0][0];
    return hint && score(hint) === top ? hint : best[0][0]; /* 동점이면 검색어 분류 우선 */
  },
  rssUrl: q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko`,
  searchUrl: q => `https://search.naver.com/search.naver?where=news&query=${encodeURIComponent(q)}`,

  async fetchOne({ q, hint }) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 7000);
    try {
      const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(News.rssUrl(q))}`, { signal: ctl.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const d = await res.json();
      if (d.status !== "ok" || !Array.isArray(d.items)) throw new Error("bad feed");
      return d.items.map(it => {
        const raw = String(it.title || "").trim();
        const cut = raw.lastIndexOf(" - ");
        const title = cut > 0 ? raw.slice(0, cut) : raw;
        const source = (cut > 0 ? raw.slice(cut + 3) : it.author) || "언론사";
        /* rss2json 의 pubDate 는 UTC "YYYY-MM-DD HH:MM:SS" */
        const date = it.pubDate ? new Date(String(it.pubDate).replace(" ", "T") + "Z") : null;
        return { title, source, link: it.link, date: date && !isNaN(date) ? date.toISOString() : null, cat: News.classify(title, hint) };
      }).filter(x => x.title && /^https:\/\//.test(x.link || ""));
    } finally { clearTimeout(timer); }
  },

  samples() {
    return DATA.newsSamples.map(s => ({ ...s, link: News.searchUrl(s.q), sample: true }));
  },

  /* 한 번만 불러오고 20분 동안 세션에 저장 (홈 위젯 · 뉴스 화면 공용) */
  load(force = false) {
    if (!force) {
      if (this._p) return this._p;
      try {
        const c = JSON.parse(sessionStorage.getItem(this.cacheKey));
        if (c && Date.now() - c.at < 20 * 60 * 1000 && c.items.length) {
          Object.assign(this, { items: c.items, updated: new Date(c.at), state: "live" });
          return (this._p = Promise.resolve(this));
        }
      } catch (e) { /* 저장소를 못 쓰면 매번 새로 불러옴 */ }
    }
    this.state = "loading";
    this._p = Promise.allSettled(this.QUERIES.map(q => this.fetchOne(q))).then(rs => {
      const seen = new Set(), all = [];
      rs.forEach(r => { if (r.status === "fulfilled") r.value.forEach(it => { const k = it.title.replace(/\s+/g, ""); if (!seen.has(k)) { seen.add(k); all.push(it); } }); });
      all.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      if (all.length >= 3) {
        this.items = all.slice(0, 30); this.state = "live"; this.updated = new Date();
        try { sessionStorage.setItem(this.cacheKey, JSON.stringify({ at: Date.now(), items: this.items })); } catch (e) {}
      } else {
        this.items = this.samples(); this.state = "sample"; this.updated = new Date();
      }
      document.dispatchEvent(new CustomEvent("news:change"));
      return this;
    });
    return this._p;
  },

  date(iso) {
    if (!iso) return { abs: "", rel: "" };
    const d = new Date(iso), p = n => String(n).padStart(2, "0");
    const abs = `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
    const h = (Date.now() - d.getTime()) / 36e5;
    const rel = h < 1 ? "1시간 이내" : h < 24 ? `${Math.floor(h)}시간 전` : h < 24 * 7 ? `${Math.floor(h / 24)}일 전` : "";
    return { abs, rel };
  },
  time: d => d ? `${d.getHours() < 12 ? "오전" : "오후"} ${((d.getHours() + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, "0")}` : "",

  item(it) {
    const c = News.CATS[it.cat] || News.CATS.price, d = News.date(it.date);
    return `<li class="news-item"><a href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">
      <span class="news-tags"><span class="badge ${c.cls}">${icon(c.icon)}${c.name}</span>${it.sample ? `<span class="badge tone-fair">예시</span>` : ""}</span>
      <b class="news-title">${esc(it.title)}</b>
      <span class="news-src"><span>${esc(it.source)}</span><span aria-hidden="true">·</span><time datetime="${esc(it.date || "")}">${d.abs}</time>${d.rel ? `<span class="news-rel">${d.rel}</span>` : ""}</span>
      <span class="sr-only">(새 창에서 열림)</span>${icon("external", "ic-18 news-ext")}
    </a></li>`;
  },
  status() {
    if (News.state === "loading" || News.state === "idle") return `<p class="news-status" role="status">${icon("refresh", "ic-18")}최신 뉴스를 불러오고 있어요…</p>`;
    if (News.state === "live") return `<p class="news-status is-live" role="status">${icon("check", "ic-18")}<span><b>실시간</b> Google 뉴스 검색 결과 · ${News.time(News.updated)} 기준 <span class="news-status-sub">기사 내용은 각 언론사 책임이에요. 제목을 누르면 원문이 새 창으로 열려요.</span></span></p>`;
    return `<div class="news-status is-sample" role="status">${icon("alert", "ic-18")}<span><b>예시 뉴스예요</b> — 지금은 실시간 뉴스를 불러오지 못했어요. 제목을 누르면 같은 주제의 실제 기사를 네이버 뉴스에서 찾아볼 수 있어요.
      <a class="text-link accent" href="${News.searchUrl("토지 부동산")}" target="_blank" rel="noopener noreferrer">네이버 뉴스에서 ‘토지 부동산’ 검색${icon("external", "ic-16")}</a></span></div>`;
  },
  skeleton: n => Array.from({ length: n }, () => `<li class="news-item is-skel" aria-hidden="true"><span></span><span></span><span></span></li>`).join(""),

  /* 홈 위젯 (모바일 · PC 공용): 최신 3~4건 */
  widget(n = 3) {
    const ready = News.state === "live" || News.state === "sample";
    return `<div class="news-widget" data-news-widget data-n="${n}">
      ${ready ? (News.state === "sample" ? `<p class="news-mini-note">${icon("alert", "ic-16")}예시 뉴스 (실시간 연결 실패)</p>` : "") : ""}
      <ul class="news-list">${ready ? News.items.slice(0, n).map(News.item).join("") : News.skeleton(n)}</ul>
    </div>`;
  },
  mountWidget(view) {
    const w = $("[data-news-widget]", view);
    if (!w) return;
    News.load().then(() => { if (w.isConnected) w.outerHTML = News.widget(Number(w.dataset.n)); });
  }
};

/* =========================================================
   뉴스 화면 (#/news) — 카테고리 필터 + 목록
   ========================================================= */
const NewsScreen = {
  tab: "news", mobileTab: "home",
  cat: "all",
  body() {
    const ready = News.state === "live" || News.state === "sample";
    const list = ready ? News.items.filter(it => NewsScreen.cat === "all" || it.cat === NewsScreen.cat) : [];
    const cnt = k => News.items.filter(it => k === "all" || it.cat === k).length;
    return `<div data-news-body>
      ${News.status()}
      <div class="chip-row news-chips" role="group" aria-label="뉴스 분류">
        ${[["all", "전체"], ...Object.entries(News.CATS).map(([k, c]) => [k, c.name])].map(([k, name]) =>
          `<button class="chip ${NewsScreen.cat === k ? "is-active" : ""}" data-news-cat="${k}" aria-pressed="${NewsScreen.cat === k}">${name}${ready ? ` <span class="num">${cnt(k)}</span>` : ""}</button>`).join("")}
      </div>
      <ul class="news-list news-list-full">${ready ? (list.length ? list.map(News.item).join("") : `<li class="empty">${icon("news")}<b>이 분류의 뉴스가 없어요</b>다른 분류를 눌러 보세요.</li>`) : News.skeleton(5)}</ul>
      <div class="news-foot">
        <button class="btn btn-secondary" data-news-refresh>${icon("refresh", "ic-18")}다시 불러오기</button>
        <p class="caption">분류는 기사 제목의 낱말로 자동으로 나눠요. 투자 판단 전에 원문과 공식 자료를 꼭 확인하세요.</p>
      </div>
    </div>`;
  },
  render() {
    return `${UI.appbar({ title: "부동산·토지 뉴스", back: true })}
      <section class="section news-page" style="padding-top:8px">
        <p class="news-lead">땅 사기 전에 알아 두면 좋은 정책·시세·개발 소식을 모았어요.</p>
        ${NewsScreen.body()}
      </section>`;
  },
  renderWide() {
    return `<div class="dk-page dk-narrow news-page">
      <header class="dk-head"><h1>${icon("news", "ic-20")}부동산·토지 뉴스</h1><p>땅 사기 전에 알아 두면 좋은 정책·시세·개발 소식을 모았어요.</p></header>
      ${NewsScreen.body()}
    </div>${wideFooter()}`;
  },
  mount(view) {
    const redraw = () => { const b = $("[data-news-body]", view); if (b && b.isConnected) { b.outerHTML = NewsScreen.body(); bind(); } };
    const bind = () => {
      $$("[data-news-cat]", view).forEach(b => b.addEventListener("click", () => { NewsScreen.cat = b.dataset.newsCat; redraw(); const c = $(`[data-news-cat="${NewsScreen.cat}"]`, view); if (c) c.focus(); }));
      const r = $("[data-news-refresh]", view);
      if (r) r.addEventListener("click", () => { try { sessionStorage.removeItem(News.cacheKey); } catch (e) {} News._p = null; News.load(true).then(redraw); redraw(); });
    };
    bind();
    News.load().then(redraw);
  }
};
