// 삶의 살림: 해마다 변하는 수치, 돈 쓰기와 투자, 가진 것, 가족과 사람들.
// 엔진(engine.js)이 이 파일을 씁니다. 이름은 모두 지어낸 이름입니다.
(function (root) {
  const KEYS = ["health", "happiness", "knowledge", "bond"];
  const clamp = (n) => Math.max(0, Math.min(100, n));

  // 같은 씨앗이면 같은 결과가 나오는 작은 해시 (저장해도 이름과 미래가 바뀌지 않게)
  const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const pick = (list, key) => list[Math.floor(hash(key) * list.length)];

  const SURNAMES = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍"];
  const GIVEN = ["서연", "지우", "하은", "민준", "도윤", "서준", "예린", "지호", "수아", "시우", "유나", "은우", "채원", "하준", "지안", "윤서", "현우", "다은", "건우", "소율", "태윤", "나연", "주원", "가은"];
  const SPOUSE_JOBS = ["간호사", "회사원", "교사", "디자이너", "개발자", "요리사", "공무원", "약사", "작가", "자영업자", "연구원", "은행원"];
  const KID_JOBS = ["회사원", "개발자", "교사", "간호사", "디자이너", "요리사", "공무원", "연구원", "유튜버", "의사", "기자", "녹차 농부"];
  const PLACES = ["서울", "부산", "하동", "대전", "광주", "제주", "진주"];
  const WORK_CITIES = ["서울", "서울", "서울", "부산", "대전", "광주", "진주"];
  const FEMALE = ["서연", "지우", "하은", "예린", "수아", "유나", "채원", "지안", "윤서", "다은", "소율", "나연", "가은"];
  const MALE = ["민준", "도윤", "서준", "지호", "시우", "은우", "하준", "현우", "건우", "태윤", "주원"];
  const personName = (key, given) => pick(SURNAMES, key + "/s") + pick(given || GIVEN, key + "/g");
  // 아이는 아버지(플레이어)의 성을 따릅니다(부성우선). 세 글자 이상이면 첫 글자를 성으로 보고,
  // 네 글자 이상이면서 앞 두 글자가 복성(남궁·황보…)이면 두 글자를 성으로 봅니다. 두 글자 이름은 성이 없다고 봅니다.
  const DOUBLE = ["남궁", "선우", "황보", "제갈", "독고", "사공", "서문", "동방", "어금", "망절"];
  const surnameOf = (name) => { const n = String(name || ""); return n.length >= 4 && DOUBLE.includes(n.slice(0, 2)) ? n.slice(0, 2) : n.length >= 3 ? n[0] : null; };

  // ── 해마다 변하는 수치 ─────────────────────────────────
  // 수치마다 지금의 삶이 끌어당기는 자리(목표)가 있고, 해마다 그쪽으로 조금씩 움직입니다.
  function targets(s) {
    const a = s.age, l = s.life || {}, kids = (s.people && s.people.kids || []).length;
    const married = l.spouse && !l.widowed, adult = a >= 20;
    const jobless = adult && !l.job && !l.student && !l.retired;
    const pet = (s.pets || []).some((p) => !p.gone);
    const ills = (s.ills || []).length;
    return {
      health: 86 - Math.max(0, a - 30) * 0.6 - ills * 6 - (l.job && a < 60 ? 3 : 0),
      happiness: 58 + (married ? 10 : 0) + (kids ? 5 : 0) + (pet ? 3 : 0) + Math.min(6, (s.hobbies || []).length * 2) + (l.owner ? 4 : 0) - (netWorth(s) < 0 ? 16 : 0) - (jobless ? 14 : 0) - ills * 6 - (l.widowed && a - l.widowed < 4 ? 15 : 0),
      knowledge: a < 20 ? 12 + a * 2.6 : 40 + (l.major ? 10 : 0) + (l.grad ? 10 : 0) + (l.job ? 5 : 0) - Math.max(0, a - 65) * 0.8,
      bond: 55 + (married ? 10 : 0) + (kids ? 5 : 0) + (s.flags.includes("kept") ? 5 : 0) + (pet ? 2 : 0) - (l.home === "해외" ? 5 : 0),
    };
  }

  // 수치가 높을수록 같은 좋은 일도 덜 오른다(이미 행복한 사람에게 떡볶이 한 그릇의 무게). 나쁜 일은 그대로 깎인다.
  const gain = (cur, d) => clamp(cur + (d > 0 && cur > 50 ? d * Math.max(0.1, (100 - cur) / 35) : d));

  // 지금 사는 곳. 정해 둔 집이 없으면 20~64세는 일과 공부가 있는 도시, 그 밖에는 하동으로 봅니다(배경 그림과 같은 기준).
  const HOME = (s) => ((s.flags || []).includes("ordinary") ? "고향" : "경상남도 하동");
  function homeOf(s) {
    const l = s.life || {}, a = s.age, f = s.flags;
    if (l.home === "해외") return l.abroad || "해외";
    if (l.student && l.uniRegion) return l.uniRegion;
    if (l.home) return l.home === "하동" ? HOME(s) : l.home;
    if (a >= 17 && a < 20) return f.includes("sw") ? "부산" : f.includes("dorm") ? "학교 기숙사" : HOME(s);
    // 사는 곳은 다니는 학교나 회사가 있는 곳을 따릅니다(제주는 관광 일을 할 때만).
    if (a >= 20 && a < 65) {
      const nm = s.name || "나";
      if (l.job === "politician") return (l.rank || 0) <= 1 ? "하동" : (l.rank || 0) === 2 ? "창원" : "서울";
      if (["farmer", "fisher", "smartfarm"].includes(l.job)) return "하동";
      if (["hotelier", "travel"].includes(l.job) && hash(nm + "/jeju") < 0.5) return "제주";
      if (l.job && l.uniRegion && hash(nm + "/" + l.job + "/near") < 0.6) return l.uniRegion;
      return pick(WORK_CITIES, nm + "/" + (l.job || l.uniRegion || "city") + "/work");
    }
    return HOME(s);
  }

  function drift(s, stats, rng) {
    const t = targets(s), out = { ...stats };
    KEYS.forEach((k) => {
      const noise = rng ? (rng() - 0.5) * 9 : 0;
      out[k] = clamp(out[k] + (t[k] - out[k]) * 0.12 + noise);
    });
    return out;
  }

  // 해마다 일어나는 작은 일들. 결정은 아니지만 수치를 조금씩 바꿉니다.
  function moments(s, list, rng) {
    if (!rng || !list) return [];
    const pool = list.filter((m) => s.age >= m.min && s.age <= m.max && (!m.when || m.when(s)));
    const out = [];
    [0.7, 0.35].forEach((p) => {
      if (!pool.length || rng() >= p) return;
      const m = pool.splice(Math.floor(rng() * pool.length), 1)[0];
      out.push(m);
    });
    return out;
  }

  // ── 돈 ───────────────────────────────────────────────
  const parentsAlive = (s) => s.age < 62;
  const SPEND = {
    treat: { label: "가족·친구와 외식·선물", cost: 50, fx: { bond: 4, happiness: 2 }, from: 10 },
    books: { label: "책·강의", cost: 40, fx: { knowledge: 4 }, from: 8 },
    gym: { label: "운동 등록", cost: 60, fx: { health: 4 }, from: 12 },
    lesson: { label: "취미 장비·레슨", cost: 80, fx: { happiness: 2 }, hobby: 3, from: 8, when: (s) => Boolean((s.hobbies || []).length) },
    trip: { label: "여행 다녀오기", cost: 300, fx: { happiness: 6, health: 1 }, from: 15 },
    allowance: { label: "부모님 용돈", cost: 100, fx: { bond: 5 }, from: 20, when: parentsAlive },
    donate: { label: "기부하기", cost: 100, fx: { happiness: 3, bond: 2 }, from: 20 },
    kidEdu: { label: "자녀 교육비 지원", cost: 300, fx: { bond: 3 }, from: 28, flag: "kidBoost", when: (s) => ((s.people || {}).kids || []).some((k) => s.age - k.bornAt <= 22) },
  };
  // 세금: 소득세는 누진(만 원 기준 구간별), 4대 보험은 연봉의 약 9%(월 소득 상한까지). 연봉은 세전입니다.
  const BRACKETS = [[1400, 0.06], [5000, 0.15], [8800, 0.24], [15000, 0.35], [30000, 0.38], [50000, 0.4], [100000, 0.42], [Infinity, 0.45]];
  function incomeTax(pay) {
    let rest = Math.max(0, pay || 0), from = 0, tax = 0;
    for (const [to, r] of BRACKETS) { const part = Math.min(rest, to - from); if (part > 0) tax += part * r; rest -= part; from = to; if (rest <= 0) break; }
    return Math.round(tax);
  }
  const insurance = (pay) => Math.round(Math.min(Math.max(0, pay || 0), 7000) * 0.09);
  const taxOf = (pay) => incomeTax(pay) + insurance(pay);
  const netPay = (pay) => Math.max(0, Math.round((pay || 0) - taxOf(pay)));
  const GOODS = {
    bike: { label: "자전거", cost: 30, fx: { health: 2 }, from: 7 },
    phone: { label: "스마트폰", cost: 100, fx: { happiness: 2, bond: 1 }, from: 10 },
    computer: { label: "컴퓨터·노트북", cost: 200, fx: { knowledge: 3 }, from: 10 },
    car: { label: "승용차", cost: 3000, fx: { happiness: 3 }, upkeep: 200, from: 20 },
    truck: { label: "트럭", cost: 4000, fx: { happiness: 1, bond: 1 }, upkeep: 300, from: 21 },
    supercar: { label: "슈퍼카", cost: 30000, fx: { happiness: 9, bond: 2 }, upkeep: 1500, from: 24 },
    house: { label: "내 집", from: 25 },
  };
  const ASSETS = {
    deposit: { label: "예금", note: "해마다 3% 안팎, 잃지 않음", mean: 0.03, sd: 0.005, from: 14 },
    stock: { label: "주식", note: "평균 7%, 해마다 크게 오르내림", mean: 0.07, sd: 0.2, from: 19 },
    coin: { label: "코인", note: "반토막도 두 배도 흔함", mean: 0.04, sd: 0.6, from: 19 },
  };
  const HOUSE_PRICE = { 서울: 80000, 부산: 40000, 하동: 15000, 해외: 60000 };
  const housePrice = (s) => HOUSE_PRICE[(s.life || {}).home] || 45000;
  const DOWN = 0.3; // 집값 가운데 내 돈으로 내야 하는 몫

  // 건물: 월세가 들어오는 투자용 부동산. 여러 채를 사고 팔 수 있다(최대 5채).
  const BUILDING_X = 1.6, RENT = 0.04, MAX_BUILDINGS = 5;
  const buildingPrice = (s) => Math.round(housePrice(s) * BUILDING_X);
  const estateValue = (s) => (s.estate || []).reduce((t, e) => t + e.price, 0);
  const invested = (s) => Object.values(s.assets || {}).reduce((t, v) => t + v, 0);
  const netWorth = (s) => Math.round((s.money || 0) + invested(s) + (s.house || 0) + estateValue(s) - (s.loan || 0));

  function spendBlock(s, key) {
    const x = SPEND[key];
    if (!x) return "없는 항목";
    if (s.age < x.from) return `${x.from}살부터`;
    if (x.when && !x.when(s)) return "지금은 할 수 없음";
    if ((s.spent || {})[key] === s.age) return "올해 이미 함";
    if (s.money < x.cost) return "돈이 모자람";
    return null;
  }
  function buyBlock(s, key) {
    const x = GOODS[key];
    if (!x) return "없는 항목";
    if ((s.owned || []).includes(key)) return "이미 있음";
    if (s.age < x.from) return `${x.from}살부터`;
    const cost = key === "house" ? Math.round(housePrice(s) * DOWN) : x.cost;
    if (s.money < cost) return "돈이 모자람";
    return null;
  }
  function buildingBlock(s) {
    if (s.age < 28) return "28살부터";
    if ((s.estate || []).length >= MAX_BUILDINGS) return "더는 살 수 없음";
    if (s.money < Math.round(buildingPrice(s) * DOWN)) return "돈이 모자람";
    return null;
  }
  function buyBuilding(s) {
    const why = buildingBlock(s); if (why) throw new Error(why);
    const price = buildingPrice(s), down = Math.round(price * DOWN), debt = price - down;
    return {
      ...s, money: s.money - down, loan: (s.loan || 0) + debt, estate: (s.estate || []).concat({ price, debt, age: s.age }),
      stats: bump(s.stats, { happiness: 3 }),
      moments: (s.moments || []).concat({ age: s.age, text: `${wealth(price)}짜리 건물을 샀다. 대출 ${wealth(debt)}.`, good: true }),
    };
  }
  function sellBuilding(s, i) {
    const e = (s.estate || [])[i]; if (!e) throw new Error("없는 건물");
    const pay = Math.min(e.debt, s.loan || 0);
    return {
      ...s, money: s.money + e.price - pay, loan: (s.loan || 0) - pay, estate: s.estate.filter((_, k) => k !== i),
      moments: (s.moments || []).concat({ age: s.age, text: `건물을 ${wealth(e.price)}에 팔았다.`, good: true }),
    };
  }
  function sellHouse(s) {
    if (!s.house) throw new Error("파는 집 없음");
    const owe = Math.max(0, Math.min(s.loan || 0, (s.loan || 0) - (s.estate || []).reduce((t, e) => t + e.debt, 0)));
    return {
      ...s, money: s.money + s.house - owe, loan: (s.loan || 0) - owe, house: 0, owned: (s.owned || []).filter((k) => k !== "house"),
      life: { ...s.life, owner: false, cost: Math.round(((s.life || {}).cost || 0) * 2) },
      moments: (s.moments || []).concat({ age: s.age, text: `살던 집을 ${wealth(s.house)}에 팔았다.`, good: true }),
    };
  }
  function investBlock(s, kind, amount) {
    const x = ASSETS[kind];
    if (!x) return "없는 항목";
    if (s.age < x.from) return `${x.from}살부터`;
    if (amount > 0 && s.money < amount) return "돈이 모자람";
    if (amount < 0 && (s.assets || {})[kind] <= 0) return "판 것이 없음";
    return null;
  }

  const bump = (stats, fx) => { const out = { ...stats }; Object.entries(fx || {}).forEach(([k, v]) => { if (k in out) out[k] = gain(out[k], v); }); return out; };

  function spend(s, key) {
    const why = spendBlock(s, key); if (why) throw new Error(why);
    const x = SPEND[key];
    return {
      ...s, money: s.money - x.cost, stats: bump(s.stats, x.fx), spent: { ...(s.spent || {}), [key]: s.age },
      flags: x.flag && !s.flags.includes(x.flag) ? s.flags.concat(x.flag) : s.flags,
      hobbies: x.hobby ? (s.hobbies || []).map((h) => ({ ...h, lv: Math.min(99, h.lv + x.hobby) })) : s.hobbies,
      moments: (s.moments || []).concat({ age: s.age, text: `${x.label}에 ${wealth(x.cost)}을 썼다.`, good: true }),
    };
  }

  function buy(s, key) {
    const why = buyBlock(s, key); if (why) throw new Error(why);
    const x = GOODS[key], owned = (s.owned || []).concat(key);
    if (key === "house") {
      const price = housePrice(s), down = Math.round(price * DOWN);
      return {
        ...s, owned, money: s.money - down, house: price, loan: (s.loan || 0) + price - down,
        stats: bump(s.stats, { happiness: 6 }), life: { ...s.life, owner: true, cost: Math.round(((s.life || {}).cost || 0) / 2) },
        moments: (s.moments || []).concat({ age: s.age, text: `${wealth(price)}짜리 집을 샀다. 대출 ${wealth(price - down)}.`, good: true }),
      };
    }
    return { ...s, owned, money: s.money - x.cost, stats: bump(s.stats, x.fx), moments: (s.moments || []).concat({ age: s.age, text: `${x.label}을(를) 샀다.`, good: true }) };
  }

  function invest(s, kind, amount) {
    const why = investBlock(s, kind, amount); if (why) throw new Error(why);
    const have = (s.assets || {})[kind] || 0, move = amount < 0 ? -Math.min(have, -amount) : amount;
    return { ...s, money: s.money - move, assets: { ...(s.assets || {}), [kind]: have + move } };
  }

  // 한 해의 돈: 투자 수익, 집값, 대출 상환, 차 유지비, 어릴 때 용돈.
  function yearMoney(s, rng) {
    const assets = { ...(s.assets || {}) }, ret = {}, jack = {};
    Object.entries(ASSETS).forEach(([k, a]) => {
      if (!assets[k]) return;
      const know = (s.stats || {}).knowledge ?? 50;
      let r = rng ? a.mean + a.sd * ((rng() + rng() + rng()) - 1.5) * 2 : a.mean;
      // 공부한 만큼 보는 눈이 있다: 아는 것이 많을수록 대박이 날 확률이 올라간다.
      const chance = k === "coin" ? 0.01 + know * 0.0012 : k === "stock" ? 0.01 + know * 0.0004 : 0;
      if (rng && chance && rng() < chance) { r = k === "coin" ? 1.5 + rng() * 1.5 : 0.5 + rng() * 0.4; jack[k] = true; }
      ret[k] = Math.max(-0.9, r);
      assets[k] = Math.round(assets[k] * (1 + ret[k]));
    });
    let money = s.money, loan = s.loan || 0, house = s.house || 0;
    if (house) house = Math.round(house * (1 + 0.03 + (rng ? (rng() - 0.5) * 0.1 : 0)));
    if (loan) {
      // 연봉의 40%를 갚고, 손에 여유 돈(5,000만 원 넘는 부분)이 있으면 절반을 더 갚습니다.
      const owe = loan * 1.04;
      let pay = Math.min(owe, Math.max(1200, ((s.life || {}).pay || 0) * 0.4));
      const spare = money - pay - 5000;
      if (spare > 0) pay = Math.min(owe, pay + spare * 0.5);
      loan = Math.max(0, Math.round(owe - pay)); money -= Math.round(pay);
    }
    (s.owned || []).forEach((k) => { if (GOODS[k] && GOODS[k].upkeep) money -= GOODS[k].upkeep; });
    // 건물은 해마다 월세(값의 4%)가 들어오고 값이 오르내린다.
    const estate = (s.estate || []).map((e) => ({ ...e, price: Math.round(e.price * (1 + 0.03 + (rng ? (rng() - 0.5) * 0.1 : 0))) }));
    estate.forEach((e) => { money += Math.round(e.price * RENT); });
    if (s.age >= 8 && s.age < 19) money += 20; // 용돈
    return { money: Math.round(money), assets, loan, house, ret, jack, estate };
  }

  // ── 사람들 ───────────────────────────────────────────
  function meet(s) { return { name: personName(`${s.name}/${s.age}/partner`, FEMALE) }; }
  function marry(s) {
    const p = (s.people || {}).partner || meet(s);
    return { name: p.name, job: pick(SPOUSE_JOBS, p.name + "/job"), offset: Math.floor(hash(p.name + "/age") * 7) - 3 };
  }
  function baby(s) {
    const key = `${s.name}/${s.age}/${((s.people || {}).kids || []).length}`;
    const gender = hash(key + "/g") < 0.5 ? "아들" : "딸", sur = surnameOf(s.name);
    const name = sur ? sur + pick(gender === "아들" ? MALE : FEMALE, key + "/g") : personName(key, gender === "아들" ? MALE : FEMALE);
    return { name, key: name, gender, bornAt: s.age };
  }
  function kidNow(kid, heroAge) {
    const id = kid.key || kid.name, a = heroAge - kid.bornAt, marryAt = 27 + Math.floor(hash(id + "/m") * 9);
    const job = a < 8 ? "아이" : a < 14 ? "초등학생" : a < 17 ? "중학생" : a < 20 ? "고등학생" : a < 24 ? "대학생" : pick(KID_JOBS, id + "/job");
    const parts = [kid.name, `${a}세`, job];
    if (a >= marryAt) parts.push("기혼");
    if (a >= marryAt + 3) parts.push(`아이 ${1 + Math.floor(hash(id + "/k") * 2)}명`);
    if (a >= 24) parts.push(`${pick(PLACES, id + "/p")}에서 삶`);
    return { age: a, text: parts.join(" · "), kids: a >= marryAt + 3 ? 1 + Math.floor(hash(id + "/k") * 2) : 0 };
  }
  const closeness = (v) => (v >= 75 ? "가까운 사이" : v >= 45 ? "무난한 사이" : "멀어진 사이");

  function wealth(man) {
    const n = Math.round(man);
    if (n === 0) return "0원";
    const sign = n < 0 ? "-" : "", a = Math.abs(n), eok = Math.floor(a / 10000), rest = a % 10000;
    return sign + [eok ? `${eok.toLocaleString("ko-KR")}억` : "", rest ? `${rest.toLocaleString("ko-KR")}만` : ""].filter(Boolean).join(" ") + "원";
  }

  // 사망 기록의 '살았던 곳': 고향, 고교 시절, 어른이 되어 산 곳, 해외, 마지막 집. 바로 이어지는 같은 곳은 한 번만.
  function placesLived(s) {
    const l = s.life || {}, seq = [HOME(s)];
    if ((s.flags || []).includes("sw")) seq.push("부산");
    if (s.age >= 20) seq.push(l.home ? homeOf(s) : homeOf({ ...s, age: Math.min(s.age, 30) }));
    if (l.abroad && !seq.includes(l.abroad)) seq.push(l.abroad);
    seq.push(homeOf(s));
    return seq.filter((p, i) => p !== seq[i - 1]);
  }

  // 지금 연인이 있는지. 결혼하면 people.partner가 비워지므로 그쪽을 기준으로 봅니다.
  const dating = (s) => Boolean((s.people || {}).partner) && !(s.people || {}).spouse;

  // 사망 기록의 '함께한 사람'.
  function companion(s) {
    const pp = s.people || {};
    if (pp.spouse) return `${pp.spouse.name} (${pp.spouse.job})`;
    if (dating(s)) return `연인 ${pp.partner.name}`;
    if (pp.ex) return `${pp.ex.name}, 그 뒤로는 혼자`;
    return "가족과 오랜 친구들";
  }

  const api = { placesLived, companion, dating, hash, personName, targets, drift, moments, SPEND, GOODS, ASSETS, housePrice, DOWN, taxOf, incomeTax, insurance, netPay, buildingPrice, buildingBlock, buyBuilding, sellBuilding, sellHouse, estateValue, invested, netWorth, spendBlock, buyBlock, investBlock, spend, buy, invest, yearMoney, meet, marry, baby, kidNow, closeness, wealth, bump, gain, homeOf };
  if (typeof module !== "undefined") module.exports = api;
  else root.Life = api;
})(this);
