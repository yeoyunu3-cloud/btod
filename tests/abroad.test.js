// 해외 이민·영주권·귀화
const E = require("../src/engine");
const M = require("../data/memories");
const base = (age, life = {}) => { const s = E.createState("나"); return { ...s, age, life, stats: { ...s.stats, knowledge: 90 }, money: 30000 }; };
const ev = (id) => M.events.find((e) => e.id === id);
const pick = (s, id, text) => { const e = ev(id); const i = e.choices.findIndex((c) => c.text.includes(text)); expect(i).toBeGreaterThan(-1); return E.choose(s, e, i); };

test("나라를 고르면 dest만 정해지고 아직 해외 거주는 아니다", () => {
  const s = pick(base(25), "act_emigrate", "캐나다");
  expect(s.life.dest).toBe("캐나다");
  expect(s.life.home).not.toBe("해외");
});
test("경로를 고르면 거주지·비자·체류 시작 나이가 정해진다", () => {
  const s = pick(base(25, { dest: "캐나다" }), "mv_route", "취업 비자");
  expect(s.life).toMatchObject({ home: "해외", abroad: "캐나다", visa: "취업 비자", abroadSince: 25, dest: null });
});
test("영주권 신청은 체류 2년 이후에만 열린다", () => {
  const e = ev("act_status"), i = e.choices.findIndex((c) => c.text.includes("영주권을 신청"));
  const f = (s) => !e.choices[i].when || e.choices[i].when(s);
  expect(f(base(26, { home: "해외", abroad: "캐나다", visa: "취업 비자", abroadSince: 25 }))).toBe(false);
  expect(f(base(28, { home: "해외", abroad: "캐나다", visa: "취업 비자", abroadSince: 25 }))).toBe(true);
});
test("귀화하면 국적이 바뀌고 시민권이 된다", () => {
  const s = pick(base(40, { home: "해외", abroad: "캐나다", visa: "영주권", abroadSince: 30 }), "act_status", "귀화");
  expect(s.life.visa).toBe("시민권"); expect(s.life.nation).toBe("캐나다"); expect(E.story(s).join(" ")).toMatch(/시민권/);
});
test("귀국하면 비자가 지워지고 해외 생활 햇수가 남는다", () => {
  const s = pick(base(35, { home: "해외", abroad: "독일", visa: "영주권", abroadSince: 27 }), "act_return", "서울");
  expect(s.life).toMatchObject({ home: "서울", abroad: null, visa: null, abroadYears: 8 });
  expect(E.story(s).join(" ")).toMatch(/독일에서 8년/);
});
