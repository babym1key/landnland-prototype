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
    UI.toast(on ? `관심 매물 ‘${Folders.byId(Folders.of(id)).name}’에 저장했어요` : "관심 매물에서 뺐어요");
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
        <p class="lrow-road">${roadBadge(l.road)}</p>
        ${UI.social(l)}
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
        <p class="lrow-road">${roadBadge(l.road)}</p>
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
UI.sheet = function ({ title, body, foot = "", label, onMount, onClose, cls = "" }) {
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
    if (onClose) onClose();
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

/* ---------- 도로 접근성 카드 (v1.3) : 매물 상세 · AI 리포트 공용 ----------
   모식도(접한 도로 폭·포장) + 폭 등급 5칸 + 큰 도로·IC 거리 막대 + 가격에 왜 중요한지 쉬운 설명 */
UI.km = km => km < 1 ? `${Math.round(km * 1000)}m` : `${km}km`;
UI.roadDiagram = function (r) {
  const paved = r.paved === "포장", partial = r.paved === "일부 포장";
  const asphalt = "#8E97A5", dirt = "#C9B48A";
  const lot = `<path d="M34 16 L118 10 L128 40 L122 ${r.width ? 70 : 58} L30 ${r.width ? 70 : 60} Z" fill="var(--accent-600)" fill-opacity=".16" stroke="var(--accent-600)" stroke-width="2" stroke-dasharray="5 3"/>
    <circle cx="78" cy="${r.width ? 42 : 36}" r="5" fill="var(--accent-600)" stroke="#fff" stroke-width="2"/>`;
  let road = "";
  if (r.width) {
    const h = Math.round(4 + r.width * 2.25), y = 70;
    road = `<rect x="0" y="${y}" width="160" height="${h}" fill="${paved || partial ? asphalt : dirt}"/>
      ${partial ? `<rect x="104" y="${y}" width="56" height="${h}" fill="${dirt}"/>` : ""}
      ${!paved && !partial ? `<g fill="#A8935F">${[12, 40, 70, 98, 128, 150].map((x, i) => `<circle cx="${x}" cy="${y + 2 + (i % 2) * (h - 4)}" r="1.2"/>`).join("")}</g>` : ""}
      ${r.width >= 6 ? `<path d="M4 ${y + h / 2} H156" stroke="#fff" stroke-width="1.6" stroke-dasharray="7 5"/>` : ""}
      <path d="M150 ${y + 1} v${h - 2}" stroke="#fff" stroke-width="1.4"/><path d="M147 ${y + 4} l3 -3 3 3 M147 ${y + h - 4} l3 3 3 -3" stroke="#fff" stroke-width="1.4" fill="none"/>`;
  } else {
    road = `<rect x="0" y="66" width="160" height="22" fill="#DCE4D2"/><path d="M0 66 H160" stroke="#C3CDB6" stroke-width="1"/>
      <rect x="0" y="92" width="160" height="14" fill="${asphalt}"/>
      <path d="M78 62 V90" stroke="var(--risk)" stroke-width="2" stroke-dasharray="3 3"/>
      <circle cx="78" cy="77" r="7" fill="#fff" stroke="var(--risk)" stroke-width="2"/><path d="m75 74 6 6M81 74l-6 6" stroke="var(--risk)" stroke-width="2"/>`;
  }
  const desc = r.width ? `폭 약 ${r.width}m ${r.paved} ${r.type}에 접한 모식도` : "접한 도로가 없는 맹지 모식도: 토지와 도로 사이에 다른 땅이 있음";
  return `<svg viewBox="0 0 160 106" role="img" aria-label="${desc}"><rect width="160" height="106" fill="#EEF0EA"/>${road}${lot}</svg>`;
};
UI.roadCard = function (r, { title = "도로 접근성", sub = "도로 폭·종류·큰 도로까지 거리", tag = "h2", cls = "" } = {}) {
  const t = ROAD.tone(r), st = ROAD.step(r);
  const segTone = i => i <= 1 ? "risk" : i === 2 ? "fair" : "good";
  const dist = (label, o) => o ? `<li>
      <div class="road-d-top"><span class="road-d-label">${label}</span><b class="num">${UI.km(o.km)}</b></div>
      <span class="road-d-name">${esc(o.name)}</span>
      <span class="road-d-bar" aria-hidden="true"><i style="width:${Math.max(3, Math.min(100, o.km / 30 * 100)).toFixed(1)}%"></i></span>
    </li>` : "";
  return `<section class="road card tone-${t} ${cls}" aria-label="${title}">
    <div class="road-head">
      <${tag} class="road-title">${icon("road", "ic-20")}${title}</${tag}>
      <span class="badge badge-lg solid tone-${t}">${icon(TONE.icon[t])}${ROAD.label[t]}</span>
    </div>
    <p class="road-subtitle">${sub}</p>
    <div class="road-main">
      <div class="road-diagram">${UI.roadDiagram(r)}</div>
      <dl class="road-facts">
        <div><dt>접한 도로 폭</dt><dd class="num">${r.width ? `약 ${r.width}m` : "없음 (맹지)"}</dd></div>
        <div><dt>도로 종류</dt><dd>${r.width ? `${esc(r.type)} · ${esc(r.paved)}` : "접한 도로 없음"}</dd></div>
        <div><dt>도로접면 (공부)</dt><dd>${esc(r.face)}</dd></div>
        <div><dt>차량 진입</dt><dd>${r.car ? "승용차 가능" : "어려움"}</dd></div>
        <div><dt>도로에 접한 면</dt><dd>${r.sides >= 2 ? "2면 (코너)" : r.sides === 1 ? "1면" : "없음"}</dd></div>
      </dl>
    </div>
    <div class="road-scale" role="img" aria-label="도로 폭 등급 5단계 중 ${ROAD.steps[st]}">
      ${ROAD.steps.map((s, i) => `<span class="tone-${segTone(i)} ${i === st ? "is-on" : ""}">${i === st ? `<em>이 땅</em>` : ""}${s}</span>`).join("")}
    </div>
    <p class="road-access tone-${t}">${icon(TONE.icon[t], "ic-18")}<span>${esc(r.access)}</span></p>
    <ul class="road-dist">
      ${dist("포장 진입로까지", r.entry)}
      ${dist("큰 도로(간선)까지", r.main)}
      ${dist("고속도로 IC까지", r.ic)}
    </ul>
    <p class="road-dist-note caption">막대 길이: 30km 기준 · 직선이 아닌 도로 거리(가상 데이터)</p>
    <div class="road-why">
      <b>${icon("info", "ic-18")}가격에 왜 중요할까요?</b>
      <p>${ROAD.meaning(r)}</p>
      <p class="road-why-base">${ROAD.why}</p>
    </div>
  </section>`;
};

/* ---------- 글씨 크게 버튼 (상단) ---------- */
UI.textSizeBtn = function (cls = "", id = "ts-home") {
  const on = TextSize.get() === "lg";
  return `<button type="button" id="${id}" class="text-size-btn ${cls}" data-textsize aria-pressed="${on}"><span class="ts-glyph" aria-hidden="true">가<b>가</b></span><span class="ts-label">글씨 크게</span></button>`;
};

/* =========================================================
   v1.4 · 지금 보는 사람 · 댓글 · 지도 핀
   ========================================================= */
/* 목록 카드 한 줄: 지금 보는 사람 + 댓글 수 */
UI.social = l => `<p class="lrow-social"><span>${icon("eye", "ic-16")}<b class="num">${Watch.n(l)}명</b>이 보고 있어요</span><span>${icon("chat", "ic-16")}댓글 <b class="num">${Comments.count(l.id)}</b></span></p>`;

/* 지도 핀: 가격 + ‘N명이 보고 있어요’. 폰 화면에서 선택하지 않은 핀은 겹치지 않게 ‘N명 보는 중’으로 줄임 */
UI.pin = function (l, { sel = false, full = false, style = "", pressed = false } = {}) {
  const n = Watch.n(l);
  return `<button class="pin ${sel ? "is-selected" : ""}" data-pin="${l.id}" style="${style}"${pressed ? ` aria-pressed="${sel}"` : ""}
      aria-label="${esc(l.sigungu)} ${esc(l.jimok)} ${fmt.man(l.price)}, 지금 ${n}명이 보고 있어요">
      <span class="pin-price num">${fmt.short(l.price)}</span>
      <span class="pin-watch">${icon("eye")}<span class="num">${full || sel ? `${n}명이 보고 있어요` : `${n}명 보는 중`}</span></span>
    </button>
    <span class="pin-label" style="${style}">${esc(l.sigungu)} · ${esc(l.jimok)}</span>`;
};

/* 선택한 매물 아래 행동 줄 (지도 시트 · PC 요약 카드) */
UI.pinActions = l => `<div class="pin-actions">
    <button type="button" class="btn btn-secondary btn-block" data-open-cmt="${l.id}">${icon("chat", "ic-18")}댓글 <span class="num">${Comments.count(l.id)}</span>개 보기·쓰기</button>
  </div>`;

/* 댓글 묶음: 상세 화면 · 댓글 시트 공용 */
UI.comments = function (l, { sheet = false } = {}) {
  const list = Comments.of(l.id);
  const h = sheet ? "h3" : "h2";
  return `<section class="cmt ${sheet ? "in-sheet" : ""}" data-cmt="${l.id}" aria-label="댓글">
    <div class="cmt-head">
      <${h} class="h-sec">댓글 <span class="h-count num">${list.length}</span></${h}>
      <span class="cmt-watch">${icon("eye", "ic-16")}지금 <b class="num">${Watch.n(l)}명</b>이 보고 있어요</span>
    </div>
    <form class="cmt-form" data-cmt-form novalidate>
      <label class="sr-only" for="cmt-in-${l.id}">댓글 쓰기</label>
      <textarea id="cmt-in-${l.id}" maxlength="200" placeholder="다녀온 이야기나 궁금한 점을 남겨 주세요" aria-describedby="cmt-err-${l.id}"></textarea>
      <p class="field-err" id="cmt-err-${l.id}" hidden>댓글 내용을 적어 주세요</p>
      <div class="cmt-form-foot"><span class="caption num" data-cmt-len>0 / 200</span><button class="btn btn-primary" type="submit">${icon("chat", "ic-18")}댓글 남기기</button></div>
    </form>
    <ul class="cmt-list">${list.length ? list.map(c => `<li class="cmt-item ${c.mine ? "is-mine" : ""}">
        <div class="cmt-meta"><span class="cmt-avatar" aria-hidden="true">${esc(c.who.slice(0, 1))}</span><b>${esc(c.who)}</b>${c.mine ? `<span class="badge badge-accent">내 댓글</span>` : ""}<span class="cmt-date num">${esc(c.date)}</span></div>
        <p>${esc(c.text)}</p>
        ${c.mine ? `<button type="button" class="text-link" data-cmt-del="${c.cid}">${icon("trash", "ic-16")}지우기</button>` : ""}
      </li>`).join("") : `<li class="cmt-empty">아직 댓글이 없어요. 첫 댓글을 남겨 주세요.</li>`}</ul>
    <p class="caption">예시 댓글은 가상이고, 내가 쓴 댓글은 이 기기에만 저장돼요 (시제품).</p>
  </section>`;
};
/* 댓글 동작: 한 번만 등록(이벤트 위임) → 묶음만 다시 그림 */
UI.bindComments = function (root) {
  const redraw = (sec, focusSel) => {
    const l = byId(sec.dataset.cmt), sheet = sec.classList.contains("in-sheet");
    sec.outerHTML = UI.comments(l, { sheet });
    const again = $(`[data-cmt="${l.id}"]`, root);
    if (again && focusSel) { const f = $(focusSel, again); if (f) f.focus({ preventScroll: true }); }
  };
  root.addEventListener("input", e => {
    const ta = e.target.closest(".cmt-form textarea");
    if (!ta) return;
    const f = ta.form; $("[data-cmt-len]", f).textContent = `${ta.value.length} / 200`;
    if (ta.value.trim()) { ta.removeAttribute("aria-invalid"); $(".field-err", f).hidden = true; }
  });
  root.addEventListener("submit", e => {
    const f = e.target.closest("[data-cmt-form]");
    if (!f) return;
    e.preventDefault();
    const ta = $("textarea", f), sec = f.closest("[data-cmt]");
    if (!ta.value.trim()) { ta.setAttribute("aria-invalid", "true"); $(".field-err", f).hidden = false; ta.focus(); return; }
    Comments.add(Number(sec.dataset.cmt), ta.value.trim());
    redraw(sec, ".cmt-item.is-mine p");
    const mine = $(`[data-cmt="${sec.dataset.cmt}"] .cmt-item.is-mine`, root);
    if (mine) { mine.setAttribute("tabindex", "-1"); mine.focus({ preventScroll: true }); }
    UI.toast("댓글을 남겼어요");
  });
  root.addEventListener("click", e => {
    const d = e.target.closest("[data-cmt-del]");
    if (!d) return;
    const sec = d.closest("[data-cmt]");
    Comments.remove(Number(sec.dataset.cmt), d.dataset.cmtDel);
    redraw(sec, "textarea");
    UI.toast("댓글을 지웠어요");
  });
};
/* 지도에서 여는 댓글 시트 */
function openComments(l, onClose) {
  UI.sheet({
    title: `댓글 · ${esc(l.sigungu)} ${esc(l.jimok)}`, label: "매물 댓글", cls: "sheet-tall",
    body: `<a class="cmt-listing" href="#/detail/${l.id}" data-close>${esc(l.title)}<span class="num">${fmt.man(l.price)}</span>${icon("chev-r", "ic-18")}</a>${UI.comments(l, { sheet: true })}`,
    onMount(el) { UI.bindComments(el); },
    onClose
  });
}
