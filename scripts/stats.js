// 무작위로 고르는 삶 2000개를 돌려, 사건마다 "이 일을 겪는 삶"의 비율을 구합니다.
// 실제 플레이어의 선택 통계가 아니라 시뮬레이션 값입니다. 실행: npm run stats
const fs = require("fs");
const path = require("path");
const E = require("../src/engine");
const M = require("../data/memories");

function seeded(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function simulate(lives = 2000) {
  const met = Object.fromEntries(M.events.map((e) => [e.id, 0]));
  const focus = Object.keys(E.FOCUS);
  for (let n = 0; n < lives; n++) {
    const rng = seeded(n + 1);
    let s = E.setFocus(E.createState("나"), focus[n % focus.length]);
    const seen = new Set();
    for (let guard = 0; !E.isOver(s) && guard < 3000; guard++) {
      const ev = E.nextEvent(s, M.events);
      if (!ev) { if (rng() < 0.1) s = E.setFocus(s, focus[Math.floor(rng() * focus.length)]); s = E.advance(s, rng, M.events, M.moments); continue; }
      seen.add(ev.id);
      const open = ev.choices.map((c, i) => i).filter((i) => E.available(s, ev.choices[i]));
      s = E.choose(s, ev, open[Math.floor(rng() * open.length)], rng);
    }
    seen.forEach((id) => { met[id]++; });
  }
  return Object.fromEntries(Object.entries(met).map(([id, k]) => [id, Math.round((k / lives) * 1000) / 10]));
}

module.exports = { simulate };
if (require.main === module) {
  const data = simulate();
  const body = `// npm run stats 로 만든 파일입니다. 사건마다 이 일을 겪는 삶의 비율(%, 무작위 시뮬레이션 2000번).\n(function (root) {\n  const stats = ${JSON.stringify(data)};\n  if (typeof module !== "undefined") module.exports = stats;\n  else root.Stats = stats;\n})(this);\n`;
  fs.writeFileSync(path.join(__dirname, "..", "data", "stats.js"), body);
  console.log(`${Object.keys(data).length}개 사건`);
}
