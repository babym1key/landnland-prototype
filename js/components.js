/* =========================================================
   재사용 UI 컴포넌트 (HTML 문자열 생성 + 공통 동작)
   ========================================================= */
const UI = {};

/* ---------- 매물 사진 대용 일러스트 (SVG, 이미지 파일 없음) ---------- */
UI.ridge = function (r, base, amp, step) {
  const pts = [];
  for (let x = -step; x <= 400 + step; x += step) pts.push([x, base - r() * amp]);
  let d = `M${pts[0][0]} 300 L${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i];
    d += ` Q${px} ${py} ${(px + x) / 2} ${(py + y) / 2}`;
  }
  return d + ` L${pts[pts.length - 1][0]} 300 Z`;
};
UI.photo = function (kind, seed = 1, idx = 0) {
  const r = rng(seed * 7 + idx * 13 + 1);
  const skies = [["#B9D4EF", "#EAF2FA"], ["#F2D3B0", "#FAEEE1"], ["#C6D3E0", "#EEF2F6"], ["#A6C8EA", "#E4EEF8"]];
  const [s1, s2] = skies[(seed + idx) % 4];
  const id = `g${seed}_${idx}_${kind}`;
  let fg = "";
  if (kind === "forest") {
    fg += `<path d="${UI.ridge(r, 215, 40, 90)}" fill="#557F55"/>`;
    for (let i = 0; i < 26; i++) {
      const x = r() * 420 - 10, y = 210 + r() * 90, h = 26 + r() * 34, w = h * .42;
      const c = ["#2F5D3A", "#3A6B44", "#46784C", "#2A5233"][i % 4];
      fg += `<path d="M${x} ${y - h} L${x + w} ${y} L${x - w} ${y} Z" fill="${c}"/>`;
    }
  } else if (kind === "field") {
    fg += `<path d="M0 205 L400 195 L400 300 L0 300 Z" fill="#CDBB86"/>`;
    for (let i = 0; i < 14; i++) {
      const xb = -260 + i * 66;
      fg += `<path d="M${200 + (xb - 200) * .12} 200 L${xb} 300" stroke="#7FA05A" stroke-width="${3 + i % 3}" opacity=".85"/>`;
    }
  } else if (kind === "paddy") {
    fg += `<path d="M0 210 L400 205 L400 300 L0 300 Z" fill="#86B866"/>`;
    for (let i = 0; i < 3; i++) {
      const y = 218 + i * 26;
      fg += `<path d="M${-10 + i * 6} ${y} L${410 - i * 6} ${y - 3} L${410} ${y + 18} L-10 ${y + 20} Z" fill="#BCD8E6" opacity="${.75 - i * .15}"/>`;
    }
  } else { /* lot: 대지 */
    fg += `<path d="M0 212 L400 206 L400 300 L0 300 Z" fill="#D9C8A4"/>`;
    fg += `<path d="M0 212 L400 206 L400 222 L0 228 Z" fill="#9DB873"/>`;
    for (let i = 0; i < 9; i++) fg += `<rect x="${20 + i * 46}" y="${238 - i * .6}" width="4" height="26" rx="1" fill="#8A7458"/>`;
    fg += `<path d="M20 244 L392 239" stroke="#8A7458" stroke-width="2"/>`;
    fg += `<g transform="translate(300 170)"><rect x="0" y="22" width="56" height="34" fill="#E9E4DA"/><path d="M-6 24 L28 0 L62 24 Z" fill="#7A8796"/><rect x="22" y="36" width="12" height="20" fill="#8A7458"/></g>`;
  }
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="매물 사진(일러스트)">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
    <rect width="400" height="300" fill="url(#${id})"/>
    <path d="${UI.ridge(r, 150, 50, 110)}" fill="#A8BCB0" opacity=".8"/>
    <path d="${UI.ridge(r, 185, 45, 80)}" fill="#7F9D82"/>
    ${fg}
  </svg>`;
};

/* ---------- 관심 버튼 ---------- */
UI.fav = function (id, cls = "") {
  const on = Store.has(id);
  return `<button class="icon-btn fav ${cls}" data-fav="${id}" aria-pressed="${on}" aria-label="관심 매물${on ? " 해제" : " 저장"}">${icon("heart")}</button>`;
};
UI.bindFav = function (root) {
  root.addEventListener("click", e => {
    const b = e.target.closest("[data-fav]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const id = Number(b.dataset.fav);
    const on = Store.toggle(id);
    $$(`[data-fav="${id}"]`, document).forEach(x => {
      x.setAttribute("aria-pressed", on);
      x.setAttribute("aria-label", `관심 매물${on ? " 해제" : " 저장"}`);
    });
    UI.toast(on ? "관심 매물에 저장했어요" : "관심 매물에서 뺐어요");
    document.dispatchEvent(new CustomEvent("saved:change"));
  });
};

/* ---------- 매물 행 (목록) ---------- */
UI.listingRow = function (l, opts = {}) {
  return `<article class="lrow ${opts.selected ? "is-selected" : ""}" data-id="${l.id}">
    <a class="lrow-link" href="#/detail/${l.id}">
      <div class="lrow-thumb">${UI.photo(l.photo, l.seed)}${l.hot ? `<span class="badge badge-hot">HOT</span>` : ""}</div>
      <div class="lrow-body">
        <div class="lrow-tags"><span class="badge badge-navy">${l.jimok}</span><span class="badge">${l.zone}</span>${aiChip(l.ai)}</div>
        <h3 class="lrow-title">${esc(l.title)}</h3>
        <p class="lrow-price num">${fmt.man(l.price)}</p>
        <p class="lrow-meta num">${fmt.pyText(l.areaM2)} · 평당 ${fmt.perPy(l).toFixed(1)}만원</p>
        <p class="lrow-addr">${esc(l.sido)} ${esc(l.sigungu)}</p>
      </div>
    </a>
    ${UI.fav(l.id)}
  </article>`;
};

/* ---------- 매물 카드 (가로 스크롤) ---------- */
UI.listingCard = function (l) {
  return `<article class="lcard">
    <a href="#/detail/${l.id}">
      <div class="lcard-img">${UI.photo(l.photo, l.seed)}${l.hot ? `<span class="badge badge-hot">HOT</span>` : ""}</div>
      <div class="lcard-body">
        <div class="lrow-tags"><span class="badge badge-navy">${l.jimok}</span>${aiChip(l.ai)}</div>
        <h3 class="lrow-title">${esc(l.title)}</h3>
        <p class="lrow-price num">${fmt.man(l.price)}</p>
        <p class="lrow-meta num">${esc(l.sigungu)} · ${fmt.pyText(l.areaM2)}</p>
      </div>
    </a>
    ${UI.fav(l.id)}
  </article>`;
};

/* ---------- 미니 게이지 (원형) ---------- */
UI.miniGauge = function (score, label = "점") {
  const t = TONE.of(score), r = 30, c = 2 * Math.PI * r;
  return `<div class="mini-gauge" role="img" aria-label="AI 종합 ${score}점, ${grade(score).name}">
    <svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--gray-150)" stroke-width="7"/>
    <circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--${t})" stroke-width="7" stroke-linecap="round"
      stroke-dasharray="${(c * score / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>
    <b class="num">${score}<small>${label}</small></b></div>`;
};

/* ---------- 바텀시트 ---------- */
UI._sheets = new Set();
/* 열린 시트를 모두 즉시 닫음 (브라우저 뒤로 · 해시 변경 · 보기 전환 · 768px 경계) */
UI.closeSheets = function () {
  UI._sheets.forEach(c => c(false));
  $("#overlay-root").innerHTML = "";
};
UI.sheet = function ({ title, body, foot = "", label, onMount, cls = "" }) {
  const host = $("#overlay-root");
  const el = document.createElement("div");
  el.className = "overlay";
  el.innerHTML = `<div class="backdrop" data-close></div>
    <section class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label || title)}">
      <div class="sheet-handle" aria-hidden="true"></div>
      <header class="sheet-head"><h2>${title}</h2><button class="icon-btn" data-close aria-label="닫기">${icon("x")}</button></header>
      <div class="sheet-body">${body}</div>
      ${foot ? `<footer class="sheet-foot">${foot}</footer>` : ""}
    </section>`;
  host.appendChild(el);
  const prevFocus = document.activeElement;
  let closed = false;
  /* restoreFocus=false: 화면이 바뀌어 원래 버튼이 사라진 경우(뒤로 가기 · 보기 전환) */
  const close = (restoreFocus = true) => {
    if (closed) return;
    closed = true;
    UI._sheets.delete(close);
    el.classList.remove("is-open");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => el.remove(), 300);
    if (restoreFocus && prevFocus && prevFocus.focus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true });
  };
  UI._sheets.add(close);
  const onKey = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  el.addEventListener("click", e => { if (e.target.closest("[data-close]")) close(); });
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-open")));
  /* 입력칸에 자동 포커스하지 않음(모바일 키보드가 시트를 가리지 않도록) → 대화상자 자체에 포커스 */
  const dlg = $(".sheet", el);
  dlg.setAttribute("tabindex", "-1");
  setTimeout(() => dlg.focus({ preventScroll: true }), 320);
  if (onMount) onMount(el, close);
  return { el, close };
};

/* ---------- 토스트 ---------- */
UI.toast = function (msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("is-show");
  clearTimeout(UI._tt);
  UI._tt = setTimeout(() => t.classList.remove("is-show"), 2200);
};

/* ---------- 앱바 ---------- */
UI.appbar = function ({ title, back = true, right = "", left = false }) {
  return `<header class="appbar">
    ${back ? `<button class="icon-btn" data-back aria-label="뒤로 가기">${icon("chev-l")}</button>` : ""}
    <h1 class="appbar-title ${left ? "left" : ""}">${title}</h1>
    ${right || (back ? `<span class="spacer"></span>` : "")}
  </header>`;
};
