const E = require("../src/engine");
const M = require("../data/memories");
const open = (s, ev, want = 0) => {
  const ok = ev.choices.map((c, i) => i).filter((i) => E.available(s, ev.choices[i]));
  return ok.includes(want) ? want : ok[0];
};

const events = [
  { id: "a", age: 1, real: true, text: "a", choices: [
    { text: "real", real: true, effects: { knowledge: 5 }, result: "r" },
    { text: "if", sets: ["x"], result: "i" },
    { text: "fatal", effects: { health: -200 }, result: "f" }] },
  { id: "b", age: 2, requires: ["x"], text: "b", choices: [{ text: "ok", result: "ok" }] },
  { id: "c", age: 2, excludes: ["x"], text: "c", choices: [{ text: "ok", result: "ok" }] },
];

test("starts at birth with four stats", () => {
  const s = E.createState();
  expect(s.age).toBe(0);
  expect(Object.keys(s.stats)).toEqual(["health", "happiness", "knowledge", "bond"]);
});

test("nextEvent returns event for current age only", () => {
  const s = E.createState();
  expect(E.nextEvent(s, events)).toBeNull();
  expect(E.nextEvent(E.advance(s), events).id).toBe("a");
});

test("choose applies effects, logs, and does not repeat", () => {
  const base = E.advance(E.createState());
  const s = E.choose(base, events[0], 0);
  expect(s.stats.knowledge).toBeCloseTo(base.stats.knowledge + 5);
  expect(s.log[0]).toMatchObject({ age: 1, choice: "real", whatIf: false });
  expect(E.nextEvent(s, events)).toBeNull();
});

test("what-if choice sets flags that branch the story", () => {
  let s = E.advance(E.createState());
  const branched = E.choose(s, events[0], 1);
  expect(branched.log[0].whatIf).toBe(true);
  expect(E.nextEvent({ ...branched, age: 2 }, events).id).toBe("b");
  expect(E.nextEvent({ ...s, age: 2 }, events).id).toBe("c");
});

test("stats clamp and zero health ends life", () => {
  const s = E.choose(E.advance(E.createState()), events[0], 2);
  expect(s.stats.health).toBe(0);
  expect(E.isOver(s)).toBe(true);
  expect(E.advance(s)).toBe(s);
});

test("max age depends on health", () => {
  const s = E.createState();
  expect(E.maxAge(s)).toBe(90);
  expect(E.isOver({ ...s, age: 89 })).toBe(false);
  expect(E.isOver({ ...s, age: 90 })).toBe(true);
});

test("invalid choice throws", () => {
  expect(() => E.choose(E.createState(), events[0], 9)).toThrow();
});

test("shipped data is well formed and every life finishes", () => {
  expect(new Set(M.events.map((e) => e.id)).size).toBe(M.events.length);
  for (const pick of [0, 1]) {
    let s = E.createState();
    for (let i = 0; i < 500 && !E.isOver(s); i++) {
      const ev = E.nextEvent(s, M.events);
      s = ev ? E.choose(s, ev, open(s, ev, pick)) : E.advance(s);
    }
    expect(E.isOver(s)).toBe(true);
  }
});

test("choice with jumpTo skips forgotten years", () => {
  const ev = { id: "j", age: 0, text: "j", choices: [{ text: "go", jumpTo: 5, result: "r" }] };
  const s = E.choose(E.createState(), ev, 0);
  expect(s.age).toBe(5);
  expect(s.log[0].age).toBe(0);
});

test("following only real choices never counts as what-if", () => {
  let s = E.createState();
  while (!E.isOver(s)) {
    const ev = E.nextEvent(s, M.events);
    s = ev ? E.choose(s, ev, open(s, ev, ev.choices.findIndex((c) => c.real))) : E.advance(s);
  }
  expect(s.log.some((l) => l.whatIf)).toBe(false);
});

test("real path meets little sister at 3 and learns two-wheel bike", () => {
  let s = E.createState();
  const seen = {};
  while (!E.isOver(s)) {
    const ev = E.nextEvent(s, M.events);
    if (ev) seen[ev.id] = ev.age;
    s = ev ? E.choose(s, ev, open(s, ev)) : E.advance(s);
  }
  expect(seen.sister).toBe(3);
  expect(seen.twowheel).toBe(10);
  expect(M.profile.currentAge).toBe(17);
});

test("year focus changes stats when time passes", () => {
  const base = E.createState();
  const s = E.advance(E.setFocus(base, "study"));
  expect(s.stats.knowledge).toBeGreaterThan(base.stats.knowledge);
  expect(() => E.setFocus(base, "nope")).toThrow();
});

test("pauses once at reflection ages and keeps the note", () => {
  const s = { ...E.createState(), age: 15 };
  expect(E.pauseDue(s)).toMatch(/\?$/);
  const noted = E.reflect(s, "  보고 싶다  ");
  expect(E.pauseDue(noted)).toBeNull();
  expect(noted.notes).toEqual([{ age: 15, text: "보고 싶다" }]);
  expect(E.reflect(s, "").notes).toEqual([]);
  expect(E.pauseDue({ ...s, age: 16 })).toBeNull();
});

test("each memory remembers where its photo was taken", () => {
  const s = E.choose({ ...E.createState(), age: 14 }, { id: "p", age: 14, text: "p", choices: [{ text: "a", result: "r" }] }, 0);
  expect(s.log[0].place).toBe("middle");
});

test("scene follows age and the high school path", () => {
  const at = (age, flags = []) => E.sceneFor({ ...E.createState(), age, flags });
  expect([at(0), at(5), at(9), at(14), at(17), at(30), at(70)]).toEqual(["home", "yard", "school", "middle", "middle", "city", "river"]);
  expect([at(17, ["sw"]), at(18, ["academic"]), at(18, ["other"])]).toEqual(["busan", "highschool", "workshop"]);
});

test("high school: real path, Hadong academic school, or a second menu of school types", () => {
  const hs = M.events.find((e) => e.id === "highschool");
  expect(hs.choices.slice(0, 2).map((c) => c.sets[0])).toEqual(["sw", "academic"]);
  [[0, "busan", "contest"], [1, "highschool", "study"]].forEach(([i, place, nextId]) => {
    const s = E.choose({ ...E.createState(), age: 17 }, hs, i);
    expect(s.log[0]).toMatchObject({ id: "highschool", whatIf: i > 0, place });
    const next = E.nextEvent(s, M.events);
    expect(next.id).toBe(nextId);
    expect(E.choose(s, next, 0).log[1].whatIf).toBe(i > 0);
  });
  // 유형을 고르면 그 유형의 학교 목록이 바로 다음에 나옵니다.
  const subs = { pickGeneral: "hs_general", pickSpecial: "hs_special", pickElite: "hs_elite", pickVoc: "hs_voc", pickAlt: "hs_alt" };
  let total = 0;
  hs.choices.slice(2).forEach((c, k) => {
    const s = E.choose({ ...E.createState(), age: 17 }, hs, k + 2);
    const sub = E.nextEvent(s, M.events);
    expect(sub.id).toBe(subs[c.sets[0]]);
    total += sub.choices.length - 1;
  });
  expect(total).toBeGreaterThanOrEqual(25);
});

test("selective high schools can reject you and send you to the Hadong academic school", () => {
  const hs = M.events.find((e) => e.id === "highschool"), sp = M.events.find((e) => e.id === "hs_special");
  const s = { ...E.createState(), age: 17, stats: { health: 80, happiness: 70, knowledge: 45, bond: 60 } };
  const at = E.choose(s, hs, hs.choices.findIndex((c) => c.sets[0] === "pickSpecial"));
  const sci = sp.choices.findIndex((c) => c.text === "과학고등학교");
  expect(E.odds(at, sp.choices[sci])).toBeGreaterThan(0);
  const pass = E.choose(at, sp, sci);
  expect(pass.flags).toEqual(expect.arrayContaining(["academic", "dorm", "science"]));
  expect(pass.life.hs).toBe("과학고등학교");
  expect(E.story(pass, "경상남도 하동").join(" ")).toContain("과학고등학교를 다녔습니다.");
  expect(M.events.find((e) => e.id === "memoir").choices.find((c) => c.text.startsWith("주말에")).when(pass)).toBe(true);
  const fail = E.choose(at, sp, sci, () => 0.99);
  expect(fail.flags).toContain("academic");
  expect(fail.flags).not.toContain("pickSpecial");
  expect(fail.life.hs).toBe("인문계 고등학교");
  expect(E.nextEvent(fail, M.events).id).not.toBe("hs_special");
});

test("player names the hero", () => {
  expect(E.createState("  하늘  ").name).toBe("하늘");
  expect(E.createState("").name).toBe("나");
  expect(E.createState("가".repeat(30)).name).toHaveLength(12);
});

test("death only comes by chance later in life", () => {
  const unlucky = () => 0;
  expect(E.advance({ ...E.createState(), age: 30 }, unlucky).dead).toBeFalsy();
  const old = E.advance({ ...E.createState(), age: 75 }, unlucky);
  expect(old.dead).toBe(true);
  expect(E.isOver(old)).toBe(true);
  expect(E.advance({ ...E.createState(), age: 75 }, () => 0.999).dead).toBeFalsy();
});

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("random events fill the years and every shown event has an open choice", () => {
  const rng = seeded(3);
  let decisions = 0;
  for (let n = 0; n < 60; n++) {
    let s = E.createState();
    for (let i = 0; i < 3000 && !E.isOver(s); i++) {
      const ev = E.nextEvent(s, M.events);
      if (!ev) { s = E.advance(s, rng, M.events); continue; }
      const ok = ev.choices.map((c, j) => j).filter((j) => E.available(s, ev.choices[j]));
      expect(ok.length).toBeGreaterThan(0);
      s = E.choose(s, ev, ok[Math.floor(rng() * ok.length)]);
    }
    expect(E.isOver(s)).toBe(true);
    decisions += s.log.length;
  }
  expect(decisions / 60).toBeGreaterThan(40);
});

test("locked choices show what they need and cannot be chosen", () => {
  const ev = { id: "l", min: 1, max: 9, text: "l", choices: [
    { text: "rich", need: { money: 100, knowledge: 50 }, result: "r" },
    { text: "hidden", when: () => false, result: "h" },
    { text: "free", result: "f" }] };
  const s = { ...E.createState(), age: 3 };
  expect(E.lacks(s, ev.choices[0])).toEqual([{ key: "money", min: 100 }, { key: "knowledge", min: 50 }]);
  expect(E.shown(s, ev.choices[1])).toBe(false);
  expect(() => E.choose(s, ev, 0)).toThrow();
  expect(E.choose({ ...s, money: 200, stats: { ...s.stats, knowledge: 60 } }, ev, 0).log[0].choice).toBe("rich");
});

test("pending random event appears once unless it repeats", () => {
  const once = { id: "o", min: 1, max: 50, text: "o", choices: [{ text: "a", result: "a" }] };
  const again = { id: "g", min: 1, max: 50, repeat: 2, weight: () => 5, text: "g", choices: [{ text: "a", result: "a" }] };
  const s = E.advance(E.createState(), () => 0.01, [once]);
  expect(s.pending).toBe("o");
  const after = E.choose(s, E.nextEvent(s, [once]), 0);
  expect(after.pending).toBeNull();
  expect(E.advance(after, () => 0.01, [once]).pending).toBeNull();
  let g = E.choose({ ...E.createState(), age: 5, pending: "g" }, again, 0);
  expect(E.advance(g, () => 0.01, [again]).pending).toBeNull();
  expect(E.advance({ ...g, age: 6 }, () => 0.01, [again]).pending).toBe("g");
});

test("jobs pay every year, promote, and retire into the life story", () => {
  const job = { id: "j", age: 25, text: "j", choices: [{ text: "go", life: { job: "dev", ranks: ["주니어", "시니어"], pay: 4000 }, result: "r" }] };
  const up = { id: "u", age: 27, text: "u", choices: [{ text: "up", add: { rank: 1, pay: 1000 }, result: "r" }] };
  const out = { id: "x", age: 30, text: "x", choices: [{ text: "bye", life: { job: null, retired: true }, result: "r" }] };
  let s = E.choose({ ...E.setFocus(E.createState(), "play"), age: 25 }, job, 0);
  expect(E.title(s)).toBe("주니어");
  s = E.advance(E.advance(s));
  expect(s.money).toBe(1807); // 세금·보험을 뗀 실수령의 28%만 남고, 둘째 해부터 개발자 연봉이 4% 오른다
  s = E.choose(s, up, 0);
  expect(E.title(s)).toBe("시니어");
  s = E.choose({ ...s, age: 30 }, out, 0);
  expect(E.title(s)).toBeNull();
  expect(E.story(s, "하동").join(" ")).toMatch(/5년을 일했고, 시니어로 일하다 은퇴했습니다/);
});

test("love, kids, habits and the obituary", () => {
  const ev = { id: "m", age: 30, text: "m", choices: [{ text: "wed", life: { spouse: "배우자" }, add: { kids: 2, cost: 100 }, yearly: { health: -1 }, sets: ["served"], result: "r" }] };
  let s = E.choose({ ...E.createState(), age: 30 }, ev, 0);
  const plain = E.advance({ ...s, yearly: {} });
  s = E.advance(s);
  expect(s.stats.health).toBeCloseTo(plain.stats.health - 1);
  expect(s.money).toBe(-100);
  const text = E.story({ ...s, age: 40, dead: true }, "하동").join(" ");
  expect(text).toMatch(/배우자 .{2,3}[과와] 10년을 함께 살았습니다/);
  expect(text).toMatch(/아이 2명/);
  expect(text).toMatch(/40세에 .+[으]?로 세상을 떠났습니다/);
  expect(E.causeOf({ ...s, stats: { ...s.stats, health: 0 } })).toBeTruthy();
  expect(E.causeOf({ ...s, age: 90, name: "가" })).toBeTruthy();
});

test("money reads in 원", () => {
  expect(E.wealth(0)).toBe("0원");
  expect(E.wealth(12300)).toBe("1억 2,300만원");
  expect(E.wealth(-550)).toBe("-550만원");
  expect(E.wealth(20000)).toBe("2억원");
});

test("skip moves time forward and work focus waits for age", () => {
  const ev = { id: "k", age: 20, text: "k", choices: [{ text: "army", skip: 2, result: "r" }] };
  expect(E.choose({ ...E.createState(), age: 20 }, ev, 0).age).toBe(22);
  expect(E.advance(E.setFocus(E.createState(), "work")).money).toBe(0);
  expect(E.advance({ ...E.setFocus(E.createState(), "work"), age: 20 }).money).toBe(300);
});

test("meister graduates cannot enter university for three years", () => {
  const after = M.events.find((e) => e.id === "after");
  const meister = { ...E.createState(), age: 19, flags: ["sw"], stats: { health: 90, happiness: 70, knowledge: 95, bond: 70 } };
  const uni = after.choices.filter((c) => /대학|교대/.test(c.text));
  expect(uni.filter((c) => E.available(meister, c))).toEqual([]);
  const shown = uni.filter((c) => E.shown(meister, c));
  expect(shown).toHaveLength(1);
  expect(E.blocked(meister, shown[0])).toMatch(/3년/);
  const general = { ...meister, flags: ["academic"] };
  const go = uni.filter((c) => E.available(general, c));
  expect(go).toHaveLength(1);
  const picked = E.choose(general, after, after.choices.indexOf(go[0]));
  expect(E.nextEvent(picked, M.events).id).toBe("major");
  const college = M.events.find((e) => e.id === "college");
  expect(college.min).toBe(22);
  const worker = { ...meister, age: 23, life: { job: "dev", ranks: ["개발자"], since: 19 } };
  expect(E.nextEvent({ ...worker, pending: "college" }, M.events).id).toBe("college");
  expect(E.choose(worker, college, 0).life.major).toBe("컴퓨터공학");
  expect(E.nextEvent({ ...worker, flags: ["sw", "dropout"], pending: "college" }, M.events)).toBeNull();
});

test("jobs come from seven fields and the field pick opens its list the same year", () => {
  const hunt = M.events.find((e) => e.id === "jobhunt");
  const fields = hunt.choices.filter((c) => c.then);
  expect(fields).toHaveLength(8);
  const s = { ...E.createState(), age: 25, flags: ["served"], stats: { health: 90, happiness: 80, knowledge: 95, bond: 70 } };
  let total = 0;
  fields.forEach((f, i) => {
    const next = E.nextEvent(E.choose(s, hunt, i), M.events);
    expect(next.id).toBe(f.then);
    expect(next.chained).toBe(true);
    total += next.choices.filter((c) => c.life && c.life.job).length;
  });
  expect(total).toBeGreaterThanOrEqual(65);
  const tech = M.events.find((e) => e.id === "f_tech");
  const hired = E.choose({ ...s, pending: "f_tech" }, tech, 0);
  expect(E.title(hired)).toBe("주니어 개발자");
  expect(hired.pending).toBeNull();
  // 이어지는 사건은 무작위로 뽑히지 않습니다.
  expect(E.advance(s, () => 0.01, [tech]).pending).toBeNull();
});

test("every job field has a second page with more jobs, and you can go back", () => {
  const s = { ...E.createState(), age: 25, flags: ["served"], stats: { health: 90, happiness: 80, knowledge: 95, bond: 70 } };
  let more = 0;
  ["biz", "tech", "care", "public", "art", "service", "make"].forEach((f) => {
    const first = M.events.find((e) => e.id === `f_${f}`);
    const i = first.choices.findIndex((c) => c.text === "다른 직업 더 보기");
    const next = E.nextEvent(E.choose({ ...s, pending: first.id }, first, i), M.events);
    expect(next.id).toBe(`f_${f}2`);
    more += next.choices.filter((c) => c.life && c.life.job).length;
    const back = next.choices.findIndex((c) => c.text === "앞 목록으로");
    expect(E.nextEvent(E.choose({ ...s, pending: next.id }, next, back), M.events).id).toBe(first.id);
  });
  expect(more).toBeGreaterThanOrEqual(90);
  const biz2 = M.events.find((e) => e.id === "f_biz2");
  const hired = E.choose({ ...s, pending: "f_biz2" }, biz2, biz2.choices.findIndex((c) => c.text === "관세사"));
  expect(E.title(hired)).toBe("관세사");
});

const L = require("../src/life");

test("stats keep moving every year instead of freezing at the top", () => {
  const rng = seeded(5);
  let s = { ...E.setFocus(E.createState(), "play"), age: 20, stats: { health: 100, happiness: 100, knowledge: 100, bond: 100 } };
  const seen = new Set();
  for (let i = 0; i < 15; i++) { s = E.advance(s, rng, [], M.moments); seen.add(E.KEYS.map((k) => Math.round(s.stats[k])).join(",")); }
  expect(seen.size).toBe(15);
  expect(s.stats.happiness).toBeLessThan(95);
  expect(s.hist).toHaveLength(15);
  expect(s.moments.length).toBeGreaterThan(3);
  expect(s.focusYears.play).toBe(15);
});

test("focus has a cost as well as a gain", () => {
  const s = { ...E.createState(), age: 20, stats: { health: 60, happiness: 60, knowledge: 60, bond: 60 } };
  const study = E.advance(E.setFocus(s, "study")), play = E.advance(E.setFocus(s, "play"));
  expect(study.stats.knowledge).toBeGreaterThan(play.stats.knowledge);
  expect(play.stats.happiness).toBeGreaterThan(study.stats.happiness);
});

test("money can be spent, invested and grown", () => {
  let s = { ...E.createState(), age: 30, money: 20000, life: { home: "부산", pay: 4000 } };
  expect(L.spendBlock({ ...s, money: 10 }, "trip")).toBe("돈이 모자람");
  s = L.spend(s, "trip");
  expect(s.money).toBe(19700);
  expect(L.spendBlock(s, "trip")).toBe("올해 이미 함");
  s = L.buy(s, "house");
  expect(s.house).toBe(40000);
  expect(s.loan).toBe(28000);
  expect(s.money).toBe(7700);
  expect(L.netWorth(s)).toBe(19700);
  s = L.invest(s, "deposit", 5000);
  expect(s.assets.deposit).toBe(5000);
  s = E.advance(s);
  expect(s.assets.deposit).toBe(5150);
  expect(s.loan).toBeLessThan(28000);
  expect(s.house).toBeGreaterThan(40000);
  s = L.invest(s, "deposit", -99999);
  expect(s.assets.deposit).toBe(0);
  expect(() => L.invest({ ...s, age: 10 }, "stock", 10)).toThrow("19살부터");
  expect(L.buyBlock(s, "house")).toBe("이미 있음");
});

test("risky assets swing with the market", () => {
  const up = L.yearMoney({ ...E.createState(), age: 30, assets: { coin: 1000 } }, () => 0.99);
  let n = 0; // 처음 세 번(시장)은 바닥, 네 번째(대박 추첨)는 꽝
  const down = L.yearMoney({ ...E.createState(), age: 30, assets: { coin: 1000 } }, () => (n++ < 3 ? 0.01 : 0.99));
  expect(up.assets.coin).toBeGreaterThan(1500);
  expect(down.assets.coin).toBeLessThan(500);
});

test("partners, spouses and children get names and grow up", () => {
  const meet = { id: "m", age: 25, text: "m", choices: [{ text: "date", life: { partner: "그 사람" }, result: "r" }] };
  const wed = { id: "w", age: 28, text: "w", choices: [{ text: "wed", life: { spouse: "배우자", partner: null }, result: "r" }] };
  const kid = { id: "k", age: 30, text: "k", choices: [{ text: "kid", add: { kids: 1 }, pet: { name: "하동이", kind: "강아지" }, hobby: "낚시", result: "r" }] };
  let s = E.choose({ ...E.createState("하늘"), age: 25 }, meet, 0);
  const partner = s.people.partner.name;
  expect(partner).toMatch(/^.{2,3}$/);
  s = E.choose({ ...s, age: 28 }, wed, 0);
  expect(s.people.spouse.name).toBe(partner);
  expect(s.people.partner).toBeNull();
  s = E.choose({ ...s, age: 30 }, kid, 0);
  expect(s.people.kids).toHaveLength(1);
  expect(L.kidNow(s.people.kids[0], 40).text).toMatch(/10세 · 초등학생/);
  expect(L.kidNow(s.people.kids[0], 75).text).toMatch(/기혼/);
  expect(s.hobbies).toEqual([{ name: "낚시", lv: 1 }]);
  for (let i = 0; i < 14; i++) s = E.advance(s);
  expect(s.pets[0].gone).toBe(44);
  expect(s.hobbies[0].lv).toBe(8);
  expect(E.story({ ...s, dead: true }, "하동").join(" ")).toMatch(new RegExp(`배우자 ${partner}[과와] 16년`));
  expect(L.closeness(80)).toBe("가까운 사이");
});

test("skipped years still appear on the life map and pet names do not repeat", () => {
  const ev = { id: "t_skip", choices: [{ text: "go", effects: {}, result: "r", skip: 3, pet: { name: "섬진이", kind: "강아지" } }] };
  let s = { ...E.createState("나"), age: 20 };
  s = E.choose(s, ev, 0);
  expect(s.age).toBe(23);
  expect(s.hist.map((h) => h.age)).toEqual(expect.arrayContaining([20, 21, 22]));
  s = E.choose({ ...s, done: [] }, ev, 0);
  expect(s.pets.map((p) => p.name)).toEqual(["섬진이", "섬진이 2세"]);
});


test("applications can fail: no job, a cold result, and a retake path for university", () => {
  const job = { id: "t_job", choices: [{ text: "대기업 공채", effects: { happiness: 3 }, result: "붙었다", need: { knowledge: 60 }, life: { job: "office", pay: 4000 } }] };
  const uni = { id: "t_uni", choices: [{ text: "컴퓨터공학", effects: {}, result: "입학", need: { knowledge: 40 }, life: { student: true, major: "컴퓨터공학" } }] };
  const s = { ...E.createState("나"), age: 25, stats: { health: 80, happiness: 70, knowledge: 60, bond: 70 } };
  expect(E.odds(s, job.choices[0])).toBeCloseTo(0.35);
  const lost = E.choose(s, job, 0, () => 0.99);
  expect(lost.life.job).toBeUndefined();
  expect(lost.log[0].failed).toBe(true);
  expect(lost.stats.happiness).toBeLessThan(s.stats.happiness);
  const won = E.choose(s, job, 0, () => 0);
  expect(won.life.job).toBe("office");
  const out = E.choose({ ...s, age: 19 }, uni, 0, () => 0.99);
  expect(out.flags).toContain("failedUni");
  expect(out.life.major).toBeUndefined();
  const again = E.choose(out, uni, 0, () => 0);
  expect(again.flags).not.toContain("failedUni");
  expect(E.odds(s, { text: "real", real: true, life: { job: "x" } })).toBeNull();
  expect(E.odds({ ...s, flags: ["studious"] }, job.choices[0])).toBeGreaterThan(E.odds(s, job.choices[0]));
});

test("living by one focus grows its effect and unlocks perks at 3, 5, 10 years", () => {
  let s = { ...E.setFocus(E.createState("나"), "study"), age: 20, stats: { health: 80, happiness: 70, knowledge: 30, bond: 70 } };
  for (let i = 0; i < 5; i++) s = E.advance(s);
  expect(s.streak).toBe(5);
  expect(s.flags).toContain("studious");
  expect(s.moments.filter((m) => m.perk).map((m) => m.text)).toEqual(["공부가 손에 붙었다.", "공부가 습관이 되었다."]);
  expect(E.nextPerk(s).at).toBe(10);
  s = E.advance(E.setFocus(s, "move"));
  expect(s.streak).toBe(1);
  let w = { ...E.setFocus(E.createState("나"), "work"), age: 30, life: { job: "office", pay: 4000 } };
  for (let i = 0; i < 3; i++) w = E.advance(w);
  expect(w.life.pay).toBe(4200);
});

test("the world is cold at work and kind by chance: firing, bankruptcy, scams, second calls, selling a house", () => {
  const ev = (id) => M.events.find((e) => e.id === id);
  const s = { ...E.createState("나"), age: 40, money: 3000, life: { job: "office", ranks: ["사원"], pay: 4000, since: 30 } };
  const fired = E.choose(s, ev("fired"), 0);
  expect(fired.life.job).toBeNull();
  expect(fired.life.lastTitle).toBe("사원");
  expect(E.choose(s, ev("bankrupt"), 1).life.job).toBeNull();
  const old = { ...s, age: 70, life: {} };
  expect(E.choose(old, ev("scam"), 0).money).toBe(1000);
  const failed = { ...s, age: 25, life: {}, log: [{ failed: true }] };
  expect(E.available(failed, ev("secondcall").choices[0])).toBe(true);
  expect(E.choose(failed, ev("secondcall"), 0).life.job).toBe("office");
  const home = { ...s, house: 40000, loan: 25000, owned: ["house"] };
  const sold = E.choose(home, ev("station"), 0);
  expect(sold.money).toBe(3000 + 15000);
  expect(sold.house).toBe(0);
  expect(E.choose(home, ev("station"), 1).house).toBe(52000);
});

test("a chained pick (job field) opens again after it was visited once", () => {
  const jh = M.events.find((e) => e.id === "jobhunt"), tech = M.events.find((e) => e.id === "f_tech");
  let s = { ...E.createState("나"), age: 30, flags: ["served"], stats: { health: 80, happiness: 60, knowledge: 30, bond: 60 } };
  s = E.choose(s, jh, 1);
  s = E.choose(s, tech, tech.choices.findIndex((c) => c.text === "다시 생각한다"));
  s = E.choose({ ...s, age: 31 }, jh, 1);
  expect(E.nextEvent(s, M.events).id).toBe("f_tech");
});

test("going 'down to Hadong' only appears when the hero lives away from Hadong", () => {
  const memoir = M.events.find((e) => e.id === "memoir");
  const texts = (s) => memoir.choices.filter((c) => E.shown(s, c)).map((c) => c.text);
  const local = { ...E.createState("나"), age: 17, flags: ["academic"] };
  const busan = { ...E.createState("나"), age: 17, flags: ["sw"] };
  expect(texts(local)).not.toContain("주말에 하동에 내려간다");
  expect(texts(local)).toContain("학교 끝나고 중학교에 들러 본다");
  expect(texts(busan)).toContain("주말에 하동에 내려간다");
  const home = M.events.find((e) => e.id === "homecall");
  expect(home.when({ ...local, age: 30, life: { home: "하동" } })).toBe(false);
  expect(home.when({ ...local, age: 30, life: { home: "서울" } })).toBe(true);
});

test("state jobs: officer and politician exist, elections can be won or lost, a bribe can end a career", () => {
  const s = { ...E.createState(), age: 30, flags: ["served"], stats: { health: 90, happiness: 80, knowledge: 95, bond: 90 } };
  const st = M.events.find((e) => e.id === "f_state");
  const pick = (ev, text) => ev.choices.findIndex((c) => c.text === text);
  expect(E.title(E.choose({ ...s, pending: "f_state" }, st, pick(st, "장교 (학사장교·ROTC)")))).toBe("소위");
  let pol = E.choose({ ...s, pending: "f_state" }, st, pick(st, "정당에 들어가 정치를 시작한다"));
  expect(E.title(pol)).toBe("정당 당원");
  const el = M.events.find((e) => e.id === "election");
  const run = (st2) => el.choices.findIndex((c) => E.available(st2, c) && c.vote);
  // 선거에 이기면 한 단계씩 올라 대통령까지 갈 수 있습니다.
  for (const want of ["군의원", "도의원", "국회의원", "당 대표", "대통령"]) { pol = E.choose({ ...pol, age: 45 }, el, run({ ...pol, age: 45 })); expect(E.title(pol)).toBe(want); }
  expect(el.choices.filter((c) => c.vote && E.available(pol, c))).toHaveLength(0);
  // 지면 낙선 문장이 나오고 자리는 그대로입니다.
  const lost = E.choose({ ...s, life: { ...s.life, job: "politician", ranks: ["정당 당원", "군의원"], rank: 0 } }, el, 0, () => 0.99);
  expect(lost.life.rank).toBe(0);
  expect(lost.log[lost.log.length - 1].failed).toBe(true);
  // 봉투를 받으면 언젠가 수사가 옵니다.
  const sc = M.events.find((e) => e.id === "scandal"), ind = M.events.find((e) => e.id === "indicted");
  const dirty = E.choose(pol, sc, 0);
  expect(dirty.flags).toContain("dirty");
  expect(E.choose(dirty, ind, 0).life.job).toBeNull();
});

test("officers climb to defense minister and senior officials to minister through promotion reviews", () => {
  const s = { ...E.createState(), age: 28, flags: ["served"], stats: { health: 90, happiness: 80, knowledge: 100, bond: 90 } };
  const st = M.events.find((e) => e.id === "stars"), f = M.events.find((e) => e.id === "f_state");
  const climb = (start, last) => {
    let x = start, guard = 0;
    while (E.title(x) !== last && guard++ < 20) x = E.choose(x, st, st.choices.findIndex((c) => c.ladder && E.available(x, c)));
    return x;
  };
  const off = climb(E.choose({ ...s, pending: "f_state" }, f, f.choices.findIndex((c) => c.text.startsWith("장교"))), "국방부 장관");
  expect(E.title(off)).toBe("국방부 장관");
  expect(st.choices.filter((c) => c.ladder && E.available(off, c))).toHaveLength(0);
  const sen = climb(E.choose({ ...s, pending: "f_state" }, f, f.choices.findIndex((c) => c.text === "5급 행정고시")), "장관");
  expect(E.title(sen)).toBe("장관");
  // 심사에서 떨어지면 계급은 그대로이고 누락 문장이 나옵니다.
  const fail = E.choose(E.choose({ ...s, pending: "f_state" }, f, 0), st, st.choices.findIndex((c) => c.ladder && E.available(E.choose({ ...s, pending: "f_state" }, f, 0), c)), () => 0.99);
  expect(E.title(fail)).toBe("소위");
});

test("teen life follows Korean labor and youth protection rules (smoking, drinking, gambling still sneak in)", () => {
  const ev = (id) => M.events.find((e) => e.id === id);
  // 만 15세 미만은 고용 불가: 세는 나이 17세(고1)부터 알바
  expect(ev("parttime").min).toBeGreaterThanOrEqual(17);
  const night = ev("parttime").choices.find((c) => c.text.includes("야간"));
  expect(night.result).toContain("밤 10시");
  ev("parttime").choices.forEach((c) => expect(c.result).not.toMatch(/새벽 세 시의 편의점/));
  expect(ev("pcbang").choices.every((c) => !/새벽|밤새/.test(c.result))).toBe(true);
  ["smoke", "drink", "gamble"].forEach((id) => expect(ev(id).max).toBeLessThanOrEqual(19));
});

test("university has six fields and about 95 majors, and new majors open related jobs", () => {
  const major = M.events.find((e) => e.id === "major");
  const fields = major.choices.map((c) => c.then);
  expect(fields).toEqual(expect.arrayContaining(["m_tech", "m_med", "m_sci", "m_hum", "m_soc", "m_art"]));
  const total = fields.reduce((n, id) => n + M.events.find((e) => e.id === id).choices.length, 0);
  expect(total).toBeGreaterThanOrEqual(90);
  const s = { ...E.createState(), age: 25, flags: ["served"], life: { major: "회계학" }, stats: { health: 90, happiness: 80, knowledge: 95, bond: 70 } };
  const biz = M.events.find((e) => e.id === "f_biz");
  expect(E.available(s, biz.choices.find((c) => c.text === "회계사"))).toBe(true);
});

test("you can keep several hobbies, pick them up as a child, and deepen the one you have done longest", () => {
  const kid = M.events.find((e) => e.id === "kidhobby");
  expect(kid.min).toBeLessThanOrEqual(8);
  let s = { ...E.createState(), age: 8 };
  const pick = (name) => kid.choices.findIndex((c) => c.text === name);
  s = E.choose(s, kid, pick("축구"));
  s = E.choose({ ...s, age: 10 }, kid, pick("피아노"));
  expect(s.hobbies.map((h) => h.name)).toEqual(["축구", "피아노"]);
  // 이미 하는 취미는 목록에서 빠집니다.
  expect(E.available(s, kid.choices[pick("축구")])).toBe(false);
  s = E.advance(E.advance(s));
  const before = s.hobbies.map((h) => h.lv);
  s = E.choose(s, kid, kid.choices.findIndex((c) => c.hobbyUp));
  expect(Math.max(...s.hobbies.map((h) => h.lv))).toBe(Math.max(...before) + 4);
  expect(E.story({ ...s, hobbies: [{ name: "축구", lv: 12 }, { name: "피아노", lv: 11 }], dead: true }, "하동").join(" ")).toContain("축구, 피아노에 오래 마음을 쏟았습니다.");
});

test("screens agree: where you live, what you spent adult years on, and stats that do not pin at 100", () => {
  // 초점을 한 번도 고르지 않으면 일을 시작할 때 '일'로 바뀝니다. 직접 고른 초점은 그대로입니다.
  const job = { id: "j", age: 25, text: "j", choices: [{ text: "go", life: { job: "dev", ranks: ["주니어"], pay: 3000 }, result: "r" }] };
  expect(E.choose({ ...E.createState(), age: 25 }, job, 0).focus).toBe("work");
  expect(E.choose({ ...E.setFocus(E.createState(), "play"), age: 25 }, job, 0).focus).toBe("play");
  expect(E.advance({ ...E.createState(), age: 19, life: { student: true } }).focus).toBe("study");
  expect(E.advance({ ...E.createState(), age: 40, life: { job: null } }).focus).toBe("family");
  const retire = { id: "x", age: 62, text: "x", choices: [{ text: "bye", life: { job: null, retired: true }, result: "r" }] };
  expect(E.choose({ ...E.choose({ ...E.createState(), age: 25 }, job, 0), age: 62 }, retire, 0).focus).toBe("family");
  // 사는 곳은 배경 그림과 같은 기준입니다.
  const worker = { ...E.createState("하늘"), age: 30, life: { job: "dev" } };
  expect(E.sceneFor(worker)).toBe("city");
  expect(L.homeOf(worker)).not.toMatch(/하동/);
  expect(L.homeOf({ ...worker, life: { job: "dev", home: "하동" } })).toBe("경상남도 하동");
  expect(L.homeOf({ ...worker, age: 18, flags: ["dorm"] })).toBe("학교 기숙사");
  // 이미 높은 수치는 좋은 일로 덜 오르고, 나쁜 일은 그대로 깎입니다.
  expect(L.gain(95, 10)).toBeLessThan(97);
  expect(L.gain(40, 10)).toBe(50);
  expect(L.gain(95, -10)).toBe(85);
});

describe("guestbook after the game", () => {
  const Board = require("../src/board");
  const cfg = { supabaseUrl: "https://abc.supabase.co/", supabaseKey: "anon", feedbackUrl: "https://forms.gle/x" };

  test("config keeps only https links and hides features when empty", () => {
    expect(Board.config({})).toEqual({ feedbackUrl: "", supabaseUrl: "", supabaseKey: "" });
    expect(Board.hasBoard(Board.config({}))).toBe(false);
    expect(Board.config({ feedbackUrl: "javascript:alert(1)" }).feedbackUrl).toBe("");
    expect(Board.config(cfg).supabaseUrl).toBe("https://abc.supabase.co");
    expect(Board.hasBoard(Board.config(cfg))).toBe(true);
  });

  test("entries are trimmed, limited and screened", () => {
    expect(Board.cleanEntry({ nick: "  킁킁이  ", text: "재밌다\n또 할래" }).entry).toEqual({ nick: "킁킁이", text: "재밌다 또 할래", life: "" });
    expect(Board.cleanEntry({ nick: "가".repeat(30), text: "나".repeat(200) }).entry.text.length).toBe(Board.LIMIT.text);
    expect(Board.cleanEntry({ nick: "\u200b", text: "hi" }).error).toBeTruthy();
    expect(Board.cleanEntry({ nick: "a", text: "" }).error).toBeTruthy();
    expect(Board.cleanEntry({ nick: "a", text: "씨 발" }).error).toBeTruthy();
    expect(Board.cleanEntry({ nick: "a", text: "여기로 와 https://x.com" }).error).toBeTruthy();
    expect(Board.cleanEntry({ nick: "a", text: "010-1234-5678 연락줘" }).error).toBeTruthy();
  });

  test("a person waits a minute between posts", () => {
    expect(Board.waitLeft(0, Date.now())).toBe(0);
    expect(Board.waitLeft(1000, 1000 + 30000)).toBe(30000);
  });

  test("list and post talk to the Supabase REST table with the anon key", async () => {
    const calls = [];
    const fake = async (url, opt) => { calls.push([url, opt]); return { ok: true, status: 200, json: async () => [{ nick: "a", text: "b" }] }; };
    const c = Board.config(cfg);
    expect(await Board.list(c, fake)).toEqual([{ nick: "a", text: "b" }]);
    await Board.post(c, { nick: "a", text: "b", life: "" }, fake);
    expect(calls[0][0]).toMatch(/^https:\/\/abc\.supabase\.co\/rest\/v1\/guestbook\?select=/);
    expect(calls[0][1].headers.apikey).toBe("anon");
    expect(calls[1][1].method).toBe("POST");
    expect(JSON.parse(calls[1][1].body)).toEqual({ nick: "a", text: "b", life: "" });
    await expect(Board.post(c, {}, async () => ({ ok: false, status: 400 }))).rejects.toThrow("잠시 뒤에");
  });
});

test("meister graduates get the college offer around 22-24, not in their thirties", () => {
  const ev = M.events.find((e) => e.id === "college");
  expect(ev.min).toBe(22);
  expect(ev.max).toBeLessThanOrEqual(24);
});

test("high school admission odds follow the stat each school asks for", () => {
  const art = M.events.find((e) => e.id === "hs_special").choices.find((c) => c.text === "예술고등학교");
  const base = { ...E.createState("나"), age: 17, stats: { health: 60, happiness: 60, knowledge: 40, bond: 50 } };
  const happier = { ...base, stats: { ...base.stats, happiness: 90 } };
  expect(E.odds(happier, art)).toBeGreaterThan(E.odds(base, art));
  // 일반고 중점학교와 특성화고도 이제 선발하므로 확률이 보입니다.
  const voc = M.events.find((e) => e.id === "hs_voc").choices.find((c) => c.text === "공업고등학교");
  expect(E.odds(base, voc)).toBeGreaterThan(0);
  const smart = { ...base, stats: { ...base.stats, knowledge: 70 } };
  expect(E.odds(smart, voc)).toBeGreaterThan(E.odds(base, voc));
});

test("running for the National Assembly: deposit is lost on a loss, a win makes you a lawmaker", () => {
  const ev = M.events.find((e) => e.id === "act_assembly");
  const s = { ...E.createState("나"), age: 30, money: 5000, stats: { health: 80, happiness: 70, knowledge: 60, bond: 70 }, pending: "act_assembly" };
  expect(E.nextEvent(s, M.events).id).toBe("act_assembly");
  const party = ev.choices[0], indie = ev.choices[1];
  expect(E.odds(s, party)).toBeGreaterThan(E.odds(s, indie));
  const lost = E.choose(s, ev, 0, () => 0.99);
  expect(lost.money).toBe(3500);
  expect(lost.life.job).toBeUndefined();
  const won = E.choose(s, ev, 0, () => 0);
  expect(won.life.job).toBe("politician");
  expect(E.title(won)).toBe("국회의원");
  expect(E.nextEvent({ ...won, pending: "act_assembly" }, M.events)).toBeNull();
  const young = { ...s, age: 17, done: M.events.filter((e) => e.age === 17).map((e) => e.id) };
  expect((E.nextEvent(young, M.events) || {}).id).not.toBe("act_assembly");
});

test("starting a company costs money and makes you a founder", () => {
  const ev = M.events.find((e) => e.id === "act_startup");
  const s = { ...E.createState("나"), age: 27, money: 2500, stats: { health: 80, happiness: 70, knowledge: 50, bond: 70 }, pending: "act_startup" };
  expect(E.nextEvent(s, M.events).id).toBe("act_startup");
  expect(E.available(s, ev.choices[2])).toBe(false); // 가게는 3000만 원이 필요
  const next = E.choose(s, ev, 0, Math.random);
  expect(next.life.job).toBe("founder");
  expect(next.money).toBe(500);
  expect(E.nextEvent({ ...next, pending: "act_startup" }, M.events)).toBeNull();
});
