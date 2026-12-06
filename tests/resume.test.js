const R = require("../src/resume");
const E = require("../src/engine");

describe("이어하기 코드", () => {
  test("상태를 코드로 바꿨다가 그대로 되돌린다", async () => {
    let s = E.createState("하늘"); s = { ...s, age: 33, last: "고마웠다" };
    const code = await R.encode(s);
    expect(code).toMatch(/^[gj]\.[A-Za-z0-9_-]+$/);
    expect(await R.decode(code)).toEqual(s);
  });
  test("주소 전체를 붙여 넣어도 풀린다", async () => {
    const s = E.createState("나"), code = await R.encode(s);
    expect(await R.decode(R.link("https://x.test/btod/#old", code))).toEqual(s);
  });
  test("엉터리 코드는 알아보기 쉬운 오류", async () => {
    await expect(R.decode("hello")).rejects.toThrow("이어하기 코드가 아니에요");
    await expect(R.decode("g.AAAA")).rejects.toThrow("읽지 못했어요");
    await expect(R.decode("j." + Buffer.from('{"a":1}').toString("base64url"))).rejects.toThrow("읽지 못했어요");
  });
  test("link와 fromHash는 짝", () => {
    expect(R.link("https://x.test/a#b", "g.abc")).toBe("https://x.test/a#r=g.abc");
    expect(R.fromHash("#r=g.abc")).toBe("g.abc");
    expect(R.fromHash("#x")).toBeNull();
  });
});
