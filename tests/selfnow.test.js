const S = require("../src/selfnow");
const E = require("../src/engine");

const st = (stats, extra = {}) => ({ ...E.createState("하늘"), age: 20, stats: { health: 70, happiness: 60, knowledge: 40, bond: 60, money: 0, ...stats }, ...extra });
const text = (s, o) => S.lines(s, o).join(" ");

describe("지금의 나", () => {
  test("혼자 놀기를 고른 사람은 혼자 있는 쪽을 택했다고 말한다", () => {
    expect(text(st({ bond: 40 }, { flags: ["solo"] }))).toContain("하늘님은 사람들과 어울리기보다 혼자 있는 쪽을 택해 왔어요.");
  });
  test("관계 수치에 따라 사람 사이 문장이 달라진다", () => {
    expect(text(st({ bond: 10 }))).toMatch(/가까운 사람이 거의 없어서/);
    expect(text(st({ bond: 35 }))).toMatch(/친구가 많지는 않지만/);
    expect(text(st({ bond: 90 }))).toMatch(/외롭지 않아요/);
  });
  test("마음·몸·배움은 극단일 때만 말한다", () => {
    const mid = text(st({ happiness: 60, health: 70, knowledge: 40 }));
    expect(mid).not.toMatch(/무거워요|지쳐서|공부와/);
    expect(text(st({ happiness: 20 }))).toMatch(/마음이 많이 무거워요/);
    expect(text(st({ health: 20 }))).toMatch(/몸이 자주 지쳐서/);
    expect(text(st({ knowledge: 90 }))).toMatch(/공부와 책이 가까운/);
  });
  test("직업 문장: 학생, 직업, 은퇴, 구직", () => {
    expect(text(st({}), { job: "회사원" })).toContain("지금 일은 회사원이에요.");
    expect(text(st({}), { job: "교사" })).toContain("지금 일은 교사예요.");
    expect(text(st({}), { job: "교사 · 은퇴" })).toContain("교사로 일하다 은퇴했어요.");
    expect(text(st({}), { job: "일을 찾는 중" })).toContain("일을 찾고 있어요");
    expect(text(st({ }, { life: { student: true, major: "법학" } }))).toContain("법학 공부에 다니고");
    expect(text(st({}), { job: "미취학 아동" })).not.toMatch(/지금 일은/);
  });
  test("배우자·연인·아이", () => {
    expect(text(st({}, { people: { spouse: { name: "이서연" }, kids: [{}, {}] } }))).toContain("이서연과 함께 살고, 아이가 2명");
    expect(text(st({}, { life: { partner: "그 사람" }, people: { partner: { name: "김하늘" }, kids: [] } }))).toContain("연인 김하늘이 있어요");
  });
  test("빚과 여유", () => {
    expect(text(st({}, { money: -500 }))).toMatch(/빚이 있어서/);
    expect(text(st({}, { money: 200000 }))).toMatch(/돈 걱정은 크게 없어요/);
  });
  test("문장은 max개를 넘지 않는다", () => {
    expect(S.lines(st({ bond: 5, happiness: 10, health: 10, knowledge: 90 }, { money: -9, tally: { bond: 9, health: -9 }, log: [1, 2, 3, 4, 5] }), { job: "회사원", max: 3 })).toHaveLength(3);
  });
});

describe("tally: 지금까지의 대답", () => {
  test("선택 효과를 쌓는다", () => {
    let t = S.addTally(undefined, { bond: 5, happiness: 4 });
    t = S.addTally(t, { bond: -2, money: 100, junk: 3 });
    expect(t).toEqual({ bond: 3, happiness: 4 });
  });
  test("선택하면 engine이 tally를 쌓고, 많이 쌓이면 챙긴 쪽을 말한다", () => {
    const ev = { id: "x", age: 20, text: "t", choices: [{ text: "친구와 논다", result: "r", effects: { bond: 6, knowledge: -3 } }] };
    let s = st({});
    for (let i = 0; i < 5; i++) s = E.choose({ ...s, done: [], pending: null }, { ...ev, id: "x" + i }, 0);
    expect(s.tally.bond).toBe(30);
    expect(text(s)).toMatch(/사람을 가장 챙겼고, 배움은 자주 뒷전/);
  });
  test("선택이 4번 미만이면 기울기는 말하지 않는다", () => {
    expect(text(st({}, { tally: { bond: 20, knowledge: -9 }, log: [1] }))).not.toMatch(/지금까지/);
  });
});

describe("어릴 때의 선택이 이어진다", () => {
  const M = require("../data/memories");
  const all = [...M.events, ...(M.daily || [])];
  const child = (id) => M.events.find((e) => e.id === id);
  test("혼자 지내기 선택은 loner 표시를 남긴다", () => {
    ["tall", "smallschool", "bestfriend", "friends"].forEach((id) =>
      expect(child(id).choices.some((c) => (c.sets || []).includes("loner"))).toBe(true));
  });
  test("어울리기 선택은 mixer 표시를 남긴다", () => {
    ["tall", "bestfriend", "friends"].forEach((id) =>
      expect(child(id).choices.some((c) => (c.sets || []).includes("mixer"))).toBe(true));
  });
  test("loner·mixer로 갈라지는 어른 사건이 있다", () => {
    ["loner-work", "loner-friend", "mixer-work", "mixer-help"].forEach((id) => expect(all.find((e) => e.id === id)).toBeTruthy());
  });
  test("먼저 말을 걸면 loner가 풀리고 opened가 붙는다", () => {
    const ev = all.find((e) => e.id === "loner-work");
    let s = { ...st({}, { flags: ["loner"] }) };
    s = E.choose(s, ev, 0);
    expect(s.flags).not.toContain("loner");
    expect(s.flags).toContain("opened");
  });
  test("loner는 직업 지원 확률을 낮춘다", () => {
    const c = { life: { job: "office" }, text: "x" };
    const base = E.odds(st({}), c), lone = E.odds(st({}, { flags: ["loner"] }), c);
    expect(lone).toBeLessThan(base);
  });
  test("지금의 나 문장에 반영된다", () => {
    expect(text(st({ bond: 30 }, { flags: ["loner"] }))).toMatch(/어릴 때부터 혼자 지내는 데 익숙/);
    expect(text(st({ bond: 30 }, { flags: ["opened"] }))).toMatch(/조금씩 열어 가는 중/);
  });
});
