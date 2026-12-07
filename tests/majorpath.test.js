const E = require("../src/engine");
const { events } = require("../data/memories");

test("전공별 첫 직업 선택지가 졸업 뒤에 열린다", () => {
  const g = events.find((e) => e.id === "graduate");
  expect(g.choices[0].then).toBe("major_career");
  const m = events.find((e) => e.id === "major_career");
  expect(m.chained).toBe(true);
  expect(m.choices.length).toBeGreaterThan(10);
});

test("표시된 지식과 같은 값이면 조건을 통과한다", () => {
  const s = E.createState();
  s.stats.knowledge = 84.6;
  expect(E.lacks(s, { need: { knowledge: 85 } })).toHaveLength(0);
  s.stats.knowledge = 84.4;
  expect(E.lacks(s, { need: { knowledge: 85 } })).toHaveLength(1);
});
