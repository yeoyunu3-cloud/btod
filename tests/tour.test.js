const fs = require("fs"), path = require("path");
const T = require("../src/tour");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

test("안내가 비추는 대상은 게임 화면에 모두 있다", () => {
  T.STEPS.filter((s) => s.target).forEach((s) => {
    const sel = s.target.startsWith("#") ? `id="${s.target.slice(1)}"` : `class="${s.target.slice(1)}"`;
    expect(html).toContain(sel);
  });
});

test("단계마다 제목과 설명이 있다", () => {
  expect(T.STEPS.length).toBeGreaterThanOrEqual(4);
  T.STEPS.forEach((s) => { expect(s.title).toBeTruthy(); expect(s.text.length).toBeGreaterThan(10); });
});

test("처음엔 안 본 상태, 한 번 보면 다시 뜨지 않는다", () => {
  const st = mem();
  expect(T.seen(st)).toBe(false);
  T.markSeen(st);
  expect(T.seen(st)).toBe(true);
});

test("localStorage를 읽기만 해도 오류가 나는 곳에서도 안내가 뜬다", () => {
  const win = {}; Object.defineProperty(win, "localStorage", { get() { throw new Error("SecurityError"); } });
  expect(T.storage(win)).toBeNull();
  expect(T.seen(T.storage(win))).toBe(false);
  expect(() => T.markSeen(null)).not.toThrow();
});

test("저장소를 못 써도 깨지지 않는다", () => {
  const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
  expect(T.seen(broken)).toBe(false);
  expect(() => T.markSeen(broken)).not.toThrow();
});

describe("place: 말풍선 자리", () => {
  const view = { w: 1024, h: 768 }, box = { w: 340, h: 180 };
  test("아래 공간이 넉넉하면 대상 아래", () => {
    expect(T.place({ top: 100, bottom: 200, left: 300, width: 200 }, box, view).top).toBe(214);
  });
  test("아래가 모자라면 위", () => {
    const p = T.place({ top: 500, bottom: 700, left: 300, width: 200 }, box, view);
    expect(p.top).toBe(500 - 14 - 180);
  });
  test("화면 가로 밖으로 나가지 않는다", () => {
    expect(T.place({ top: 100, bottom: 200, left: 950, width: 60 }, box, view).left).toBe(1024 - 12 - 340);
    expect(T.place({ top: 100, bottom: 200, left: 0, width: 20 }, box, view).left).toBe(12);
  });
  test("좁은 화면에서도 왼쪽 여백은 지킨다", () => {
    expect(T.place({ top: 100, bottom: 200, left: 10, width: 100 }, { w: 400, h: 180 }, { w: 375, h: 812 }).left).toBe(12);
  });
});

test("게임 화면에 안내 다시 보기 버튼이 있다", () => {
  expect(html).toContain('id="help"');
  expect(html).toContain('src="src/tour.js"');
});
