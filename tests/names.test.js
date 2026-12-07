const L = require("../src/life");
const base = (name) => ({ name, age: 30, people: { kids: [] } });
test("아이는 플레이어의 성씨를 따른다", () => {
  for (let a = 25; a < 45; a++) expect(L.baby({ ...base("박하늘"), age: a }).name[0]).toBe("박");
});
test("이름이 두 글자면 성을 모르니 임의 성씨", () => {
  expect(L.baby(base("하늘")).name.length).toBeGreaterThanOrEqual(3);
});
test("연인·배우자는 여성 이름", () => {
  const F = ["서연", "지우", "하은", "예린", "수아", "유나", "채원", "지안", "윤서", "다은", "소율", "나연", "가은"];
  for (let a = 20; a < 50; a++) expect(F).toContain(L.meet({ ...base("박하늘"), age: a }).name.slice(1));
});
test("아들은 남자 이름, 딸은 여자 이름", () => {
  const M = ["민준", "도윤", "서준", "지호", "시우", "은우", "하준", "현우", "건우", "태윤", "주원"];
  for (let a = 20; a < 60; a++) { const k = L.baby({ ...base("박하늘"), age: a }); if (k.gender === "아들") expect(M).toContain(k.name.slice(1)); else expect(M).not.toContain(k.name.slice(1)); }
});
