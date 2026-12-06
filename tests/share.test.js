const S = require("../src/share");
const fs = require("fs"), path = require("path");

const KAKAO = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.4.5";
const KAKAO_AND = "Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36;KAKAOTALK 2410450";
const INSTA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

describe("결과 카드 저장 방법", () => {
  test("카카오톡 안 브라우저에서 파일 공유가 안 되면 다운로드 대신 이미지를 띄운다", () => {
    expect(S.mode({ ua: KAKAO, touch: true, shareFiles: false })).toBe("show");
    expect(S.mode({ ua: KAKAO_AND, touch: true, shareFiles: false })).toBe("show");
    expect(S.mode({ ua: INSTA, touch: true, shareFiles: false })).toBe("show");
  });
  test("휴대폰에서 파일 공유가 되면 공유 시트를 쓴다", () => {
    expect(S.mode({ ua: KAKAO, touch: true, shareFiles: true })).toBe("share");
    expect(S.mode({ ua: SAFARI, touch: true, shareFiles: true })).toBe("share");
  });
  test("컴퓨터에서는 공유가 돼도 파일로 받는다", () => {
    expect(S.mode({ ua: MAC, touch: false, shareFiles: true })).toBe("download");
  });
  test("claude 아티팩트에서는 그 저장 기능을 쓴다", () => {
    expect(S.mode({ ua: KAKAO, claude: true, touch: true, shareFiles: true })).toBe("claude");
  });
  test("카카오톡에서 다른 브라우저로 여는 주소", () => {
    expect(S.isKakao(KAKAO)).toBe(true);
    expect(S.isKakao(SAFARI)).toBe(false);
    expect(S.kakaoExternal("https://a.b/c?x=1")).toBe("kakaotalk://web/openExternal?url=https%3A%2F%2Fa.b%2Fc%3Fx%3D1");
  });
});

test("자동 결정은 창을 오래 띄워 두지 않고, 고르는 중이라고 보여 준다", () => {
  const ui = fs.readFileSync(path.join(__dirname, "..", "src", "ui.js"), "utf8");
  const ms = +ui.match(/const AUTO_MS = (\d+);/)[1];
  expect(ms).toBeLessThanOrEqual(2000);
  expect(ui).toContain("자동으로 고르는 중");
});

test("결과 화면에 카드 이미지와 길게 누르기 안내가 바로 보인다", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  expect(html).toContain('id="cardImg"');
  expect(html).toMatch(/길게 눌러/);
  const ui = fs.readFileSync(path.join(__dirname, "..", "src", "ui.js"), "utf8");
  expect(ui).toContain("renderCardPreview();");
  expect(ui).not.toContain("showCardImage");
});
