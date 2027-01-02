/* =========================================================
   v1.4 · 내 정보 · 설정 · 결제 정보 관리 · 회원가입 · 멤버십 안내
   - 결제·카드·회원 상태는 모두 가상(localStorage). 실제 결제·카드 확인은 하지 않음
   - 카드 번호는 끝 4자리와 카드사 이름만 저장
   ========================================================= */

/* PC: 좁은 가운데 본문으로 감싸기 */
const narrowPage = (title, sub, body) => `<div class="dk-page dk-narrow">
    <header class="dk-head"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</header>
    ${body}
  </div>${wideFooter()}`;

/* 메뉴 한 줄 (링크 또는 안내 토스트) */
const menuRow = ([ic, t, href, sub]) => href
  ? `<li><a href="${href}">${icon(ic, "ic-20")}<span>${t}${sub ? `<small>${sub}</small>` : ""}</span>${icon("chev-r", "ic-18")}</a></li>`
  : `<li><button data-toast="${t}: 시제품에서는 준비 중이에요">${icon(ic, "ic-20")}<span>${t}${sub ? `<small>${sub}</small>` : ""}</span>${icon("chev-r", "ic-18")}</button></li>`;

/* ---------- 멤버십 안내 팝업 · 결제(가상) ---------- */
const Paywall = {
  popup(reason) {
    UI.sheet({
      title: "멤버십을 결제하면 더 많은 정보를 알 수 있어요", label: "멤버십 안내", cls: "pw-sheet",
      body: `<div class="pw-pop">
          <span class="pw-lock lg">${icon("lock")}</span>
          <p class="pw-reason">${reason || "시세 분석 · 권리 신호등 · 도로와 활용 · 세금 · 현장 체크리스트까지 리포트 전체를 볼 수 있어요."}</p>
          <ul class="pw-benefits">${Member.benefits.slice(0, 4).map(([i, t, d]) => `<li>${icon(i, "ic-20")}<span><b>${t}</b><small>${d}</small></span></li>`).join("")}</ul>
          <p class="pw-price">월 <b class="num">${fmt.n(Member.price)}원</b> · 언제든 해지할 수 있어요</p>
        </div>`,
      foot: `<div class="pw-foot">
          <button class="btn btn-primary btn-lg btn-block" data-pw-go>${icon("crown", "ic-20")}멤버십 결제하기</button>
          <button class="pw-later" data-close>다음에 결제할게요</button>
        </div>`,
      onMount(el, close) {
        $("[data-pw-go]", el).addEventListener("click", () => { close(false); setTimeout(() => Paywall.checkout(), 0); });
      }
    });
  },
  /* 결제 시트: 등록한 카드 고르기 → ‘결제하기’(가상) → 회원으로 */
  checkout(pick) {
    const cards = Cards.get();
    let sel = pick || (cards.find(c => c.main) || cards[0] || {}).id;
    UI.sheet({
      title: "멤버십 결제", label: "멤버십 결제",
      body: `<div class="pw-plan"><span>${icon("crown", "ic-20")}땅앤땅 멤버십</span><b class="num">월 ${fmt.n(Member.price)}원</b><small>AI 리포트 전체 · AI 진단 월 10회 · PDF 저장</small></div>
        <h3 class="sheet-sub">결제할 카드</h3>
        ${cards.length ? `<div class="radio-list card-pick" role="radiogroup" aria-label="결제할 카드">${cards.map(c => `<button role="radio" aria-checked="${c.id === sel}" data-pick="${c.id}">${icon("card", "ic-20")}<span class="card-pick-name"><b>${esc(c.brand)}</b><small class="num">${Cards.masked(c)}</small></span>${icon("check")}</button>`).join("")}</div>`
          : `<p class="pw-nocard">${icon("info", "ic-18")}등록한 카드가 없어요. 카드를 먼저 추가해 주세요.</p>`}
        <button type="button" class="btn btn-secondary btn-block" style="margin-top:12px" data-pw-addcard>${icon("plus", "ic-18")}새 카드 추가</button>
        <p class="caption" style="margin-top:12px">시제품이라 실제 결제는 일어나지 않아요. 누르면 바로 ‘회원’으로 바뀌고, 설정 &gt; 시연 설정에서 되돌릴 수 있어요.</p>`,
      foot: `<button class="btn btn-primary btn-lg btn-block" data-pw-pay ${cards.length ? "" : "disabled"}>${fmt.n(Member.price)}원 결제하기</button>`,
      onMount(el, close) {
        el.addEventListener("click", e => {
          const p = e.target.closest("[data-pick]");
          if (p) { sel = p.dataset.pick; $$("[data-pick]", el).forEach(x => x.setAttribute("aria-checked", x === p)); }
          if (e.target.closest("[data-pw-addcard]")) { close(false); setTimeout(() => openAddCard(c => Paywall.checkout(c.id)), 0); }
          const pay = e.target.closest("[data-pw-pay]");
          if (pay && !pay.disabled) {
            pay.disabled = true; pay.textContent = "결제하는 중…";
            setTimeout(() => { close(false); Member.set(true); UI.toast("멤버십 회원이 됐어요 (시제품 · 실제 결제 없음)"); }, 700);
          }
        });
      }
    });
  }
};

/* ---------- 카드 입력 폼 (결제 정보 관리 · 회원가입 공용) ---------- */
function cardFormHTML(px) {
  return `<div class="card-form" data-card-form="${px}">
    <div class="card-visual" aria-hidden="true"><span class="cv-brand" data-cv-brand>카드</span><span class="cv-num num" data-cv-num>•••• •••• •••• ••••</span><span class="cv-exp num" data-cv-exp>MM/YY</span></div>
    <div class="field"><label for="${px}-num">카드 번호 <span class="req-mark">필수</span></label>
      <input id="${px}-num" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="19" aria-describedby="${px}-num-err">
      <p class="field-err" id="${px}-num-err" hidden>카드 번호 16자리를 확인해 주세요</p></div>
    <div class="field"><label for="${px}-exp">유효기간 (월/년) <span class="req-mark">필수</span></label>
      <input id="${px}-exp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY  예) 08/29" maxlength="5" aria-describedby="${px}-exp-err">
      <p class="field-err" id="${px}-exp-err" hidden>유효기간을 확인해 주세요 (예: 08/29)</p></div>
    <div class="field"><label for="${px}-nick">카드 별명 (선택)</label><input id="${px}-nick" maxlength="12" placeholder="예) 생활비 카드"></div>
    <p class="card-safe">${icon("shield", "ic-18")}<span>시제품이라 실제 카드 확인·결제는 하지 않아요. 카드 번호는 <b>끝 4자리만</b> 이 기기에 저장돼요. 비밀번호·CVC는 묻지 않아요.</span></p>
  </div>`;
}
function bindCardForm(root, px) {
  const num = $(`#${px}-num`, root), exp = $(`#${px}-exp`, root), nick = $(`#${px}-nick`, root);
  const vis = () => {
    const d = num.value.replace(/\D/g, "");
    $("[data-cv-num]", root).textContent = d.length >= 4 ? `•••• •••• •••• ${d.slice(-4)}` : "•••• •••• •••• ••••";
    $("[data-cv-brand]", root).textContent = d ? Cards.brand(d) : "카드";
    $("[data-cv-exp]", root).textContent = exp.value || "MM/YY";
  };
  const err = (inp, show) => { inp.setAttribute("aria-invalid", show); $(`#${inp.id}-err`, root).hidden = !show; };
  num.addEventListener("input", () => { const d = num.value.replace(/\D/g, "").slice(0, 16); num.value = d.replace(/(\d{4})(?=\d)/g, "$1 "); err(num, false); vis(); });
  exp.addEventListener("input", () => { let d = exp.value.replace(/\D/g, "").slice(0, 4); if (d.length > 2) d = d.slice(0, 2) + "/" + d.slice(2); exp.value = d; err(exp, false); vis(); });
  /* 맞으면 { num, exp, nick }, 틀리면 칸 아래 안내 + null */
  return () => {
    const d = num.value.replace(/\D/g, ""), m = exp.value.match(/^(\d{2})\/(\d{2})$/);
    const now = new Date(), yy = now.getFullYear() % 100, mm = now.getMonth() + 1;
    const okNum = d.length >= 15 && d.length <= 16;
    const okExp = !!m && +m[1] >= 1 && +m[1] <= 12 && (+m[2] > yy || (+m[2] === yy && +m[1] >= mm)) && +m[2] <= yy + 20;
    err(num, !okNum); err(exp, !okExp);
    if (!okNum) { num.focus(); return null; }
    if (!okExp) { exp.focus(); return null; }
    return { num: d, exp: exp.value, nick: nick.value.trim() };
  };
}
function openAddCard(onDone) {
  UI.sheet({
    title: "카드 추가", label: "카드 추가", cls: "sheet-tall",
    body: cardFormHTML("ac"),
    foot: `<button class="btn btn-primary btn-lg btn-block" data-ac-save>${icon("card", "ic-20")}카드 등록하기</button>`,
    onMount(el, close) {
      const check = bindCardForm(el, "ac");
      $("[data-ac-save]", el).addEventListener("click", () => {
        const v = check();
        if (!v) return;
        const c = Cards.add(v);
        close(false);
        UI.toast(`${c.brand} ••${c.last4} 카드를 등록했어요`);
        if (onDone) setTimeout(() => onDone(c), 0); else App.rerender(true);
      });
    }
  });
}

/* ---------- 멤버십 상태 카드 (내 정보 · 결제 정보 관리) ---------- */
function memberCard(compact = false) {
  const on = Member.is(), main = Cards.get().find(c => c.main);
  if (on) return `<div class="member-card is-on card card-pad">
      <div class="member-top"><span class="member-ic">${icon("crown")}</span><div><b>멤버십 이용 중</b><p class="num">월 ${fmt.n(Member.price)}원${main ? ` · ${esc(main.brand)} ••${main.last4}` : ""}</p></div></div>
      <p class="member-note">AI 리포트 전체 · AI 진단 월 10회 · PDF 저장을 쓸 수 있어요.</p>
      ${compact ? `<a class="btn btn-secondary btn-block" href="#/payment">${icon("card", "ic-18")}멤버십·결제 정보 보기</a>` : ""}
    </div>`;
  return `<div class="member-card card card-pad">
      <div class="member-top"><span class="member-ic">${icon("crown")}</span><div><b>멤버십으로 더 많이 보기</b><p>지금은 <b>일반 회원</b>이에요</p></div></div>
      <ul class="member-mini">${Member.benefits.slice(0, 3).map(([i, t]) => `<li>${icon("check", "ic-16")}${t}</li>`).join("")}</ul>
      <button class="btn btn-primary btn-block" data-member-join>${icon("crown", "ic-18")}월 ${fmt.n(Member.price)}원 · 멤버십 시작하기</button>
    </div>`;
}
const bindMemberJoin = view => view.addEventListener("click", e => { if (e.target.closest("[data-member-join]")) Paywall.checkout(); });

/* =========================================================
   6. 내 정보
   ========================================================= */
const MeScreen = {
  tab: "me",
  profile() {
    const on = Member.is();
    return `<div class="profile card card-pad">
        <span class="agent-avatar lg" aria-hidden="true">${icon("user")}</span>
        <div><b>땅찾는사람 님</b><p>${on ? `<span class="badge badge-accent">${icon("crown")}멤버십 회원</span>` : "일반 회원"}</p><p>land****@example.com</p></div>
        <button class="btn btn-secondary" data-toast="프로필 수정: 시제품에서는 준비 중이에요" style="padding:0 14px">수정</button>
      </div>
      <div class="me-stats card">
        <a href="#/saved"><b class="num">${Store.get().length}</b><span>관심 매물</span></a>
        <a href="#/ai"><b class="num">1</b><span>AI 리포트</span></a>
        <button data-toast="${Store.inquiries() ? `문의 ${Store.inquiries()}건이 접수돼 있어요 (시제품)` : "문의 내역이 없어요"}"><b class="num">${Store.inquiries()}</b><span>문의 내역</span></button>
      </div>`;
  },
  menus() {
    const n = Cards.get().length;
    return `<h2 class="me-h">내 활동 · 결제</h2>
      <ul class="menu card">
        ${[["card", "결제 정보 관리", "#/payment", n ? `카드 ${n}장 · 멤버십 혜택` : "등록한 카드 없음 · 멤버십 혜택"], ["edit", "내가 등록한 매물"], ["file", "토지문서 발급 내역"], ["help", "고객센터 · 자주 묻는 질문"], ["info", "약관 및 개인정보 처리방침"]].map(menuRow).join("")}
      </ul>
      <h2 class="me-h">설정</h2>
      <ul class="menu card">
        ${menuRow(["settings", "설정", "#/settings", `글씨 크기 ${TextSize.get() === "lg" ? "크게" : "보통"} · 알림 · 시연 모드`])}
      </ul>`;
  },
  render() {
    return `${UI.appbar({ title: "내 정보", back: false, left: true, right: `<a class="icon-btn" href="#/settings" aria-label="설정">${icon("settings")}</a>` })}
    <section class="section" style="padding-top:8px">${MeScreen.profile()}</section>
    <section class="section">${memberCard(true)}</section>
    <section class="section">
      ${MeScreen.menus()}
      <button class="btn btn-ghost btn-block" style="margin-top:12px;color:var(--gray-600)" data-toast="로그아웃 (시제품)">로그아웃</button>
      <p class="caption" style="text-align:center;margin-top:8px">땅앤땅 시제품 v1.4 · 공모전 제출용</p>
    </section>`;
  },
  renderWide() {
    return narrowPage("내 정보", "", `<div class="dk-me-grid">
        <div>${MeScreen.profile()}<div style="margin-top:12px">${memberCard(true)}</div></div>
        <div>${MeScreen.menus()}
          <button class="btn btn-ghost btn-block" style="margin-top:12px;color:var(--gray-600)" data-toast="로그아웃 (시제품)">로그아웃</button></div>
      </div>`);
  },
  mount: bindMemberJoin
};

/* =========================================================
   7. 설정 (내 정보 > 설정): 글씨 크기 · 알림 · 시연 설정
   ========================================================= */
const SettingsScreen = {
  tab: "me", sub: true,
  /* 글씨 크기: 보통 / 크게 (휴대폰·브라우저 글씨 크기 설정 위에 한 단계 더) */
  textCard() {
    const v = TextSize.get();
    return `<div class="ts-card card card-pad">
      <div class="ts-card-head"><h2>글씨 크기</h2><p>글씨가 작게 느껴지면 ‘크게’를 눌러 보세요. 휴대폰 글씨 크기 설정도 그대로 따라가요.</p></div>
      <div class="ts-options" role="radiogroup" aria-label="글씨 크기">
        ${[["md", "보통", "가나다 17"], ["lg", "크게", "가나다 19"]].map(([k, name]) => `<button type="button" role="radio" id="ts-${k}" class="ts-opt ts-opt-${k}" data-textsize="${k}" aria-checked="${v === k}"><span class="ts-opt-sample" aria-hidden="true">가</span><span>${name}</span>${icon("check", "ic-18")}</button>`).join("")}
      </div>
    </div>`;
  },
  notifyCard() {
    const p = Prefs.get();
    return `<div class="card set-card">
      <h2 class="set-h">알림</h2>
      <ul class="switch-list">${Prefs.items.map(([k, t]) => `<li><span id="sw-${k}-l">${t}</span><button type="button" role="switch" class="switch" id="sw-${k}" data-pref="${k}" aria-checked="${!!p[k]}" aria-labelledby="sw-${k}-l"><span class="switch-knob"></span><span class="switch-txt" aria-hidden="true">${p[k] ? "켜짐" : "꺼짐"}</span></button></li>`).join("")}</ul>
      <p class="caption set-note">시제품이라 실제 알림은 오지 않아요.</p>
    </div>`;
  },
  demoCard() {
    const on = Member.is();
    return `<div class="card set-card demo-card">
      <h2 class="set-h">${icon("monitor", "ic-20")}시연 설정 <small>발표·시연용</small></h2>
      <p class="set-desc">멤버십 회원과 비회원 화면을 바로 바꿔 볼 수 있어요. 비회원은 AI 리포트에서 4축 평가 아래가 흐리게 잠겨요.</p>
      <div class="ts-options" role="radiogroup" aria-label="멤버십 상태 (시연)">
        ${[[false, "비회원으로 보기", "lock", "리포트 일부 잠금"], [true, "회원으로 보기", "crown", "리포트 전체 보기"]].map(([v, t, ic, d]) => `<button type="button" role="radio" id="dm-${v ? "on" : "off"}" class="ts-opt demo-opt" data-demo-member="${v ? 1 : 0}" aria-checked="${on === v}"><span class="ts-opt-sample" aria-hidden="true">${icon(ic, "ic-20")}</span><span>${t}<small>${d}</small></span>${icon("check", "ic-18")}</button>`).join("")}
      </div>
      <div class="demo-links">
        <a class="btn btn-secondary" href="#/report/1">${icon("file", "ic-18")}AI 리포트에서 확인</a>
        <a class="btn btn-secondary" href="#/signup">${icon("user", "ic-18")}회원가입 화면 보기</a>
        <button type="button" class="btn btn-ghost" data-demo-reset>${icon("refresh", "ic-18")}시연 데이터 처음으로</button>
      </div>
    </div>`;
  },
  body() {
    return `${SettingsScreen.textCard()}${SettingsScreen.notifyCard()}${SettingsScreen.demoCard()}
      <ul class="menu card set-card">${[["info", "약관 및 개인정보 처리방침"], ["help", "앱 버전 · v1.4 (시제품)"]].map(menuRow).join("")}</ul>`;
  },
  render() { return `${UI.appbar({ title: "설정" })}<section class="section set-stack" style="padding-top:8px">${SettingsScreen.body()}</section>`; },
  renderWide() { return narrowPage("설정", "글씨 크기 · 알림 · 시연 설정", `<div class="set-stack dk-set">${SettingsScreen.body()}</div>`); },
  mount(view) {
    view.addEventListener("click", e => {
      const sw = e.target.closest("[data-pref]");
      if (sw) { const on = Prefs.toggle(sw.dataset.pref); sw.setAttribute("aria-checked", on); $(".switch-txt", sw).textContent = on ? "켜짐" : "꺼짐"; UI.toast(on ? "알림을 켰어요" : "알림을 껐어요"); }
      const dm = e.target.closest("[data-demo-member]");
      if (dm) {
        const on = dm.dataset.demoMember === "1";
        Member.set(on); /* member:change → 화면 다시 그림 */
        const again = document.getElementById(on ? "dm-on" : "dm-off");
        if (again) again.focus({ preventScroll: true });
        UI.toast(on ? "시연: 멤버십 회원 화면으로 바꿨어요" : "시연: 비회원 화면으로 바꿨어요");
      }
      const rs = e.target.closest("[data-demo-reset]");
      if (rs) {
        if (!rs.classList.contains("is-confirm")) { rs.classList.add("is-confirm"); rs.innerHTML = `${icon("refresh", "ic-18")}한 번 더 누르면 처음으로`; return; }
        ["ll_saved_v1", "ll_inq_v1", "ll_member_v1", "ll_cards_v1", "ll_folders_v1", "ll_comments_v1", "ll_prefs_v1"].forEach(k => { try { localStorage.removeItem(k); } catch (err) {} });
        State.folder = "all"; State.compare = [1, 2]; Signup.reset();
        App.rerender(true); UI.toast("관심·카드·댓글·멤버십을 처음 상태로 돌렸어요");
      }
    });
  }
};

/* =========================================================
   8. 결제 정보 관리 (내 정보 > 결제 정보 관리)
   ========================================================= */
const PaymentScreen = {
  tab: "me", sub: true,
  cardsBlock() {
    const cards = Cards.get();
    return `<div class="set-block">
      <div class="section-head"><h2>등록한 카드 <span class="h-count num">${cards.length}</span></h2>
        <button class="btn btn-primary" data-card-add>${icon("plus", "ic-18")}카드 추가</button></div>
      ${cards.length ? `<ul class="pay-cards">${cards.map(c => `<li class="pay-card card">
          <div class="pay-card-vis" aria-hidden="true">${icon("card")}</div>
          <div class="pay-card-info">
            <p><b>${esc(c.brand)}</b>${c.main ? `<span class="badge badge-accent">기본 결제 카드</span>` : ""}</p>
            <p class="num pay-card-num">${Cards.masked(c)}</p>
            <p class="caption num">유효기간 ${esc(c.exp)}${c.nick ? ` · ${esc(c.nick)}` : ""}</p>
          </div>
          <div class="pay-card-act">
            ${c.main ? "" : `<button class="btn btn-secondary" data-card-main="${c.id}" aria-label="${esc(c.brand)} 끝자리 ${c.last4} 기본 카드로">기본으로</button>`}
            <button class="btn btn-ghost pay-del" data-card-del="${c.id}" aria-label="${esc(c.brand)} 끝자리 ${c.last4} 카드 삭제">${icon("trash", "ic-18")}삭제</button>
          </div>
        </li>`).join("")}</ul>`
      : `<div class="empty card">${icon("card")}<b>등록한 카드가 없어요</b>카드를 추가하면 멤버십·AI 진단을 바로 결제할 수 있어요.</div>`}
      <p class="card-safe">${icon("shield", "ic-18")}<span>시제품이라 실제 결제는 일어나지 않아요. 카드 번호는 끝 4자리만 이 기기에 저장돼요.</span></p>
    </div>`;
  },
  benefits() {
    return `<div class="set-block">
      <div class="section-head"><h2>멤버십 혜택</h2><span class="muted num">월 ${fmt.n(Member.price)}원</span></div>
      <ul class="benefit-list card">${Member.benefits.map(([i, t, d]) => `<li><span class="benefit-ic">${icon(i, "ic-20")}</span><span><b>${t}</b><small>${d}</small></span>${Member.is() ? `<span class="badge tone-good">${icon("check")}이용 중</span>` : ""}</li>`).join("")}</ul>
    </div>`;
  },
  body() {
    return `<div class="set-block">${memberCard(false)}${Member.is() ? `<button class="btn btn-ghost btn-block" style="margin-top:8px" data-member-cancel>멤버십 해지하기 (시연)</button>` : ""}</div>
      ${PaymentScreen.cardsBlock()}${PaymentScreen.benefits()}`;
  },
  render() { return `${UI.appbar({ title: "결제 정보 관리" })}<section class="section" style="padding-top:8px">${PaymentScreen.body()}</section>`; },
  renderWide() { return narrowPage("결제 정보 관리", "카드 관리 · 멤버십 혜택 (시제품 · 실제 결제 없음)", `<div class="dk-pay">${PaymentScreen.body()}</div>`); },
  mount(view) {
    bindMemberJoin(view);
    view.addEventListener("click", e => {
      if (e.target.closest("[data-card-add]")) return openAddCard();
      const m = e.target.closest("[data-card-main]");
      if (m) { Cards.makeMain(m.dataset.cardMain); App.rerender(true); UI.toast("기본 결제 카드를 바꿨어요"); return; }
      const d = e.target.closest("[data-card-del]");
      if (d) {
        if (!d.classList.contains("is-confirm")) { d.classList.add("is-confirm"); d.innerHTML = `${icon("trash", "ic-18")}정말 삭제`; return; }
        Cards.remove(d.dataset.cardDel); App.rerender(true); UI.toast("카드를 삭제했어요");
        const add = $("[data-card-add]"); if (add) add.focus({ preventScroll: true });
        return;
      }
      const c = e.target.closest("[data-member-cancel]");
      if (c) { Member.set(false); UI.toast("멤버십을 해지했어요 (시연)"); }
    });
  }
};

/* =========================================================
   9. 회원가입: 약관 → 기본 정보 → 결제정보(카드 추가, ‘다음에 등록하기’로 건너뛰기) → 완료
   ========================================================= */
const Signup = {
  s: null,
  reset() { this.s = { step: 1, agree: { terms: false, privacy: false, mkt: false }, name: "", tel: "", card: null, skipped: false }; },
  get() { if (!this.s) this.reset(); return this.s; }
};
const SignupScreen = {
  tab: "me", sub: true,
  steps: ["약관 동의", "기본 정보", "결제 정보", "가입 완료"],
  progress(step) {
    return `<ol class="su-steps" aria-label="회원가입 ${SignupScreen.steps.length}단계 중 ${step}단계">${SignupScreen.steps.map((t, i) => `<li class="${i + 1 < step ? "is-done" : i + 1 === step ? "is-on" : ""}"${i + 1 === step ? ` aria-current="step"` : ""}><span class="num">${i + 1 < step ? icon("check", "ic-16") : i + 1}</span>${t}</li>`).join("")}</ol>`;
  },
  body() {
    const s = Signup.get();
    const agreeRow = (k, t, req) => `<label class="su-agree"><input type="checkbox" data-agree="${k}" ${s.agree[k] ? "checked" : ""}><span class="box" aria-hidden="true">${icon("check", "ic-16")}</span><span>${t} <span class="${req ? "req-mark" : "opt-mark"}">${req ? "필수" : "선택"}</span></span></label>`;
    const all = s.agree.terms && s.agree.privacy && s.agree.mkt;
    let main = "";
    if (s.step === 1) main = `<h2 class="su-h">땅앤땅에 오신 것을 환영해요</h2><p class="su-p">약관에 동의하면 바로 시작할 수 있어요.</p>
      <div class="card su-card">
        <label class="su-agree su-all"><input type="checkbox" data-agree="all" ${all ? "checked" : ""}><span class="box" aria-hidden="true">${icon("check", "ic-16")}</span><span><b>모두 동의해요</b></span></label>
        ${agreeRow("terms", "서비스 이용약관", true)}${agreeRow("privacy", "개인정보 수집·이용", true)}${agreeRow("mkt", "혜택·이벤트 알림 받기", false)}
      </div>
      <button class="btn btn-primary btn-lg btn-block" data-su-next ${s.agree.terms && s.agree.privacy ? "" : "disabled"}>다음</button>`;
    if (s.step === 2) main = `<h2 class="su-h">이름과 연락처를 알려 주세요</h2><p class="su-p">매물 문의 답변을 받을 때 써요.</p>
      <div class="card su-card stack">
        <div class="field"><label for="su-name">이름 <span class="req-mark">필수</span></label><input id="su-name" autocomplete="name" placeholder="홍길동" value="${esc(s.name)}" aria-describedby="su-name-err"><p class="field-err" id="su-name-err" hidden>이름을 입력해 주세요</p></div>
        <div class="field"><label for="su-tel">휴대폰 번호 <span class="req-mark">필수</span></label><input id="su-tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" value="${esc(s.tel)}" aria-describedby="su-tel-err"><p class="field-err" id="su-tel-err" hidden>휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)</p></div>
      </div>
      <div class="su-nav"><button class="btn btn-secondary btn-lg" data-su-prev>이전</button><button class="btn btn-primary btn-lg" data-su-next>다음</button></div>`;
    if (s.step === 3) main = `<h2 class="su-h">결제 카드를 등록해 둘까요?</h2><p class="su-p">등록해 두면 멤버십·AI 진단을 한 번에 결제할 수 있어요. 지금 결제되지는 않아요.</p>
      <div class="card su-card">${cardFormHTML("su")}</div>
      <div class="su-nav"><button class="btn btn-secondary btn-lg" data-su-prev>이전</button><button class="btn btn-primary btn-lg" data-su-card>카드 등록하고 가입</button></div>
      <button class="su-skip" data-su-skip>다음에 등록하기</button>`;
    if (s.step === 4) main = `<div class="su-done">
        <span class="su-done-ic">${icon("check")}</span>
        <h2 class="su-h">가입을 축하해요, ${esc(s.name || "땅찾는사람")} 님!</h2>
        <p class="su-p">${s.card ? `<b>${esc(s.card.brand)} ••${s.card.last4}</b> 카드를 등록했어요.` : "카드는 나중에 <b>내 정보 &gt; 결제 정보 관리</b>에서 등록할 수 있어요."}</p>
      </div>
      <div class="stack">
        <a class="btn btn-primary btn-lg btn-block" href="#/home">${icon("home", "ic-20")}홈으로 가기</a>
        <a class="btn btn-secondary btn-lg btn-block" href="#/payment">${icon("crown", "ic-20")}멤버십 혜택 보기</a>
      </div>`;
    return `${SignupScreen.progress(s.step)}<div class="su-main" data-su-main>${main}</div>
      <p class="caption su-demo">시제품 화면이에요. 입력한 내용은 서버로 보내지 않아요.</p>`;
  },
  render() { return `${UI.appbar({ title: "회원가입" })}<section class="section su" style="padding-top:8px">${SignupScreen.body()}</section>`; },
  renderWide() { return `<div class="dk-page dk-narrow"><div class="su su-wide card card-pad"><h1 class="su-title">회원가입</h1>${SignupScreen.body()}</div></div>${wideFooter()}`; },
  mount(view) {
    const s = Signup.get();
    const go = step => { s.step = step; App.rerender(); const h = $(".su-h", $("#view")); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } };
    const cardCheck = s.step === 3 ? bindCardForm(view, "su") : null;
    view.addEventListener("change", e => {
      const a = e.target.closest("[data-agree]");
      if (!a) return;
      if (a.dataset.agree === "all") Object.keys(s.agree).forEach(k => s.agree[k] = a.checked); else s.agree[a.dataset.agree] = a.checked;
      $$("[data-agree]", view).forEach(x => { x.checked = x.dataset.agree === "all" ? s.agree.terms && s.agree.privacy && s.agree.mkt : s.agree[x.dataset.agree]; });
      $("[data-su-next]", view).disabled = !(s.agree.terms && s.agree.privacy);
    });
    view.addEventListener("click", e => {
      if (e.target.closest("[data-su-prev]")) return go(s.step - 1);
      if (e.target.closest("[data-su-next]")) {
        if (s.step === 2) {
          const name = $("#su-name", view), tel = $("#su-tel", view);
          const okN = name.value.trim().length > 0, okT = /^01[016789]-?\d{3,4}-?\d{4}$/.test(tel.value.trim());
          [[name, okN], [tel, okT]].forEach(([i, ok]) => { i.setAttribute("aria-invalid", !ok); $(`#${i.id}-err`, view).hidden = ok; });
          if (!okN) return name.focus();
          if (!okT) return tel.focus();
          s.name = name.value.trim(); s.tel = tel.value.trim();
        }
        return go(s.step + 1);
      }
      if (e.target.closest("[data-su-card]")) { const v = cardCheck(); if (!v) return; s.card = Cards.add(v); s.skipped = false; UI.toast("카드를 등록했어요"); return go(4); }
      if (e.target.closest("[data-su-skip]")) { s.card = null; s.skipped = true; return go(4); }
    });
  }
};
