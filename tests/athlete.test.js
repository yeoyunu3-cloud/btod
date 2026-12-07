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
    expect(E.jobNow(s).endsWith(M.jobs[k].ranks[0])).toBe(true);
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

const Sports = require("../src/sports");
const TEAM = ["soccer", "baseball", "basketball", "volleyball"];
const team = (kind = "soccer", sp = {}, extra = {}) => ({ ...st(), life: { ...M.jobs[kind], job: kind, rank: 0, sport: { kind, tier: 2, abroad: false, clubNo: 0, ...sp } }, ...extra });
const ev = (id) => M.events.find((e) => e.id === id);
const idx = (e, re) => e.choices.findIndex((c) => re.test(c.text));

describe("팀 스포츠: 리그와 이적", () => {
  test("팀 종목은 하위 리그에서 시작하고 직업 칸에 구단과 리그가 나온다", () => {
    TEAM.forEach((k, i) => {
      const s = E.choose({ ...st(), life: {} }, ev("f_athlete"), i);
      expect(s.life.sport.tier).toBe(2);
      expect(E.jobNow(s)).toMatch(/ · .+ 신인 선수$/);
    });
  });
  test("리그 이름: 국내 1~4부, 해외 리그", () => {
    expect(Sports.leagueName({ kind: "soccer", tier: 0, abroad: false }, "나")).toBe("K리그1");
    expect(Sports.leagueName({ kind: "soccer", tier: 3, abroad: false }, "나")).toBe("K4리그");
    expect(Sports.leagueName({ kind: "baseball", tier: 0, abroad: true }, "나")).toMatch(/MLB|NPB/);
  });
  test("상위 리그로 이적하면 1부 쪽으로 올라가고 연봉이 오른다", () => {
    const s = team("soccer", { tier: 2 }, { age: 27 });
    s.life.pay = 3000;
    const n = E.choose(s, ev("act_transfer"), idx(ev("act_transfer"), /한 단계 높은/));
    expect(n.life.sport.tier).toBe(1);
    expect(n.life.sport.clubNo).toBe(1);
    expect(n.life.pay).toBeGreaterThan(3000);
  });
  test("1부 선수에게는 '한 단계 위' 선택지가 없다", () => {
    const s = team("soccer", { tier: 0 }, { age: 27 });
    const e = ev("act_transfer");
    expect(E.shown(s, e.choices[idx(e, /한 단계 높은/)])).toBe(false);
  });
  test("해외 진출 → 국내 복귀", () => {
    let s = team("soccer", { tier: 1 }, { age: 26 });
    const e = ev("act_transfer");
    s = E.choose(s, e, idx(e, /해외 리그에 도전/));
    expect(s.life.sport.abroad).toBe(true);
    expect(E.jobNow(s)).toMatch(/챔피언십|분데스리가/);
    expect(E.shown(s, e.choices[idx(e, /해외 리그에 도전/)])).toBe(false);
    s = E.choose(s, e, idx(e, /국내 리그로/));
    expect(s.life.sport.abroad).toBe(false);
  });
  test("이적하면 구단 이름이 바뀐다", () => {
    const s = team("baseball", { tier: 2 }, { age: 26 }), e = ev("act_transfer");
    const n = E.choose(s, e, idx(e, /같은 리그의 다른 구단/));
    expect(Sports.clubName(n.life.sport, s.name)).not.toBe(Sports.clubName(s.life.sport, s.name));
  });
  test("코치로 전향하면 리그 표시가 사라진다", () => {
    const s = team("soccer", { tier: 1 }, { age: 36 }), e = ev("sp_retire");
    const n = E.choose(s, e, idx(e, /코치로 전향/));
    expect(n.life.sport).toBeNull();
    expect(E.jobNow(n)).toBe("트레이너");
  });
  test("훈련에 전부를 걸면 직급이 오른다", () => {
    const s = team("soccer", {}, { age: 24 }), e = ev("sp_season");
    expect(E.choose(s, e, 0).life.rank).toBe(1);
  });
  test("선수가 아니면 이적 사건이 열리지 않는다", () => {
    expect((E.nextEvent({ ...st(), life: {}, pending: "act_transfer" }, M.events) || {}).id).not.toBe("act_transfer");
  });
});

test("뛰는 동안에는 감독 직급이 나오지 않고, 하위 리그 선수는 국가대표가 아니다", () => {
  const s = team("soccer", { tier: 0 }, { age: 30 });
  s.life.rank = 3; expect(E.jobNow(s)).toMatch(/국가대표 선수$/);
  s.life.sport.tier = 3; expect(E.jobNow(s)).toMatch(/주전 선수$/);
});

test("체육 계열 고교를 나온 선수는 지식이 낮아도 체육 특기자·프로 입단으로 갈 수 있다", () => {
  const after = M.events.find((e) => e.id === "after");
  const s = { ...st({ life: {} }), age: 19, flags: ["athlete", "academic"], stats: { health: 90, happiness: 60, knowledge: 10, bond: 50 } };
  const tk = after.choices.findIndex((c) => /체육 특기자/.test(c.text)), pro = after.choices.findIndex((c) => /입단 테스트/.test(c.text));
  expect(E.available(s, after.choices[tk])).toBe(true);
  expect(E.available(s, after.choices[pro])).toBe(true);
  expect(E.available({ ...s, flags: ["academic"] }, after.choices[tk])).toBe(false);
  expect(E.choose(s, after, tk, () => 0).life).toMatchObject({ student: true, major: "체육" });
});

test("해외 구단이 먼저 영입 제안을 한다 (1·2부 국내 선수)", () => {
  const e = M.events.find((x) => x.id === "sp_abroad");
  const s = { ...st({ life: { job: "soccer", since: 20, pay: 3000, sport: { kind: "soccer", tier: 0, abroad: false, clubNo: 0 } } }), age: 26 };
  expect(e.when(s)).toBe(true);
  expect(e.when({ ...s, life: { ...s.life, sport: { ...s.life.sport, abroad: true } } })).toBe(false);
  const moved = E.choose(s, e, 0);
  expect(moved.life.sport.abroad).toBe(true);
});
test("은퇴한 선수는 해외 구단 지도자 제안을 받을 수 있다", () => {
  const e = M.events.find((x) => x.id === "coach_abroad");
  const s = { ...st({}), age: 40, life: { job: "coach", lastJob: "soccer", since: 36, pay: 2800 } };
  expect(e.when(s)).toBe(true);
  const t = E.choose(s, e, 0);
  expect(t.life.coachAbroad).toBe(true);
  expect(E.title(t)).toMatch(/^해외 구단 /);
});
