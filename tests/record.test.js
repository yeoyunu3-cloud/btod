// 신원 카드·사망 기록에 나오는 문장 (끝까지 플레이해서 찾은 버그들)
const E = require("../src/engine");
const L = require("../src/life");

const base = (age, life = {}, extra = {}) => ({ ...E.createState("나"), age, life, ...extra });

describe("jobNow: 신원 카드 직업 칸", () => {
  test("젊은데 일을 그만두면 '은퇴'가 아니라 일을 찾는 중", () => {
    expect(E.jobNow(base(27, { lastTitle: "스타트업 대표" }))).toBe("일을 찾는 중");
  });
  test("은퇴를 고른 사람은 마지막 직업 · 은퇴", () => {
    expect(E.jobNow(base(58, { lastTitle: "회사원", retired: true }))).toBe("회사원 · 은퇴");
  });
  test("65살이 넘으면 마지막 직업 · 은퇴", () => {
    expect(E.jobNow(base(70, { lastTitle: "주방 보조" }))).toBe("주방 보조 · 은퇴");
  });
  test("어릴 때와 학생", () => {
    expect(E.jobNow(base(5))).toBe("미취학 아동");
    expect(E.jobNow(base(15))).toBe("학생");
    expect(E.jobNow(base(22, { student: true }))).toBe("학생");
  });
});

describe("story: 일한 이야기", () => {
  const work = (s) => E.story(s).find((t) => t.includes("년을 일했고"));
  test("60살 전에 일을 그만두고 떠나면 '은퇴했습니다'라고 하지 않는다", () => {
    const line = work(base(58, { lastTitle: "주방 보조", worked: 20 }));
    expect(line).not.toMatch(/은퇴/);
    expect(line).toContain("주방 보조");
  });
  test("은퇴한 사람은 은퇴했다고 한다", () => {
    expect(work(base(80, { lastTitle: "회사원", worked: 30, retired: true }))).toMatch(/은퇴했습니다/);
  });
});

describe("placesLived: 살았던 곳", () => {
  test("하동에 살기로 했으면 살지 않은 도시를 넣지 않는다", () => {
    expect(L.placesLived(base(70, { home: "하동" }))).toEqual(["경상남도 하동"]);
  });
  test("일하던 도시에서 늙어 하동으로 돌아오면 끝에 하동이 남는다", () => {
    const s = base(80);
    const city = L.homeOf({ ...s, age: 30 });
    expect(L.placesLived(s)).toEqual(["경상남도 하동", city, "경상남도 하동"]);
  });
  test("마지막 곳은 신원 카드의 거주와 같다", () => {
    [base(40), base(80), base(70, { home: "하동" }), base(50, { home: "해외", abroad: "캐나다" }), base(30, {}, { flags: ["sw"] })]
      .forEach((s) => { const p = L.placesLived(s); expect(p[p.length - 1]).toBe(L.homeOf(s)); });
  });
  test("소프트웨어 고등학교를 다녔으면 부산이 들어간다", () => {
    expect(L.placesLived(base(70, { home: "하동" }, { flags: ["sw"] }))).toEqual(["경상남도 하동", "부산", "경상남도 하동"]);
  });
  test("같은 곳이 바로 이어지면 한 번만", () => {
    const p = L.placesLived(base(50, { home: "해외", abroad: "캐나다" }));
    expect(p).toEqual(["경상남도 하동", "캐나다"]);
  });
});

describe("companion: 함께한 사람", () => {
  test("연인이 있으면 연인을 쓴다", () => {
    const s = base(80, { partner: "그 사람" }, { people: { partner: { name: "김하늘" } } });
    expect(L.dating(s)).toBe(true);
    expect(L.companion(s)).toBe("연인 김하늘");
  });
  test("이혼한 뒤 예전 연인 표시가 남아 있어도 연인으로 치지 않는다", () => {
    const s = base(80, { partner: "그 사람" }, { people: { partner: null, ex: { name: "최서준" } } });
    expect(L.dating(s)).toBe(false);
    expect(L.companion(s)).toBe("최서준, 그 뒤로는 혼자");
  });
  test("배우자가 먼저", () => {
    expect(L.companion(base(80, {}, { people: { spouse: { name: "이서연", job: "회사원" } } }))).toBe("이서연 (회사원)");
  });
  test("헤어진 뒤 혼자", () => {
    expect(L.companion(base(80, {}, { people: { ex: { name: "박민준" } } }))).toBe("박민준, 그 뒤로는 혼자");
  });
  test("아무도 없으면 어색한 문장 없이", () => {
    const t = L.companion(base(80));
    expect(t).not.toMatch(/혼자, 대신/);
    expect(t).toBe("가족과 오랜 친구들");
  });
});

test("결혼하면 연인 표시가 지워져 이혼 뒤에 연인이 남지 않는다", () => {
  const ev = { id: "t", age: 30, text: "t", choices: [{ text: "결혼", result: "r", life: { spouse: true } }] };
  let s = E.choose(base(30, { partner: "그 사람" }, { people: { kids: [], partner: { name: "김하늘" } } }), ev, 0);
  expect(s.life.partner).toBeNull();
  const div = { id: "d", age: 30, text: "d", choices: [{ text: "이혼", result: "r", life: { spouse: null } }] };
  s = E.choose(s, div, 0);
  expect(L.dating(s)).toBe(false);
  expect(s.people.ex).toBeTruthy();
});

test("일하다 그만둬도 마지막 직업 키가 남는다 (삶 도감용)", () => {
  const ev = { id: "q", age: 30, text: "t", choices: [{ text: "퇴사", result: "r", life: { job: null } }] };
  const s = E.choose(base(30, { job: "doctor", since: 25 }), ev, 0);
  expect(s.life.lastJob).toBe("doctor");
});
