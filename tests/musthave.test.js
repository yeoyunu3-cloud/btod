const E = require("../src/engine");
const L = require("../src/life");
const M = require("../data/memories");

const base = (extra = {}) => ({ ...E.createState("박하늘"), age: 35, ...extra });

describe("대출 상환", () => {
  test("연봉이 높으면 빚이 해마다 줄어든다", () => {
    let s = base({ money: 2000, loan: 30000, life: { job: "dev", pay: 9000 } });
    const before = s.loan;
    s = { ...s, ...L.yearMoney(s) };
    expect(s.loan).toBeLessThan(before);
  });
  test("손에 돈이 많으면 더 갚는다", () => {
    const poor = L.yearMoney(base({ money: 1000, loan: 30000, life: { pay: 5000 } }));
    const rich = L.yearMoney(base({ money: 40000, loan: 30000, life: { pay: 5000 } }));
    expect(rich.loan).toBeLessThan(poor.loan);
  });
});

describe("버튼으로 여는 사건", () => {
  const open = (s, id) => E.nextEvent({ ...s, pending: id }, M.events);
  test("소개팅은 혼자일 때만", () => {
    expect((open(base(), "act_blind") || {}).id).toBe("act_blind");
    expect((open(base({ life: { partner: "그 사람" } }), "act_blind") || {}).id).not.toBe("act_blind");
  });
  test("이직은 일하는 사람만", () => {
    expect((open(base({ life: { job: "dev", pay: 5000 } }), "act_switch") || {}).id).toBe("act_switch");
    expect((open(base(), "act_switch") || {}).id).not.toBe("act_switch");
  });
  test("더 큰 회사로 옮기면 연봉이 오른다", () => {
    const s = base({ life: { job: "dev", pay: 5000 } }), ev = M.events.find((e) => e.id === "act_switch");
    expect(E.choose(s, ev, 0).life.pay).toBeGreaterThan(5000);
  });
  test("소개팅에 나가면 연인이 생긴다", () => {
    const s = base(), ev = M.events.find((e) => e.id === "act_blind");
    expect(E.choose(s, ev, 0).people.partner.name).toBeTruthy();
  });
});

test("아이 이름을 바꿔도 직업·결혼 같은 앞날은 그대로", () => {
  const k = L.baby({ ...base(), people: { kids: [] } });
  const a = L.kidNow(k, k.bornAt + 30), b = L.kidNow({ ...k, name: "박새이름" }, k.bornAt + 30);
  expect(b.text.replace("박새이름", k.name)).toBe(a.text);
});

describe("어릴 때의 선택이 어른이 되어 돌아온다", () => {
  const M2 = require("../data/memories"), E2 = require("../src/engine");
  const ids = ["echo-coder", "echo-music", "echo-athlete", "echo-smoker", "echo-gamer", "echo-leader", "echo-kept", "echo-scholar"];
  test("표시가 있어야만 나온다", () => {
    ids.forEach((id) => { const e = M2.events.find((x) => x.id === id); expect(e).toBeTruthy(); expect(e.requires).toHaveLength(1); });
    const s = { ...E2.createState("나"), age: 30, flags: [], life: { job: "civil", since: 25 } };
    ids.forEach((id) => expect(E2.nextEvent({ ...s, flags: [] }, M2.events.filter((e) => e.id === id))).toBeFalsy());
  });
  test("표시가 있으면 어른이 되어 열린다", () => {
    const s = { ...E2.createState("나"), age: 30, flags: ["smoker"], life: { job: "civil", since: 25 } };
    const e = M2.events.find((x) => x.id === "echo-smoker");
    expect(E2.shown(s, e) !== false).toBe(true);
  });
});
