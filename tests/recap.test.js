const R = require("../src/recap");

const log = (n, fork = (i) => i % 4 === 0) => Array.from({ length: n }, (_, i) => ({ age: 5 + i * 2, choice: `선택 ${i}`, result: `결과 ${i}`, whatIf: fork(i), failed: false }));
const state = (l, age = 70) => ({ age, cause: "노환", log: l });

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
