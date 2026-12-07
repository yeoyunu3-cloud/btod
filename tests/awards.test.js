// 종목별 수상
const E = require("../src/engine");
const M = require("../data/memories");

const KINDS = ["soccer", "baseball", "basketball", "volleyball", "golf", "swimmer", "trackfield", "fighter"];
const st = (job, extra = {}) => ({ ...E.createState("박하늘"), age: 28, stats: { health: 99, happiness: 60, knowledge: 50, bond: 50 }, life: { job, since: 20, pay: 3000, ...(extra.life || {}) }, ...extra, ...(extra.life ? { life: { job, since: 20, pay: 3000, ...extra.life } } : {}) });
const ev = (k) => M.events.find((e) => e.id === `aw_${k}`);

test("종목마다 수상 사건이 있고 그 종목 선수에게만 열린다", () => {
  KINDS.forEach((k) => {
    expect(ev(k)).toBeTruthy();
    expect(ev(k).when(st(k))).toBe(true);
    expect(ev(k).when(st(k === "soccer" ? "golf" : "soccer"))).toBe(false);
  });
});
test("축구: 득점왕·도움왕·골든글러브·리그 우승·챔스·발롱도르가 있다", () => {
  const t = ev("soccer").choices.map((c) => c.text).join("|");
  ["득점왕", "도움왕", "선방왕", "우승", "챔피언스리그", "발롱도르"].forEach((w) => expect(t).toContain(w));
});
test("수상하면 이름·나이가 쌓이고 큰 상은 연봉이 오른다", () => {
  const s0 = st("soccer", { life: { sport: { kind: "soccer", tier: 0, abroad: true, clubNo: 0 } } });
  const i = ev("soccer").choices.findIndex((c) => c.text.includes("발롱도르"));
  expect(ev("soccer").choices[i].when(s0)).toBe(true);
  const s = E.choose(s0, ev("soccer"), i, () => 0);
  expect(s.life.honors).toEqual([{ n: "발롱도르 위너", a: 28, b: 1 }]);
  expect(s.life.pay).toBeGreaterThan(3000);
  expect(E.honorsOf(s)).toBe("발롱도르 위너");
  expect(E.story({ ...s, age: 70 }).join(" ")).toContain("발롱도르 위너");
});
test("실패하면 상은 남지 않는다", () => {
  const s0 = st("golf");
  const i = ev("golf").choices.findIndex((c) => c.text.includes("메이저"));
  expect((E.choose(s0, ev("golf"), i, () => 0.99).life.honors || []).length).toBe(0);
});
test("한 번만 받는 상은 두 번 고를 수 없고, 하위 리그는 큰 상을 못 건다", () => {
  const got = st("fighter", { life: { honors: [{ n: "챔피언 벨트", a: 25, b: 1 }] } });
  const e = ev("fighter"), belt = e.choices.find((c) => c.text.includes("챔피언 벨트"));
  expect(belt.when(got)).toBe(false);
  expect(e.choices.find((c) => c.text.includes("타이틀 방어")).when(got)).toBe(true);
  const low = st("soccer", { life: { sport: { kind: "soccer", tier: 3, abroad: false, clubNo: 0 } } });
  expect(ev("soccer").choices.find((c) => c.text.includes("발롱도르")).when(low)).toBe(false);
});
test("같은 상을 여러 번 받으면 횟수로 묶는다", () => {
  const s = st("soccer", { life: { honors: [{ n: "득점왕", a: 25, b: 0 }, { n: "득점왕", a: 27, b: 0 }, { n: "발롱도르 위너", a: 28, b: 1 }] } });
  expect(E.honorsOf(s)).toBe("발롱도르 위너, 득점왕 ×2");
});
