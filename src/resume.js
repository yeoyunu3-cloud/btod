// 이어하기 코드. 카카오톡 같은 앱 안 브라우저는 저장소가 따로라서, 다른 브라우저로 옮기면 진행이 사라집니다.
// 그래서 진행 상황을 주소에 담을 수 있는 짧은 글자로 바꿨다가, 다른 곳에서 다시 풀 수 있게 합니다. (서버에는 아무것도 보내지 않습니다)
(function (root) {
  const PREFIX = "#r=";
  const b64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb64 = (t) => { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
  const pipe = async (bytes, stream) => { const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {}); return new Uint8Array(await new Response(stream.readable).arrayBuffer()); };
  const canZip = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";

  async function encode(state) {
    const raw = new TextEncoder().encode(JSON.stringify(state));
    return canZip() ? "g." + b64(await pipe(raw, new CompressionStream("gzip"))) : "j." + b64(raw);
  }
  function valid(s) { return Boolean(s) && typeof s === "object" && typeof s.name === "string" && typeof s.age === "number" && Boolean(s.stats) && typeof s.stats === "object"; }
  async function decode(code) {
    const t = String(code || "").trim().replace(/^.*#r=/, "").replace(/\s+/g, "");
    const kind = t.slice(0, 2), body = t.slice(2);
    if ((kind !== "g." && kind !== "j.") || !body) throw new Error("이어하기 코드가 아니에요.");
    try {
      let bytes = unb64(body);
      if (kind === "g.") { if (!canZip()) throw new Error("zip"); bytes = await pipe(bytes, new DecompressionStream("gzip")); }
      const s = JSON.parse(new TextDecoder().decode(bytes));
      if (!valid(s)) throw new Error("bad");
      return s;
    } catch (_) { throw new Error("코드를 읽지 못했어요. 끝까지 복사했는지 확인해 주세요."); }
  }
  const link = (base, code) => `${String(base).replace(/#.*$/, "")}${PREFIX}${code}`;
  const fromHash = (hash) => (String(hash || "").startsWith(PREFIX) ? String(hash).slice(PREFIX.length) : null);

  const api = { encode, decode, link, fromHash, valid };
  if (typeof module !== "undefined") module.exports = api;
  else root.Resume = api;
})(this);
