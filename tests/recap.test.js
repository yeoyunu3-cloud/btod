const R = require("../src/recap");

const log = (n, fork = (i) => i % 4 === 0) => Array.from({ length: n }, (_, i) => ({ age: 5 + i * 2, choice: `선택 ${i}`, result: `결과 ${i}`, whatIf: fork(i), failed: false }));
const state = (l, age = 70) => ({ age, cause: "노환", log: l });

describe("beats: 실제의 기억은 실제 나이까지만", () => {
  test("현재 나이 이후 장면은 real이 아니다", () => {
    const b = R.beats(state(log(12, () => false)), { currentAge: 17 });
    const mid = b.filter((x) => x.kind === "real" || x.kind === "life");
    expect(mid.length).toBeGreaterThan(0);
    mid.forEach((x) => expect(x.kind).toBe(x.age <= 17 ? "real" : "life"));
  });
});

describe("beats: 장면 고르기", () => {
  test("시작과 끝은 늘 들어간다", () => {
    const b = R.beats(state(log(3)), { birthPlace: "경상남도 하동" });
    expect(b[0]).toMatchObject({ kind: "birth", age: 0, title: "경상남도 하동에서 태어났다" });
    expect(b[b.length - 1]).toMatchObject({ kind: "end", age: 70, title: "70살, 노환" });
  });
  test("장면이 많아도 max를 넘지 않고 나이순", () => {
    const b = R.beats(state(log(40), 100), { max: 10 });
    expect(b.length).toBeLessThanOrEqual(10);
    expect(b.map((x) => x.age)).toEqual([...b.map((x) => x.age)].sort((p, q) => p - q));
  });
  test("만약에 갈림길이 먼저 뽑힌다", () => {
    const b = R.beats(state(log(40), 100), { max: 10 });
    expect(b.filter((x) => x.kind === "fork").length).toBeGreaterThanOrEqual(4);
  });
  test("같은 나이는 한 번만, 만약에가 이긴다", () => {
    const b = R.beats(state([{ age: 12, choice: "a", result: "r", whatIf: false }, { age: 12, choice: "b", result: "r", whatIf: true }]));
    const at12 = b.filter((x) => x.age === 12);
    expect(at12).toHaveLength(1); expect(at12[0].kind).toBe("fork");
  });
  test("기록이 없어도 시작과 끝만으로 만들어진다", () => {
    expect(R.beats(state([])).map((x) => x.kind)).toEqual(["birth", "end"]);
  });
  test("긴 글은 줄여서 넣는다", () => {
    const b = R.beats(state([{ age: 9, choice: "가".repeat(80), result: "나".repeat(80), whatIf: false }]));
    expect([...b[1].title].length).toBeLessThanOrEqual(26); expect(b[1].title.endsWith("…")).toBe(true);
  });
});

describe("timeline: 시간표", () => {
  const list = R.beats(state(log(6)), { max: 6 });
  const tl = R.timeline(list, { per: 3, intro: 1, outro: 4 });
  test("전체 길이", () => { expect(tl.total).toBe(1 + (list.length - 1) * 3 + 4); });
  test("처음은 intro, 끝은 outro", () => {
    expect(tl.at(0).phase).toBe("intro");
    expect(tl.at(tl.total - 0.01).phase).toBe("outro");
    expect(tl.at(tl.total).age).toBe(70);
  });
  test("장면 중 나이는 줄어들지 않는다", () => {
    let prev = -1;
    for (let t = 0; t < tl.total; t += 0.25) { const a = tl.at(t).age; expect(a).toBeGreaterThanOrEqual(prev); prev = a; }
  });
});

describe("이정표: 결혼·아이·해외·수상", () => {
  const rich = (l = log(30)) => ({ ...state(l, 80), life: { marriedAt: 30, abroad: "독일", abroadSince: 27, visa: "영주권", honors: [{ n: "발롱도르 위너", a: 29, b: 1 }, { n: "득점왕", a: 25, b: 0 }] }, people: { spouse: { name: "이서연" }, kids: [{ name: "박지후", bornAt: 33 }] } });
  test("삶의 큰일이 이정표 장면으로 들어간다", () => {
    const b = R.beats(rich(), { max: 15 });
    const t = b.filter((x) => x.kind === "mile").map((x) => x.title).join("|");
    expect(t).toContain("발롱도르 위너"); expect(t).toContain("가정을 이뤘다"); expect(t).toContain("독일로 떠났다");
  });
  test("max를 넘지 않고 나이순이며 모든 장면에 시기 이름이 있다", () => {
    const b = R.beats(rich(), { max: 15 });
    expect(b.length).toBeLessThanOrEqual(15);
    expect(b.every((x) => x.stage)).toBe(true);
    expect(b.map((x) => x.age)).toEqual([...b.map((x) => x.age)].sort((p, q) => p - q));
  });
  test("시기 이름", () => { expect([R.stageOf(5), R.stageOf(16), R.stageOf(28), R.stageOf(50), R.stageOf(72)]).toEqual(["어린 시절", "청소년기", "청년기", "중년기", "노년기"]); });
});
