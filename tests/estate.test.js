const L = require("../src/life");
const E = require("../src/engine");
const rich = (extra = {}) => ({ ...E.createState("나"), age: 40, money: 200000, life: { home: "서울", pay: 5000 }, ...extra });

test("건물을 여러 채 사고 팔 수 있다", () => {
  let s = L.buyBuilding(L.buyBuilding(rich()));
  expect(s.estate.length).toBe(2);
  expect(s.loan).toBeGreaterThan(0);
  const before = L.netWorth(s);
  s = L.sellBuilding(s, 0);
  expect(s.estate.length).toBe(1);
  expect(Math.abs(L.netWorth(s) - before)).toBeLessThan(1);
});
test("다섯 채가 넘으면 살 수 없고 28살 전에는 못 산다", () => {
  let s = rich({ money: 9e6 }); for (let i = 0; i < 5; i++) s = L.buyBuilding(s);
  expect(L.buildingBlock(s)).toBe("더는 살 수 없음");
  expect(L.buildingBlock(rich({ age: 20 }))).toBe("28살부터");
});
test("월세가 들어온다", () => {
  const s = L.buyBuilding(rich());
  const y = L.yearMoney(s), noEstate = L.yearMoney({ ...s, estate: [] });
  expect(y.money).toBeGreaterThan(noEstate.money);
});
test("집을 팔면 다시 살 수 있다", () => {
  let s = L.buy(rich(), "house");
  expect(s.house).toBeGreaterThan(0);
  s = L.sellHouse(s);
  expect(s.house).toBe(0);
  expect(s.owned).not.toContain("house");
  expect(L.buyBlock(s, "house")).toBeNull();
});
test("차는 승용차·트럭·슈퍼카가 따로 있고 유지비가 다르다", () => {
  ["car", "truck", "supercar"].forEach((k) => expect(L.GOODS[k]).toBeTruthy());
  const base = { ...rich(), owned: [] };
  const one = L.yearMoney({ ...base, owned: ["car"] }).money, sup = L.yearMoney({ ...base, owned: ["supercar"] }).money;
  expect(sup).toBeLessThan(one);
});
test("지식이 높을수록 코인 대박이 더 자주 난다", () => {
  const trial = (know) => { let hit = 0, seed = 1; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; for (let i = 0; i < 4000; i++) hit += L.yearMoney({ ...rich(), stats: { health: 70, happiness: 60, knowledge: know, bond: 50 }, assets: { coin: 1000 }, money: 0 }, rng).jack.coin ? 1 : 0; return hit; };
  expect(trial(90)).toBeGreaterThan(trial(10) * 1.5);
});
