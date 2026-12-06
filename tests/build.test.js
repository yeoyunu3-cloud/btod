const { build } = require("../build");

test("play.html is self-contained so it runs even as a static snapshot", () => {
  const html = build();
  expect(html).not.toMatch(/<script[^>]+src=/);
  expect(html).not.toMatch(/href="style\.css"/);
  expect(html).toContain("root.Engine = api");
  expect(html).not.toContain('id="broken"');
});

test("committed play.html matches the sources", () => {
  const fs = require("fs");
  expect(fs.readFileSync(require("path").join(__dirname, "..", "play.html"), "utf8")).toBe(build());
});

// 실명·학교·출생연도처럼 막아야 할 단어는 공개 저장소에 적지 않고 tests/private-words.json(내 컴퓨터에만, .gitignore)에 둡니다.
// 형식: { "patterns": ["정규식", ...] }. 파일이 없으면 구조적인 검사만 합니다.
test("no birth years, real names or school names ship in the game", () => {
  const fs = require("fs"), file = require("path").join(__dirname, "private-words.json");
  expect(build()).not.toMatch(/년생|birthYear|born:/);
  if (!fs.existsSync(file)) return;
  JSON.parse(fs.readFileSync(file, "utf8")).patterns.forEach((p) => expect(build()).not.toMatch(new RegExp(p)));
});

test("simulated event stats cover every event (run npm run stats after adding events)", () => {
  const stats = require("../data/stats");
  const M = require("../data/memories");
  expect(M.events.map((e) => e.id).filter((id) => !(id in stats))).toEqual([]);
});

test("the game is titled BtoD and shows forks from the real life", () => {
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "play.html"), "utf8");
  expect(html).toContain("<title>BtoD</title>");
  expect(html).toContain('id="forks"');
  expect(html).not.toContain("추억 앨범");
});

test("deposits, stocks and coins can be traded right from the money card", () => {
  const fs = require("fs"), path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const ui = fs.readFileSync(path.join(__dirname, "..", "src", "ui.js"), "utf8");
  expect(html).toMatch(/id="moneyInfo"[^]*id="quickInvest"[^]*id="openShop"/);
  expect(ui).toContain('const QUICK = ["deposit", "stock", "coin"]');
});

test("the end screen has a guestbook and a feedback link, off until configured", () => {
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8");
  expect(html).toMatch(/id="after" class="after" hidden/);
  expect(html).toContain('id="guestForm"');
  expect(html).toContain('id="feedbackLink"');
  expect(html).toContain('<script src="data/config.js"></script>');
});

test("the feedback link is on the cover and beside the game too, not only at the end", () => {
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8");
  expect((html.match(/class="link feedLink"/g) || []).length).toBe(2);
  const cfg = require("fs").readFileSync(require("path").join(__dirname, "..", "data", "config.js"), "utf8");
  expect(cfg).toMatch(/feedbackUrl: "https:\/\/forms\.gle\//);
});

test("표지 인용문과 검정 버튼 아래 파란 그림자를 쓰지 않는다", () => {
  const fs = require("fs"), path = require("path"), read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  expect(read("index.html") + read("src/ui.js")).not.toMatch(/맹인/);
  expect(read("style.css")).not.toMatch(/\.pill[^{]*\{[^}]*box-shadow:[^}]*--knowledge/);
});
