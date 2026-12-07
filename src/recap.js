// 인생 다시보기. 끝난 삶에서 갈림길과 기억을 골라 한 편의 짧은 영상 순서로 엮습니다.
(function (root) {
  const clip = (t, n) => { const a = [...String(t || "")]; return a.length > n ? a.slice(0, n - 1).join("") + "…" : a.join(""); };

  const stageOf = (age) => (age <= 12 ? "어린 시절" : age <= 19 ? "청소년기" : age <= 34 ? "청년기" : age <= 59 ? "중년기" : "노년기");
  // 삶의 이정표: 선택 기록에는 안 남지만 삶의 모양을 바꾼 일들(결혼·아이·해외·수상·도전).
  function milestones(state) {
    const l = state.life || {}, pp = state.people || {}, out = [];
    if (l.marriedAt) out.push({ age: l.marriedAt, pri: 3, title: `${(pp.spouse || {}).name ? pp.spouse.name + "와 " : ""}가정을 이뤘다`, body: "" });
    (pp.kids || []).slice(0, 3).forEach((k, i) => out.push({ age: k.bornAt, pri: 3 - i * 0.1, title: `${k.name}이(가) 태어났다`, body: "" }));
    if (l.abroadSince) out.push({ age: l.abroadSince, pri: 2.5, title: `${l.abroad || l.abroadLast || "먼 나라"}로 떠났다`, body: l.visa ? `체류 자격: ${l.visa}` : "" });
    (l.honors || []).filter((h) => h.b).slice(0, 4).forEach((h) => out.push({ age: h.a, pri: 4, title: h.n, body: "정점의 순간" }));
    return out.filter((m) => m.age > 0).sort((a, b) => b.pri - a.pri).slice(0, 6).map((m) => ({ age: m.age, kind: "mile", title: clip(m.title, 26), body: clip(m.body, 44) }));
  }
  // 장면 고르기: 시작 + (만약에 갈림길 우선, 나머지는 나이에 고르게) + 끝. 같은 나이는 한 번만.
  function beats(state, o = {}) {
    const max = o.max || 10, cur = o.currentAge == null ? Infinity : o.currentAge, birth = o.birthPlace || "하동";
    const log = (state.log || []).filter((x) => x && x.choice && x.age > 0);
    const byAge = new Map(); log.forEach((x) => { const p = byAge.get(x.age); if (!p || (x.whatIf && !p.whatIf)) byAge.set(x.age, x); });
    const pool = [...byAge.values()].sort((a, b) => a.age - b.age);
    const mile = milestones(state).slice(0, Math.max(0, Math.floor((max - 2) / 3)));
    const taken = new Set(mile.map((m) => m.age));
    const room = Math.max(0, max - 2 - mile.length), forks = pool.filter((x) => x.whatIf), rest = pool.filter((x) => !x.whatIf);
    const spread = (arr, n) => (n <= 0 || !arr.length ? [] : arr.length <= n ? arr.slice() : Array.from({ length: n }, (_, i) => arr[Math.floor(((i + 0.5) * arr.length) / n)]));
    const forks_ = forks.filter((x) => !taken.has(x.age)); const rest_ = rest.filter((x) => !taken.has(x.age));
    const takeForks = spread(forks_, Math.min(forks_.length, Math.ceil(room * 0.6)));
    const chosen = takeForks.concat(spread(rest_, room - takeForks.length)).concat(mile).sort((a, b) => a.age - b.age);
    const mid = chosen.map((x) => (x.kind === "mile" ? { ...x, stage: stageOf(x.age) } : { stage: stageOf(x.age), age: x.age, kind: x.failed ? "fail" : x.whatIf ? "fork" : x.age <= cur ? "real" : "life", title: clip(x.choice, 26), body: clip(x.result, 44) }));
    return [{ age: 0, kind: "birth", stage: "어린 시절", title: `${birth}에서 태어났다`, body: "" }, ...mid, { age: state.age, kind: "end", stage: stageOf(state.age), title: `${state.age}살, ${state.cause || "노환"}`, body: "" }];
  }

  // 시간표: 시작 화면, 장면마다 per초, 끝 화면. t초일 때 무엇을 보여 줄지.
  function timeline(list, o = {}) {
    const per = o.per || 3, intro = o.intro || 1.6, outro = o.outro || 4;
    const body = Math.max(0, list.length - 1) * per, total = intro + body + outro;
    function at(t) {
      if (t < intro) return { phase: "intro", i: 0, p: t / intro, age: 0 };
      if (t >= intro + body) return { phase: "outro", i: list.length - 1, p: Math.min(1, (t - intro - body) / outro), age: list[list.length - 1].age };
      const k = (t - intro) / per, i = Math.min(list.length - 2, Math.floor(k)), p = k - i;
      const a = list[i].age, b = list[i + 1].age;
      return { phase: "scene", i: i + 1, p, age: Math.round(a + (b - a) * Math.min(1, p * 1.6)) };
    }
    return { total, at };
  }

  const api = { beats, timeline, clip, stageOf, milestones };
  if (typeof module !== "undefined") module.exports = api;
  else root.Recap = api;
})(this);
