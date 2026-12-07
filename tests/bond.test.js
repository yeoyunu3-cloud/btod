// 관계가 바닥이면: 취업·연애·외로움
const E = require("../src/engine");
const M = require("../data/memories");
const mk = (bond, extra = {}) => ({ ...E.createState("나"), age: 28, stats: { health: 70, happiness: 60, knowledge: 60, bond }, life: {}, ...extra });
const ev = (id) => M.events.find((e) => e.id === id);

test("취업·이직 확률은 관계와 무관하다", () => {
  const c = { need: { knowledge: 50 }, life: { job: "x" } };
  expect(E.odds(mk(0), c)).toBeCloseTo(E.odds(mk(60), c), 5);
});
test("관계가 낮은 직장인에게만 동료와의 갈등 사건이 열린다", () => {
  const e = ev("coworker"), at = (b, job) => mk(b, { life: { job, since: 20 } });
  expect(e.when(at(20, "civil"))).toBe(true);
  expect(e.when(at(70, "civil"))).toBe(false);
  expect(e.when(at(20, "soccer"))).toBe(false);
});
test("연애 확률은 관계에 따라 달라지고 바닥이어도 0은 아니다", () => {
  const c = ev("act_blind").choices[0];
  expect(c.date).toBe(true);
  expect(E.odds(mk(0), c)).toBeCloseTo(0.15, 5);
  expect(E.odds(mk(80), c)).toBeGreaterThan(0.8);
});
test("연애에 실패하면 연인이 생기지 않는다", () => {
  const s = E.choose(mk(0), ev("act_blind"), 0, () => 0.99);
  expect(s.life.partner).toBeFalsy();
});
test("관계 25 미만이 이어지면 행복이 깎이고 외로움 사건이 열린다", () => {
  expect(ev("bondlow").when(mk(10))).toBe(true);
  expect(ev("bondlow").when(mk(60))).toBe(false);
  const a = E.advance(mk(10, { stats: { health: 70, happiness: 60, knowledge: 60, bond: 10 } }), () => 0.5, M.events, M.moments);
  const b = E.advance(mk(60), () => 0.5, M.events, M.moments);
  expect(a.stats.happiness).toBeLessThan(b.stats.happiness);
});
test("사무실 사건은 운동선수에게 나오지 않는다", () => {
  const soccer = mk(50, { life: { job: "soccer", since: 20 } }), clerk = mk(50, { life: { job: "civil", since: 20 } });
  ["credit", "overtime", "sideproject", "loner-work", "mixer-work"].forEach((id) => {
    const e = ev(id); if (!e) return;
    expect(e.when(soccer)).toBe(false);
  });
  expect(ev("credit").when(clerk)).toBe(true);
});
