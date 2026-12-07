// 승진·세금·자녀 교육·월세
const E = require("../src/engine");
const L = require("../src/life");
const M = require("../data/memories");
const st = (age, life = {}, extra = {}) => { const s = E.createState("나"); return { ...s, age, life, stats: { ...s.stats, knowledge: 80 }, money: 30000, ...extra }; };
const ev = (id) => M.events.find((e) => e.id === id);

test("은행원은 행원부터 임원까지 단계가 있다", () => {
  expect(M.jobs.banker.ranks).toEqual(["행원", "대리", "과장", "차장", "부지점장", "지점장", "본부장", "임원"]);
});
test("오래 다닐수록 직급이 오른다(연봉 +8%)", () => {
  let s = st(30, { job: "banker", ranks: M.jobs.banker.ranks, since: 26, rank: 0, pay: 4000 });
  s = E.promote(s);
  expect(s.life.rank).toBe(1); expect(s.life.pay).toBe(4320);
  expect(E.title(s)).toBe("대리");
  expect(E.promote(s).life.rank).toBe(1); // 곧바로 또 오르지는 않는다
});
test("선수·정치인은 자동 승진하지 않는다", () => {
  const s = st(40, { job: "politician", ranks: M.jobs.politician.ranks, since: 20, rank: 0, pay: 1800 });
  expect(E.promote(s).life.rank).toBe(0);
});
test("맨 위 자리는 실력이 있어야 오른다", () => {
  const base = { job: "banker", ranks: M.jobs.banker.ranks, since: 10, rank: 6, pay: 8000, promoAt: 20 };
  expect(E.promote({ ...st(40, base), stats: { ...st(40).stats, knowledge: 40 } }).life.rank).toBe(6);
  expect(E.promote(st(40, base)).life.rank).toBe(7);
});
test("세금은 누진이고 세후가 세전보다 적다", () => {
  expect(L.incomeTax(1000)).toBe(60);
  expect(L.incomeTax(5000)).toBe(84 + 540);
  expect(L.taxOf(4000)).toBeGreaterThan(0);
  expect(L.netPay(4000)).toBeLessThan(4000);
  expect(L.taxOf(20000) / 20000).toBeGreaterThan(L.taxOf(4000) / 4000);
});
test("자녀 교육비를 쓰면 입시 가산 플래그가 붙고 합격률이 오른다", () => {
  const s = st(45, {}, { people: { kids: [{ name: "한가온", bornAt: 28 }] } });
  expect(L.spendBlock(s, "kidEdu")).toBeNull();
  const s2 = L.spend(s, "kidEdu");
  expect(s2.flags).toContain("kidBoost");
  const c = ev("kid_admit").choices[0];
  expect(E.odds(s2, c)).toBeGreaterThan(E.odds(s, c));
});
test("자녀가 없으면 교육비·입시·등록금은 열리지 않는다", () => {
  const s = st(45);
  expect(L.spendBlock(s, "kidEdu")).not.toBeNull();
  expect(ev("kid_college").when(s)).toBe(false);
  expect(ev("kid_tuition").when({ ...s, people: { kids: [{ name: "한가온", bornAt: 24 }] } })).toBe(true);
});
test("등록금을 내 주면 관계가 오르고 모른 척하면 떨어진다", () => {
  const e = ev("kid_tuition"), s = st(45);
  expect(E.choose(s, e, 0).stats.bond).toBeGreaterThan(s.stats.bond);
  expect(E.choose(s, e, 2).stats.bond).toBeLessThan(s.stats.bond);
});
