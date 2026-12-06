const D = require("../src/dex");

const life = (o = {}) => ({ id: "a", job: "doctor", title: "의사", cause: "암", color: "녹차밭빛", ...o });

describe("삶 도감", () => {
  test("새 삶은 직업·사인·빛깔이 모두 새로 열린다", () => {
    const { dex, fresh } = D.record(D.empty(), life());
    expect(dex.lives).toBe(1);
    expect(fresh.map((f) => f.kind)).toEqual(["직업", "사인", "빛깔"]);
  });
  test("같은 삶을 다시 기록해도 두 번 세지 않는다", () => {
    const once = D.record(D.empty(), life()).dex;
    const twice = D.record(once, life());
    expect(twice.dex.lives).toBe(1);
    expect(twice.fresh).toEqual([]);
  });
  test("이미 본 직업은 새로 열린 것으로 치지 않는다", () => {
    const first = D.record(D.empty(), life()).dex;
    const { dex, fresh } = D.record(first, life({ id: "b", cause: "노환" }));
    expect(fresh.map((f) => f.kind)).toEqual(["사인"]);
    expect(dex.jobs.doctor).toBe(2);
  });
  test("직업이 없는 삶은 직업 칸을 건드리지 않는다", () => {
    const { dex } = D.record(D.empty(), life({ job: null, title: null }));
    expect(D.summary(dex, { jobs: 171, colors: 16 })).toEqual({ lives: 1, jobs: 0, jobsAll: 171, causes: 1, colors: 1, colorsAll: 16 });
  });
  test("깨진 저장값은 빈 도감으로 읽는다", () => {
    expect(D.clean("x")).toEqual(D.empty());
    expect(D.clean({ lives: "a", jobs: 3 })).toEqual(D.empty());
    expect(D.load({ getItem: () => "{oops" })).toEqual(D.empty());
    expect(D.load(null)).toEqual(D.empty());
  });
  test("저장소가 막혀 있어도 오류 없이 지나간다", () => {
    expect(() => D.persist({ setItem() { throw new Error("blocked"); } }, D.empty())).not.toThrow();
    expect(D.storage({ get localStorage() { throw new Error("SecurityError"); } })).toBeNull();
  });
});
