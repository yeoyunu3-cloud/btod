// index.html + CSS + JS를 파일 하나(play.html)로 묶습니다. 실행: npm run build
const fs = require("fs");
const path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");

function build() {
  return read("index.html")
    .replace(/<!-- broken -->[\s\S]*?<!-- \/broken -->\n/, "")
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${read("style.css")}</style>`)
    .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f)}</script>`);
}

module.exports = { build };
if (require.main === module) fs.writeFileSync(path.join(__dirname, "play.html"), build());
