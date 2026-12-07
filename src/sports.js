// 팀 스포츠 선수의 리그·구단. 1부(0)에서 아래로 내려갈수록 하위 리그이고, 해외 리그도 따로 있습니다.
// 구단 이름은 모두 가상입니다. 이적하면 구단 번호(clubNo)가 바뀌고, 구단 이름은 거기서 정해집니다.
(function (root) {
  const LEAGUES = {
    soccer: { home: ["K리그1", "K리그2", "K3리그", "K4리그"], away: [["프리미어리그", "라리가", "분데스리가", "세리에A"], ["잉글랜드 챔피언십", "독일 2.분데스리가"], ["유럽 3부 리그"]], tag: ["FC", "유나이티드", "시티"] },
    baseball: { home: ["KBO 1군", "KBO 2군(퓨처스)", "독립야구단"], away: [["MLB", "일본 NPB"], ["마이너리그 AAA"], ["마이너리그 싱글A"]], tag: ["블루웨이브", "스톰", "라이더스"] },
    basketball: { home: ["KBL", "KBL D리그", "대학·실업팀"], away: [["NBA", "유로리그"], ["NBA G리그"], ["유럽 2부 리그"]], tag: ["스카이", "헤비츠", "던크"] },
    volleyball: { home: ["V리그", "챌린지리그", "대학·실업팀"], away: [["이탈리아 세리에A", "튀르키예 리그"], ["일본 V리그"], ["해외 2부 리그"]], tag: ["스파이크", "블로커스", "윙스"] },
  };
  const HOME_CITY = ["한강", "낙동", "금강", "섬진", "한라", "설악", "백두", "태백", "해운", "남해"];
  const AWAY_CITY = ["런던", "마드리드", "뮌헨", "밀라노", "도쿄", "시애틀", "시카고", "이스탄불", "파리", "리스본"];
  const PAY = { up: 1.5, side: 1.1, down: 0.7, abroad: 1.6, home: 0.8 };

  const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const pick = (list, key) => list[Math.floor(hash(key) * list.length)];
  const kinds = () => Object.keys(LEAGUES);
  const has = (kind) => Boolean(LEAGUES[kind]);
  const last = (kind, abroad) => (abroad ? LEAGUES[kind].away.length : LEAGUES[kind].home.length) - 1;

  function leagueName(sp, who) {
    const L = LEAGUES[sp.kind]; if (!L) return "";
    return sp.abroad ? pick(L.away[Math.min(sp.tier, L.away.length - 1)], `${who}/${sp.kind}/lg/${sp.tier}`) : L.home[Math.min(sp.tier, L.home.length - 1)];
  }
  function clubName(sp, who) {
    const L = LEAGUES[sp.kind]; if (!L) return "";
    const key = `${who}/${sp.kind}/${sp.abroad ? "a" : "h"}/${sp.tier}/${sp.clubNo || 0}`;
    return `${pick(sp.abroad ? AWAY_CITY : HOME_CITY, key + "/c")} ${pick(L.tag, key + "/t")}`;
  }
  // how: up(한 단계 위로) side(같은 급 다른 구단) down(아래로) abroad(해외로) home(국내로)
  function move(sp, how) {
    const n = { ...sp, clubNo: (sp.clubNo || 0) + 1 };
    if (how === "up") n.tier = Math.max(0, sp.tier - 1);
    else if (how === "down") n.tier = Math.min(last(sp.kind, sp.abroad), sp.tier + 1);
    else if (how === "abroad") { n.abroad = true; n.tier = Math.min(sp.tier, last(sp.kind, true)); }
    else if (how === "home") { n.abroad = false; n.tier = Math.min(sp.tier, last(sp.kind, false)); }
    return n;
  }
  const label = (sp, who) => (sp && has(sp.kind) ? `${clubName(sp, who)} · ${leagueName(sp, who)}` : "");

  const api = { LEAGUES, PAY, kinds, has, last, leagueName, clubName, move, label };
  if (typeof module !== "undefined") module.exports = api;
  else root.Sports = api;
})(this);
