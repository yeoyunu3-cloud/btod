// 삶 도감. 끝낸 삶마다 마지막 직업·사인·삶의 빛깔을 모아서, 아직 못 가 본 길이 얼마나 남았는지 보여 줍니다.
// 이 브라우저에만 저장되고 어디로도 보내지 않습니다.
(function (root) {
  const KEY = "btod.dex.v1";
  const empty = () => ({ lives: 0, jobs: {}, causes: {}, colors: {}, ids: [] });

  function clean(d) {
    const o = empty();
    if (d && typeof d === "object") {
      o.lives = Number.isFinite(d.lives) ? d.lives : 0;
      ["jobs", "causes", "colors"].forEach((k) => { if (d[k] && typeof d[k] === "object") o[k] = { ...d[k] }; });
      if (Array.isArray(d.ids)) o.ids = d.ids.slice(-200);
    }
    return o;
  }
  const storage = (win) => { try { return win.localStorage; } catch (_) { return null; } };
  const load = (store) => { try { return clean(JSON.parse(store.getItem(KEY))); } catch (_) { return empty(); } };
  const persist = (store, d) => { try { if (store) store.setItem(KEY, JSON.stringify(d)); } catch (_) {} };

  // 한 삶을 기록한다. 같은 삶(id)을 두 번 세지 않고, 새로 열린 칸을 알려 준다.
  // life: { id, job(직업 키), title(직업 이름), cause, color(삶의 빛깔 이름) }
  function record(dex, life) {
    const d = clean(dex), fresh = [];
    if (life.id && d.ids.includes(life.id)) return { dex: d, fresh };
    if (life.id) d.ids.push(life.id);
    d.lives += 1;
    const add = (bag, key, label, kind) => { if (!key) return; if (!d[bag][key]) fresh.push({ kind, label: label || key }); d[bag][key] = (d[bag][key] || 0) + 1; };
    add("jobs", life.job, life.title, "직업");
    add("causes", life.cause, life.cause, "사인");
    add("colors", life.color, life.color, "빛깔");
    return { dex: d, fresh };
  }

  const count = (d, bag) => Object.keys((d || {})[bag] || {}).length;
  function summary(d, totals) {
    const jobsAll = (totals && totals.jobs) || 0, colorsAll = (totals && totals.colors) || 0;
    return { lives: d.lives, jobs: count(d, "jobs"), jobsAll, causes: count(d, "causes"), colors: count(d, "colors"), colorsAll };
  }

  const api = { KEY, empty, clean, storage, load, persist, record, summary };
  if (typeof module !== "undefined") module.exports = api;
  else root.Dex = api;
})(this);
