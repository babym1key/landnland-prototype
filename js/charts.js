/* =========================================================
   차트 (순수 SVG, 이미지 사용 안 함)
   - 데이터 값은 그대로 좌표로 변환 → 숫자와 그림이 항상 일치
   - 모든 차트: 탭/호버 툴팁 + '표로 보기' 대체 텍스트
   ========================================================= */
const Charts = {};

const polar = (cx, cy, r, deg) => {
  const a = deg * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
const f1 = v => Math.round(v * 10) / 10;

/* ---------- 1. 종합 점수 반원 게이지 ---------- */
Charts.gauge = function (score) {
  const cx = 140, cy = 154, r = 108, band = 128;
  const pt = (v, rr) => polar(cx, cy, rr, 180 + 180 * v / 100); /* 0점=왼쪽, 100점=오른쪽 */
  const arc = (a, b, rr) => {
    const [x1, y1] = pt(a, rr), [x2, y2] = pt(b, rr);
    return `M${f1(x1)} ${f1(y1)} A${rr} ${rr} 0 0 1 ${f1(x2)} ${f1(y2)}`;
  };
  const t = TONE.of(score);
  const zones = [[0, 49.4, "risk"], [50.6, 64.4, "fair"], [65.6, 100, "good"]];
  const ticks = [0, 50, 65, 100].map(v => {
    let [x, y] = pt(v, band + 13), anchor = "middle";
    if (v === 0) { x = cx - band; y = cy + 18; }
    if (v === 100) { x = cx + band; y = cy + 18; }
    return `<text x="${f1(x)}" y="${f1(y + 4)}" text-anchor="${anchor}" class="axis-text">${v}</text>`;
  }).join("");
  const [mx, my] = pt(score, r);
  return `<div class="chart gauge" role="img" aria-label="AI 종합 점수 100점 만점에 ${score}점, 등급 ${grade(score).name}">
  <svg viewBox="0 0 280 182">
    ${zones.map(([a, b, z]) => `<path d="${arc(a, b, band)}" stroke="var(--${z})" stroke-width="5" fill="none" stroke-linecap="butt" opacity=".9"/>`).join("")}
    ${ticks}
    <path d="${arc(0, 100, r)}" stroke="var(--gray-150)" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path class="gauge-val" d="${arc(0, score, r)}" stroke="var(--${t})" stroke-width="20" fill="none" stroke-linecap="round"/>
    <circle cx="${f1(mx)}" cy="${f1(my)}" r="6" fill="#fff" stroke="var(--${t})" stroke-width="3"/>
    <text x="${cx}" y="${cy - 14}" text-anchor="middle" class="gauge-num">${score}</text>
    <text x="${cx}" y="${cy + 12}" text-anchor="middle" class="gauge-unit">/ 100점</text>
  </svg></div>`;
};

/* ---------- 2. 4축 레이더 (값 직접 표기) ---------- */
Charts.radar = function (axes) {
  const cx = 170, cy = 136, R = 88;
  const angles = [-90, 0, 90, 180];
  const ring = p => angles.map(a => polar(cx, cy, R * p, a).map(f1).join(",")).join(" ");
  const pts = axes.map((a, i) => polar(cx, cy, R * a.score / 100, angles[i]));
  const labelPos = [
    { x: cx, y: cy - R - 30, anchor: "middle" },
    { x: cx + R + 14, y: cy - 6, anchor: "start" },
    { x: cx, y: cy + R + 22, anchor: "middle" },
    { x: cx - R - 14, y: cy - 6, anchor: "end" }
  ];
  return `<div class="chart radar"><svg viewBox="0 0 340 272" role="img" aria-label="4축 점수 레이더: ${axes.map(a => `${a.name} ${a.score}점`).join(", ")}">
    ${[.25, .5, .75, 1].map(p => `<polygon points="${ring(p)}" fill="${p === 1 ? "var(--gray-50)" : "none"}" class="grid-line"/>`).join("")}
    ${angles.map(a => { const [x, y] = polar(cx, cy, R, a); return `<line x1="${cx}" y1="${cy}" x2="${f1(x)}" y2="${f1(y)}" class="grid-line"/>`; }).join("")}
    <text x="${cx + 4}" y="${cy - R * .5 + 4}" class="axis-text">50</text>
    <text x="${cx + 4}" y="${cy - R + 12}" class="axis-text">100</text>
    <polygon points="${pts.map(p => p.map(f1).join(",")).join(" ")}" fill="var(--navy-700)" fill-opacity=".12" stroke="var(--navy-700)" stroke-width="2" stroke-linejoin="round"/>
    ${axes.map((a, i) => {
      const [x, y] = pts[i], t = TONE.of(a.score), L = labelPos[i];
      return `<circle cx="${f1(x)}" cy="${f1(y)}" r="7" fill="var(--${t})" stroke="#fff" stroke-width="2.5"/>
        <circle cx="${f1(x)}" cy="${f1(y)}" r="16" fill="transparent" data-tip="<b>${a.name}</b> ${a.score}점 · ${TONE.label[t]}"/>
        <text x="${L.x}" y="${L.y}" text-anchor="${L.anchor}" class="radar-name">${a.name}</text>
        <text x="${L.x}" y="${L.y + 18}" text-anchor="${L.anchor}" class="radar-val">${a.score}점</text>`;
    }).join("")}
  </svg><div class="chart-tip" role="status"></div></div>`;
};

/* ---------- 3. 실거래 산점도 (이 토지 강조) ---------- */
Charts.scatter = function ({ trades, me, mean }) {
  const W = 340, H = 236, x0 = 36, x1 = 326, y0 = 30, y1 = 196;
  const yMin = 20, yMax = 42;
  /* x축 끊김: 0~320평 구간을 넓게, 660~700평 구간(이 토지)은 오른쪽 끝에 짧게 */
  const xa = x0 + 0.78 * (x1 - x0), xb = xa + 20;
  const X = v => v <= 320 ? x0 + (v / 320) * (xa - x0) : xb + ((v - 660) / 40) * (x1 - xb);
  const Y = v => y1 - ((v - yMin) / (yMax - yMin)) * (y1 - y0);
  const xt = [0, 100, 200, 300, 660, 700], yt = [22, 26, 30, 34, 38, 42];
  const mx = X(me.py), my = Y(me.per);
  const hit = (cx, cy, tip) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="12" fill="transparent" data-cx="${f1(cx)}" data-cy="${f1(cy)}" data-tip="${tip}"/>`;
  return `<div class="chart scatter" data-nearest><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="인근 실거래 ${trades.length}건 산점도. 이 토지 ${me.py}평, 평당 ${me.per}만원 추정, 인근 평균 ${mean}만원. 가로축은 320평과 660평 사이를 생략">
    <text x="${x0 - 30}" y="14" class="axis-text">평당가(만원)</text>
    ${yt.map(v => `<line x1="${x0}" x2="${x1}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" class="grid-line"/><text x="${x0 - 8}" y="${f1(Y(v)) + 4}" text-anchor="end" class="axis-text">${v}</text>`).join("")}
    <line x1="${x0}" x2="${f1(xa + 4)}" y1="${y1}" y2="${y1}" class="base-line"/>
    <line x1="${f1(xb - 4)}" x2="${x1}" y1="${y1}" y2="${y1}" class="base-line"/>
    <rect x="${f1(xa + 4)}" y="${y0 - 4}" width="${f1(xb - xa - 8)}" height="${y1 - y0 + 10}" fill="#fff"/>
    <path d="M${f1(xa)} ${y1 + 5} l8 -10 M${f1(xb - 8)} ${y1 + 5} l8 -10" stroke="var(--gray-500)" stroke-width="1.5"/>
    ${xt.map(v => `<text x="${f1(X(v))}" y="${y1 + 18}" text-anchor="middle" class="axis-text">${v}</text>`).join("")}
    <text x="${x1}" y="${y1 + 36}" text-anchor="end" class="axis-text">면적(평) · 320~660평 생략</text>
    <line x1="${x0}" x2="${x1}" y1="${f1(Y(mean))}" y2="${f1(Y(mean))}" stroke="var(--gray-600)" stroke-width="1.2" stroke-dasharray="4 4"/>
    <text x="${f1(xa - 4)}" y="${f1(Y(mean)) - 8}" text-anchor="end" class="axis-text" fill="var(--gray-700)" font-weight="600">인근 평균 ${mean.toFixed(1)}만원</text>
    ${trades.map(([p, v]) => `<circle cx="${f1(X(p))}" cy="${f1(Y(v))}" r="5.5" fill="var(--navy-600)" fill-opacity=".5" stroke="#fff" stroke-width="1.5"/>`).join("")}
    ${trades.map(([p, v]) => hit(X(p), Y(v), `실거래 <b>${p}평</b> · 평당 ${v}만원`)).join("")}
    <circle cx="${f1(mx)}" cy="${f1(my)}" r="17" fill="var(--accent-600)" fill-opacity=".16" class="pulse"/>
    <line x1="${f1(mx)}" y1="${f1(my) - 10}" x2="${f1(mx)}" y2="${f1(my) - 36}" stroke="var(--accent-600)" stroke-width="1.5"/>
    <g transform="translate(${f1(mx) - 140} ${f1(my) - 64})">
      <rect width="152" height="30" rx="8" fill="var(--accent-600)"/>
      <text x="76" y="20" text-anchor="middle" fill="#fff" font-size="13.5" font-weight="700">이 토지 ${Math.round(me.py)}평 · ${me.per.toFixed(1)}만</text>
    </g>
    <circle cx="${f1(mx)}" cy="${f1(my)}" r="8" fill="var(--accent-600)" stroke="#fff" stroke-width="3"/>
    ${hit(mx, my, `<b>이 토지</b> ${me.py}평 · 평당 ${me.per.toFixed(1)}만원(추정)`)}
  </svg><div class="chart-tip" role="status"></div></div>`;
};

/* ---------- 4. 라인 차트 (공시지가 추이 / 월별 평당가) ---------- */
Charts.line = function ({ labels, values, yTicks, fmtY, fmtTip, unit, aria, labelEvery = 1 }) {
  const W = 340, H = 210, x0 = 54, x1 = 326, y0 = 26, y1 = 168;
  const yMin = yTicks[0], yMax = yTicks[yTicks.length - 1];
  const n = values.length, step = (x1 - x0) / (n - 1);
  const X = i => x0 + i * step;
  const Y = v => y1 - ((v - yMin) / (yMax - yMin)) * (y1 - y0);
  const d = values.map((v, i) => `${i ? "L" : "M"}${f1(X(i))} ${f1(Y(v))}`).join(" ");
  const area = `${d} L${f1(X(n - 1))} ${y1} L${x0} ${y1} Z`;
  const id = "ln" + Math.random().toString(36).slice(2, 7);
  const showDots = n <= 8;
  const last = n - 1;
  return `<div class="chart line"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--navy-700)" stop-opacity=".14"/><stop offset="1" stop-color="var(--navy-700)" stop-opacity="0"/></linearGradient></defs>
    ${yTicks.map(v => `<line x1="${x0}" x2="${x1}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" class="grid-line"/><text x="${x0 - 8}" y="${f1(Y(v)) + 4}" text-anchor="end" class="axis-text">${fmtY(v)}</text>`).join("")}
    <line x1="${x0}" x2="${x1}" y1="${y1}" y2="${y1}" class="base-line"/>
    ${yMin !== 0 ? `<line x1="${x0}" x2="${x0}" y1="${y0}" y2="${y1 - 14}" class="base-line"/><path d="M${x0} ${y1 - 14} l-4 3.5 l8 4 l-4 3.5 L${x0} ${y1}" stroke="var(--gray-500)" stroke-width="1.3" fill="none"/>` : ""}
    ${labels.map((l, i) => (i % labelEvery === 0 || i === last) && !(i !== last && last - i < labelEvery) ? `<text x="${f1(X(i))}" y="${y1 + 18}" text-anchor="middle" class="axis-text">${l}</text>` : "").join("")}
    <path d="${area}" fill="url(#${id})"/>
    <path d="${d}" fill="none" stroke="var(--navy-700)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${showDots ? values.map((v, i) => `<circle cx="${f1(X(i))}" cy="${f1(Y(v))}" r="4" fill="#fff" stroke="var(--navy-700)" stroke-width="2"/>`).join("") : ""}
    <circle cx="${x0}" cy="${f1(Y(values[0]))}" r="4.5" fill="var(--navy-700)" stroke="#fff" stroke-width="2"/>
    <circle cx="${f1(X(last))}" cy="${f1(Y(values[last]))}" r="5.5" fill="var(--navy-800)" stroke="#fff" stroke-width="2"/>
    ${Y(values[0]) + 22 <= y1 - 4
      ? `<text x="${x0 + 8}" y="${f1(Y(values[0])) + 22}" class="line-label">${fmtTip(values[0])}</text>`
      : `<text x="${x0 + 8}" y="${f1(Y(values[0])) - 12}" class="line-label">${fmtTip(values[0])}</text>`}
    <text x="${f1(X(last))}" y="${f1(Y(values[last])) - 12}" text-anchor="end" class="line-label strong">${fmtTip(values[last])}</text>
    <line class="crosshair" x1="0" x2="0" y1="${y0}" y2="${y1}"/>
    <circle class="hover-dot" r="5" cx="-20" cy="-20" fill="var(--accent-600)" stroke="#fff" stroke-width="2"/>
    ${values.map((v, i) => `<rect x="${f1(X(i) - step / 2)}" y="${y0 - 10}" width="${f1(step)}" height="${y1 - y0 + 10}" fill="transparent" data-cx="${f1(X(i))}" data-cy="${f1(Y(v))}" data-tip="<b>${labels[i]}</b> ${fmtTip(v)}"/>`).join("")}
  </svg><div class="chart-tip" role="status"></div></div>`;
};

/* ---------- 5. 가로 막대 (HTML) ---------- */
Charts.hbar = function (rows, max) {
  return `<div class="hbar" role="list">${rows.map(r => `
    <div class="hbar-row ${r.hl ? "is-hl" : ""}" role="listitem">
      <div class="hbar-top"><span>${r.label}</span><b class="num">${r.text}</b></div>
      <div class="hbar-track"><i style="width:${(r.value / max * 100).toFixed(2)}%"></i></div>
    </div>`).join("")}</div>`;
};

/* ---------- 표로 보기 (접근성 대체) ---------- */
Charts.table = function (head, rows) {
  return `<details class="data-table"><summary>${icon("table", "ic-16")}표로 보기</summary>
    <table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td class="num">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
};

/* ---------- 툴팁 바인딩 (탭 + 호버) ---------- */
Charts.bind = function (root) {
  $$(".chart", root).forEach(chart => {
    const tip = $(".chart-tip", chart), svg = $("svg", chart);
    if (!tip || !svg) return;
    const cross = $(".crosshair", chart), dot = $(".hover-dot", chart);
    const show = el => {
      const cr = chart.getBoundingClientRect();
      let x, y;
      if (el.dataset.cx) {
        const m = svg.getScreenCTM(), p = svg.createSVGPoint();
        p.x = +el.dataset.cx; p.y = +el.dataset.cy;
        const s = p.matrixTransform(m);
        x = s.x - cr.left; y = s.y - cr.top;
        if (cross) { cross.setAttribute("x1", el.dataset.cx); cross.setAttribute("x2", el.dataset.cx); chart.classList.add("is-hover"); }
        if (dot) { dot.setAttribute("cx", el.dataset.cx); dot.setAttribute("cy", el.dataset.cy); }
      } else {
        const b = el.getBoundingClientRect();
        x = b.left + b.width / 2 - cr.left; y = b.top + b.height / 2 - cr.top - 6;
      }
      tip.innerHTML = el.dataset.tip;
      tip.classList.add("is-show");
      const w = tip.offsetWidth;
      tip.style.left = Math.max(w / 2 + 2, Math.min(cr.width - w / 2 - 2, x)) + "px";
      tip.style.top = y + "px";
    };
    const hide = () => {
      tip.classList.remove("is-show"); chart.classList.remove("is-hover");
      if (dot) { dot.setAttribute("cx", -20); dot.setAttribute("cy", -20); }
    };
    /* 산점도: 손가락 위치에서 가장 가까운 점을 선택 (반경 32px) */
    const targets = $$("[data-tip]", svg);
    const pick = e => {
      if (!("nearest" in chart.dataset)) return e.target.closest("[data-tip]");
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(svg.getScreenCTM().inverse());
      let best = null, bd = 32 * 32;
      targets.forEach(t => { const dx = t.dataset.cx - q.x, dy = t.dataset.cy - q.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = t; } });
      return best;
    };
    chart.addEventListener("pointerover", e => { const el = pick(e); if (el) show(el); });
    chart.addEventListener("pointermove", e => { if (!("nearest" in chart.dataset)) return; const el = pick(e); if (el) show(el); });
    chart.addEventListener("pointerdown", e => { const el = pick(e); if (el) show(el); });
    chart.addEventListener("pointerleave", hide);
  });
};
