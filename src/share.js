// 결과 카드 저장 방법 고르기.
// 카카오톡·인스타그램 같은 앱 안 브라우저는 파일 다운로드(<a download>)를 막아 "지원되지 않는 파일"이 뜹니다.
// 그래서 휴대폰에서는 공유 시트(사진에 저장 가능)를 먼저 쓰고, 그것도 안 되면 이미지를 띄워 길게 눌러 저장하게 합니다.
(function (root) {
  const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|Line\/|NAVER\(inapp|DaumApps|everytimeApp|Whale\/.*inapp|; wv\)/i;

  // env: { ua, claude(아티팩트 저장 기능), shareFiles(파일 공유 가능), touch(손가락 화면) }
  function mode(env) {
    if (env.claude) return "claude";
    if (env.touch && env.shareFiles) return "share";
    if (IN_APP.test(env.ua || "")) return "show";
    return "download";
  }

  const isKakao = (ua) => /KAKAOTALK/i.test(ua || "");
  // 카카오톡에서 지금 페이지를 기본 브라우저로 여는 주소
  const kakaoExternal = (url) => `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;

  const api = { IN_APP, mode, isKakao, kakaoExternal };
  if (typeof module !== "undefined") module.exports = api;
  else root.Share = api;
})(this);
