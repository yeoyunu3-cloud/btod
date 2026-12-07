const E = require("../src/engine");
const L = require("../src/life");
const M = require("../data/memories");

afterEach(() => M.setOrdinary(false));

test("평범한 판에는 하동·실제 친구 이야기가 나오지 않는다", () => {
  M.setOrdinary(true);
  const all = JSON.stringify(M.events.map((e) => [e.text, e.choices.map((c) => [c.text, c.result])])) + JSON.stringify(M.moments.map((m) => m.text));
  expect(all).not.toMatch(/하동|킁킁|왕코|섬진|녹차|누나|여동생|소프트웨어 고등학교/);
  expect(M.profile.birthPlace).toBe("작은 도시");
});
test("되돌리면 원래 이야기", () => {
  M.setOrdinary(true); M.setOrdinary(false);
  expect(M.profile.birthPlace).toBe("경상남도 하동");
  expect(M.events.some((e) => e.id === "birth")).toBe(true);
  expect(M.events.some((e) => e.id === "o_birth")).toBe(false);
});
const pick = (s, ev, rng) => { for (let i = 0; i < ev.choices.length; i++) { try { return E.choose(s, ev, i, rng); } catch (_) {} } throw new Error("고를 선택지 없음: " + ev.id); };
test("처음부터 끝까지 사고 없이 살 수 있다", () => {
  M.setOrdinary(true);
  for (let seed = 1; seed <= 5; seed++) {
    let x = seed, rng = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    let s = { ...E.createState("박하늘"), flags: ["ordinary"] }, guard = 0;
    while (!E.isOver(s) && guard++ < 400) {
      const ev = E.nextEvent(s, M.events);
      s = ev ? pick(s, ev, rng) : E.advance(s, rng, M.events, M.moments);
    }
    expect(E.isOver(s)).toBe(true);
    expect(JSON.stringify(s.log)).not.toMatch(/하동|킁킁|섬진/);
  }
});
test("고향 표기: 신원 카드의 거주지", () => {
  const s = { ...E.createState("나"), age: 10, flags: ["ordinary"] };
  expect(L.homeOf(s)).toBe("고향");
  expect(L.homeOf({ ...s, flags: [] })).toBe("경상남도 하동");
  expect(L.placesLived({ ...s, age: 70 })[0]).toBe("고향");
});
test("어릴 때 혼자 지낸 선택은 평범한 판에서도 이어진다", () => {
  M.setOrdinary(true);
  const ev = M.events.find((e) => e.id === "o_school");
  const s = E.choose({ ...E.createState("나"), age: 8 }, ev, 1);
  expect(s.flags).toContain("loner");
});
