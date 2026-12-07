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

describe("현실 고증", () => {
  const pol = (rank) => st(55, { job: "politician", ranks: M.jobs.politician.ranks, rank, pay: 1800, since: 50 });
  test("정치인에게는 사무실 상사 사건이 나오지 않는다", () => {
    const bosses = M.events.filter((e) => /팀장|야근|회식/.test(e.text) && e.when);
    expect(bosses.length).toBeGreaterThan(0);
    bosses.forEach((e) => expect(e.when(pol(5))).toBe(false));
  });
  test("대통령·국회의원·당 대표는 연봉이 실제처럼 높다", () => {
    const ch = (id) => M.events.find((e) => e.id === "act_assembly" || true) && M.events.flatMap((e) => e.choices).filter((c) => c.life && c.life.job === "politician" && c.life.rank === id);
    expect(Math.max(...ch(5).map((c) => c.life.pay))).toBeGreaterThanOrEqual(20000);
    expect(Math.min(...ch(3).map((c) => c.life.pay))).toBeGreaterThanOrEqual(10000);
    expect(Math.min(...ch(4).map((c) => c.life.pay))).toBeGreaterThanOrEqual(10000);
  });
  test("원서 넣기: 일이 없을 때만 열리고, 합격하면 취업", () => {
    const e = M.events.find((x) => x.id === "act_apply"), s = st(26, { job: null });
    expect(E.available(s, e.choices[0])).toBe(true);
    expect(E.available(st(26, { job: "dev" }), e.choices[0])).toBe(false);
    const got = E.choose(s, e, 0);
    expect(got.life.job).toBe("office");
  });
  test("거주지는 학교·회사 지역을 따르고 제주가 되지 않는다", () => {
    const places = new Set();
    for (let i = 0; i < 60; i++) places.add(L.homeOf({ name: "사람" + i, age: 35, flags: [], life: { job: "dev" } }));
    expect(places.has("제주")).toBe(false);
    expect(L.homeOf({ name: "가", age: 30, flags: [], life: { job: "dev", uniRegion: "대전" } })).toMatch(/대전|서울|부산|광주|진주/);
    expect(L.homeOf({ name: "가", age: 40, flags: [], life: { job: "politician", rank: 5 } })).toBe("서울");
    expect(L.homeOf({ name: "가", age: 40, flags: [], life: { job: "farmer" } })).toBe("하동");
  });
});

test("마이스터고 학생은 청소년이어도 원서를 낼 수 있고, 일반 청소년은 못 낸다", () => {
  const e = M.events.find((x) => x.id === "act_apply"), mk = (flags) => ({ ...st(18, { job: null }), flags });
  expect(E.available(mk(["sw"]), e.choices[5])).toBe(true);
  expect(E.available(mk(["academic"]), e.choices[5])).toBe(false);
  expect(E.available(mk(["sw", "dropout"]), e.choices[5])).toBe(false);
});

describe("상사가 있는 일과 없는 일", () => {
  const passover = M.events.find((e) => e.id === "passover");
  const job = (j, extra = {}) => st(30, { job: j, ranks: (M.jobs[j] || {}).ranks, rank: 0, since: 20, pay: 3000, ...extra });
  test("회사원은 상사가 있고, 프로게이머·작가·농부는 없다", () => {
    expect(passover.when(job("office"))).toBe(true);
    ["progamer", "writer", "farmer", "founder", "politician", "soccer"].forEach((j) => expect(passover.when(job(j))).toBe(false));
  });
  test("가장 높은 자리에서는 상사 사건이 나오지 않는다", () => {
    expect(passover.when(job("office", { rank: 5 }))).toBe(false);
  });
});
describe("재수", () => {
  const e = M.events.find((x) => x.id === "uni_pick"), i = e.choices.findIndex((c) => c.text.includes("재수"));
  test("대학 선택에 재수가 있고, 고르면 학교·과가 비고 과 선택이 다시 열린다", () => {
    expect(i).toBeGreaterThan(-1);
    const s = E.choose(st(19, { student: true, major: "국어국문학", uni: "KAIST", uniTier: 3, uniRegion: "대전" }), e, i);
    expect(s.life).toMatchObject({ student: false, major: null, uni: null, uniRegion: null });
    expect(s.flags).toContain("retook");
    expect(e.choices[i].then).toBe("major");
    expect(s.age).toBe(20);
  });
  test("도전하기 재수: 일 없을 때 열리고, 재수생은 합격률이 오른다", () => {
    const a = M.events.find((x) => x.id === "act_retake");
    expect(E.available(st(20, { job: null }), a.choices[0])).toBe(true);
    expect(E.available(st(20, { job: "dev" }), a.choices[0])).toBe(false);
    const q = E.choose(st(27, { job: "dev", pay: 4000 }), a, 1);
    expect(q.life).toMatchObject({ job: null, pay: 0, major: null }); expect(q.flags).toContain("retook");
    const c = { life: { major: "국어국문학" }, need: { knowledge: 60 } }, base = st(20, {});
    expect(E.odds({ ...base, flags: ["retook"], stats: { ...base.stats, knowledge: 60 } }, c)).toBeGreaterThan(E.odds({ ...base, stats: { ...base.stats, knowledge: 60 } }, c));
  });
});

describe("나이 제약이 있는 일은 정해진 나이에 은퇴한다", () => {
  const pg = (age, extra = {}) => st(age, { job: "progamer", ranks: M.jobs.progamer.ranks, rank: 1, since: 20, pay: 3000, ...extra });
  test("프로게이머는 30살이 되면 은퇴해 일이 없어진다", () => {
    expect(E.retireByAge(pg(29)).life.job).toBe("progamer");
    const r = E.retireByAge(pg(30));
    expect(r.life.job).toBeNull(); expect(r.life.pay).toBe(0); expect(r.life.lastJob).toBe("progamer");
    expect(E.careerOf(r)[0]).toMatchObject({ a: 20, b: 30 });
    expect(r.moments[r.moments.length - 1].text).toMatch(/은퇴/);
  });
  test("감독 자리(맨 위)는 계속 일한다", () => {
    expect(E.retireByAge(pg(45, { rank: 2 })).life.job).toBe("progamer");
  });
  test("축구 선수는 38살, 경찰은 60살, 개발자는 정년이 없다", () => {
    const j = (job, age, rank = 0) => st(age, { job, ranks: M.jobs[job].ranks, rank, since: 20, pay: 3000 });
    expect(E.retireByAge(j("soccer", 37)).life.job).toBe("soccer");
    expect(E.retireByAge(j("soccer", 38)).life.job).toBeNull();
    expect(E.retireByAge(j("police", 60)).life.job).toBeNull();
    expect(E.retireByAge(j("dev", 62)).life.job).toBe("dev");
  });
  test("advance로 한 해가 지나면 한계 나이에 은퇴한다", () => {
    const s = E.advance(pg(29));
    expect(s.age).toBe(30); expect(s.life.job).toBeNull();
  });
  test("나이가 들수록 이런 직업에 합격하기 어렵다", () => {
    const c = { life: { job: "progamer" }, need: { knowledge: 60 } };
    const mk = (age) => ({ ...st(age, {}), stats: { ...st(age).stats, knowledge: 60 } });
    expect(E.odds(mk(18), c)).toBeGreaterThan(E.odds(mk(26), c));
  });
});

describe("연애 2년 뒤 청혼, 아이 이름", () => {
  test("연애를 시작한 해가 기록되고 헤어지면 지워진다", () => {
    const e = { id: "x", choices: [{ text: "소개팅", effects: {}, result: "", life: { partner: "그 사람" } }, { text: "이별", effects: {}, result: "", life: { partner: null } }] };
    let s = E.choose(st(26, { partner: null }), e, 0);
    expect(s.life.dateSince).toBe(26);
    s = E.choose({ ...s, age: 28 }, e, 1);
    expect(s.life.dateSince).toBeNull();
  });
  test("연애 2년째 해가 되면 청혼 사건이 열린다", () => {
    const base = st(27, { partner: "그 사람", dateSince: 26 });
    const s = E.advance({ ...base, age: 27 }, () => 0.999, M.events, M.moments);
    expect(s.age).toBe(28);
    expect(s.pending).toBe("propose");
    const early = E.advance({ ...base, age: 26, life: { partner: "그 사람", dateSince: 26 } }, () => 0.999, M.events, M.moments);
    expect(early.pending).not.toBe("propose");
  });
  test("청혼은 연애 2년이 지나야 열린다(24살 미만 제한 없음)", () => {
    const pe = M.events.find((e) => e.id === "propose");
    expect(pe.when(st(23, { partner: "그 사람", dateSince: 22 }))).toBe(false);
    expect(pe.when(st(24, { partner: "그 사람", dateSince: 22 }))).toBe(true);
  });
});
