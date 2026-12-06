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

  const familyNow = (age) => P.family.filter((name) => name !== "여동생" || age >= 3);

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

  function renderSide() {
    renderYears();
    $("auto").setAttribute("aria-pressed", String(auto));
    statList($("stats"));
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
    if (state.loan) rows.push(["대출", "-" + L.wealth(state.loan)]);
    // 연봉과 그걸 열두 달로 나눈 월 수입(세전)을 함께 보여 줍니다.
    rows.push(["연봉", l.pay ? L.wealth(l.pay) : "없음"]);
    if (l.pay) rows.push(["월 수입", L.wealth(Math.round(l.pay / 12))]);
    info($("moneyInfo"), rows);
    // 예금·주식·코인은 해마다 사고팔게 되니 창을 열지 않아도 돈 칸에서 바로 할 수 있게 둡니다.
    $("quickInvest").replaceChildren(...QUICK.filter((k) => state.age >= L.ASSETS[k].from).map((k) => investRow(k)));
  }
  const QUICK = ["deposit", "stock", "coin"];

  // ── 도전 ── 기다리지 않고 직접 여는 사건. gap은 다시 할 수 있을 때까지의 햇수(선거는 4년마다).
  const ACTS = [{ id: "act_startup", label: "창업하기", gap: 3 }, { id: "act_assembly", label: "국회의원 출마", gap: 4 }];
  function actBlock(a) {
    const ev = M.events.find((e) => e.id === a.id), last = (state.seen || {})[a.id];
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
    $("acts").replaceChildren(...ACTS.map((a) => {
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
      return shopRow(x.label, note, fxTags(house ? { happiness: 6 } : x.fx), [act("사기", L.buyBlock(state, k), (s) => L.buy(s, k))]);
    }));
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
    (pp.kids || []).forEach((k) => { const n = L.kidNow(k, a); grand += n.kids; rows.push([k.gender, `${n.text} · ${near(n.age > 24 ? -6 : 6)}`]); });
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
    $("familyLife").replaceChildren(...familyRows().map(([k, v, gone]) => { const d = el("div", undefined, gone ? "gone" : ""); d.append(el("dt", k), el("dd", v)); return d; }));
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

  function decide(event, i) { state = E.choose(state, event, i, Math.random); result = state.log[state.log.length - 1]; save(); render(); }

  function nextYear() { state = E.advance(state, Math.random, M.events, M.moments); result = null; save(); render(); }

  function render() {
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
      $("actions").replaceChildren(more ? button("계속", () => { result = null; render(); }, "pill") : next);
      kind = more ? "result" : "idle";
    } else if (event) {
      $("text").textContent = event.text;
      $("actions").replaceChildren();
      $("decisionAge").textContent = `${state.age}살`;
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
          if (p !== null) small.append(el("span", `${c.vote ? "당선" : "합격"} 확률 ${Math.round(p * 100)}%`, `fx odds ${p < 0.35 ? "low" : p < 0.65 ? "mid" : "high"}`));
        }
        // 실제로 있었던 갈림길에서는 실제와 다른 선택에 '만약에'를 붙입니다.
        if (event.real) { b.classList.add(c.real ? "real" : "whatif"); if (!c.real) small.prepend(el("span", "만약에", "fx path whatif")); }
        body.append(el("strong", c.text), small);
        b.disabled = Boolean(rule) || lack.length > 0;
        b.append(el("em", String(++n)), body);
        return b;
      }));
      kind = "choice";
    } else {
      $("text").textContent = M.daily[state.age % M.daily.length];
      $("actions").replaceChildren(next);
    }
    renderSide(); paint(); schedule(kind);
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
    if (l.major) school = `${l.grad ? "대학원" : "대학"} · ${l.major}${l.student ? " (재학)" : ""}`;
    const job = E.jobNow(state);
    const fam = familyNow(a).filter((n) => a < 62 || (n !== "아빠" && n !== "엄마")).join("·") + (l.spouse && !l.widowed ? " · 배우자" : L.dating(state) ? " · 연인" : "") + (l.kids ? ` · 아이 ${l.kids}` : "");
    const top = E.KEYS.slice().sort((x, y) => state.stats[y] - state.stats[x])[0];
    const talent = f.filter((k) => TALENT[k]).map((k) => TALENT[k]);
    return [["출생", "경상남도 하동"], ["거주", live], ["가족", fam], ["학력", school], ["직업", job], ["재산", L.wealth(L.netWorth(state))], ["기질", TEMPER[top]], ["소질", [...new Set(talent)].slice(0, 3).join("·") || "아직 찾는 중"]];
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

  const summaryText = () => `하동에서 시작한 삶. 선택 ${state.log.length}번 가운데 "만약에"는 ${state.log.filter((l) => l.whatIf).length}번.`;

  // ── 사망 기록 ── 네 갈래(몸·마음·배움·곁)의 평균으로 이 삶의 빛깔을 정합니다.
  const AXES = [
    { key: "health", label: "몸", name: "녹차밭빛", rgb: [76, 160, 92] },
    { key: "happiness", label: "마음", name: "벚꽃길빛", rgb: [236, 128, 160] },
    { key: "knowledge", label: "배움", name: "섬진강빛", rgb: [70, 130, 210] },
    { key: "bond", label: "곁", name: "노을빛", rgb: [240, 150, 60] },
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
    renderCardPreview();
    renderAfter();
    paint();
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

  function drawCard() {
    const c = document.createElement("canvas"); c.width = 960; c.height = 1200;
    const x = c.getContext("2d"); x.fillStyle = "#faf9f5"; x.fillRect(0, 0, 960, 1200);
    x.drawImage($("endScene"), 40, 40, 880, 344);
    x.imageSmoothingEnabled = false;
    x.drawImage($("endFace"), 760, 880, 144, 156);
    x.fillStyle = "#111111"; x.font = '800 56px "Pretendard Variable", Pretendard, sans-serif';
    x.fillText(`${state.name}, 향년 ${state.age}세`, 60, 500);
    x.font = '30px "Pretendard Variable", Pretendard, sans-serif'; x.fillText(summaryText(), 60, 570);
    E.KEYS.forEach((k, i) => x.fillText(`${NAMES[k]} ${Math.round(state.stats[k])}`, 60 + i * 215, 680));
    if (state.last) x.fillText(`“${state.last}”`, 60, 860);
    x.font = '26px "Pretendard Variable", Pretendard, sans-serif'; x.fillStyle = "#6f6d68"; x.fillText("BtoD · yeoyunu3-cloud.github.io/btod", 60, 1130);
    return c;
  }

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

  const nameCover = (name) => { document.title = `${name} · BtoD`; };

  function born(name) {
    state = E.createState(name); result = null; speed = 0; nameCover(state.name); save();
    $("birthName").textContent = state.name;
    $("birthLine").textContent = `${P.birthPlace}에서 태어났습니다. 곁에는 ${familyNow(0).join(", ")}가 있습니다.`;
    show("birth"); paint();
  }

  $("nameForm").onsubmit = (e) => { e.preventDefault(); born($("heroName").value); };
  $("heroName").oninput = () => nameCover($("heroName").value.trim() || "나");
  $("again").onclick = () => { speed = 0; show("title"); paint(); $("heroName").focus(); };
  $("last").oninput = () => { state = { ...state, last: $("last").value.trim() }; save(); renderCardPreview(); };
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
  $("quit").onclick = () => { speed = 0; clearTimeout(timer); $("resume").hidden = false; $("resume").onclick = () => { result = null; render(); }; show("title"); paint(); };
  $("jump").onclick = () => {
    if (!result && E.nextEvent(state, M.events)) return;
    result = null;
    while (!E.isOver(state) && !E.nextEvent(state, M.events) && !E.pauseDue(state)) state = E.advance(state, Math.random, M.events, M.moments);
    save(); render();
  };
  $("keep").onclick = () => { state = E.reflect(state, $("note").value); save(); render(); };
  document.querySelectorAll("[data-speed]").forEach((b) => { b.onclick = () => { speed = +b.dataset.speed; render(); }; });
  $("openShop").onclick = openShop;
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

  const saved = load();
  if (saved && saved.stats) {
    $("heroName").value = saved.name; nameCover(saved.name);
    $("resume").hidden = false;
    $("resume").onclick = () => { state = saved; result = null; render(); };
  }
  paint();
  if (!still) setInterval(() => { tick++; paint(); }, 150);
})();
