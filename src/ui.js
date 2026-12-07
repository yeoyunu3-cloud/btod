(function () {
  const E = Engine, L = Life, M = Memories, P = M.profile, KEY = "mylife.save.v10";
  const NAMES = { health: "건강", happiness: "행복", knowledge: "지식", bond: "관계", money: "재산" };
  const WHERE = { home: "하동 집", yard: "하동 마당", school: "초등학교", middle: "중학교", busan: "부산", highschool: "인문계 고등학교", workshop: "특성화 고등학교", city: "도시", river: "하동 강가" };
  const SCREENS = ["title", "birth", "game", "pause", "end"];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);
  let state, result = null, speed = 0, auto = false, timer = null, screen = "title", tick = 0, shopOpen = false, touring = false;

  // 스크립트가 돌면 "버튼이 안 눌리면 play.html을 열라"는 안내는 필요 없습니다.
  if (document.getElementById("broken")) document.getElementById("broken").hidden = true;
  // 잠시 멈춤은 게임 화면 위에 반투명하게 겹칩니다.
  const show = (id) => { screen = id; SCREENS.forEach((s) => { $(s).hidden = s !== id && !(id === "pause" && s === "game"); }); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {} };
  // 예전 저장(취미 하나)은 취미 목록으로 옮깁니다.
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && !s.hobbies) s.hobbies = s.hobby ? [s.hobby] : []; return s; } catch (_) { return null; } };
  const hobbyText = () => state.hobbies.slice().sort((a, b) => b.lv - a.lv).map((h) => `${h.name} Lv.${h.lv}`).join(" · ");
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const button = (text, onClick, cls) => { const b = el("button", text, cls); b.onclick = onClick; return b; };

  const familyNow = (age) => P.family.filter((name) => (name !== "여동생" && name !== "동생") || age >= 3);

  const photo = (canvas, place, age, t = 0, moment) => Scene.draw(canvas, {
    place, age, tick: t, moment,
    family: place === "home" ? familyNow(age).length : 0,
    friends: place === "middle" ? 4 : 0,
  });

  function paint() {
    if (screen === "title") return Scene.portrait($("coverFace"), 17);
    if (screen === "birth") { Scene.portrait($("birthFace"), 0); return photo($("birthPhoto"), "home", 0, tick, "birth"); }
    if (screen !== "game" && screen !== "end") return;
    Scene.badge($(screen === "game" ? "avatar" : "endFace"), state.age);
    // 지금 보고 있는 추억(선택 전 사건 또는 방금의 결과)의 장면을 그립니다.
    const now = screen === "game" ? (result || E.nextEvent(state, M.events)) : null;
    photo($(screen === "game" ? "scene" : "endScene"), result ? result.place : E.sceneFor(state), state.age, tick, now ? now.id : undefined);
  }

  const info = (list, rows) => list.replaceChildren(...rows.map(([k, v]) => { const d = el("div"); d.append(el("dt", k), el("dd", v)); return d; }));

  function statList(list) {
    list.replaceChildren(...E.KEYS.map((k) => {
      const n = Math.round(state.stats[k]), li = el("li"), bar = el("span", undefined, "bar"), fill = el("i");
      fill.style.width = n + "%"; bar.append(fill);
      li.className = k;
      li.append(el("span", NAMES[k]), bar, el("span", String(n)));
      return li;
    }));
  }

  // 해마다 한 줄. 추억이 없는 해에는 평범한 문장이 남습니다.
  function renderYears() {
    const rows = [];
    for (let age = state.age; age >= 0; age--) {
      const here = state.log.filter((l) => l.age === age), small = (state.moments || []).filter((m) => m.age === age);
      const forgotten = age > 0 && age < 5 && !here.length && !small.length;
      if (forgotten) continue;
      const li = el("li"), body = el("div");
      (here.length ? here.map((l) => l.result) : small.length ? [] : [age === state.age && E.nextEvent(state, M.events) ? "…" : M.daily[age % M.daily.length]]).forEach((t) => body.append(el("p", t)));
      small.forEach((m) => body.append(el("p", `${m.good ? "+" : "−"} ${m.text}`, m.good ? "mo up" : "mo down")));
      li.append(el("time", `${age}살`), body); rows.push(li);
    }
    $("years").replaceChildren(...rows);
  }

  // 지금의 나: 고른 길이 쌓인 만큼 바뀌는 문장들. 새로 생긴 문장은 잠깐 노랗게 보인다.
  let selfPrev = [];
  function renderSelf() {
    const lines = SelfNow.lines(state, { job: E.jobNow(state) });
    $("selfNow").replaceChildren(...lines.map((t) => el("li", t, selfPrev.length && !selfPrev.includes(t) ? "new" : "")));
    selfPrev = lines;
  }
  function renderSide() {
    renderYears();
    $("auto").setAttribute("aria-pressed", String(auto));
    statList($("stats"));
    renderSelf();
    fillCard($("idCard"));
    renderMoney();
    renderActs();
    renderFamily();
    renderGrid($("lifeGrid"));
    renderFocusNow();
    $("focus").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.focus === state.focus)));
    document.querySelectorAll("[data-speed]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.speed === speed)));
  }

  // ── 초점 ── 몇 해째인지, 효과가 얼마나 커졌는지, 다음에 무엇이 열리는지.
  function renderFocusNow() {
    const f = E.FOCUS[state.focus], years = state.lastFocus === state.focus ? state.streak || 0 : 0;
    const box = $("focusNow"), next = E.nextPerk(state), got = (E.PERKS[state.focus] || []).filter((p) => p.at <= years);
    const head = el("p", undefined, "fnhead");
    head.append(el("b", years ? `${f.label} ${years}년째` : `${f.label}, 올해부터`), el("span", ` · ${f.hint}${years > 1 ? ` · 효과 +${Math.min(years - 1, 10) * 8}%` : ""}`));
    const steps = el("ol", undefined, "perks");
    (E.PERKS[state.focus] || []).forEach((p) => {
      const li = el("li", undefined, p.at <= years ? "got" : p === next ? "next" : "");
      li.append(el("b", `${p.at}년`), el("span", p.note || p.text));
      steps.append(li);
    });
    const tip = state.age < 6 ? "여섯 살부터 초점이 삶에 쌓입니다." : f.from && state.age < f.from ? `${f.from}살부터 효과가 납니다.` : next ? `${next.at - years}년 더 이어 가면: ${next.text}` : `${got.length}가지를 모두 얻었습니다.`;
    box.replaceChildren(head, steps, el("p", tip, "hint"));
  }

  // ── 돈 ──
  function renderMoney() {
    const inv = L.invested(state), l = state.life || {};
    const rows = [["순자산", L.wealth(L.netWorth(state))], ["모은 돈", L.wealth(state.money)]];
    if (inv) rows.push(["투자", L.wealth(inv)]);
    if (state.house) rows.push(["집", L.wealth(state.house)]);
    if ((state.estate || []).length) rows.push([`건물 ${state.estate.length}채`, L.wealth(L.estateValue(state))]);
    if (state.loan) rows.push(["대출", "-" + L.wealth(state.loan)]);
    // 연봉(세전)과 세금·보험을 뺀 월 수입을 함께 보여 줍니다.
    rows.push(["연봉", l.pay ? L.wealth(l.pay) : "없음"]);
    if (l.pay) { rows.push(["세금·보험", "-" + L.wealth(L.taxOf(l.pay)) + " /년"]); rows.push(["월 수입(세후)", L.wealth(Math.round(L.netPay(l.pay) / 12))]); }
    info($("moneyInfo"), rows);
    // 예금·주식·코인은 해마다 사고팔게 되니 창을 열지 않아도 돈 칸에서 바로 할 수 있게 둡니다.
    $("quickInvest").replaceChildren(...QUICK.filter((k) => state.age >= L.ASSETS[k].from).map((k) => investRow(k)));
  }
  const QUICK = ["deposit", "stock", "coin"];

  // ── 도전 ── 기다리지 않고 직접 여는 사건. gap은 다시 할 수 있을 때까지의 햇수(선거는 4년마다).
  const ACTS = [{ id: "act_startup", label: "창업하기", gap: 3 }, { id: "act_assembly", label: "국회의원 출마", gap: 4 }, { id: "act_blind", label: "소개팅하기", gap: 1 }, { id: "act_switch", label: "이직하기", gap: 2 }, { id: "act_retake", label: "재수하기(수능 다시)", gap: 2, block: (st) => (st.age > 35 ? "35살까지" : (st.flags || []).includes("sw") && st.age < 22 ? "마이스터고 졸업 3년 뒤(22살)부터" : null) }, { id: "act_apply", label: "회사에 원서 넣기", gap: 1, show: (st) => { const l = st.life || {}; return !l.job && !l.student && !l.retired && (st.age >= 19 || ((st.flags || []).includes("sw") && !(st.flags || []).includes("dropout") && st.age >= 17)); } }, { id: "act_transfer", label: "이적하기", gap: 1, show: (st) => Boolean((st.life || {}).sport) },
    { id: "act_emigrate", label: "해외 이민", gap: 2, show: (st) => (st.life || {}).home !== "해외" }, { id: "act_status", label: "영주권·귀화", gap: 1, show: (st) => (st.life || {}).home === "해외" }, { id: "act_return", label: "귀국하기", gap: 1, show: (st) => (st.life || {}).home === "해외" }];
  function actBlock(a) {
    const ev = M.events.find((e) => e.id === a.id), last = (state.seen || {})[a.id];
    if (a.block) { const why = a.block(state); if (why) return why; }
    if (state.age < ev.min) return `${ev.min}살부터`;
    if (last !== undefined && state.age - last < a.gap) return `${last + a.gap}살에 다시`;
    const open = E.nextEvent({ ...state, pending: a.id }, M.events);
    if (!open || open.id !== a.id) return "지금은 못 해요";
    // 마지막 선택지는 '그만두기'라서, 실제로 할 수 있는 길이 하나도 없으면 가장 가까운 조건을 알려 줍니다.
    const real = ev.choices.slice(0, -1).filter((c) => E.shown(state, c));
    if (real.some((c) => E.available(state, c))) return null;
    const lack = real.map((c) => E.lacks(state, c)).sort((x, y) => x.length - y.length)[0] || [];
    return lack.map((l) => `${NAMES[l.key]} ${l.key === "money" ? E.wealth(l.min) : l.min}`).join(", ") + " 필요";
  }
  function renderActs() {
    $("acts").replaceChildren(...ACTS.filter((a) => !a.show || a.show(state)).map((a) => {
      const why = actBlock(a), b = button(why ? `${a.label} · ${why}` : a.label, () => { state = { ...state, pending: a.id }; result = null; save(); render(); }, "pill ghost");
      b.disabled = Boolean(why); return b;
    }));
  }

  const fxTags = (fx) => Object.entries(fx || {}).filter(([k]) => NAMES[k]).map(([k, v]) => el("span", `${NAMES[k]} ${v > 0 ? "▲" : "▼"}`, `fx ${k} ${v > 0 ? "up" : "down"}`));

  function shopRow(title, note, tags, buttons) {
    const row = el("div", undefined, "row"), body = el("div");
    body.append(el("strong", title));
    if (note) body.append(el("small", note));
    if (tags.length) { const t = el("span", undefined, "tags"); t.append(...tags); body.append(t); }
    const acts = el("div", undefined, "acts"); acts.append(...buttons);
    row.append(body, acts); return row;
  }
  const act = (text, why, run) => { const b = button(why ? why : text, () => { state = run(state); save(); renderShop(); renderSide(); }, why ? "mini" : "mini on"); b.disabled = Boolean(why); return b; };

  // 돈 칸에 들어가는 투자 한 줄: 가진 것과 지난해 수익.
  function investRow(k) {
    const x = L.ASSETS[k], have = (state.assets || {})[k] || 0, r = (state.lastReturn || {})[k];
    const last = r !== undefined ? ` · 지난해 ${r >= 0 ? "+" : ""}${Math.round(r * 100)}%` : "";
    const note = `가진 것 ${L.wealth(have)}${last}`;
    const tooYoung = state.age < x.from ? `${x.from}살부터` : null;
    return shopRow(x.label, note, [], tooYoung ? [act("", tooYoung, (s) => s)] : [
      act("+100만", L.investBlock(state, k, 100), (s) => L.invest(s, k, 100)),
      act("+1000만", L.investBlock(state, k, 1000), (s) => L.invest(s, k, 1000)),
      act("모두 팔기", have > 0 ? null : "판 것이 없음", (s) => L.invest(s, k, -have)),
    ]);
  }

  function renderShop() {
    $("shopCash").textContent = L.wealth(state.money);
    $("shopSpend").replaceChildren(...Object.entries(L.SPEND).map(([k, x]) =>
      shopRow(x.label, L.wealth(x.cost), fxTags(x.fx), [act("쓰기", L.spendBlock(state, k), (s) => L.spend(s, k))])));
    $("shopGoods").replaceChildren(...Object.entries(L.GOODS).map(([k, x]) => {
      const house = k === "house", price = house ? L.housePrice(state) : x.cost;
      const note = house ? `${L.wealth(price)} · 계약금 ${L.wealth(Math.round(price * L.DOWN))}, 나머지는 대출` : L.wealth(price) + (x.upkeep ? ` · 해마다 유지비 ${L.wealth(x.upkeep)}` : "");
      const acts = [act("사기", L.buyBlock(state, k), (s) => L.buy(s, k))];
      if (house && state.house) acts.push(act("팔기", null, (s) => L.sellHouse(s)));
      return shopRow(x.label, note, fxTags(house ? { happiness: 6 } : x.fx), acts);
    }).concat([
      shopRow("건물 (월세 받기)", `${L.wealth(L.buildingPrice(state))} · 계약금 ${L.wealth(Math.round(L.buildingPrice(state) * L.DOWN))}, 연 4% 월세(매달 받음) · ${(state.estate || []).length}/5채`, fxTags({ happiness: 3 }), [act("사기", L.buildingBlock(state), (s) => L.buyBuilding(s))]),
      ...(state.estate || []).map((e, i) => shopRow(`건물 ${i + 1}`, `현재 ${L.wealth(e.price)} · 월세 ${L.wealth(Math.round(e.price * 0.04 / 12))} (매달)`, [], [act("팔기", null, (s) => L.sellBuilding(s, i))])),
    ]));
  }
  function openShop() { shopOpen = true; clearTimeout(timer); $("shop").hidden = false; renderShop(); $("closeShop").focus(); }
  function closeShop() { shopOpen = false; $("shop").hidden = true; render(); }

  // ── 가족과 삶 ── 개인정보라 실제 가족의 나이는 적지 않습니다.
  const STRIKE = Symbol("gone");
  function familyRows() {
    const a = state.age, b = state.stats.bond, l = state.life || {}, pp = state.people || {}, rows = [];
    const near = (shift) => L.closeness(b + shift);
    ["아빠", "엄마"].forEach((who) => rows.push(a < 62 ? [who, near(who === "엄마" ? 5 : 0)] : [who, "먼저 떠나심", STRIKE]));
    rows.push(["누나", near(-5)]);
    if (a >= 3) rows.push(["여동생", near(3)]);
    if (pp.partner && !l.spouse) rows.push(["연인", pp.partner.name]);
    if (pp.spouse) {
      const o = pp.spouse.offset, gap = o > 0 ? `${o}살 위` : o < 0 ? `${-o}살 아래` : "동갑";
      rows.push(l.widowed ? ["배우자", `${pp.spouse.name} · 먼저 떠남`, STRIKE] : ["배우자", `${pp.spouse.name} · ${gap} · ${pp.spouse.job} · ${near(8)}`]);
    }
    let grand = 0;
    (pp.kids || []).forEach((k, i) => { const n = L.kidNow(k, a); grand += n.kids; rows.push([k.gender, `${n.text} · ${near(n.age > 24 ? -6 : 6)}`, undefined, i]); });
    if (grand) rows.push(["손주", `${grand}명`]);
    if (a >= 14) rows.push(["친구", `킁킁이 · 왕코 · 토끼 · 초콜릿 · ${near(a > 35 ? -15 : 0)}`]);
    (state.pets || []).forEach((p) => rows.push(p.gone ? ["반려동물", `${p.name} (${p.kind})`, STRIKE] : ["반려동물", `${p.name} (${p.kind}) · ${a - p.since}살`]));
    if ((state.hobbies || []).length) rows.push(["취미", hobbyText()]);
    const owned = (state.owned || []).map((k) => L.GOODS[k].label);
    rows.push(["가진 것", owned.join(" · ") || "아직 없음"]);
    rows.push(["질환", (state.ills || []).join(" · ") || "없음"]);
    return rows;
  }
  function renderFamily() {
    $("familyLife").replaceChildren(...familyRows().map(([k, v, gone, kidAt]) => {
      const d = el("div", undefined, gone ? "gone" : ""), dd = el("dd", v);
      if (kidAt !== undefined) {
        const b = button("이름 짓기", () => renameKid(kidAt, d), "mini namebtn"); b.title = "아이 이름 바꾸기"; dd.append(" ", b);
      }
      d.append(el("dt", k), dd); return d;
    }));
  }
  // 아이 이름 짓기: 글자 입력칸을 열어 이름을 정합니다(성은 직접 바꿀 수도 있어요).
  function renameKid(i, row) {
    const kid = ((state.people || {}).kids || [])[i]; if (!kid) return;
    const form = el("form", undefined, "namefix"), inp = el("input"), ok = el("button", "정하기", "pill"), no = button("취소", () => renderFamily(), "mini");
    inp.value = kid.name; inp.maxLength = 6; inp.setAttribute("aria-label", "아이 이름"); ok.type = "submit";
    form.append(inp, ok, no);
    form.onsubmit = (e) => {
      e.preventDefault(); const name = inp.value.trim().slice(0, 6); if (!name) return;
      const kids = state.people.kids.map((k, j) => (j === i ? { ...k, key: k.key || k.name, name } : k));
      state = { ...state, people: { ...state.people, kids } }; save(); renderFamily(); renderSide();
    };
    row.replaceChildren(form); inp.focus(); inp.select();
  }

  // 인생 지도: 한 칸이 한 해. 진할수록 행복했던 해.
  // 행복은 대부분 40~90 사이에 있어서, 그 구간이 진하기 차이로 잘 보이도록 펼칩니다.
  const shade = (h) => (0.1 + Math.pow(Math.max(0, Math.min(1, (h - 35) / 60)), 1.3) * 0.9).toFixed(2);
  function renderGrid(box) {
    const max = Math.max(E.maxAge(state), state.age), hist = state.hist || [];
    const forkAges = new Set(state.log.filter((x) => x.whatIf).map((x) => x.age));
    box.replaceChildren(...Array.from({ length: max + 1 }, (_, age) => {
      const h = hist.find((x) => x.age === age), c = el("i");
      if (forkAges.has(age)) c.classList.add("fork");
      if (h) { c.style.setProperty("--a", shade(h.happiness)); c.title = `${age}살 · 행복 ${h.happiness}`; }
      else if (screen === "end" && age === state.age) c.style.setProperty("--a", shade(state.stats.happiness));
      else c.className = age === state.age ? "now" : "later";
      return c;
    }));
  }

  // 한 장면씩 넘기기: 선택 뒤 결과에서 시간이 멈추고, 버튼을 눌러야 다음 이야기로 갑니다. (준비하거나 물건을 살 시간)
  const PACED_KEY = "btod.paced.v1";
  let paced = true;
  try { paced = localStorage.getItem(PACED_KEY) !== "0"; } catch (_) {}
  const holding = () => Boolean(result) && paced && !(auto && speed > 0);
  function paintPaced() {
    $("paced").textContent = paced ? "한 장면씩 넘기기: 켜짐 (끄면 저절로 넘어가요)" : "한 장면씩 넘기기: 꺼짐";
    $("paced").setAttribute("aria-pressed", String(paced));
  }

  const AUTO_MS = 1500;
  // 시간은 저절로 흐르고, 결정 앞에서는 멈춰 기다립니다.
  function schedule(kind) {
    clearTimeout(timer);
    if (!speed || screen !== "game" || shopOpen || touring) return;
    if (kind === "idle") timer = setTimeout(nextYear, 5000 / speed);
    else if (kind === "result") timer = setTimeout(() => { result = null; render(); }, 5000 / speed);
    // 자동 결정은 창을 오래 띄워 두지 않고 잠깐 보여 준 뒤 고릅니다(1×에서 1.5초).
    else if (kind === "choice" && auto) timer = setTimeout(() => {
      const event = E.nextEvent(state, M.events);
      const open = event.choices.map((c, i) => i).filter((i) => E.available(state, event.choices[i]));
      decide(event, open[Math.floor(Math.random() * open.length)]);
    }, AUTO_MS / speed);
  }

  // 단계를 거치는 고르기(대학 → 계열 → 과)는 중간에 '계속'을 누르지 않고 바로 다음 단계로 넘어가고,
  // 잘못 골랐으면 한 단계씩 되돌아갈 수 있다. 되돌리기는 이 화면을 열어 둔 동안만 된다.
  let undo = [];
  function decide(event, i) {
    const before = state;
    state = E.choose(state, event, i, Math.random);
    const last = state.log[state.log.length - 1];
    if (event.choices[i].then && !last.failed) { undo.push(before); result = null; } else { undo = []; result = last; }
    save(); render();
    const nk = ((state.people || {}).kids || []).length;
    if (nk > ((before.people || {}).kids || []).length && !auto) askKidName(nk - 1);
  }
  // 아이가 태어나면 이름을 직접 지을 수 있게 묻습니다(그대로 두면 추천 이름).
  function askKidName(i) {
    const kid = ((state.people || {}).kids || [])[i]; if (!kid) return;
    $("kidNameInfo").textContent = `추천 이름은 '${kid.name}'이에요. 성을 포함해 바꿀 수 있어요.`;
    $("kidNameIn").value = kid.name; $("kidName").hidden = false; $("kidNameIn").focus(); $("kidNameIn").select();
    const done = (name) => {
      $("kidName").hidden = true;
      if (name && name !== kid.name) { const kids = state.people.kids.map((k, j) => (j === i ? { ...k, key: k.key || k.name, name } : k)); state = { ...state, people: { ...state.people, kids } }; save(); renderFamily(); renderSide(); }
    };
    $("kidNameForm").onsubmit = (e) => { e.preventDefault(); const name = $("kidNameIn").value.trim().slice(0, 6); if (name) done(name); };
    $("kidNameSkip").onclick = () => done(null);
  }
  function goBack() { if (!undo.length) return; state = undo.pop(); result = null; save(); render(); }

  function nextYear() { undo = []; state = E.advance(state, Math.random, M.events, M.moments); result = null; save(); render(); }

  function render() {
    syncMode();
    clearTimeout(timer);
    const event = result ? null : E.nextEvent(state, M.events);
    if (!result && !event) {
      if (E.isOver(state)) return renderEnd();
      if (E.pauseDue(state)) return renderPause();
    }
    show("game");
    $("age").textContent = `${state.age}살`;
    $("year").textContent = `${state.name} / ${state.age > P.currentAge ? "아직 오지 않은 시간" : "지나온 시간"}`;
    $("where").textContent = WHERE[result ? result.place : E.sceneFor(state)];
    $("progress").style.width = `${Math.min(100, (state.age / E.maxAge(state)) * 100)}%`;
    $("mark").textContent = "";
    $("modal").hidden = !event;
    $("choices").replaceChildren();
    const next = button("✦ 다음 해 ✦", nextYear, "pill");
    let kind = "idle";
    if (result) {
      $("text").textContent = result.result;
      if (result.failed) $("mark").textContent = "불합격";
      else if (state.age <= P.currentAge) $("mark").textContent = result.whatIf ? "만약에: 실제와 다른 길" : "실제의 기억";
      const more = E.nextEvent(state, M.events) || E.isOver(state) || E.pauseDue(state);
      const go = more ? button(paced ? "다음 이야기로 ▶" : "계속", () => { result = null; render(); }, "pill") : next;
      $("actions").replaceChildren(go, ...(holding() ? [el("span", "시간이 멈춰 있어요. 돈 쓰기나 정리를 마치고 준비되면 눌러 주세요.", "holdnote")] : []));
      kind = more ? "result" : "idle";
    } else if (event) {
      $("text").textContent = event.text;
      $("actions").replaceChildren();
      $("decisionAge").textContent = `${state.age}살`;
      $("modalStats").replaceChildren(...E.KEYS.map((k) => el("span", `${NAMES[k]} ${Math.round(state.stats[k])}`, `ms ${k}`)));
      const autoOn = auto && speed > 0;
      $("waiting").textContent = autoOn ? "자동으로 고르는 중…" : "결정을 기다리고 있어요";
      $("waiting").classList.toggle("auto", autoOn);
      $("autoOnce").textContent = autoOn ? "자동 결정 끄기" : "이제부터 결정을 자동으로 넘기기";
      $("decisionText").textContent = event.text;
      // 시뮬레이션으로 구한, 이 일을 겪는 삶의 비율. 누구나 겪는 일은 적지 않습니다.
      const rare = (window.Stats || {})[event.id];
      $("rarity").hidden = rare === undefined || rare >= 95 || event.chained;
      $("rarity").textContent = rare < 1 ? "100명 가운데 1명도 겪지 않는 일" : `이 일을 겪는 삶 ${Math.round(rare)}%`;
      // 조건이 맞지 않는 선택지는 숨기고, 수치가 모자란 선택지는 잠근 채 보여 줍니다.
      let n = 0;
      $("choices").replaceChildren(...event.choices.map((c, i) => [c, i]).filter(([c]) => E.shown(state, c)).map(([c, i]) => {
        const lack = E.lacks(state, c), rule = E.blocked(state, c), b = button("", () => decide(event, i), "choice"), body = el("span");
        const small = el("small");
        if (rule || lack.length) small.textContent = "🔒 " + (rule || lack.map((l) => `${NAMES[l.key]} ${l.key === "money" ? E.wealth(l.min) : l.min} 필요`).join(", "));
        else {
          const fx = Object.entries(c.effects || {}).filter(([, v]) => v);
          if (!fx.length) small.textContent = c.then ? "더 골라 보기 ›" : "시간이 흐른다";
          fx.forEach(([k, v]) => small.append(el("span", `${NAMES[k]} ${v > 0 ? "▲" : "▼"}`, `fx ${k} ${v > 0 ? "up" : "down"}`)));
          const p = E.odds(state, c);
          if (p !== null) small.append(el("span", `${c.vote ? "당선" : c.date ? "성공" : "합격"} 확률 ${Math.round(p * 100)}%`, `fx odds ${p < 0.35 ? "low" : p < 0.65 ? "mid" : "high"}`));
        }
        // 실제로 있었던 갈림길에서는 실제와 다른 선택에 '만약에'를 붙입니다.
        if (event.real) { b.classList.add(c.real ? "real" : "whatif"); small.prepend(el("span", c.real ? "그때의 선택" : "만약에", `fx path ${c.real ? "real" : "whatif"}`)); }
        body.append(el("strong", c.text), small);
        b.disabled = Boolean(rule) || lack.length > 0;
        b.append(el("em", String(++n)), body);
        return b;
      }));
      if (undo.length && event.chained) { const back = button("← 뒤로 (앞 단계로 돌아가기)", goBack, "link backstep"); $("choices").append(back); }
      kind = "choice";
    } else {
      $("text").textContent = M.daily[state.age % M.daily.length];
      $("actions").replaceChildren(next);
    }
    renderSide(); paint(); schedule(holding() ? "hold" : kind);
    if (event) $("choices").querySelector("button:not(:disabled)").focus({ preventScroll: true });
  }

  function renderPause() {
    show("pause");
    $("pauseAge").textContent = `${state.age}살, 잠시 멈춤`;
    $("question").textContent = E.pauseDue(state);
    $("note").value = "";
  }

  // 신원 기록 카드. 개인정보라 출생연도와 가족 나이는 적지 않습니다.
  const TEMPER = { health: "활동적임", happiness: "낙천적임", knowledge: "호기심이 많음", bond: "사람을 좋아함" };
  const TALENT = { coder: "코딩", athlete: "운동", music: "음악", gamer: "게임", fixer: "기계 만지기", leader: "이끄는 힘", license: "손재주", award: "대회", maker: "추억 만들기" };
  const HS = { sw: "소프트웨어 고등학교", academic: "인문계 고등학교", other: "특성화 고등학교" };

  function idRows() {
    const l = state.life || {}, a = state.age, f = state.flags;
    const live = L.homeOf(state);
    const hs = Object.keys(HS).find((k) => f.includes(k));
    let school = a < 5 ? "아직" : a < 8 ? "유치원" : a < 14 ? "초등학교" : a < 17 || !hs ? "중학교" : l.hs || HS[hs];
    if (l.major) school = `${l.grad ? "대학원" : "대학"} · ${l.uni ? l.uni + " · " : ""}${l.major}${l.student ? " (재학)" : ""}`;
    const job = E.jobNow(state);
    const pp0 = state.people || {}, kidNames = (pp0.kids || []).map((k) => k.name).join(", ");
    const fam = familyNow(a).filter((n) => a < 62 || (n !== "아빠" && n !== "엄마")).join("·") + (l.spouse && !l.widowed && pp0.spouse ? ` · 배우자 ${pp0.spouse.name}` : L.dating(state) && pp0.partner ? ` · 연인 ${pp0.partner.name}` : "") + (kidNames ? ` · 아이 ${kidNames}` : "");
    const top = E.KEYS.slice().sort((x, y) => state.stats[y] - state.stats[x])[0];
    const talent = f.filter((k) => TALENT[k]).map((k) => TALENT[k]);
    return [["출생", P.birthPlace], ["거주", live], ...(l.home === "해외" || l.nation ? [["국적", l.nation || "대한민국"]] : []), ...(l.home === "해외" && l.visa ? [["체류", l.visa]] : []), ["가족", fam], ["학력", school], ["직업", job], ...(E.honorsOf(state) ? [["수상", E.honorsOf(state, 3)]] : []), ["재산", L.wealth(L.netWorth(state))], ["기질", TEMPER[top]], ["소질", [...new Set(talent)].slice(0, 3).join("·") || "아직 찾는 중"]];
  }

  // 한글 이름을 로마자로 (국어의 로마자 표기법을 단순하게 따릅니다).
  const R1 = "g kk n d tt r m b pp s ss _ j jj ch k t p h".split(" "), R2 = "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" ");
  const R3 = ", k, k, k, n, n, n, t, l, k, m, l, l, l, p, l, m, p, p, t, t, ng, t, t, k, t, p, t".split(", ");
  const roman = (t) => [...t].map((ch) => {
    const n = ch.charCodeAt(0) - 0xac00;
    if (n < 0 || n > 11171) return /[a-z]/i.test(ch) ? ch : "";
    return R1[Math.floor(n / 588)].replace("_", "") + R2[Math.floor((n % 588) / 28)] + R3[n % 28];
  }).join("").toUpperCase() || "NA";
  const line = (t) => (t + "<".repeat(30)).slice(0, 30);

  function fillCard(root) {
    root.querySelector(".idName").textContent = state.name;
    const age = root.querySelector(".idAge"); if (age) age.textContent = `${state.age}살`;
    info(root.querySelector(".idRows"), idRows());
    const job = (state.life || {}).job || "none";
    root.querySelector(".mrz").textContent = `${line(`I<KOR${roman(state.name)}`)}\n${line(`HADONG<${String(state.age).padStart(3, "0")}<${job.toUpperCase()}`)}`;
  }

  const summaryText = () => `${P.birthPlace.replace("경상남도 ", "")}에서 시작한 삶. 선택 ${state.log.length}번 가운데 "만약에"는 ${state.log.filter((l) => l.whatIf).length}번.`;

  // ── 사망 기록 ── 네 갈래(몸·마음·배움·곁)의 평균으로 이 삶의 빛깔을 정합니다.
  const AXES = [
    { key: "health", label: "몸", name: "녹차밭빛", rgb: [76, 160, 92], feel: "싱그럽고 단단한 느낌이에요. 오래 걷고 잘 쉰 삶." },
    { key: "happiness", label: "마음", name: "벚꽃길빛", rgb: [236, 128, 160], feel: "설레고 가벼운 느낌이에요. 좋아하는 걸 따라간 삶." },
    { key: "knowledge", label: "배움", name: "섬진강빛", rgb: [70, 130, 210], feel: "깊고 잔잔한 느낌이에요. 늘 무언가를 알아 가던 삶." },
    { key: "bond", label: "곁", name: "노을빛", rgb: [240, 150, 60], feel: "따뜻하고 포근한 느낌이에요. 곁에 늘 누군가 있던 삶." },
  ];
  function lifeColor() {
    const hist = (state.hist || []).length ? state.hist : [state.stats];
    const avg = AXES.map((x) => hist.reduce((t, h) => t + (h[x.key] || 0), 0) / hist.length);
    const order = avg.map((v, i) => i).sort((p, q) => avg[q] - avg[p]);
    const tone = (i) => `rgb(${AXES[i].rgb.join(",")})`;
    const close = avg[order[0]] - avg[order[1]] < 4;
    const name = close ? `${AXES[order[0]].name.replace("빛", "")}과 ${AXES[order[1]].name}` : AXES[order[0]].name;
    return { avg, rgb: `linear-gradient(135deg, ${tone(order[0])} 35%, ${tone(order[1])})`, name };
  }

  const FOCUS_WORD = { play: "놀기", study: "공부", move: "운동", family: "가족", work: "일", hobby: "취미" };
  function endFacts() {
    const id = Object.fromEntries(idRows()), l = state.life || {}, pp = state.people || {}, kids = pp.kids || [];
    const best = (state.hist || []).slice().sort((p, q) => q.happiness - p.happiness)[0];
    const places = L.placesLived(state);
    const grand = kids.reduce((t, k) => t + L.kidNow(k, state.age).kids, 0);
    const spouse = pp.spouse && !l.widowed ? pp.spouse.name : null;
    const farewell = spouse ? `${spouse}${kids.length ? `, 자녀 ${kids.length}명` : ""}` : kids.length ? `자녀 ${kids.length}명` : "누나와 여동생, 오랜 친구들";
    return [
      ["최종 학력", id["학력"]], ["마지막 일", id["직업"]],
      ["함께한 사람", L.companion(state)],
      ["자녀", kids.length ? `${kids.map((k) => k.name).join(", ")}${grand ? ` · 손주 ${grand}명` : ""}` : "없음"],
      ["마지막 길 배웅한 사람", farewell],
      ["가장 행복했던 해", best ? `${best.age}살 (행복 ${best.happiness})` : "-"],
      ["살았던 곳", places.join(" → ")],
      ["취미", (state.hobbies || []).length ? hobbyText() : "따로 없음"],
      ["남긴 재산", L.wealth(L.netWorth(state))],
    ];
  }

  // 실제의 삶과 갈라진 지점들. 실제 선택이 있던 사건이면 "무엇 대신 무엇"으로 적습니다.
  function renderForks() {
    const forks = state.log.filter((x) => x.whatIf);
    const head = el("p", forks.length ? `실제의 나와 ${forks.length}번 갈라졌다` : "처음부터 끝까지 실제로 걸어온 길을 따라갔다", "forkhead");
    const list = el("ol");
    forks.slice(0, 6).forEach((x) => {
      const ev = M.events.find((e) => e.id === x.id), real = ev && ev.choices.find((c) => c.real);
      list.append(el("li", real ? `${x.age}살 · "${real.text}" 대신 "${x.choice}"` : `${x.age}살 · "${x.choice}"`));
    });
    if (forks.length > 6) list.append(el("li", `그 밖에 ${forks.length - 6}번`));
    $("forks").replaceChildren(head, ...(forks.length ? [list] : []));
  }

  // ── 삶 도감 ── 끝낸 삶을 모아 "아직 못 가 본 길"을 보여 준다
  // 색깔 도감: 한 가지 빛깔 4개 + 가까운 두 빛깔의 순서 있는 짝 12개
  const STAT = { health: "건강", happiness: "행복", knowledge: "지식", bond: "관계" };
  function allColors() {
    const grad = (i, j) => `linear-gradient(135deg, rgb(${AXES[i].rgb.join(",")}) 35%, rgb(${AXES[j === undefined ? i : j].rgb.join(",")}))`;
    const out = AXES.map((a, i) => ({ name: a.name, bg: grad(i), info: `${a.label}(${STAT[a.key]})이 평생 가장 높았던 삶의 빛깔이에요. ${a.feel}` }));
    AXES.forEach((a, i) => AXES.forEach((b, j) => { if (i !== j) out.push({ name: `${a.name.replace("빛", "")}과 ${b.name}`, bg: grad(i, j), info: `${a.label}(${STAT[a.key]})이 가장 높고 ${b.label}(${STAT[b.key]})이 바로 뒤를 이은 삶이에요. ${a.feel} ${b.feel}` }); }));
    return out;
  }
  function openColorDex() {
    const d = Dex.load(dexStore()), got = d.colors || {}, list = allColors();
    const seen = list.filter((c) => got[c.name]);
    // 아직 못 만난 빛깔은 이름도 설명도 보여 주지 않는다. 만난 것만 늘어난다.
    $("colorSum").textContent = seen.length ? `${seen.length}가지 빛깔을 만났어요. 새로운 삶을 끝낼 때마다 아직 모르는 빛깔이 열릴지도 몰라요.` : "아직 만난 빛깔이 없어요. 삶을 끝까지 살아 보세요.";
    $("colorInfo").textContent = "색을 눌러 보세요. 그 빛깔이 무슨 뜻인지 알려 드려요.";
    $("colorGrid").replaceChildren(...seen.map((c) => {
      const n = got[c.name], li = el("li", "", "got"), btn = el("button", "", "cell"); btn.type = "button";
      const sw = el("span", "", "sw"); sw.style.background = c.bg;
      btn.append(sw, el("b", c.name), el("small", `${n}번 만남`));
      btn.onclick = () => { $("colorInfo").textContent = `${c.name} — ${c.info}`; };
      li.append(btn);
      return li;
    }));
    $("colorDex").hidden = false; $("colorClose").focus();
  }
  const closeColorDex = () => { $("colorDex").hidden = true; };
  // 직업 도감: 만난 직업은 이름이 열리고, 못 만난 직업은 물음표 칸으로 남는다.
  const SPORT_NAME = { soccer: "축구 선수", baseball: "야구 선수", basketball: "농구 선수", volleyball: "배구 선수", golf: "골프 선수", swimmer: "수영 선수", trackfield: "육상 선수", fighter: "격투기 선수" };
  const jobName = (k) => SPORT_NAME[k] || M.jobs[k].ranks[0];
  function openJobDex() {
    const d = Dex.load(dexStore()), got = d.jobs || {}, keys = Object.keys(M.jobs).filter((k) => k !== "athlete");
    const met = keys.filter((k) => got[k]), rest = keys.filter((k) => !got[k]);
    $("jobSum").textContent = `${met.length} / ${keys.length} 직업을 만났어요. 새로운 직업을 가질 때마다 한 칸씩 열려요.`;
    $("jobInfo").textContent = "직업을 눌러 보세요. 어떤 길을 걷는지 알려 드려요.";
    $("jobGrid").replaceChildren(...met.map((k) => {
      const li = el("li", "", "got"), btn = el("button", "", "cell"); btn.type = "button";
      const sw = el("span", "", "sw"); sw.style.background = "#ffe9a8"; sw.textContent = jobName(k).slice(0, 2);
      btn.append(sw, el("b", jobName(k)), el("small", `${got[k]}번`));
      btn.onclick = () => { $("jobInfo").textContent = `${jobName(k)} — ${M.jobs[k].ranks.join(" → ")}`; };
      li.append(btn); return li;
    }), ...rest.map(() => { const li = el("li", "", "lock"), sw = el("span", "?", "sw"); sw.style.background = "#ece6da"; li.append(sw, el("b", "???")); return li; }));
    $("jobDex").hidden = false; $("jobClose").focus();
  }
  const closeJobDex = () => { $("jobDex").hidden = true; };
  const COLOR_TOTAL = 16; // 한 가지 빛깔 4 + 가까운 두 빛깔의 순서 있는 짝 12
  let dexNow = { id: null, fresh: [] };
  const dexStore = () => Dex.storage(window);
  const dexTotals = () => ({ jobs: Object.keys(M.jobs).length, colors: COLOR_TOTAL });
  function recordDex(col) {
    const l = state.life || {}, id = String(Math.floor(L.hash(state.name + state.age + state.log.length) * 1e9));
    if (dexNow.id !== id) { const r = Dex.record(Dex.load(dexStore()), { id, job: l.job || l.lastJob, title: l.lastTitle, cause: E.causeOf(state), color: col.name }); Dex.persist(dexStore(), r.dex); dexNow = { id, fresh: r.fresh }; }
    return Dex.summary(Dex.load(dexStore()), dexTotals());
  }
  const dexText = (d) => `삶 ${d.lives}번 · 만난 직업 ${d.jobs}가지 · 삶의 빛깔 ${d.colors}가지 · 사인 ${d.causes}가지`;
  function renderDexTitle() {
    const d = Dex.load(dexStore()); $("colorOpenT").hidden = !d.lives; $("jobOpenT").hidden = !d.lives; if (!d.lives) { $("dexTitle").hidden = true; return; }
    $("dexTitle").hidden = false; $("dexTitle").textContent = `삶 도감 · ${dexText(Dex.summary(d, dexTotals()))}`;
  }

  function renderEnd() {
    show("end");
    const col = lifeColor(), cause = E.causeOf(state), gap = state.age - 80;
    $("recNo").textContent = `No. ${String(Math.floor(L.hash(state.name + state.age + state.log.length) * 1e6)).padStart(6, "0")}`;
    $("endTitle").textContent = state.name;
    const l = state.life || {};
    $("recMeta").textContent = `향년 ${state.age}세 · ${L.homeOf(state)}`;
    renderForks();
    $("recColor").textContent = col.name; $("recColor").style.setProperty("--c", col.rgb);
    $("summary").replaceChildren(...E.story(state, P.birthPlace).map((t) => el("p", t)));
    $("recCause").textContent = `사인: ${cause}`;
    $("recCauseNote").textContent = gap === 0 ? "한국 남성 기대수명(약 80세)만큼 살았습니다." : `한국 남성 기대수명(약 80세)보다 ${Math.abs(gap)}년 ${gap > 0 ? "더" : "일찍"} ${gap > 0 ? "살았습니다." : "떠났습니다."}`;
    $("recFacts").replaceChildren(...endFacts().map(([k, v]) => { const d = el("div"); d.append(el("dt", k), el("dd", v)); return d; }));
    const fy = Object.entries(state.focusYears || {}).sort((p, q) => q[1] - p[1]);
    const cr = E.careerOf(state); $("careerBox").hidden = !cr.length;
    $("recCareer").textContent = cr.map((x) => `${x.t} (${x.a}~${x.b}살)`).join(" → ");
    $("recTime").textContent = fy.map(([k, n]) => `${FOCUS_WORD[k] || k} ${n}년`).join(" · ") || "-";
    $("recSwatch").style.setProperty("--c", col.rgb);
    $("recColorName").textContent = col.name;
    $("recAxes").replaceChildren(...AXES.map((x, i) => {
      const r = el("div", undefined, "axis"), bar = el("span", undefined, "bar"), f = el("i");
      f.style.width = Math.round(col.avg[i]) + "%"; f.style.background = `rgb(${x.rgb.join(",")})`; bar.append(f);
      r.append(el("span", x.label), bar, el("span", String(Math.round(col.avg[i])))); return r;
    }));
    renderGrid($("endGrid"));
    fillCard($("endCard"));
    statList($("endStats"));
    $("last").value = state.last || "";
    $("notesBox").hidden = !(state.notes || []).length;
    $("notes").replaceChildren(...(state.notes || []).map((n) => el("li", `${n.age}살, “${n.text}”`)));
    const sum = recordDex(col);
    $("dexBox").hidden = false; $("dexLine").textContent = dexText(sum);
    $("dexNew").replaceChildren(...dexNow.fresh.map((f) => el("li", `새로 열림 · ${f.kind} ${f.label}`)));
    $("dexHint").textContent = sum.colors < sum.colorsAll ? "다른 선택을 하면 다른 삶이 열려요. 아직 보지 못한 빛깔과 직업이 어딘가에 숨어 있어요." : "삶의 빛깔을 모두 모았어요.";
    renderAfter();
    paint();
    renderCardPreview(); // 초상 그림이 그려진 뒤에 카드를 만든다
  }

  // ── 끝난 뒤: 방명록과 피드백 ── 설정(data/config.js)이 비어 있으면 숨깁니다.
  const GUEST_KEY = "btod.guest.lastAt";
  let guestAt = 0; // 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서 쓰는 대신 값
  function renderAfter() {
    const c = Board.config(), board = Board.hasBoard(c);
    $("guestBox").hidden = !board; $("feedbackBox").hidden = !c.feedbackUrl;
    $("after").hidden = !board && !c.feedbackUrl;
    if (c.feedbackUrl) $("feedbackLink").href = c.feedbackUrl;
    if (board) loadGuests(c);
  }
  async function loadGuests(c) {
    try {
      const rows = await Board.list(c);
      $("guestList").replaceChildren(...rows.map((r) => {
        const li = el("li"); li.append(el("b", r.nick), el("span", r.text));
        if (r.life) li.append(el("small", r.life));
        return li;
      }));
      if (!rows.length) $("guestList").replaceChildren(el("li", "아직 아무도 남기지 않았어요. 첫 줄을 남겨 주세요.", "empty"));
    } catch (e) { $("guestStatus").textContent = e.message; }
  }
  async function sendGuest(ev) {
    ev.preventDefault();
    let lastAt = 0; try { lastAt = +localStorage.getItem(GUEST_KEY) || 0; } catch (_) { lastAt = guestAt; }
    const c = Board.config(), wait = Board.waitLeft(lastAt, Date.now());
    if (wait) { $("guestStatus").textContent = `${Math.ceil(wait / 1000)}초 뒤에 다시 남길 수 있어요.`; return; }
    const forks = state.log.filter((x) => x.whatIf).length;
    const { entry, error } = Board.cleanEntry({ nick: $("guestNick").value, text: $("guestText").value, life: `향년 ${state.age}세 · 갈림길 ${forks}번` });
    if (error) { $("guestStatus").textContent = error; return; }
    $("guestSend").disabled = true; $("guestStatus").textContent = "남기는 중…";
    try {
      await Board.post(c, entry);
      guestAt = Date.now(); try { localStorage.setItem(GUEST_KEY, String(guestAt)); } catch (_) {}
      $("guestText").value = ""; $("guestStatus").textContent = "남겼어요.";
      await loadGuests(c);
    } catch (e) { $("guestStatus").textContent = e.message; }
    $("guestSend").disabled = false;
  }

  // 결과 카드: 사망 기록 화면을 그대로 한 장의 이미지로. 왼쪽은 이야기, 오른쪽은 사실과 숫자.
  // 긴 캔버스에 먼저 그려 보며 높이를 재고, 그 높이만큼 잘라서 돌려준다.
  function drawCard() {
    const W = 1200, PAD = 56, GAP = 48, CW = (W - PAD * 2 - GAP) / 2, LX = PAD, RX = PAD + CW + GAP;
    const F = '"Pretendard Variable", Pretendard, sans-serif', INK = "#151515", DIM = "#6f6d68", SOFT = "#ece6da", SUN = "#ffb31f";
    const c = document.createElement("canvas"); c.width = W; c.height = 4200;
    const x = c.getContext("2d");
    x.fillStyle = "#fbf7ef"; x.fillRect(0, 0, W, 4200);
    const cause = E.causeOf(state), gap = state.age - 80, col = lifeColor(), l = state.life || {};
    const text = (t, px, py, size, o = {}) => { x.font = `${o.w || 400} ${size}px ${F}`; x.fillStyle = o.c || INK; x.textAlign = o.a || "left"; x.fillText(t, px, py); };
    const wrap = (t, px, py, max, size, lh, o = {}) => {
      x.font = `${o.w || 400} ${size}px ${F}`; let line = "", y = py;
      for (const ch of String(t)) { if (x.measureText(line + ch).width > max) { text(line, px, y, size, o); line = ch.trim() ? ch : ""; y += lh; } else line += ch; }
      if (line) { text(line, px, y, size, o); y += lh; } return y;
    };
    const box = (px, py, w, h, o = {}) => { x.beginPath(); x.roundRect(px, py, w, h, o.r || 16); if (o.fill) { x.fillStyle = o.fill; x.fill(); } x.lineWidth = o.lw || 2; x.strokeStyle = INK; x.setLineDash(o.dash || []); x.stroke(); x.setLineDash([]); };

    // 윗줄
    x.fillStyle = "#111"; x.fillRect(0, 0, W, 64);
    text("사망 기록 · RECORD OF DEATH", PAD, 41, 20, { w: 800, c: "#fff" });
    text(`No. ${String(Math.floor(L.hash(state.name + state.age + state.log.length) * 1e6)).padStart(6, "0")}`, W - PAD, 41, 20, { w: 800, c: "#fff", a: "right" });

    // ── 왼쪽: 이름과 이야기 ──
    let ly = 116;
    text(L.homeOf(state), LX, ly, 20, { c: DIM }); ly += 84;
    text(state.name, LX, ly, 84, { w: 800 }); ly += 50;
    text(`향년 ${state.age}세 · ${L.homeOf(state)}`, LX, ly, 26, { w: 800 }); ly += 44;
    const forks = state.log.filter((q) => q.whatIf);
    { // 갈림길 상자
      const lines = [];
      forks.slice(0, 6).forEach((q) => { const ev = M.events.find((e) => e.id === q.id), real = ev && ev.choices.find((cc) => cc.real); lines.push(real ? `${q.age}살 · "${real.text}" 대신 "${q.choice}"` : `${q.age}살 · "${q.choice}"`); });
      if (forks.length > 6) lines.push(`그 밖에 ${forks.length - 6}번`);
      x.save(); // 높이 재기: 먼저 보이지 않게 그려 본다
      let yy = ly + 62; x.globalAlpha = 0; lines.forEach((t) => { yy = wrap(t, LX + 22, yy, CW - 44, 20, 30); }); x.globalAlpha = 1; x.restore();
      const h = Math.max(70, yy - ly + 14);
      box(LX, ly, CW, h, { dash: [8, 6] });
      text(forks.length ? `실제의 나와 ${forks.length}번 갈라졌다` : "처음부터 끝까지 실제로 걸어온 길을 따라갔다", LX + 22, ly + 38, 24, { w: 800 });
      let y2 = ly + 74; lines.forEach((t) => { y2 = wrap(t, LX + 22, y2, CW - 44, 20, 30); });
      ly += h + 26;
    }
    { // 삶의 빛깔 칩
      x.font = `800 22px ${F}`; const w = x.measureText(col.name).width + 64;
      box(LX, ly, w, 44, { r: 22, fill: "#fff" }); x.beginPath(); x.arc(LX + 24, ly + 22, 9, 0, 7);
      const best = col.avg.indexOf(Math.max(...col.avg)); x.fillStyle = `rgb(${AXES[best].rgb.join(",")})`; x.fill();
      text(col.name, LX + 44, ly + 30, 22, { w: 800 }); ly += 84;
    }
    E.story(state, P.birthPlace).forEach((t) => { ly = wrap(t, LX, ly, CW, 23, 36); ly += 6; });
    ly += 10; text(`사인: ${cause}`, LX, ly, 30, { w: 800 }); ly += 38;
    text(gap === 0 ? "한국 남성 기대수명(약 80세)만큼 살았습니다." : `한국 남성 기대수명(약 80세)보다 ${Math.abs(gap)}년 ${gap > 0 ? "더" : "일찍"} ${gap > 0 ? "살았습니다." : "떠났습니다."}`, LX, ly, 19, { c: DIM }); ly += 40;
    // 초상과 장면
    { const face = $("endFace"); x.imageSmoothingEnabled = false; const fh = 150, fw = Math.round(fh * face.width / face.height); x.fillStyle = "#fff"; x.fillRect(LX, ly, fw + 16, fh + 16); box(LX, ly, fw + 16, fh + 16, { r: 8, lw: 3 }); x.drawImage(face, LX + 8, ly + 8, fw, fh);
      text(state.name, LX + fw + 40, ly + 60, 38, { w: 800 }); text(`${state.age}살 · ${L.companion(state)}`, LX + fw + 40, ly + 104, 22, { c: DIM }); ly += fh + 36; }
    { const sc = $("endScene"), h = Math.round(CW * sc.height / sc.width); x.imageSmoothingEnabled = true; x.save(); x.beginPath(); x.roundRect(LX, ly, CW, h, 16); x.clip(); x.drawImage(sc, LX, ly, CW, h); x.restore(); box(LX, ly, CW, h, {}); ly += h; }

    // ── 오른쪽: 사실과 숫자 ──
    let ry = 100;
    const facts = endFacts(), fw = CW / 2;
    { // 사실 상자 (2열)
      const rows = Math.ceil(facts.length / 2), cellH = (i) => { x.font = `800 24px ${F}`; let n = 1, line = ""; for (const ch of String(facts[i][1])) { if (x.measureText(line + ch).width > fw - 36) { n++; line = ch; } else line += ch; } return 30 + 32 * n + 18; };
      const hs = Array.from({ length: rows }, (_, r) => Math.max(cellH(r * 2), facts[r * 2 + 1] ? cellH(r * 2 + 1) : 0));
      const total = hs.reduce((t, v) => t + v, 0); box(RX, ry, CW, total, { fill: "#fff" });
      let yy = ry; hs.forEach((h, r) => { if (r) { x.fillStyle = SOFT; x.fillRect(RX, yy, CW, 2); }
        [0, 1].forEach((k) => { const f = facts[r * 2 + k]; if (!f) return; const px = RX + k * fw + 18; text(f[0], px, yy + 30, 18, { c: DIM }); wrap(f[1], px, yy + 62, fw - 36, 24, 32, { w: 800 }); });
        yy += h; });
      x.fillStyle = SOFT; x.fillRect(RX + fw, ry, 2, total); ry += total + 22;
    }
    { // 시간을 쓴 곳
      const fy = Object.entries(state.focusYears || {}).sort((p, q) => q[1] - p[1]).map(([k, n]) => `${FOCUS_WORD[k] || k} ${n}년`).join(" · ") || "-";
      box(RX, ry, CW, 82, { fill: "#fff" }); text("어른이 되어 시간을 쓴 곳", RX + 20, ry + 30, 18, { c: DIM }); wrap(fy, RX + 20, ry + 62, CW - 40, 24, 30, { w: 800 }); ry += 82 + 22;
    }
    { // 삶의 빛깔 + 네 갈래
      const h = 340; box(RX, ry, CW, h, { fill: "#fff" });
      text("이 삶의 빛깔", RX + 20, ry + 32, 18, { c: DIM });
      const order = col.avg.map((v, i) => i).sort((p, q) => col.avg[q] - col.avg[p]), g = x.createLinearGradient(RX + 20, ry + 50, RX + CW - 20, ry + 120);
      g.addColorStop(0.35, `rgb(${AXES[order[0]].rgb.join(",")})`); g.addColorStop(1, `rgb(${AXES[order[1]].rgb.join(",")})`);
      x.beginPath(); x.roundRect(RX + 20, ry + 48, CW - 40, 76, 14); x.fillStyle = g; x.fill();
      text(col.name, RX + 20, ry + 168, 34, { w: 800 });
      AXES.forEach((a, i) => { const yy = ry + 214 + i * 30; text(a.label, RX + 20, yy, 18, { w: 800 }); x.fillStyle = SOFT; x.fillRect(RX + 70, yy - 14, CW - 150, 12); x.fillStyle = `rgb(${a.rgb.join(",")})`; x.fillRect(RX + 70, yy - 14, Math.round((CW - 150) * col.avg[i] / 100), 12); text(String(Math.round(col.avg[i])), RX + CW - 20, yy, 18, { w: 800, a: "right" }); });
      ry += h + 22;
    }
    { // 인생 지도
      const max = Math.max(E.maxAge(state), state.age), hist = state.hist || [], fset = new Set(forks.map((q) => q.age)), cols = 20, cell = Math.floor((CW - 40 - (cols - 1) * 4) / cols), step = cell + 4, rows = Math.floor(max / cols) + 1, h = 96 + rows * step + 30;
      box(RX, ry, CW, h, { fill: "#fff" }); text("인생 지도", RX + 20, ry + 36, 24, { w: 800 }); text("한 칸 = 1년 · 진할수록 행복 · 점선은 만약에를 고른 해", RX + 20, ry + 64, 16, { c: DIM });
      for (let a = 0; a <= max; a++) {
        const px = RX + 20 + (a % cols) * step, py = ry + 84 + Math.floor(a / cols) * step, hh = hist.find((q) => q.age === a);
        x.beginPath(); x.roundRect(px, py, cell, cell, 3);
        if (hh || a === state.age) { x.fillStyle = `rgba(255,179,31,${shade(hh ? hh.happiness : state.stats.happiness)})`; x.fill(); } else { x.fillStyle = SOFT; x.fill(); }
        if (fset.has(a)) { x.setLineDash([4, 3]); x.lineWidth = 2; x.strokeStyle = INK; x.stroke(); x.setLineDash([]); }
      }
      ry += h + 22;
    }
    { // 네 가지 상태
      box(RX, ry, CW, 150, { fill: "#fff" });
      E.KEYS.forEach((k, i) => { const px = RX + 20 + i * ((CW - 40) / 4); text(NAMES[k], px, ry + 38, 18, { c: DIM }); text(String(Math.round(state.stats[k])), px, ry + 92, 46, { w: 800 });
        x.fillStyle = SOFT; x.fillRect(px, ry + 108, 96, 10); x.fillStyle = INK; x.fillRect(px, ry + 108, Math.round(0.96 * Math.max(0, Math.min(100, state.stats[k]))), 10); });
      ry += 150 + 22;
    }
    if (state.last) { text("이 삶에게 마지막 한마디", RX + 20, ry + 8, 18, { c: DIM }); ry = wrap(`“${state.last}”`, RX + 20, ry + 46, CW - 40, 28, 38, { w: 800 }) + 8; }

    // 바닥
    const bottom = Math.max(ly, ry) + 36;
    x.fillStyle = INK; x.fillRect(PAD, bottom, W - PAD * 2, 3);
    text("너는 어떤 삶을 살래?", PAD, bottom + 52, 28, { w: 800 }); text("yeoyunu3-cloud.github.io/btod", W - PAD, bottom + 50, 22, { c: DIM, a: "right" });
    const out = document.createElement("canvas"); out.width = W; out.height = bottom + 96;
    const o = out.getContext("2d"); o.drawImage(c, 0, 0, W, out.height, 0, 0, W, out.height);
    void l; void SUN; return out;
  }

  // ── 인생 다시보기: 갈림길과 기억을 한 편의 짧은 영상처럼 틀어 준다. 브라우저가 되면 영상 파일로도 저장 ──
  const sprites = new Map();
  function spriteImage(age) { // 인물을 도트 그대로 잘라 둔다 (여백 없이)
    const k = Math.min(Math.max(age, 0), 90) >> 3; if (sprites.has(k)) return sprites.get(k);
    const c = document.createElement("canvas"); c.width = 40; c.height = 44; const x = c.getContext("2d");
    Scene.sprite(x, 4, 4, 1, k * 8, "#3d74f5");
    const d = x.getImageData(0, 0, 40, 44).data; let x0 = 40, y0 = 44, x1 = 0, y1 = 0;
    for (let j = 0; j < 44; j++) for (let i = 0; i < 40; i++) if (d[(j * 40 + i) * 4 + 3]) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    const o = { c, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; sprites.set(k, o); return o;
  }
  const fade = (p, a, b, c, d) => (p < a ? 0 : p < b ? (p - a) / (b - a) : p < c ? 1 : p < d ? 1 - (p - c) / (d - c) : 0);
  function drawRecap(ctx, list, tl, t) {
    const W = 540, H = 960, INK = "#151515", DIM = "#6f6d68", SUN = "#ffb31f", F = '"Pretendard Variable", Pretendard, sans-serif', f = tl.at(Math.min(t, tl.total));
    const say = (str, x, y, size, o = {}) => { ctx.font = `${o.w || 400} ${size}px ${F}`; ctx.fillStyle = o.c || INK; ctx.textAlign = o.a || "center"; ctx.globalAlpha = o.al === undefined ? 1 : o.al; ctx.fillText(str, x, y); ctx.globalAlpha = 1; };
    const wrapText = (str, y, size, lh, o) => { ctx.font = `${o.w || 400} ${size}px ${F}`; let line = "", yy = y; for (const ch of String(str)) { if (ctx.measureText(line + ch).width > 440) { say(line, W / 2, yy, size, o); line = ch.trim() ? ch : ""; yy += lh; } else line += ch; } if (line) say(line, W / 2, yy, size, o); };
    ctx.fillStyle = "#fbf7ef"; ctx.fillRect(0, 0, W, H);
    say("BtoD", 36, 70, 26, { w: 800, a: "left" }); say(state.name, W - 36, 70, 24, { c: DIM, a: "right" });
    ctx.fillStyle = INK; ctx.fillRect(36, 90, W - 72, 3);
    const age = f.age, big = f.phase === "intro" ? 0 : age;
    // 나이
    ctx.font = `800 132px ${F}`; ctx.textAlign = "center"; ctx.fillStyle = SUN; ctx.fillText(`${big}살`, W / 2 + 7, 247); ctx.fillStyle = INK; ctx.fillText(`${big}살`, W / 2, 240);
    // 인물
    const sp = spriteImage(age), k = Math.min(12, Math.floor(230 / sp.h)), sw = sp.w * k, sh = sp.h * k;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(sp.c, sp.x0, sp.y0, sp.w, sp.h, (W - sw) / 2, 540 - sh, sw, sh);
    ctx.fillStyle = INK; ctx.fillRect(150, 546, W - 300, 4);
    // 인생 지도: 지난 해는 행복만큼 진하게, 갈림길은 점선
    const max = Math.max(E.maxAge(state), state.age), hist = state.hist || [], forks = new Set(state.log.filter((q) => q.whatIf).map((q) => q.age)), cols = 25, cell = 16, step = 20, gx = (W - cols * step + 4) / 2;
    for (let a = 0; a <= max; a++) {
      const px = gx + (a % cols) * step, py = 590 + Math.floor(a / cols) * step, h = hist.find((q) => q.age === a);
      ctx.beginPath(); ctx.roundRect(px, py, cell, cell, 3);
      ctx.fillStyle = a <= age && f.phase !== "intro" ? `rgba(255,179,31,${shade(h ? h.happiness : state.stats.happiness)})` : "#ece6da"; ctx.fill();
      if (a <= age && forks.has(a)) { ctx.setLineDash([3, 2]); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.setLineDash([]); }
    }
    // 글
    if (f.phase === "intro") { const al = fade(f.p, 0, .3, .8, 1); say(`${state.name}의 인생`, W / 2, 330, 40, { w: 800, al }); say("다시 보기", W / 2, 380, 28, { c: DIM, al }); }
    else if (f.phase === "scene") {
      const b = list[f.i], al = fade(f.p, .5, .68, .92, 1), tag = b.kind === "fork" ? "만약에" : b.kind === "fail" ? "불합격" : b.kind === "real" ? "실제의 기억" : b.kind === "mile" ? "삶의 이정표" : "";
      if (b.stage) say(b.stage, W / 2, 735, 20, { c: DIM, al });
      if (tag) say(tag, W / 2, 770, 22, { w: 800, c: b.kind === "fork" ? INK : DIM, al });
      wrapText(b.title, 820, 32, 42, { w: 800, al }); if (b.body) wrapText(b.body, 905, 22, 30, { c: DIM, al });
    } else {
      const al = fade(f.p, 0, .35, 2, 3), col = lifeColor(), gap = state.age - 80;
      // 마지막 장면: 위쪽을 배경색으로 완전히 덮고, 글을 위로 올린 뒤 인물은 글 아래에 작게 세웁니다(겹침 방지).
      const ek = Math.max(1, Math.min(12, Math.floor(160 / sp.h))), ew = sp.w * ek, eh = sp.h * ek;
      ctx.fillStyle = "#fbf7ef"; ctx.fillRect(0, 100, W, 440);
      ctx.globalAlpha = al; ctx.drawImage(sp.c, sp.x0, sp.y0, sp.w, sp.h, (W - ew) / 2, 540 - eh, ew, eh); ctx.globalAlpha = 1;
      say(`향년 ${state.age}세`, W / 2, 195, 64, { w: 800, al }); say(`사인: ${E.causeOf(state)}`, W / 2, 252, 28, { c: DIM, al });
      say(`삶의 빛깔 · ${col.name}`, W / 2, 298, 26, { al }); say(gap === 0 ? "기대수명만큼" : `기대수명보다 ${Math.abs(gap)}년 ${gap > 0 ? "더" : "일찍"}`, W / 2, 338, 24, { c: DIM, al });
      say("너는 어떤 삶을 살래?", W / 2, 840, 30, { w: 800, al }); say("yeoyunu3-cloud.github.io/btod", W / 2, 885, 20, { c: DIM, al });
    }
  }
  let recapRun = null;
  function playRecap(onDone) {
    if (recapRun) cancelAnimationFrame(recapRun.raf);
    const cv = $("recapCv"), ctx = cv.getContext("2d"), list = Recap.beats(state, { birthPlace: P.birthPlace, max: 15, currentAge: P.currentAge }), tl = Recap.timeline(list), t0 = performance.now();
    const run = { raf: 0 };
    const frame = (now) => { const t = (now - t0) / 1000; drawRecap(ctx, list, tl, t); if (t < tl.total) run.raf = requestAnimationFrame(frame); else { recapRun = null; if (onDone) onDone(); } };
    recapRun = run; run.raf = requestAnimationFrame(frame);
  }
  const recMime = () => (typeof MediaRecorder === "undefined" ? "" : ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "");
  function openRecap() {
    $("recap").hidden = false; $("recapMsg").textContent = ""; $("recapVideo").hidden = true; $("recapDl").hidden = true;
    $("recapSave").hidden = !(recMime() && $("recapCv").captureStream);
    playRecap();
  }
  function closeRecap() { if (recapRun) cancelAnimationFrame(recapRun.raf); recapRun = null; $("recap").hidden = true; }
  function saveRecap() {
    const mime = recMime(); if (!mime) return;
    $("recapMsg").textContent = "영상을 만드는 중이에요. 끝날 때까지 이 화면을 그대로 두세요."; $("recapSave").disabled = true;
    const chunks = [], rec = new MediaRecorder($("recapCv").captureStream(30), { mimeType: mime, videoBitsPerSecond: 2500000 });
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const ext = mime.startsWith("video/mp4") ? "mp4" : "webm", url = URL.createObjectURL(new Blob(chunks, { type: mime.split(";")[0] }));
      $("recapVideo").src = url; $("recapVideo").hidden = false; $("recapDl").href = url; $("recapDl").download = `my-life.${ext}`; $("recapDl").hidden = false; $("recapSave").disabled = false;
      $("recapMsg").textContent = Share.isKakao(navigator.userAgent) ? "카카오톡에서는 받아지지 않을 수 있어요. 그러면 다른 브라우저로 열어 주세요." : "완성! 아래 영상을 확인하고 파일로 받으세요.";
    };
    rec.start(); playRecap(() => setTimeout(() => rec.stop(), 300));
  }
  $("colorOpen").onclick = openColorDex; $("colorOpenT").onclick = openColorDex; $("colorClose").onclick = closeColorDex;
  $("jobOpen").onclick = openJobDex; $("jobOpenT").onclick = openJobDex; $("jobClose").onclick = closeJobDex;
  $("colorDex").onclick = (e) => { if (e.target === $("colorDex")) closeColorDex(); };
  $("jobDex").onclick = (e) => { if (e.target === $("jobDex")) closeJobDex(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("colorDex").hidden) closeColorDex(); if (e.key === "Escape" && !$("jobDex").hidden) closeJobDex(); });
  $("recapOpen").onclick = openRecap; $("recapAgain").onclick = () => playRecap(); $("recapSave").onclick = saveRecap; $("recapClose").onclick = closeRecap;
  $("recap").onclick = (e) => { if (e.target === $("recap")) closeRecap(); };

  // 결과 화면에 카드 이미지를 바로 보여 줍니다. 파일 저장이 막힌 앱(카카오톡 등)에서도 길게 눌러 저장할 수 있게.
  function renderCardPreview() {
    $("cardImg").src = drawCard().toDataURL("image/png");
    const kakao = Share.isKakao(navigator.userAgent);
    $("cardExt").hidden = !kakao;
    if (kakao) $("cardExt").href = Share.kakaoExternal(location.href);
  }

  function saveCard() {
    const c = drawCard();
    // claude.ai 아티팩트에서는 downloads 기능으로, 파일로 열었을 때는 일반 다운로드로 저장합니다.
    c.toBlob(async (blob) => {
      const claude = window.claude && window.claude.use ? await window.claude.use("downloads").catch(() => null) : null;
      const file = typeof File === "function" ? new File([blob], "my-life.png", { type: "image/png" }) : null;
      const how = Share.mode({
        ua: navigator.userAgent, claude: Boolean(claude),
        shareFiles: Boolean(file && navigator.canShare && navigator.canShare({ files: [file] })),
        touch: Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches),
      });
      if (how === "claude") {
        try { await claude.save({ filename: "my-life.png", data: blob }); }
        catch (e) { if (e && e.code !== "declined") $("saveCard").textContent = "여기서는 저장할 수 없어요"; }
        return;
      }
      if (how === "share") {
        try { await navigator.share({ files: [file], title: "BtoD" }); return; }
        catch (e) { if (e && e.name === "AbortError") return; } // 사용자가 닫았으면 그대로 둡니다. 다른 오류면 이미지로 띄웁니다.
      }
      if (how === "download") { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "my-life.png"; a.click(); return; }
      $("cardImg").src = c.toDataURL("image/png"); pulseCard();
    }, "image/png");
  }

  // 파일로 받을 수 없는 곳에서는 카드로 화면을 옮겨 눈에 띄게 하고 길게 누르라고 알려 줍니다.
  function pulseCard() {
    const box = $("cardBox"); box.scrollIntoView({ block: "center", behavior: "smooth" });
    box.classList.remove("pulse"); void box.offsetWidth; box.classList.add("pulse");
  }

  // 평범한 사람으로 시작한 삶이면 하동 이야기 대신 일반적인 판을 씁니다(저장된 삶도 표시로 알아봅니다).
  let modeNow = null;
  function syncMode() {
    const on = Boolean(state && state.flags && state.flags.includes("ordinary"));
    if (on === modeNow) return; modeNow = on; M.setOrdinary(on);
    document.querySelectorAll(".recplace").forEach((n) => { n.textContent = P.birthPlace; });
  }
  const nameCover = (name) => { document.title = `${name} · BtoD`; };

  function born(name) {
    undo = []; state = E.createState(name); syncMode(); result = null; speed = 0; nameCover(state.name); save();
    $("birthName").textContent = state.name;
    $("birthLine").textContent = `${P.birthPlace}에서 태어났습니다. 곁에는 ${familyNow(0).join(", ")}가 있습니다.`;
    show("birth"); paint();
  }

  $("nameForm").onsubmit = (e) => { e.preventDefault(); born($("heroName").value); };
  $("heroName").oninput = () => nameCover($("heroName").value.trim() || "나");
  $("again").onclick = () => { speed = 0; show("title"); renderDexTitle(); paint(); $("heroName").focus(); };
  $("last").oninput = () => { state = { ...state, last: $("last").value.trim() }; save(); renderCardPreview(); };
  $("paced").onclick = () => { paced = !paced; try { localStorage.setItem(PACED_KEY, paced ? "1" : "0"); } catch (_) {} paintPaced(); render(); };
  paintPaced();
  $("auto").onclick = () => { auto = !auto; if (auto && !speed) speed = 1; render(); };
  $("autoOnce").onclick = () => { auto = !(auto && speed > 0); if (auto && !speed) speed = 1; render(); };
  // 안내가 떠 있는 동안은 시간을 멈추고 갈림길 창을 잠시 숨깁니다.
  function startTour() {
    if (touring || screen !== "game") return;
    touring = true; clearTimeout(timer); $("modal").hidden = true;
    Tour.run(document, window, { onEnd: () => { touring = false; render(); } });
  }
  $("live").onclick = () => { speed = 1; render(); if (!Tour.seen(Tour.storage(window))) startTour(); };
  $("help").onclick = startTour;
  $("saveCard").onclick = saveCard;
  $("guestForm").onsubmit = sendGuest;
  $("quit").onclick = () => { speed = 0; clearTimeout(timer); $("resume").hidden = false; $("copyLink2").hidden = false; $("resume").onclick = () => { result = null; render(); }; show("title"); paint(); };
  $("jump").onclick = () => {
    if (!result && E.nextEvent(state, M.events)) return;
    result = null;
    while (!E.isOver(state) && !E.nextEvent(state, M.events) && !E.pauseDue(state)) state = E.advance(state, Math.random, M.events, M.moments);
    save(); render();
  };
  $("keep").onclick = () => { state = E.reflect(state, $("note").value); save(); render(); };
  let lastSpeed = 1;
  document.querySelectorAll("[data-speed]").forEach((b) => { b.onclick = () => { speed = +b.dataset.speed; if (speed) lastSpeed = speed; render(); }; });
  // 스페이스바: 멈춤 / 다시 흐르기. 버튼이나 입력칸에 포커스가 있을 땐 건드리지 않는다.
  document.addEventListener("keydown", (e) => {
    if (e.key !== " " || screen !== "game" || shopOpen || touring || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$("modal").hidden || /^(INPUT|TEXTAREA|BUTTON|A|SELECT)$/.test((e.target || {}).tagName || "")) return;
    e.preventDefault();
    if (speed) { lastSpeed = speed; speed = 0; } else speed = lastSpeed;
    render();
  });
  $("openShop").onclick = openShop; $("shopFirst").onclick = openShop;
  $("closeShop").onclick = closeShop;
  $("shop").onclick = (e) => { if (e.target === $("shop")) closeShop(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && shopOpen && !touring) closeShop(); });
  Object.entries(E.FOCUS).forEach(([key, f]) => {
    const b = button(f.label, () => { state = E.setFocus(state, key); save(); render(); });
    b.title = f.hint;
    b.dataset.focus = key; $("focus").append(b);
  });

  // 피드백 링크는 표지와 게임 화면 옆에도 늘 보입니다.
  const fb = Board.config().feedbackUrl;
  document.querySelectorAll(".feedLink").forEach((a) => { a.hidden = !fb; if (fb) a.href = fb; });

  // ── 이어하기 코드: 다른 브라우저로 옮겨도 진행을 가져갈 수 있게 ──
  const progress = () => (state && state.stats ? state : load());
  async function copyLink(msgEl) {
    const cur = progress(); if (!cur) return;
    const url = Resume.link(location.origin + location.pathname, await Resume.encode(cur));
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (_) {
      const t = $("codeIn"); t.value = url; t.select(); try { ok = document.execCommand("copy"); } catch (__) {}
    }
    msgEl.textContent = ok ? "복사했어요. 이어서 할 브라우저 주소창에 붙여 넣으세요." : "복사가 막혀 있어요. 아래 칸의 글을 직접 복사해 주세요.";
    if (!ok) { const d = $("codeBox"); d.open = true; $("codeIn").value = url; }
  }
  async function takeCode(code) {
    try { const s = await Resume.decode(code); if (!s.hobbies) s.hobbies = s.hobby ? [s.hobby] : []; state = s; result = null; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {} nameCover(s.name); render(); return true; }
    catch (e) { $("codeMsg").textContent = e.message; return false; }
  }
  $("copyLink").onclick = () => copyLink($("copyMsg"));
  $("copyLink2").onclick = () => { $("codeBox").open = true; copyLink($("codeMsg")); };
  $("codeGo").onclick = () => takeCode($("codeIn").value);

  // 휴대폰에서는 자주 안 보는 카드(올해의 초점, 연도별, 가족과 삶)를 접어 두고 제목을 눌러 펼칩니다.
  document.querySelectorAll(".c-focus, .c-years, .c-fam").forEach((card) => {
    const h = card.querySelector("h3"); if (!h) return;
    card.classList.add("fold"); h.tabIndex = 0; h.setAttribute("role", "button"); h.setAttribute("aria-expanded", "false");
    const flip = () => { const open = card.classList.toggle("open"); h.setAttribute("aria-expanded", String(open)); };
    h.onclick = flip; h.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } };
  });
  renderDexTitle();
  const saved = load();
  const incoming = Resume.fromHash(location.hash);
  if (incoming) { history.replaceState(null, "", location.pathname + location.search); takeCode(incoming); }
  if (saved && saved.stats) {
    $("heroName").value = saved.name; nameCover(saved.name);
    $("resume").hidden = false; $("copyLink2").hidden = false;
    $("resume").onclick = () => { state = saved; result = null; render(); };
  }
  paint();
  if (!still) setInterval(() => { tick++; paint(); }, 150);
})();
