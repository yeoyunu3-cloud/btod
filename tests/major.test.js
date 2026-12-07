// 전공과 이어지는 직업은 합격 확률이 높다
const E = require("../src/engine");

const apply = (major) => ({ ...E.createState("나"), age: 30, stats: { health: 70, happiness: 60, knowledge: 70, bond: 60, money: 5000 }, life: { major } });
const job = (key) => ({ text: "x", result: "r", need: { knowledge: 50 }, life: { job: key } });
const vote = { text: "국회의원에 출마한다", result: "r", vote: true, need: { knowledge: 55 }, life: { job: "politician" } };

describe("전공 가산점", () => {
  test("맞는 전공이면 확률이 12%p 오른다", () => {
    const base = E.odds(apply("미술사"), job("lawyer")), fit = E.odds(apply("법학"), job("lawyer"));
    expect(fit - base).toBeCloseTo(0.12, 5);
  });
  test("법학은 국회의원 출마에 유리하다", () => {
    expect(E.odds(apply("법학"), vote)).toBeGreaterThan(E.odds(apply("컴퓨터공학"), vote));
  });
  test("전공이 다르거나 없으면 가산점이 없다", () => {
    expect(E.odds(apply("컴퓨터공학"), job("lawyer"))).toBe(E.odds(apply(null), job("lawyer")));
  });
  test("fits: 알려진 전공과 직업만 맞아떨어진다", () => {
    expect(E.fits("의학", "doctor")).toBe(true);
    expect(E.fits("의학", "lawyer")).toBe(false);
    expect(E.fits(null, "doctor")).toBe(false);
  });
  test("확률 상한 90%는 지킨다", () => {
    const s = { ...apply("법학"), stats: { health: 100, happiness: 100, knowledge: 100, bond: 100, money: 9999 } };
    expect(E.odds(s, job("judge"))).toBeLessThanOrEqual(0.9);
  });
});

test("마이스터고 졸업생은 19살 취업 확률이 거의 확실하다", () => {
  const s = { ...E.createState("나"), age: 19, flags: ["sw"], stats: { health: 70, happiness: 60, knowledge: 36, bond: 50 } };
  expect(E.odds(s, { life: { job: "dev" } })).toBeGreaterThanOrEqual(0.95);
  expect(E.odds({ ...s, flags: [] }, { life: { job: "dev" } })).toBeLessThan(0.95);
  expect(E.odds({ ...s, age: 30 }, { life: { job: "dev" } })).toBeLessThan(0.95);
});
