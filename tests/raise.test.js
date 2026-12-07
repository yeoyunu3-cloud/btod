const E = require("../src/engine");
const st = (job, age = 30, since = 25) => ({ ...E.createState("나"), age, life: { job, since, pay: 5000 } });
test("직업마다 해마다 오르는 연봉이 다르다", () => {
  expect(E.yearlyRaise(st("doctor"))).toBeGreaterThan(E.yearlyRaise(st("office")));
  expect(E.yearlyRaise(st("office"))).toBeGreaterThan(E.yearlyRaise(st("civil")));
  expect(E.yearlyRaise(st("founder"))).toBe(0);
});
test("선수는 전성기 뒤에 연봉이 줄어든다", () => {
  expect(E.yearlyRaise(st("soccer", 26))).toBeGreaterThan(0);
  expect(E.yearlyRaise(st("soccer", 38))).toBeLessThan(0);
});
test("첫해 연봉은 그대로, 다음 해부터 오른다", () => {
  const first = E.advance(st("doctor", 25, 26)), second = E.advance(st("doctor", 26, 26));
  expect(first.life.pay).toBe(5000);
  expect(second.life.pay).toBeGreaterThan(5000);
});
