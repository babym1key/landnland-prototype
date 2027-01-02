/* =========================================================
   4-b. AI 토지진단 리포트 (모바일판)
   구조: 결론 먼저(주소·점수·한 줄 결론·가장 중요한 주의 1개)
         → 4축 → 시세 → 권리 신호등 → 활용 가능성 → 10개 챕터(아코디언)
   척도: 모든 점수는 100점 하나로 통일 (원본 가중점수/원점수 비노출)
   ========================================================= */
const ReportScreen = {
  tab: "ai", sub: true,

  /* 화면 공통 계산값 (모바일·PC가 같은 숫자를 씀) */
  ctx() {
    const R = DATA.report;
    const total = Score.total(R), g = grade(total), gt = TONE.of(total);
    const axes = R.axes.map(a => ({ ...a, score: Score.axis(a), weight: Score.weight(R, a) }));
    const py = fmt.py(R.areaM2);
    const mean = R.trades.reduce((s, t) => s + t[1], 0) / R.trades.length;
    const officialPy = Math.round(R.official * 3.3058);
    const direct = R.nearby.map(n => n.price / n.py);
    const directAvg = direct.reduce((s, v) => s + v, 0) / direct.length; /* 인근 직거래 매물 평균 평당가(만원) */
    const tr = R.officialTrend;
    const offGrowth = ((tr[tr.length - 1][1] / tr[0][1] - 1) * 100).toFixed(1);
    const cnt = { good: 0, fair: 0, risk: 0 };
    R.signals.forEach(s => cnt[s.tone]++);
    return { R, total, g, gt, axes, py, mean, officialPy, directAvg, tr, offGrowth, cnt, locked: !Member.is() };
  },

  /* ---------- 조각: 모바일 render() 와 PC renderWide() 가 같은 HTML 을 나눠 씀 ---------- */
  p: {
    meta: ({ R, py }) => `<p class="rp-meta num">${icon("calendar", "ic-16")}${R.date} 분석 · ${R.id}</p>
      <h1 class="rp-addr"><small>${R.sido}</small>${R.short}</h1>
      <div class="rp-tags">
        <span class="badge badge-navy">${R.jimok}</span>
        <span class="badge badge-navy num">${fmt.m2(R.areaM2)} (${fmt.n(py)}평)</span>
        <span class="badge badge-navy">${R.zone}</span>
      </div>`,
    score: ({ total, g, gt }) => `<div class="rp-score">
        ${Charts.gauge(total)}
        <div class="rp-grade">
          <span class="badge badge-lg tone-${gt}">${icon(TONE.icon[gt])}${g.name} 등급</span>
          <span class="rp-grade-range num">${g.min}~${g.max}점 구간</span>
        </div>
        ${ReportScreen.gradeScale(total)}
      </div>`,
    conclusion: ({ R }) => `<p class="rp-conclusion">${R.conclusion}</p>

      <a class="rp-risk tone-risk" href="#sec-rights" data-jump="sec-rights">
        <span class="rp-risk-ic">${icon("alert")}</span>
        <span class="rp-risk-text">
          <span class="rp-risk-eyebrow">가장 먼저 확인할 것</span>
          <b>${R.topRisk.title}</b>
          <span>${R.topRisk.desc}</span>
        </span>
        ${icon("chev-r", "ic-20")}
      </a>`,
    scoreHead: () => `<header class="rp-sec-head"><span class="section-eyebrow">SCORE</span><h2>4축 평가</h2><p>모든 점수는 100점 만점으로 환산했어요</p></header>`,
    radar: ({ axes }) => `<div class="card card-pad">
        ${Charts.radar(axes)}
        <div class="dot-legend" style="justify-content:center;margin-top:4px">
          <span class="tone-good"><i></i>좋음 65점 이상</span><span class="tone-fair"><i></i>보통 50~64점</span><span class="tone-risk"><i></i>주의 50점 미만</span>
        </div>
      </div>`,
    axisList: ({ R, axes }) => `<div class="axis-list">
        ${axes.map(a => { const t = TONE.of(a.score); return `
        <article class="axis-card card tone-${t}">
          <div class="axis-top">
            <h3>${a.name}</h3>
            <span class="badge tone-${t}">${icon(TONE.icon[t])}${TONE.label[t]}</span>
            <b class="axis-score num">${a.score}<small>점</small></b>
          </div>
          <div class="axis-bar" role="img" aria-label="${a.name} ${a.score}점"><i style="width:${a.score}%"></i><span class="mark" style="left:50%"></span><span class="mark" style="left:65%"></span></div>
          <p>${a.reason}</p>
          ${a.key === "loc" && R.road ? `<a class="axis-road" href="#rp-road" data-jump="rp-road">${roadBadge(R.road)}<span>도로 ${esc(R.road.face)} — 차량 진입 제한</span>${icon("chev-r", "ic-16")}</a>` : ""}
          <span class="axis-weight num">종합 반영 비중 ${a.weight}%</span>
        </article>`; }).join("")}
      </div>`,
    priceHead: ({ R }) => `<header class="rp-sec-head"><span class="section-eyebrow">PRICE</span><h2>시세는 적정한가요?</h2><p>인근 실거래 ${R.trades.length}건과 공시지가 기준</p></header>`,
    priceTrio: ({ R, directAvg, officialPy, mean }) => `<div class="price-trio">
        <div class="is-me"><span>이 토지 추정</span><b class="num">${R.estPerPy.toFixed(1)}<small>만원/평</small></b></div>
        <div><span>직거래 매물 평균</span><b class="num">${directAvg.toFixed(1)}<small>만원/평</small></b></div>
        <div><span>공시지가</span><b class="num">${(officialPy / 10000).toFixed(1)}<small>만원/평</small></b></div>
      </div>
      <p class="caption" style="margin:-4px 0 12px">이 토지 추정 = 인근 실거래 평균(${mean.toFixed(1)}만원/평) 그대로 적용. 호가 데이터는 없어요.</p>`,
    scatter: ({ R, py, mean }) => `<div class="card card-pad">
        <h3 class="card-title">${icon("scatter")}인근 실거래 분포</h3>
        <p class="card-sub">면적(평) 대비 평당가 · 점 하나가 거래 1건</p>
        <div style="margin-top:12px">${Charts.scatter({ trades: R.trades, me: { py, per: R.estPerPy }, mean })}</div>
        <div class="dot-legend" style="margin-top:8px">
          <span><i style="background:var(--navy-600);opacity:.55"></i>인근 실거래</span>
          <span><i style="background:var(--accent-600)"></i>이 토지 (추정)</span>
          <span><i style="background:none;border-top:1.5px dashed var(--gray-600);border-radius:0;height:0;width:14px"></i>인근 평균</span>
        </div>
        <p class="insight">${icon("info", "ic-18")}<span><b class="hl-fair">추정치가 높게 잡혔을 수 있어요.</b> 비교 거래 대부분 <b>300평 이하 소형</b> — 682평에 평균 단가를 그대로 쓰면 후하게 나와요.</span></p>
        ${Charts.table(["면적(평)", "평당가(만원)"], R.trades.map(t => [t[0], t[1]]))}
      </div>`,
    trend: ({ tr, offGrowth }, style = "margin-top:12px") => `<div class="card card-pad" style="${style}">
        <div class="card-title-row"><h3 class="card-title">${icon("trending")}개별공시지가 추이</h3><span class="badge tone-good num">${icon("arrow-up")}+${offGrowth}%</span></div>
        <p class="card-sub num">${tr[0][0]}→${tr[tr.length - 1][0]} · 원/㎡ · 세로축은 20,000원부터 시작</p>
        <div style="margin-top:12px">${Charts.line({
          labels: tr.map(t => `${t[0]}`), values: tr.map(t => t[1]),
          yTicks: [20000, 20500, 21000, 21500, 22000, 22500, 23000], fmtY: v => fmt.n(v), fmtTip: v => `${fmt.n(v)}원`,
          aria: `개별공시지가 ${tr[0][0]}년 ${fmt.n(tr[0][1])}원에서 ${tr[tr.length - 1][0]}년 ${fmt.n(tr[tr.length - 1][1])}원으로 ${offGrowth}% 상승`
        })}</div>
        ${Charts.table(["연도", "공시지가(원/㎡)"], tr.map(t => [t[0], fmt.n(t[1])]))}
      </div>`,
    /* 권리 신호등 (v1.4): 안심 · 확인 필요 · 위험 + 쉬운 말 제목 · 한 줄 뜻, 원래 서류 용어는 작게 */
    rights: ({ R, cnt }) => `<header class="rp-sec-head"><span class="section-eyebrow">RIGHTS</span><h2>권리 신호등 · 이 땅, 사도 괜찮을까요?</h2><p class="num">등기부등본 ${R.registryDate} 기준 · 어려운 서류 말은 쉬운 말로 바꿨어요</p></header>
      <div class="card">
        <ul class="rights-legend" aria-label="신호 뜻">
          ${["good", "fair", "risk"].map(t => `<li class="tone-${t}"><span class="light" aria-hidden="true">${icon(RIGHTS.icon[t], "ic-18")}</span><span class="rl-text"><b>${RIGHTS.label[t]}</b><span>${RIGHTS.mean[t]}</span></span><em class="num">${cnt[t] ? `${cnt[t]}건` : "없음"}</em></li>`).join("")}
        </ul>
        <ul class="signals">
          ${R.signals.map(s => `<li class="signal tone-${s.tone}">
            <span class="light" aria-hidden="true">${icon(RIGHTS.icon[s.tone], "ic-18")}</span>
            <div>
              <p class="signal-top"><span class="signal-state">${RIGHTS.label[s.tone]}</span><b>${s.title}</b></p>
              <p class="signal-say">${s.say}</p>
              <p>${s.value}</p>
              ${s.action ? `<p class="signal-action">${icon("arrow-r", "ic-16")}${s.action}</p>` : ""}
              <p class="signal-term">서류 용어 · ${s.term}</p>
            </div>
          </li>`).join("")}
        </ul>
      </div>`,
    road: ({ R }) => R.road ? `<div class="rp-road" id="rp-road">${UI.roadCard(R.road, { title: "도로 접근성", sub: "입지·활용성 공통 · 건축 허가와 땅값에 직접 영향", tag: "h3" })}</div>` : "",
    use: ({ R }) => `<header class="rp-sec-head"><span class="section-eyebrow">ROAD · LAND USE</span><h2>도로와 활용 가능성</h2><p>도로 ${esc(R.road ? R.road.face : "-")} · 용도지역(${R.zone}) · 지목(${R.jimok}) 기준</p></header>
      ${ReportScreen.p.road({ R })}
      <h3 class="rp-sub-h">이 땅에 뭘 지을 수 있나요?</h3>
      <div class="use-overall card card-pad tone-${USE[R.useOverall].tone}">
        <span class="use-overall-label">종합 판단</span>${useBadge(R.useOverall, "badge-lg")}
        <p>${R.useSummary}</p>
      </div>
      <ul class="use-grid">
        ${R.uses.map(u => `<li class="use-item tone-${USE[u.level].tone}">
          ${useBadge(u.level)}
          <b>${u.name}</b><p>${u.desc}</p></li>`).join("")}
      </ul>
      <div class="dot-legend use-legend">${Object.keys(USE).map(k => useBadge(k)).join("")}<span>색 3단계 + 아이콘·채움으로 4단계를 구분해요</span></div>`,
    chapters: c => `<header class="rp-sec-head"><span class="section-eyebrow">FULL REPORT</span><h2>전체 리포트 10챕터</h2><p>필요한 챕터만 펼쳐 보세요</p></header>
      <div class="chapters">${ReportScreen.chapters(c.R, c.axes, c.total, { mean: c.mean, officialPy: c.officialPy, directAvg: c.directAvg, py: c.py, wide: !!c.wide })}</div>
      <div class="rp-actions-inline">
        <button class="btn btn-secondary btn-block" data-expand-all>${icon("chev-d", "ic-18")}<span>모든 챕터 펼치기</span></button>
      </div>`,
    /* 멤버십 잠금 (v1.4): 비회원은 4축 평가까지만 또렷하게, 아래는 흐리게·회색 + 자물쇠 카드 */
    lock: (c, html) => !c.locked ? html : `<div class="pw-zone" id="pw-zone">
      <div class="pw-blur" inert aria-hidden="true">${html}</div>
      <div class="pw-card card" role="region" aria-label="멤버십 회원 전용">
        <span class="pw-lock">${icon("lock")}</span>
        <h2>여기부터는 <b class="hl-key">멤버십 회원</b> 전용이에요</h2>
        <ul class="pw-inside">
          ${[["trending", "시세는 적정한지", "실거래 20건 비교"], ["shield", "권리 신호등", "빚·압류 한눈에"], ["road", "도로·활용", "뭘 지을 수 있는지"], ["calc", "세금 계산", "5년 순수익까지"], ["check", "현장 체크리스트", "24개 항목"]]
            .map(([i, t, d]) => `<li>${icon(i, "ic-20")}<span><b>${t}</b><small>${d}</small></span></li>`).join("")}
        </ul>
        <button class="btn btn-primary btn-lg btn-block" data-pw-open>${icon("crown", "ic-20")}멤버십으로 전체 보기</button>
        <p class="caption">월 ${fmt.n(Member.price)}원 · 시제품이라 실제 결제는 일어나지 않아요</p>
      </div>
    </div>`,
    foot: ({ R }) => `<footer class="rp-foot">
      <p class="rp-wm">${icon("sprout", "ic-16")}땅앤땅 AI · ${R.id}</p>
      <p>AI·공공데이터 기반 참고 자료예요. 감정평가 아님. 최종 판단 전 전문가 상담을 권해요. © 2026 땅앤땅</p>
    </footer>`
  },

  render() {
    const c = this.ctx(), P = this.p;
    return `
    ${UI.appbar({ title: "AI 토지진단 리포트", right: `<button class="icon-btn" data-toast="공유 링크를 복사했어요 (시제품)" aria-label="리포트 공유">${icon("share")}</button>` })}

    <!-- ① 결론 먼저 -->
    <section class="rp-hero">
      ${P.meta(c)}

      ${P.score(c)}

      ${P.conclusion(c)}
    </section>

    <nav class="rp-nav" aria-label="리포트 섹션">
      <div class="chip-row">
        ${[["sec-score", "4축 점수"], ["sec-price", "시세"], ["sec-rights", "권리"], ["sec-use", "도로·활용"], ["sec-chapters", "10챕터"]]
          .map(([id, t], i) => `<a class="chip ${i === 0 ? "is-active" : ""}" href="#${id}" data-jump="${id}">${i && c.locked ? icon("lock") : ""}${t}</a>`).join("")}
      </div>
    </nav>

    <!-- ② 4축 -->
    <section class="rp-sec" id="sec-score">
      ${P.scoreHead()}
      ${P.radar(c)}
      ${P.axisList(c)}
    </section>

    <!-- ③ 시세 (비회원: 여기부터 흐리게 + 자물쇠) -->
    ${P.lock(c, `<section class="rp-sec" id="sec-price">
      ${P.priceHead(c)}
      ${P.priceTrio(c)}
      ${P.scatter(c)}
      ${P.trend(c)}
    </section>

    <!-- ④ 권리관계 신호등 -->
    <section class="rp-sec" id="sec-rights">
      ${P.rights(c)}
    </section>

    <!-- ⑤ 활용 가능성 -->
    <section class="rp-sec" id="sec-use">
      ${P.use(c)}
    </section>

    <!-- ⑥ 10개 챕터 -->
    <section class="rp-sec" id="sec-chapters">
      ${P.chapters(c)}
    </section>`)}

    ${P.foot(c)}

    <div class="cta-bar">
      ${c.locked ? `<button class="btn btn-secondary btn-lg" data-pw-open>${icon("lock", "ic-20")}PDF 저장</button>
      <button class="btn btn-primary btn-lg" data-pw-open>${icon("crown", "ic-20")}전체 리포트 보기</button>`
      : `<button class="btn btn-secondary btn-lg" data-toast="PDF 저장: 시제품에서는 실제 파일이 만들어지지 않아요">${icon("download", "ic-20")}PDF 저장</button>
      <button class="btn btn-primary btn-lg" data-consult>${icon("chat", "ic-20")}전문가 상담</button>`}
    </div>`;
  },

  /* ---------- PC(768px 이상): 대시보드 = 요약 · 게이지 · 레이더 → 왼쪽 목차 + 본문 ---------- */
  renderWide() {
    const c = this.ctx(), P = this.p, R = c.R;
    const secs = [["sec-score", "4축 점수", "target"], ["sec-price", "시세", "trending"], ["sec-rights", "권리관계", "shield"], ["sec-use", "도로·활용", "road"], ["sec-chapters", "전체 10챕터", "file"]];
    const chs = [["01", "종합 요약"], ["02", "점수 분석"], ["03", "입지·주변 환경"], ["04", "가격 수준"], ["05", "거래 동향"], ["06", "권리·서류 확인"], ["07", "활용 가능성"], ["08", "세금 시뮬레이션"], ["09", "현장 체크리스트"], ["10", "결론·면책"]];
    return `<div class="dk-page dk-report">
      <div class="dk-pagebar">
        <button class="btn btn-ghost dk-back" data-back>${icon("chev-l", "ic-18")}뒤로</button>
        <nav class="dk-crumb" aria-label="현재 위치"><a href="#/ai">AI 진단</a>${icon("chev-r", "ic-16")}<span aria-current="page">AI 토지진단 리포트 <span class="num">${R.id}</span></span></nav>
        <div class="dk-pagebar-actions">
          <button class="btn btn-secondary" data-toast="공유 링크를 복사했어요 (시제품)">${icon("share", "ic-18")}공유</button>
          ${c.locked ? `<button class="btn btn-secondary" data-pw-open>${icon("lock", "ic-18")}PDF 저장</button>
          <button class="btn btn-primary" data-pw-open>${icon("crown", "ic-18")}전체 리포트 보기</button>`
          : `<button class="btn btn-secondary" data-toast="PDF 저장: 시제품에서는 실제 파일이 만들어지지 않아요">${icon("download", "ic-18")}PDF 저장</button>
          <button class="btn btn-primary" data-consult>${icon("chat", "ic-18")}전문가 상담</button>`}
        </div>
      </div>

      <section class="rp-dash" aria-label="리포트 요약">
        <div class="card rp-dash-summary">
          ${P.meta(c)}
          ${P.conclusion(c)}
        </div>
        <div class="card rp-dash-gauge">
          <h2 class="dk-card-h">${icon("target", "ic-20")}종합 점수</h2>
          ${P.score(c)}
        </div>
        <div class="card rp-dash-radar">
          <h2 class="dk-card-h">${icon("sparkle", "ic-20")}4축 평가</h2>
          ${P.radar(c)}
        </div>
      </section>

      <div class="rp-body">
        <nav class="rp-side" aria-label="리포트 목차">
          <p class="rp-side-title">목차</p>
          <ul class="rp-side-secs">
            ${secs.map(([id, t, ic], i) => `<li><a href="#${id}" data-jump="${id}" data-spy="${id}" class="${i === 0 ? "is-active" : ""}">${icon(ic, "ic-18")}${t}${i && c.locked ? icon("lock", "ic-16 rp-side-lock") : ""}</a></li>`).join("")}
          </ul>
          <p class="rp-side-title">10챕터 바로가기</p>
          <ol class="rp-side-chs">
            ${chs.map(([no, t]) => `<li><a href="#ch-${no}" data-chapter="ch-${no}"><span class="num">${no}</span>${t}</a></li>`).join("")}
          </ol>
        </nav>

        <div class="rp-main">
          <section class="rp-sec" id="sec-score">
            ${P.scoreHead()}
            ${P.axisList(c)}
          </section>

          ${P.lock(c, `<section class="rp-sec" id="sec-price">
            ${P.priceHead(c)}
            ${P.priceTrio(c)}
            <div class="dk-2col">
              ${P.scatter(c)}
              ${P.trend(c, "")}
            </div>
          </section>

          <section class="rp-sec" id="sec-rights">
            ${P.rights(c)}
          </section>

          <section class="rp-sec" id="sec-use">
            ${P.use(c)}
          </section>

          <section class="rp-sec" id="sec-chapters">
            ${P.chapters({ ...c, wide: true })}
          </section>`)}

          ${P.foot(c)}
        </div>
      </div>
    </div>`;
  },

  /* 등급 구간 막대: 5등급, 색은 3단계 의미만 */
  gradeScale(score) {
    const G = [...DATA.report.grades].reverse(); /* 0→100 */
    return `<div class="grade-scale" aria-hidden="true">
      <div class="grade-bar">${G.map(g => `<span class="tone-${TONE.of(g.min)} ${score >= g.min && score <= g.max ? "is-on" : ""}" style="flex:${g.max - g.min + 1}">${g.name}</span>`).join("")}
      <i class="grade-marker" style="left:${score}%"></i></div>
    </div>`;
  },

  chapters(R, axes, total, m) {
    /* PC: 닫힌 챕터 오른쪽에 핵심 숫자 1개 (모바일 HTML 은 그대로) */
    const acc = (no, title, sub, body, open = false) => `<details class="acc" ${open ? "open" : ""} id="ch-${no}">
      <summary><span class="acc-no num">${no}</span><span class="acc-text"><b>${title}</b><span>${sub}</span></span>${m.wide && keys[no] ? `<span class="acc-key">${keys[no]}</span>` : ""}${icon("chev-d", "chev")}</summary>
      <div class="acc-body">${body}</div></details>`;
    const sigItem = (tone, text) => `<li class="ck tone-${tone}"><span class="light sm">${icon(TONE.icon[tone], "ic-16")}</span><span>${text}</span></li>`;

    /* 세금 계산 (샘플 리포트 산식 재현) */
    const est = Math.round(m.py * R.estPerPy);               /* 추정 매매가(만원) */
    const acq = [["취득세", .04], ["농어촌특별세", .002], ["지방교육세", .004]].map(([n, r]) => [n, r, Math.round(est * r)]);
    const acqSum = acq.reduce((s, a) => s + a[2], 0);
    const holdYear = 7, hold = holdYear * 5;
    const sell = Math.round(est * 1.1);
    const gain = sell - est - acqSum;
    const cgt = Math.round(gain * .16);
    const invest = est + acqSum + hold;
    const net = sell - invest - cgt;
    const eok = v => `${(v / 10000).toFixed(2)}억원`;

    const ckTotal = R.checklist.reduce((s, g) => s + g.items.length, 0);
    const mon = R.monthly, mg = ((mon.values[mon.values.length - 1] / mon.values[0] - 1) * 100).toFixed(1);
    const directAvg = m.directAvg;
    const neutral = arr => `<ul class="dash-list">${arr.map(t => `<li>${t}</li>`).join("")}</ul>`;
    const items = Object.fromEntries(axes[0].items.map(i => [i.name, i]));
    const near = R.facilities.filter(f => f.km !== null).sort((a, b) => a.km - b.km)[0];
    const liens = R.registry.filter(r => !r.cancelled).length;
    const kt = t => `<span class="acc-key-txt num">${t}</span>`;
    const keys = {
      "01": toneBadge(TONE.of(total), `${total}점 ${TONE.label[TONE.of(total)]}`, "num"),
      "02": kt(`4축 ${axes.map(a => a.score).join(" · ")}`),
      "03": kt(`${near.type} ${near.km}km`),
      "04": kt(`추정 ${R.estPerPy.toFixed(1)}만원/평`),
      "05": `<span class="badge tone-good num">${icon("arrow-up")}+${mg}%</span>`,
      "06": liens ? toneBadge("risk", `${RIGHTS.label.risk} ${liens}`, "num") : toneBadge("good", RIGHTS.label.good),
      "07": useBadge(R.useOverall),
      "08": kt(`순수익 ${fmt.man(net)}`),
      "09": kt(`<b data-ck-key>0</b> / ${ckTotal} 확인`),
      "10": kt(`출처 ${R.sources.length}종`)
    };

    return [
      acc("01", "종합 요약", "AI 종합 평가 · 핵심 장점 · 확인할 점", `
        <div class="quote">${R.summary}</div>
        <div><h4 class="h4">핵심 장점</h4><ul class="ck-list">${R.strengths.map(s => sigItem("good", s)).join("")}</ul></div>
        <div><h4 class="h4">확인할 점</h4><ul class="ck-list">${R.checks.map(c => sigItem(c.tone, c.t)).join("")}</ul></div>`),

      acc("02", "점수 분석", "반영 비중 · 세부 평가 항목 · 등급 기준", `
        <div><h4 class="h4">축별 반영 비중</h4>
          <p class="caption" style="margin-bottom:8px">세부 항목의 좋음·보통·주의는 4축과 같은 규칙(100점 환산 후 65점·50점 기준)으로 판정해요. 토지 특성에 따라 기본 비중을 조정했어요. 종합 ${total}점 = 4축 점수 × 반영 비중의 합</p>
          <table class="tbl"><thead><tr><th scope="col">축</th><th scope="col">점수</th><th scope="col">기본</th><th scope="col">최종 비중</th></tr></thead>
          <tbody>${axes.map(a => { const d = Math.round((a.weight - a.base) * 10) / 10; return `<tr><td>${a.name}</td><td class="num">${a.score}점</td><td class="num">${a.base}%</td><td class="num"><b>${a.weight}%</b> <span class="delta ${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"}${Math.abs(d)}</span></td></tr>`; }).join("")}</tbody></table>
          <p class="quote sm">${R.weightNote}</p>
          <div class="tag-wrap">${R.factors.map(f => `<span class="badge ${f.k ? "badge-navy" : "badge-outline"}">${f.t}</span>`).join("")}</div>
        </div>
        <div><h4 class="h4">세부 평가 항목</h4>
          ${axes.map(a => `<div class="sub-axis"><p class="sub-axis-name">${a.name} <span class="num">${a.score}점</span></p>
            <ul class="ck-list">${a.items.map(it => { const t = TONE.ofItem(it); return `<li class="ck tone-${t}"><span class="light sm">${icon(TONE.icon[t], "ic-16")}</span><span><b>${it.name}</b> <span class="muted">${it.value}</span></span><span class="ck-state">${TONE.label[t]}</span></li>`; }).join("")}</ul></div>`).join("")}
        </div>
        <div><h4 class="h4">등급 기준 (100점)</h4>
          <ul class="grade-list">${R.grades.map(g => `<li class="tone-${TONE.of(g.min)} ${total >= g.min && total <= g.max ? "is-on" : ""}"><span class="badge tone-${TONE.of(g.min)}">${g.name}</span><span class="num">${g.min === 0 ? "35점 미만" : `${g.min}~${g.max}점`}</span><p>${g.mean}</p></li>`).join("")}</ul>
        </div>`),

      acc("03", "입지·주변 환경", "위치 · 필지 기본 정보 · 인근 시설 · 인근 직거래", `
        <div class="loc-map">${this.locMap()}<span class="loc-coord num">위도 ${R.lat}, 경도 ${R.lng}</span></div>
        <p class="caption">${icon("info", "ic-16")}점선 경계는 시제품 예시예요. 실제 서비스는 연속지적도 경계를 써요.</p>
        <dl class="kv">
          <div class="kv-row"><dt>PNU</dt><dd class="num">${R.pnu}</dd></div>
          <div class="kv-row"><dt>소재지</dt><dd>${R.addr}</dd></div>
          <div class="kv-row"><dt>지목 · 면적</dt><dd class="num">${R.jimok} · ${fmt.m2(R.areaM2)} <small>${fmt.n(m.py)}평</small></dd></div>
          <div class="kv-row"><dt>용도지역</dt><dd>${R.zone}</dd></div>
          <div class="kv-row"><dt>토지이용상황</dt><dd>${R.landUse}</dd></div>
          <div class="kv-row"><dt>지형·도로접면</dt><dd>${R.terrain}</dd></div>
          ${R.road ? `<div class="kv-row"><dt>접한 도로</dt><dd>폭 약 ${R.road.width}m · ${R.road.type} · ${R.road.paved}<small>${R.road.access}</small></dd></div>
          <div class="kv-row"><dt>큰 도로 · IC</dt><dd class="num">${R.road.main.name} ${UI.km(R.road.main.km)} · ${R.road.ic.name} ${UI.km(R.road.ic.km)}<small>포장 진입로(군도)까지 ${UI.km(R.road.entry.km)}</small></dd></div>` : ""}
          <div class="kv-row"><dt>개별공시지가</dt><dd class="num">${fmt.n(R.official)}원/㎡ <small>${R.officialYear}년 기준</small></dd></div>
        </dl>
        <a class="text-link accent" href="#rp-road" data-jump="rp-road">도로 접근성 모식도·거리 막대 보기${icon("chev-r")}</a>
        <div><h4 class="h4">인근 주요 시설 <span class="caption">매물 위치 기준 최단 거리</span></h4>
          <ul class="fac-list">${R.facilities.map(f => { const t = TONE.ofItem(items[f.item]); return `<li>
            <span class="fac-ic">${icon(f.icon, "ic-20")}</span><span class="fac-name"><b>${f.type}</b><small>${f.name}</small></span>
            <span class="fac-km num">${f.km === null ? "없음" : `${f.km}km`}</span><span class="badge tone-${t}">${TONE.label[t]}</span></li>`; }).join("")}</ul>
          <p class="caption" style="margin-top:6px">상태는 02 챕터 입지 세부 항목과 같은 판정이에요.</p>
        </div>
        <div><h4 class="h4">인근 직거래 매물</h4>
          <ul class="near-list">${R.nearby.map(n => `<li><div><b>${n.title}</b><small class="num">${n.sub} · ${fmt.n(n.py)}평</small></div><span class="num">${fmt.man(n.price)}</span></li>`).join("")}</ul>
        </div>`),

      acc("04", "시세 분석 ① 가격 수준", "평당가 비교 · 공시지가", `
        <div><h4 class="h4">평당가 비교 <span class="caption">원/평</span></h4>
          ${Charts.hbar([
            { label: "공시지가 평당", value: m.officialPy, text: fmt.won(m.officialPy) },
            { label: "직거래 매물 평균", value: Math.round(directAvg * 10000), text: fmt.won(Math.round(directAvg * 10000)) },
            { label: "인근 실거래 평균", value: Math.round(m.mean * 10000), text: fmt.won(Math.round(m.mean * 10000)) },
            { label: "이 토지 추정 (실거래 평균 적용)", value: R.estPerPy * 10000, text: fmt.won(R.estPerPy * 10000), hl: true }
          ], 320000)}
          <p class="caption" style="margin-top:8px">직거래 매물 평균은 인근 직거래 3건의 평당가 평균이에요. 호가 데이터는 없어서 비교에서 뺐어요. 실거래 평균 − 공시지가 = <b class="num">${fmt.won(Math.round(m.mean * 10000) - m.officialPy)}</b>.</p>
        </div>`),

      acc("05", "시세 분석 ② 거래 동향", "지역 평당가 월별 추이", `
        <div><div class="card-title-row"><h4 class="h4" style="margin:0">지역 평당가 월별 추이</h4><span class="badge tone-good num">${icon("arrow-up")}+${mg}%</span></div>
          <p class="caption num">${mon.labels[0]}→${mon.labels[mon.labels.length - 1]} · 거래가 없던 달(25.03, 25.06)은 제외 · 세로축은 24만원부터</p>
          <div style="margin-top:8px">${Charts.line({
            labels: mon.labels, values: mon.values, yTicks: [24, 25, 26, 27, 28, 29, 30, 31, 32], fmtY: v => `${v}만`, fmtTip: v => `${v}만원`,
            labelEvery: 4, aria: `지역 평당가 ${mon.labels[0]} ${mon.values[0]}만원에서 ${mon.labels[mon.labels.length - 1]} ${mon.values[mon.values.length - 1]}만원으로 ${mg}% 상승`
          })}</div>
          ${Charts.table(["월", "평당가(만원)"], mon.labels.map((l, i) => [l, mon.values[i]]))}
        </div>
        <a class="text-link accent" href="#sec-price" data-jump="sec-price">인근 실거래 산점도 보기${icon("chev-r")}</a>`),

      acc("06", "권리·서류 확인", "빚(등기부) · 서류 대조 · 건물", `
        <div class="quote">${R.rightsNote}</div>
        <div><h4 class="h4">땅에 걸린 빚 (을구) <span class="badge tone-risk">${icon("alert")}${RIGHTS.label.risk}</span></h4>
          <ul class="reg-list">${R.registry.map(r => `<li class="${r.cancelled ? "is-cancelled" : ""}">
            <div class="reg-top"><span class="num">순위 ${r.rank}</span><b>${r.purpose}</b>${r.cancelled ? `<span class="badge tone-good">${icon("check")}다 갚음(말소)</span>` : `<span class="badge solid tone-risk">${icon("alert")}${RIGHTS.label.risk} · 아직 남음</span>`}</div>
            <dl><div><dt>권리자</dt><dd>${r.holder}</dd></div><div><dt>채권최고액</dt><dd class="num">${fmt.man(r.amount)}</dd></div><div><dt>접수일</dt><dd class="num">${r.date}</dd></div></dl>
          </li>`).join("")}</ul>
          <div class="tag-wrap" style="margin-top:8px"><span class="badge badge-accent">소유자 ${R.owner.count}명</span><span class="badge">${R.owner.name} · ${R.owner.type}</span><span class="badge">압류·가압류·가처분 없음</span></div>
        </div>
        <div><h4 class="h4">공부 대조 (토지·임야대장) <span class="badge tone-good">${icon("check")}일치</span></h4>
          <table class="tbl"><thead><tr><th scope="col">항목</th><th scope="col">대장</th><th scope="col">조회 데이터</th><th scope="col">판정</th></tr></thead>
          <tbody><tr><td>지목</td><td>임야</td><td>임야</td><td><span class="ok">${icon("check", "ic-16")}일치</span></td></tr>
          <tr><td>면적</td><td class="num">2,256㎡</td><td class="num">2,256㎡</td><td><span class="ok">${icon("check", "ic-16")}일치</span></td></tr></tbody></table>
          <p class="caption num" style="margin-top:6px">현재 소유 ${R.owner.name} · ${R.owner.since} 소유권이전(${R.owner.cause}) · 소유 변동 ${R.owner.changes}건</p>
        </div>
        <div><h4 class="h4">토지 표시 변동 이력</h4>
          <ol class="timeline">${R.landHistory.map(h => `<li><span class="num">${h.date}</span><b class="num">임야 · ${fmt.m2(h.area)}</b><p>${h.note}</p></li>`).join("")}</ol>
        </div>
        <div><h4 class="h4">건축물 현황 <span class="badge">건물 없음</span></h4><p class="body-s"><b class="hl-good">등록된 건물 없음</b> — 빈 땅(나대지)으로 보여요. 철거 비용 걱정 없음.</p></div>`),

      acc("07", "활용 가능성", "필수 인허가 · 주의사항", `
        <div><h4 class="h4">필수 인허가·요건</h4><ol class="num-list">${R.permits.map(p => `<li>${p}</li>`).join("")}</ol></div>
        <div><h4 class="h4">유의사항</h4>${neutral(R.useCautions)}</div>
        <a class="text-link accent" href="#sec-use" data-jump="sec-use">용도별 가능 여부 보기${icon("chev-r")}</a>`),

      acc("08", "세금 시뮬레이션", "취득·보유·양도 5년 추정", `
        <div class="tax-hero"><span>추정 매매가 · 인근 실거래 평균 평당가 기준</span><b class="num">${eok(est)}</b><small class="num">${fmt.m2(R.areaM2)} (${fmt.n(m.py)}평) × ${R.estPerPy}만원</small></div>
        <div class="tax-steps">
          <div class="tax-step"><p class="tax-step-title"><span class="num">1</span>매수 시 · 취득 비용</p><b class="num">${fmt.man(acqSum)}</b>
            <dl>${acq.map(a => `<div><dt>${a[0]} <span class="num">${+(a[1] * 100).toFixed(1)}%</span></dt><dd class="num">${fmt.man(a[2])}</dd></div>`).join("")}</dl></div>
          <div class="tax-step"><p class="tax-step-title"><span class="num">2</span>5년 보유 · 누적</p><b class="num">${fmt.man(hold)}</b>
            <dl><div><dt>재산세 (연간)</dt><dd class="num">${fmt.man(holdYear)}</dd></div><div><dt>종부세 (연간)</dt><dd class="num">0원</dd></div><div><dt>공시지가 합산</dt><dd class="num">${fmt.man(Math.round(R.official * R.areaM2 / 10000))}</dd></div></dl></div>
          <div class="tax-step"><p class="tax-step-title"><span class="num">3</span>5년 후 매도 · 양도세</p><b class="num">${fmt.man(cgt)}</b>
            <dl><div><dt>추정 매도가 <span class="num">+10%</span></dt><dd class="num">${eok(sell)}</dd></div><div><dt>양도차익</dt><dd class="num">${fmt.man(gain)}</dd></div><div><dt>적용세율</dt><dd class="num">16%</dd></div></dl></div>
        </div>
        <dl class="kv tax-sum">
          <div class="kv-row"><dt>총 투입 비용</dt><dd class="num">${eok(invest)}<small>매매가 + 취득비용 + 보유세</small></dd></div>
          <div class="kv-row"><dt>추정 매도가</dt><dd class="num">${eok(sell)}</dd></div>
          <div class="kv-row"><dt>양도세</dt><dd class="num">${fmt.man(cgt)}</dd></div>
          <div class="kv-row total"><dt>5년 순수익 (추정)</dt><dd class="num">${fmt.man(net)}</dd></div>
        </dl>
        <p class="caption">비사업용 토지로 가정해 양도세에 10%p 가산을 적용했어요(사업용 인정 시 기본세율). 실제 세금은 다른 부동산 합산·감면 조건에 따라 달라져요.</p>`),

      acc("09", "현장 확인 체크리스트", `서류로 알기 어려운 ${ckTotal}개 항목`, `
        <div class="ck-progress"><div><b class="num" data-ck-count>0</b><span class="num"> / ${ckTotal} 확인</span></div><div class="ck-bar"><i data-ck-bar style="width:0%"></i></div></div>
        ${R.checklist.map((g, gi) => `<fieldset class="ck-group"><legend>${g.group} <span class="num">${g.items.length}</span></legend>
          ${g.items.map(([t, req], i) => `<label class="ck-row"><input type="checkbox" data-ck><span class="box" aria-hidden="true">${icon("check", "ic-16")}</span><span>${t}${req ? ` <span class="req">필수</span>` : ""}</span></label>`).join("")}
        </fieldset>`).join("")}
        <div><h4 class="h4">방문 전 준비물</h4><div class="tag-wrap">${R.prepare.map(p => `<span class="badge badge-outline">${p}</span>`).join("")}</div></div>`),

      acc("10", "결론 및 면책사항", "AI 매수 검토 가이드 · 반드시 확인 · 데이터 출처", `
        <div class="final">
          <p>“${R.conclusion}”</p>
          <span class="badge badge-lg tone-${TONE.of(total)}">${icon(TONE.icon[TONE.of(total)])}종합 ${total}점 · ${TONE.label[TONE.of(total)]}</span>
        </div>
        <div><h4 class="h4">AI 매수 검토 가이드</h4><div class="quote">${R.guide}</div></div>
        <div><h4 class="h4">투자 결정 전 반드시 확인</h4><ol class="num-list">${R.mustCheck.map(c => `<li>${c}</li>`).join("")}</ol></div>
        <div><h4 class="h4">면책사항</h4><ul class="dash-list">${R.disclaimer.map(d => `<li>${d}</li>`).join("")}</ul></div>
        <div><h4 class="h4">사용 데이터 출처</h4><div class="tag-wrap">${R.sources.map(s => `<span class="badge badge-outline">${s}</span>`).join("")}</div></div>`)
    ].join("");
  },

  locMap() {
    return `<svg viewBox="0 0 350 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="대상지 위치 지도 (예시)">
      <rect width="350" height="200" fill="#E8EEDF"/>
      <g fill="#D3E2C6"><path d="M0 0 H350 V40 C280 60 220 30 160 50 C100 70 50 40 0 60 Z"/><path d="M0 150 C60 130 120 170 200 150 C260 135 310 160 350 150 V200 H0 Z"/></g>
      <path d="M0 18 C60 10 100 30 150 22" stroke="#BFD9EE" stroke-width="14" fill="none"/>
      <path d="M290 0 C280 60 300 120 286 200" stroke="#fff" stroke-width="7" fill="none"/>
      <path d="M286 120 C230 118 200 140 150 150" stroke="#fff" stroke-width="4" fill="none"/>
      <path d="M140 82 L204 70 L222 112 L194 140 L132 126 Z" fill="var(--accent-600)" fill-opacity=".14" stroke="var(--accent-600)" stroke-width="2" stroke-dasharray="6 4"/>
      <circle cx="176" cy="104" r="7" fill="var(--accent-600)" stroke="#fff" stroke-width="3"/>
      <g font-size="15" font-weight="600" fill="#3B4452" font-family="Pretendard Variable, sans-serif"><text x="280" y="76" text-anchor="end">시골나그네</text><text x="16" y="188">청일면</text></g>
    </svg>`;
  },

  mount(view) {
    /* 모바일: 상단 칩 내비(.rp-nav) / PC: 왼쪽 목차(.rp-side) */
    const wide = !!$(".rp-side", view);
    const nav = $(".rp-nav, .rp-side", view);
    /* PC 는 왼쪽 목차라 24px, 태블릿처럼 목차가 위에 붙는 폭이면 그 높이만큼 */
    const ab = $(".appbar", view);
    /* 모바일: 앱바 + 섹션 칩 실제 높이 (글씨를 키우면 둘 다 커짐) */
    const offset = () => !wide ? (ab ? ab.offsetHeight : 56) + nav.offsetHeight + 8 : nav.offsetHeight < 120 ? nav.offsetHeight + 16 : 24;
    const zone = $("#pw-zone", view);
    const jump = id => {
      let t = $("#" + id, view);
      if (!t) return;
      /* 비회원: 잠긴 곳으로 가는 링크는 자물쇠 카드로 */
      if (zone && zone.contains(t)) t = zone;
      const top = t.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - offset();
      view.scrollTo({ top, behavior: "smooth" });
    };
    view.addEventListener("click", e => {
      const ch = e.target.closest("[data-chapter]");
      if (ch && zone) { e.preventDefault(); jump(ch.dataset.chapter); return; }
      if (ch) { e.preventDefault(); const d = $("#" + ch.dataset.chapter, view); d.open = true; jump(ch.dataset.chapter); $("summary", d).focus({ preventScroll: true }); return; }
      const a = e.target.closest("[data-jump]");
      if (!a) return;
      e.preventDefault();
      jump(a.dataset.jump);
    });
    /* 스크롤 위치에 따라 섹션 칩(목차) 활성화 */
    const secs = ["sec-score", "sec-price", "sec-rights", "sec-use", "sec-chapters"].map(id => { const el = $("#" + id, view); return zone && zone.contains(el) ? zone : el; });
    const chips = wide ? $$("[data-spy]", nav) : $$(".chip", nav);
    view.addEventListener("scroll", () => {
      const vt = view.getBoundingClientRect().top + (wide ? 160 : offset() + 20);
      let idx = 0;
      secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= vt) idx = i; });
      /* 맨 아래까지 내리면 마지막 섹션 */
      if (wide && view.scrollTop + view.clientHeight >= view.scrollHeight - 4) idx = secs.length - 1;
      if (zone && idx > 0) idx = 1; /* 비회원: 잠긴 곳은 첫 잠금 칩 하나만 표시 */
      chips.forEach((c, i) => { c.classList.toggle("is-active", i === idx); if (wide) { if (i === idx) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); } });
      if (!wide) nav.classList.toggle("is-stuck", nav.getBoundingClientRect().top - view.getBoundingClientRect().top <= 57);
    }, { passive: true });
    /* 모든 챕터 펼치기 */
    const ex = $("[data-expand-all]", view);
    const accs = $$(".chapters .acc", view);
    const syncEx = () => { $("span", ex).textContent = accs.every(d => d.open) ? "모든 챕터 접기" : "모든 챕터 펼치기"; };
    ex.addEventListener("click", () => {
      const open = accs.every(d => d.open);
      accs.forEach(d => d.open = !open);
      syncEx();
    });
    accs.forEach(d => d.addEventListener("toggle", syncEx));
    /* 체크리스트 진행률 */
    const cks = $$("[data-ck]", view), cc = $("[data-ck-count]", view), cb = $("[data-ck-bar]", view);
    cks.forEach(c => c.addEventListener("change", () => {
      const n = cks.filter(x => x.checked).length;
      cc.textContent = n; cb.style.width = (n / cks.length * 100) + "%";
      const ck = $("[data-ck-key]", view);
      if (ck) ck.textContent = n;
    }));
    /* 비회원: 자물쇠 카드가 화면에 들어오면 한 번 안내 팝업 (‘다음에 결제할게요’로 닫기) */
    if (zone && window.IntersectionObserver) {
      const card = $(".pw-card", view);
      const io = new IntersectionObserver(es => {
        if (es.some(x => x.isIntersecting) && card.isConnected) { io.disconnect(); if (!$("#overlay-root .overlay")) Paywall.popup(); }
      }, { root: view, threshold: 0.35 });
      io.observe(card);
    }
    /* 잠금 버튼 (하단 바는 화면 밖 device 로 옮겨지므로 요소에 직접 연결) */
    $$("[data-pw-open]", view).forEach(b => b.addEventListener("click", e => { e.preventDefault(); Paywall.popup(); }));
    const consult = $("[data-consult]", view);
    if (consult) consult.addEventListener("click", () => UI.sheet({
      title: "전문가 상담 신청",
      body: `<p class="muted" style="margin-bottom:16px">이 리포트를 바탕으로 상담할 분야를 골라 주세요.</p>
        <div class="radio-list" role="radiogroup" aria-label="상담 분야">
          ${["근저당 말소 · 계약 (법무사)", "산지전용 · 인허가 (토목설계)", "세금 (세무사)", "시세 · 매수가 협상 (공인중개사)"].map((t, i) => `<button role="radio" aria-checked="${i === 0}">${t}${icon("check")}</button>`).join("")}
        </div>`,
      foot: `<button class="btn btn-primary btn-lg btn-block" data-close data-toast="상담 신청이 접수됐어요 (시제품)">상담 신청하기</button>`,
      onMount(el) { el.addEventListener("click", e => { const b = e.target.closest("[role=radio]"); if (b) $$("[role=radio]", el).forEach(x => x.setAttribute("aria-checked", x === b)); }); }
    }));
  }
};
