// 대학 선택·살아생전의 일·유언
const E = require("../src/engine");
const L = require("../src/life");
const M = require("../data/memories");
const base = (age, life = {}, kn = 90) => { const s = E.createState("나"); return { ...s, age, life, stats: { ...s.stats, knowledge: kn }, money: 30000 }; };
const ev = (id) => M.events.find((e) => e.id === id);
const idx = (e, t) => { const i = e.choices.findIndex((c) => c.text.includes(t)); expect(i).toBeGreaterThan(-1); return i; };

test("과를 고르면 이어서 대학 선택이 열린다", () => {
  const leaves = M.events.filter((e) => /^m_/.test(e.id)).flatMap((e) => e.choices).filter((c) => c.life && c.life.major);
  expect(leaves.length).toBeGreaterThan(50);
  leaves.forEach((c) => expect(c.then).toBe("uni_pick"));
});
test("대학은 실력 기준이 있고, 기준 없는 길이 하나는 남는다", () => {
  const e = ev("uni_pick"), low = base(19, { student: true, major: "국어국문학" }, 20);
  const open = e.choices.filter((c) => E.available(low, c));
  expect(open.map((c) => c.text)).toEqual(["지역 사립대 (진주)", "이번에는 가지 않고 재수한다"]);
  const hi = base(19, { student: true, major: "국어국문학" }, 90);
  expect(e.choices.every((c) => E.available(hi, c))).toBe(true);
});
test("대학을 고르면 학교·등급·지역이 삶에 남고 거주지가 바뀐다", () => {
  const s = E.choose(base(19, { student: true, major: "컴퓨터공학" }), ev("uni_pick"), idx(ev("uni_pick"), "KAIST"));
  expect(s.life).toMatchObject({ uni: "KAIST", uniTier: 3, uniRegion: "대전" });
  expect(L.homeOf(s)).toBe("대전");
  expect(L.homeOf({ ...s, life: { ...s.life, student: false } })).not.toBe("대전");
});
test("높은 등급 대학은 합격률에 가산점", () => {
  const job = { life: { job: "dev" }, need: { knowledge: 65 } };
  const a = E.odds(base(26, { uniTier: 0 }, 60), job), b = E.odds(base(26, { uniTier: 3 }, 60), job);
  expect(b).toBeGreaterThan(a);
});
test("거쳐 온 직업이 순서대로 남는다", () => {
  let s = base(25, { job: "dev", ranks: ["개발자"], since: 25 });
  s = E.choose(s, { id: "x", choices: [{ text: "이직", effects: {}, result: "", life: { job: "game", ranks: ["게임 개발자"] } }] }, 0);
  const c = E.careerOf({ ...s, age: 40 });
  expect(c.length).toBe(2);
  expect(c[0]).toMatchObject({ a: 25, b: 25 });
  expect(c[1].a).toBe(25);
});
test("유언: 기부하면 이야기에 남고, 자녀가 없으면 자녀 선택은 닫힌다", () => {
  const e = ev("testament");
  expect(E.available(base(70, { kids: 0 }), e.choices[idx(e, "아이들에게")])).toBe(false);
  const s = E.choose(base(70, { will: undefined, spouse: false }), e, idx(e, "전부를 기부"));
  expect(s.life.will).toBe("all");
  expect(E.story({ ...s, money: 50000 }).join(" ")).toMatch(/기부했습니다/);
});

test("아이는 아버지(플레이어)의 성을 따른다", () => {
  const L2 = require("../src/life");
  const k = (name, n) => L2.baby({ name, age: 30 + n, people: { kids: [] }, life: {} }).name;
  for (let n = 0; n < 6; n++) { expect(k("한지우", n)[0]).toBe("한"); expect(k("남궁민수", n).startsWith("남궁")).toBe(true); }
});
