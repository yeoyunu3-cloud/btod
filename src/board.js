// 게임이 끝난 뒤의 방명록(Supabase)과 피드백(Google 폼 링크).
// 설정은 data/config.js. 값이 비어 있으면 해당 기능을 숨깁니다.
(function (root) {
  const LIMIT = { nick: 12, text: 80, life: 40 };
  const COOLDOWN_MS = 60 * 1000; // 한 사람이 너무 자주 쓰지 않게 (서버 쪽에도 제한이 있습니다)
  const BAD = ["시발", "씨발", "ㅅㅂ", "병신", "ㅂㅅ", "좆", "개새", "니애미", "fuck", "shit"];

  const config = (cfg) => {
    const c = cfg || root.BTOD_CONFIG || {};
    return {
      feedbackUrl: /^https:\/\//.test(c.feedbackUrl || "") ? c.feedbackUrl : "",
      supabaseUrl: /^https:\/\//.test(c.supabaseUrl || "") ? c.supabaseUrl.replace(/\/+$/, "") : "",
      supabaseKey: c.supabaseKey || "",
    };
  };
  const hasBoard = (c) => Boolean(c.supabaseUrl && c.supabaseKey);

  // 보이지 않는 글자와 줄바꿈을 지우고 앞뒤 공백을 정리합니다.
  const tidy = (s, max) => String(s || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

  // 방명록 한 줄을 검사합니다. 문제가 있으면 { error }, 괜찮으면 { entry }.
  function cleanEntry(input) {
    const entry = { nick: tidy(input.nick, LIMIT.nick), text: tidy(input.text, LIMIT.text), life: tidy(input.life, LIMIT.life) };
    if (!entry.nick) return { error: "닉네임을 적어 주세요." };
    if (!entry.text) return { error: "한 줄을 적어 주세요." };
    const flat = (entry.nick + entry.text).replace(/[\s.\-_*]/g, "").toLowerCase();
    if (BAD.some((w) => flat.includes(w))) return { error: "고운 말로 다시 적어 주세요." };
    if (/https?:\/\/|www\.|\.(com|net|kr|io)\b/i.test(entry.nick + " " + entry.text)) return { error: "링크는 남길 수 없어요." };
    if (/\d{2,3}[-\s]?\d{3,4}[-\s]?\d{4}/.test(entry.text)) return { error: "전화번호 같은 개인정보는 적지 말아 주세요." };
    return { entry };
  }

  const waitLeft = (lastAt, now) => Math.max(0, (lastAt || 0) + COOLDOWN_MS - now);

  const headers = (c) => ({ apikey: c.supabaseKey, Authorization: `Bearer ${c.supabaseKey}`, "Content-Type": "application/json" });

  async function list(c, fetchFn = root.fetch) {
    const res = await fetchFn(`${c.supabaseUrl}/rest/v1/guestbook?select=nick,text,life,created_at&order=created_at.desc&limit=30`, { headers: headers(c) });
    if (!res.ok) throw new Error(`방명록을 불러오지 못했어요 (${res.status})`);
    return res.json();
  }

  async function post(c, entry, fetchFn = root.fetch) {
    const res = await fetchFn(`${c.supabaseUrl}/rest/v1/guestbook`, { method: "POST", headers: { ...headers(c), Prefer: "return=minimal" }, body: JSON.stringify(entry) });
    if (!res.ok) throw new Error(res.status === 429 || res.status === 400 ? "잠시 뒤에 다시 남겨 주세요." : `남기지 못했어요 (${res.status})`);
  }

  root.Board = { LIMIT, COOLDOWN_MS, config, hasBoard, cleanEntry, waitLeft, list, post };
  if (typeof module !== "undefined") module.exports = root.Board;
})(this);
