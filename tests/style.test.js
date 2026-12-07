// 대화창 아래에 색 띠(단단한 그림자)가 다시 생기지 않게 막는다.
const fs = require("fs");
const css = fs.readFileSync(require("path").join(__dirname, "..", "style.css"), "utf8");

test("번지지 않는 오프셋 그림자(대화창 밑 색 띠)가 없다", () => {
  const hard = [...css.matchAll(/box-shadow\s*:\s*([^;}]+)/g)].map((m) => m[1]).filter((v) => !/inset/.test(v))
    .filter((v) => /(^|,)\s*-?\d+(\.\d+)?(px)?\s+-?[1-9]\d*(\.\d+)?px\s+0(px)?\s+(var\(|#|rgb)/.test(v));
  expect(hard).toEqual([]);
});
