const E = require("../src/engine");
const M = require("../data/memories");

const SPORTS = ["soccer", "baseball", "basketball", "volleyball", "golf", "swimmer", "trackfield", "fighter"];
const st = (extra = {}) => ({ ...E.createState("박하늘"), age: 22, flags: ["athlete"], stats: { health: 90, happiness: 60, knowledge: 50, bond: 50 }, ...extra });

test("운동선수는 종목별 직업으로 나뉜다", () => {
  SPORTS.forEach((k) => { expect(M.jobs[k]).toBeTruthy(); expect(M.jobs[k].ranks.length).toBeGreaterThanOrEqual(3); });
  expect(M.jobs.athlete).toBeTruthy(); // 예전 저장 호환
});
test("서비스·스포츠 목록의 선수 버튼은 종목 고르기로 이어진다", () => {
  const f = M.events.find((e) => e.id === "f_service");
  const c = f.choices.find((x) => /스포츠 선수/.test(x.text));
  expect(c.then).toBe("f_athlete");
});
test("종목을 고르면 그 종목 직업이 된다", () => {
  const ev = M.events.find((e) => e.id === "f_athlete");
  SPORTS.forEach((k, i) => {
    const s = E.choose({ ...st(), life: {} }, ev, i);
    expect((s.life.job)).toBe(k);
    expect(E.jobNow(s)).toBe(M.jobs[k].ranks[0]);
  });
});
test("체력이 모자라면 고를 수 없다", () => {
  const ev = M.events.find((e) => e.id === "f_athlete");
  expect(() => E.choose({ ...st(), stats: { health: 50, happiness: 60, knowledge: 50, bond: 50 }, life: {} }, ev, 0)).toThrow();
});
test("체육 전공은 종목 직업과 이어진다(가산점)", () => {
  expect(E.fits("체육", "soccer")).toBe(true);
  expect(E.fits("스포츠과학", "golf")).toBe(true);
});
