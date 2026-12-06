// 게임의 캔버스 그림(src/scene.js)을 SVG로 옮겨 피그마에 편집 가능한 도형으로 넣기 위한 스크립트.
// 실행: node poster/to-svg.js → poster/scene.svg, poster/hero.svg
const fs = require("fs");
const path = require("path");

// 캔버스 2D 호출을 기록해 SVG 요소로 바꾸는 가짜 컨텍스트
function recorder(merge) {
  const out = [], defs = [], runs = {};
  let d = "", gid = 0;
  const ctx = {
    fillStyle: "#000",
    createLinearGradient(x0, y0, x1, y1) {
      const id = `g${gid++}`, stops = [];
      return { id, x0, y0, x1, y1, stops, addColorStop(o, c) { stops.push([o, c]); } };
    },
    beginPath() { d = ""; },
    moveTo(x, y) { d += `M${x} ${y}`; },
    lineTo(x, y) { d += `L${x} ${y}`; },
    quadraticCurveTo(a, b, x, y) { d += `Q${a} ${b} ${x} ${y}`; },
    roundRect(x, y, w, h, r = 0) {
      r = Math.min(r, w / 2, h / 2);
      d += r ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
        : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    },
    arc(x, y, r) { d += `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}Z`; },
    fill() { out.push(`<path d="${d}" ${paint(this.fillStyle)}/>`); },
    fillRect(x, y, w, h) {
      // merge: 같은 색 칸을 한 패스로 묶어 피그마 레이어 수를 줄입니다 (도트는 정수 좌표라 칸 크기로 그립니다).
      if (merge) { const k = this.fillStyle; runs[k] = (runs[k] || "") + `M${x} ${y}h${Math.round(w)}v${Math.round(h)}h${-Math.round(w)}Z`; return; }
      out.push(`<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" ${paint(this.fillStyle)}/>`);
    },
  };
  // 피그마 SVG 가져오기에 맞게 rgba는 fill + fill-opacity로 나눕니다.
  function paint(p) {
    if (typeof p === "string") {
      const m = p.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
      return m ? `fill="rgb(${m[1]},${m[2]},${m[3]})" fill-opacity="${m[4]}"` : `fill="${p}"`;
    }
    if (!defs.some((s) => s.includes(`id="${p.id}"`))) {
      defs.push(`<linearGradient id="${p.id}" gradientUnits="userSpaceOnUse" x1="${p.x0}" y1="${p.y0}" x2="${p.x1}" y2="${p.y1}">${p.stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`);
    }
    return `fill="url(#${p.id})"`;
  }
  const merged = () => Object.entries(runs).map(([c, dd]) => `<path d="${dd}" ${paint(c)}/>`).join("");
  return { ctx, svg: (w, h, vw, vh) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${vw} ${vh}"><defs>${defs.join("")}</defs>${out.join("")}${merged()}</svg>` };
}

const root = {};
new Function("root", fs.readFileSync(path.join(__dirname, "../src/scene.js"), "utf8").replace(/\}\)\(this\);\s*$/, "})(root);"))(root);
const { Scene } = root;

const scene = recorder();
Scene.draw({ getContext: () => scene.ctx }, { place: "yard", moment: "empty", tick: 40 });
fs.writeFileSync(path.join(__dirname, "scene.svg"), scene.svg(1080, 422, 768, 300));

// 큰 주인공: 칸 하나 = 22px (14×18칸)
const hero = recorder(true);
Scene.sprite(hero.ctx, 0, 0, 22, 24, "#f7f7f2");
fs.writeFileSync(path.join(__dirname, "hero.svg"), hero.svg(308, 396, 308, 396));
console.log("scene", fs.statSync(path.join(__dirname, "scene.svg")).size, "hero", fs.statSync(path.join(__dirname, "hero.svg")).size);
