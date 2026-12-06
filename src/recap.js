// 인생 다시보기. 끝난 삶에서 갈림길과 기억을 골라 한 편의 짧은 영상 순서로 엮습니다.
(function (root) {
  const clip = (t, n) => { const a = [...String(t || "")]; return a.length > n ? a.slice(0, n - 1).join("") + "…" : a.join(""); };

  // 장면 고르기: 시작 + (만약에 갈림길 우선, 나머지는 나이에 고르게) + 끝. 같은 나이는 한 번만.
  function beats(state, o = {}) {
    const max = o.max || 10, birth = o.birthPlace || "하동";
    const log = (state.log || []).filter((x) => x && x.choice && x.age > 0);
    const byAge = new Map(); log.forEach((x) => { const p = byAge.get(x.age); if (!p || (x.whatIf && !p.whatIf)) byAge.set(x.age, x); });
    const pool = [...byAge.values()].sort((a, b) => a.age - b.age);
    const room = Math.max(0, max - 2), forks = pool.filter((x) => x.whatIf), rest = pool.filter((x) => !x.whatIf);
    const spread = (arr, n) => (n <= 0 || !arr.length ? [] : arr.length <= n ? arr.slice() : Array.from({ length: n }, (_, i) => arr[Math.floor(((i + 0.5) * arr.length) / n)]));
    const takeForks = spread(forks, Math.min(forks.length, Math.ceil(room * 0.6)));
    const chosen = takeForks.concat(spread(rest, room - takeForks.length)).sort((a, b) => a.age - b.age);
    const mid = chosen.map((x) => ({ age: x.age, kind: x.failed ? "fail" : x.whatIf ? "fork" : "real", title: clip(x.choice, 26), body: clip(x.result, 44) }));
    return [{ age: 0, kind: "birth", title: `${birth}에서 태어났다`, body: "" }, ...mid, { age: state.age, kind: "end", title: `${state.age}살, ${state.cause || "노환"}`, body: "" }];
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

  const api = { beats, timeline, clip };
  if (typeof module !== "undefined") module.exports = api;
  else root.Recap = api;
})(this);
