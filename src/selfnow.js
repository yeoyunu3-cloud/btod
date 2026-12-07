// 지금의 나. 고른 길이 쌓인 만큼, 지금의 내 모습을 몇 줄의 문장으로 말해 줍니다.
// 재료: 지금 능력치, 지금까지 고른 선택이 어느 쪽으로 기울었는지(tally), 직업·사람·취미.
(function (root) {
  const Life = typeof module !== "undefined" ? require("./life") : root.Life;
  const josa = (word, a, b) => { const c = String(word).charCodeAt(String(word).length - 1) - 0xac00; return word + (c >= 0 && c <= 11171 && c % 28 ? a : b); };
  const WORD = { health: "건강", happiness: "즐거움", knowledge: "배움", bond: "사람" };

  // 선택으로 오른 만큼 더하고 내린 만큼 뺀 합. 어느 쪽을 챙겨 왔는지를 보여 준다.
  function addTally(tally, effects) {
    const t = { ...(tally || {}) };
    Object.entries(effects || {}).forEach(([k, v]) => { if (WORD[k] && Number.isFinite(v)) t[k] = (t[k] || 0) + v; });
    return t;
  }

  // 사람 사이
  function social(s, who) {
    const b = s.stats.bond, t = (s.tally || {}).bond || 0, solo = (s.flags || []).includes("solo");
    const fl = s.flags || [];
    if (fl.includes("loner") && b < 45) return `${who}은 어릴 때부터 혼자 지내는 데 익숙해서, 사람들 사이에 섞이는 게 아직 어려워요.`;
    if (fl.includes("opened")) return `${who}은 혼자가 편하던 마음을 조금씩 열어 가는 중이에요.`;
    if (solo && b < 60) return `${who}은 사람들과 어울리기보다 혼자 있는 쪽을 택해 왔어요.`;
    if (b < 25) return `${who} 곁에는 가까운 사람이 거의 없어서 혼자 보내는 시간이 길어요.`;
    if (b < 45) return `${who}은 친구가 많지는 않지만 몇 사람과는 가깝게 지내요.`;
    if (b < 70) return t < 0 ? `${who}은 사람을 만나는 것보다 자기 시간을 더 챙기는 편이에요.` : `${who}은 가까운 사람들과 자주 어울려요.`;
    return `${who} 곁에는 늘 사람들이 있어서 외롭지 않아요.`;
  }
  const mind = (s, who) => (s.stats.happiness < 30 ? `${who}은 요즘 마음이 많이 무거워요.` : s.stats.happiness < 50 ? `${who}은 웃는 날보다 버티는 날이 조금 더 많아요.` : s.stats.happiness >= 80 ? `${who}은 하루하루가 즐거운 편이에요.` : null);
  const body = (s, who) => (s.stats.health < 30 ? `${who}은 몸이 자주 지쳐서 쉬는 날이 필요해요.` : s.stats.health < 50 ? `${who}은 몸이 예전 같지 않다고 느껴요.` : s.stats.health >= 85 ? `${who}은 몸이 가벼워요.` : null);
  const study = (s, who) => (s.stats.knowledge >= 75 ? `${who}은 공부와 책이 가까운 사람이에요.` : s.stats.knowledge < 20 && s.age >= 12 ? `${who}은 아직 공부와는 거리가 멀어요.` : null);

  // 지금까지 가장 챙긴 것과 가장 미룬 것
  function lean(s, who) {
    const t = s.tally || {}, keys = Object.keys(WORD).filter((k) => t[k] !== undefined);
    if ((s.log || []).length < 4 || keys.length < 2) return null;
    const hi = keys.reduce((a, b) => (t[b] > t[a] ? b : a)), lo = keys.reduce((a, b) => (t[b] < t[a] ? b : a));
    if (t[hi] <= 3) return null;
    return t[lo] < -2 && lo !== hi ? `지금까지 ${who}은 ${WORD[hi]}을 가장 챙겼고, ${WORD[lo]}은 자주 뒷전이었어요.` : `지금까지 ${who}은 ${WORD[hi]}을 가장 많이 챙겨 왔어요.`;
  }

  function work(s, who, o) {
    const job = o.job;
    if (s.life && s.life.student) return `${who}은 지금 ${s.life.major ? `${s.life.major} 공부` : "학교"}에 다니고 있어요.`;
    if (!job || /미취학|학생/.test(job)) return null;
    if (/·\s*은퇴/.test(job)) return `${who}은 ${josa(job.replace(/\s*·\s*은퇴/, ""), "으로", "로")} 일하다 은퇴했어요.`;
    if (job === "일을 찾는 중") return `${who}은 지금 일을 찾고 있어요.`;
    return `${who}의 지금 일은 ${josa(job, "이에요", "예요")}.`;
  }

  function people(s, who) {
    const pp = s.people || {}, kids = (pp.kids || []).length;
    if (pp.spouse && !(s.life || {}).widowed) return `${who}은 ${josa(pp.spouse.name, "과", "와")} 함께 살고${kids ? `, 아이가 ${kids}명 있어요` : ""}.`;
    if (Life.dating(s)) return pp.partner && pp.partner.name ? `${who}에게는 연인 ${josa(pp.partner.name, "이", "가")} 있어요.` : `${who}에게는 연인이 있어요.`;
    if (kids) return `${who}은 아이 ${kids}명을 키우고 있어요.`;
    return null;
  }
  function money(s, who) {
    const w = Life.netWorth(s);
    return w < 0 ? `${who}은 빚이 있어서 돈 걱정이 따라다녀요.` : w >= 100000 ? `${who}은 돈 걱정은 크게 없어요.` : null;
  }
  const hobby = (s, who) => { const h = (s.hobbies || []).slice().sort((a, b) => b.lv - a.lv)[0]; return h && h.lv >= 5 ? `${who}은 ${h.name}에 푹 빠져 있어요.` : null; };

  // 문장 목록. 사람·마음·몸·배움·일·가족·돈·취미 순으로 모으고, 많으면 중요한 것부터 자른다.
  function lines(s, opts = {}) {
    const who = `${s.name}님`, max = opts.max || 6;
    const out = [social(s, who), mind(s, who), body(s, who), study(s, who), work(s, who, opts), people(s, who), money(s, who), hobby(s, who), lean(s, who)].filter(Boolean);
    return out.slice(0, max);
  }

  const api = { addTally, lines, WORD };
  if (typeof module !== "undefined") module.exports = api;
  else root.SelfNow = api;
})(this);
