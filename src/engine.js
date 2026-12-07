// 게임 규칙. 화면과 분리되어 있어 브라우저와 jest에서 함께 씁니다.
// 구조는 "80억 분의 1"을 따릅니다: 한 해씩 흐르고, 해마다 초점을 고르고,
// 정해진 추억(age)과 무작위 사건(min~max)에서 결정을 내립니다.
(function (root) {
  const Life = typeof module !== "undefined" ? require("./life") : root.Life;
  const Sports = typeof module !== "undefined" ? require("./sports") : root.Sports;
  const SelfNow = typeof module !== "undefined" ? require("./selfnow") : root.SelfNow;
  const KEYS = ["health", "happiness", "knowledge", "bond"];
  const clamp = (n) => Math.max(0, Math.min(100, n));
  const SAVE_RATE = 0.25; // 연봉 가운데 재산으로 남는 몫

  // 초점마다 얻는 것과 잃는 것이 있습니다.
  const FOCUS = {
    play: { label: "놀기", hint: "행복↑ 관계↑ 지식↓", effects: { happiness: 2, bond: 1, knowledge: -1 } },
    study: { label: "공부", hint: "지식↑ 행복↓", effects: { knowledge: 3, happiness: -1 } },
    move: { label: "운동", hint: "건강↑", effects: { health: 2.5, happiness: 0.5 } },
    family: { label: "가족", hint: "관계↑ 지식 조금↓", effects: { bond: 2.5, knowledge: -0.5 } },
    work: { label: "일", hint: "재산↑ 행복↓ 건강↓", effects: { money: 300, happiness: -1, health: -0.5 }, from: 16 },
    hobby: { label: "취미", hint: "행복↑ 취미 실력↑", effects: { happiness: 2, knowledge: -0.5 } },
  };
  // 한 초점으로 여러 해를 살면 쌓이는 것. 3년, 5년, 10년째에 삶이 달라집니다.
  const PERKS = {
    play: [
      { at: 3, text: "동네에 모르는 사람이 없어졌다.", effects: { bond: 4 } },
      { at: 5, text: "어디서든 친구를 사귀는 사람이 되었다. 아는 사람이 자리를 소개해 주기도 한다.", effects: { happiness: 4 }, sets: ["social"], note: "지원할 때 인맥 +4%" },
      { at: 10, text: "웃음이 많은 사람이라는 말을 듣는다.", yearly: { happiness: 0.3 }, note: "해마다 행복 +" },
    ],
    study: [
      { at: 3, text: "공부가 손에 붙었다.", effects: { knowledge: 4 } },
      { at: 5, text: "공부가 습관이 되었다.", sets: ["studious"], note: "입시·지원 합격 확률 +8%" },
      { at: 10, text: "한 분야를 깊이 파는 사람이 되었다.", yearly: { knowledge: 0.3 }, note: "해마다 지식 +" },
    ],
    move: [
      { at: 3, text: "계단이 가벼워졌다.", effects: { health: 4 } },
      { at: 5, text: "체력이 붙었다. 감기도 잘 안 걸린다.", yearly: { health: 0.2 }, note: "해마다 건강 +" },
      { at: 10, text: "운동이 몸에 밴 습관이 되었다.", yearly: { health: 0.3 }, note: "해마다 건강 + 더" },
    ],
    family: [
      { at: 3, text: "주말 저녁은 늘 가족과 먹는다.", effects: { bond: 4 } },
      { at: 5, text: "가족이 가장 먼저 찾는 사람이 되었다.", yearly: { bond: 0.2 }, note: "해마다 관계 +" },
      { at: 10, text: "집이 가장 편한 곳이 되었다.", yearly: { happiness: 0.3 }, note: "해마다 행복 +" },
    ],
    work: [
      { at: 3, text: "일이 손에 익었다. 연봉이 조금 올랐다.", pay: 0.05, note: "연봉 +5%" },
      { at: 5, text: "믿고 맡기는 사람이 되었다.", pay: 0.1, rank: 1, note: "연봉 +10%, 한 단계 성장" },
      { at: 10, text: "업계에서 이름이 알려졌다.", pay: 0.15, sets: ["known"], note: "연봉 +15%, 지원할 때 +6%" },
    ],
    hobby: [
      { at: 3, text: "취미 실력이 눈에 띄게 늘었다.", hobby: 3 },
      { at: 5, text: "취미가 실력이 되었다. 작은 대회에서 상을 받았다.", hobby: 5, effects: { happiness: 3 } },
      { at: 10, text: "취미로 돈을 번다.", cost: -300, note: "해마다 300만 원 부수입" },
    ],
  };
  // 가장 오래 해 온(실력이 높은) 취미 하나를 키웁니다.
  function upTop(hobbies, n) {
    if (!hobbies.length) return hobbies;
    const top = hobbies.reduce((a, b) => (b.lv > a.lv ? b : a));
    return hobbies.map((h) => (h === top ? { ...h, lv: Math.min(99, h.lv + n) } : h));
  }
  const nextPerk = (s) => (PERKS[s.focus] || []).find((p) => p.at > (s.lastFocus === s.focus ? s.streak || 0 : 0)) || null;

  // 전공과 이어지는 직업은 합격이 조금 더 쉽습니다. (예: 법학 → 판사·검사·변호사, 국회의원·대통령 선거)
  const FIT = [
    [["법학"], ["lawyer", "judge", "prosecutor", "patent", "scrivener", "court", "investigator", "politician", "senior", "staffer", "aide", "diplomat", "civil"]],
    [["정치외교학", "행정학", "국제학"], ["politician", "senior", "staffer", "aide", "diplomat", "civil", "intl", "public", "spy"]],
    [["경영학", "경제학", "회계학", "무역학", "부동산학"], ["consultant", "accountant", "tax", "banker", "fund", "actuary", "quant", "analyst", "adjuster", "customs", "appraiser", "vc", "cfp", "purchase", "strategy", "md", "trade", "founder", "office"]],
    [["컴퓨터공학", "소프트웨어학", "인공지능학", "데이터사이언스", "정보보안", "통계학", "수학"], ["dev", "ai", "data", "security", "cloud", "devops", "embedded", "blockchain", "autonomous", "game", "quant"]],
    [["기계공학", "전자공학", "화학공학", "신소재공학", "반도체공학", "로봇공학", "항공우주공학", "원자력공학", "산업공학", "조선해양공학"], ["mech", "elec", "chem", "robot", "chip", "materials", "aerospace", "autonomous", "embedded", "research", "qc", "machinist"]],
    [["토목공학", "건축학", "도시공학", "환경공학", "실내디자인"], ["civilEng", "architect", "urban", "disaster", "building", "landscape"]],
    [["의학", "치의학", "한의학", "약학", "간호학", "수의학"], ["doctor", "dentist", "oriental", "pharmacist", "nurse", "lab", "radiology"]],
    [["물리치료학", "작업치료학", "언어치료학", "방사선학", "임상병리학", "치위생학", "응급구조학", "보건행정학", "식품영양학"], ["physio", "lab", "speech", "radiology", "hygienist", "dentalTech", "emt", "healthEdu", "dietitian", "nurseAide"]],
    [["교육학", "국어교육", "수학교육", "영어교육", "유아교육", "특수교육", "체육교육"], ["teacher", "special", "schoolLib", "eduPlan", "professor"]],
    [["사회복지학", "사회학", "심리학"], ["social", "counselor", "youth", "jobCounsel", "familyCare", "caregiver"]],
    [["미디어·언론", "문예창작", "국어국문학", "광고홍보학", "사학", "철학"], ["writer", "reporter", "pd", "announcer", "editor", "copy", "curator"]],
    [["시각디자인", "산업디자인", "영상디자인", "패션디자인", "게임 디자인", "애니메이션", "사진", "공예"], ["designer", "uxd", "product", "motion", "webtoon", "photo", "camera", "game"]],
    [["음악", "실용음악", "연극영화", "무용"], ["musician", "composer", "actor", "voice", "sound", "dancer"]],
    [["체육", "스포츠과학", "e스포츠"], ["athlete", "soccer", "baseball", "basketball", "volleyball", "golf", "swimmer", "trackfield", "fighter", "coach", "referee", "esports", "progamer"]],
    [["호텔관광", "항공서비스", "조리·외식", "뷰티·미용"], ["hotelier", "attendant", "travel", "chef", "patissier", "barista", "sommelier", "guide", "makeup", "nail", "hair", "wedding"]],
    [["경찰행정학", "군사학"], ["police", "officer", "coastGuard", "corrections", "guard", "investigator", "firefighter", "soldier"]],
    [["생명공학", "생명과학", "화학", "물리학", "지구과학·천문학", "해양학", "농생명과학", "산림·조경학"], ["research", "bio", "bioinfo", "physchem", "smartfarm", "forest", "aqua", "farmer"]],
  ];
  const fits = (major, job) => Boolean(major && job) && FIT.some(([ms, js]) => ms.includes(major) && js.includes(job));

  // 지원(입시·취업)의 합격 확률. 실력이 기준을 넘을수록 높지만 운과 나이, 인맥도 섞입니다.
  // 실제로 있었던 선택과 창업에는 확률이 없습니다.
  function odds(s, c) {
    const life = c.life || {};
    if (c.real || !(life.major || c.admit || c.date || (life.job && life.job !== "founder"))) return null;
    const f = s.flags;
    // 연애·청혼: 사람을 대하는 힘(관계)이 바닥이면 마음이 있어도 말을 못 꺼냅니다.
    if (c.date) return Math.max(0.15, Math.min(0.95, 0.15 + (s.stats.bond / 100) * 0.9));
    // 선거는 실력만큼 사람들과의 관계(유대)가 표가 됩니다.
    // 그 밖에는 요구하는 능력치(예고는 행복, 체고는 건강) 가운데 가장 빠듯한 것이 합격을 가릅니다.
    const needs = Object.entries(c.need || {}).filter(([k]) => k !== "money");
    const margin = c.vote ? (s.stats.knowledge + s.stats.bond) / 2 - (c.bar || (c.need || {}).knowledge || 30)
      : needs.length ? Math.min(...needs.map(([k, v]) => s.stats[k] - v)) : s.stats.knowledge - 30;
    let p = 0.35 + margin / 60;
    if (f.includes("studious")) p += 0.08;
    if (f.includes("social")) p += 0.04;
    if (f.includes("known")) p += 0.06;
    if (life.major && f.includes("lowered")) p += 0.15;
    if (life.major && f.includes("retook")) p += 0.1;
    // 전공이 지원하는 직업과 이어지면 가산점. 선거 출마는 정치·법 계열이 유리합니다.
    if (fits((s.life || {}).major, life.job)) p += 0.12;
    // 어릴 때 혼자 지낸 사람은 면접에서 조금 불리하고, 사람들 사이에서 큰 사람은 유리합니다.
    if (life.job && f.includes("loner")) p -= 0.05;
    if (c.kid && f.includes("kidBoost")) p += 0.2;
    // 나이에 제약이 있는 일은 젊을수록 유리하고, 한계 나이가 다가오면 뽑히기 어렵습니다.
    if (life.job && AGE_LIMIT[life.job]) p -= Math.max(0, s.age - (AGE_LIMIT[life.job] - 12)) * 0.03;
    if (life.job && (s.life || {}).uniTier) p += (s.life.uniTier || 0) * 0.03;
    if (life.job && f.includes("mixer") && !f.includes("loner")) p += 0.03;
    if (s.age > 35 && !c.vote && !c.ladder) p -= 0.1;
    // 마이스터고 졸업생은 졸업 무렵(19~21살) 학교 추천으로 취업이 거의 다 나갑니다.
    if (life.job && life.job !== "founder" && f.includes("sw") && !f.includes("dropout") && s.age <= 21) return Math.max(0.95, p);
    return Math.max(0.05, Math.min(0.9, p));
  }
  const FAILS = [
    "서류에서 떨어졌다. 이유는 적혀 있지 않았다.",
    "최종 면접까지 갔지만 불합격. 내정자가 있었다는 소문이 돌았다.",
    "합격자 명단에 내 이름은 없었다.",
    "경쟁률 120 대 1. 이번에도 내가 아니었다.",
    "점수는 충분했는데 떨어졌다. 세상은 설명해 주지 않았다.",
  ];
  const UNI_FAILS = [
    "원서 여섯 장이 모두 불합격이었다.",
    "예비 번호는 끝내 불리지 않았다.",
    "봄이 오고 친구들은 새내기가 되었다. 나는 아니었다.",
  ];

  const PAUSES = {
    5: "가장 먼저 떠오르는 장면은 무엇인가요?",
    15: "그때의 나에게 해 주고 싶은 말이 있나요?",
    30: "지금도 연락하고 싶은 사람이 있나요?",
    50: "무엇을 오래 그리워하게 될까요?",
    70: "다시 걷고 싶은 길이 있나요?",
  };

  function setFocus(s, focus) {
    if (!FOCUS[focus]) throw new Error("없는 초점: " + focus);
    return { ...s, focus, focusPicked: true };
  }
  // 플레이어가 초점을 한 번도 고르지 않았다면, 어른이 되거나 일을 시작할 때 '놀기'에 머물러 있지 않게 합니다.
  // 초점을 고르지 않은 사람은 지금 삶이 정한 곳에 시간을 씁니다: 학생은 공부, 일하면 일, 그 밖의 어른은 가족.
  const autoFocus = (s) => { const l = s.life || {}; return s.age < 20 ? "play" : l.student ? "study" : l.job ? "work" : "family"; };
  const grownFocus = (s) => (s.focusPicked ? s.focus : autoFocus(s));

  const pauseDue = (s) => (PAUSES[s.age] && !(s.paused || []).includes(s.age) ? PAUSES[s.age] : null);

  function reflect(s, text) {
    const note = String(text || "").trim();
    return { ...s, paused: (s.paused || []).concat(s.age), notes: (s.notes || []).concat(note ? { age: s.age, text: note } : []) };
  }

  function sceneFor(s) {
    if (s.place) return s.place;
    if (s.age < 5) return "home";
    if (s.age < 8) return "yard";
    if (s.age < 14) return "school";
    if (s.age < 17) return "middle";
    if (s.age < 20) {
      if (s.flags.includes("sw")) return "busan";
      if (s.flags.includes("academic")) return "highschool";
      return s.flags.includes("other") ? "workshop" : "middle";
    }
    if ((s.life || {}).home === "하동") return "river";
    return s.age < 65 ? "city" : "river";
  }

  function createState(name) {
    return {
      name: String(name || "").trim().slice(0, 12) || "나", age: 0,
      stats: { health: 80, happiness: 70, knowledge: 10, bond: 70 },
      money: 0, life: {}, yearly: {}, seen: {}, pending: null,
      assets: {}, house: 0, loan: 0, owned: [], spent: {}, pets: [], ills: [], hobbies: [],
      people: { kids: [] }, moments: [], hist: [], focusYears: {},
      flags: [], done: [], log: [], focus: "play", paused: [], notes: [],
    };
  }

  const maxAge = (s) => Math.round(70 + s.stats.health * 0.25);
  const isOver = (s) => Boolean(s.dead) || s.stats.health <= 0 || s.age >= maxAge(s);

  // 55살부터 해마다 아주 작은 확률로 삶이 끝납니다. 건강이 낮을수록 확률이 커집니다.
  const risk = (s) => (s.age < 55 ? 0 : 0.002 * Math.pow(1.1, s.age - 55) * (1.8 - s.stats.health / 100));

  const has = (s, f) => s.flags.includes(f);
  const flagsOk = (s, x) => (x.requires || []).every((f) => has(s, f)) && !(x.excludes || []).some((f) => has(s, f));

  // 선택지의 조건. when이 틀리면 아예 숨기고, need가 모자라면 잠긴 채 보여 줍니다.
  const shown = (s, c) => flagsOk(s, c) && (!c.when || c.when(s));
  const value = (s, k) => (k === "money" ? s.money : s.stats[k]);
  const lacks = (s, c) => Object.entries(c.need || {}).filter(([k, v]) => Math.round(value(s, k)) < v).map(([k, v]) => ({ key: k, min: v }));
  // lock(s)는 규칙 때문에 막힌 이유를 돌려줍니다 (예: 마이스터고 졸업 후 3년).
  const blocked = (s, c) => (c.lock ? c.lock(s) || null : null);
  const available = (s, c) => shown(s, c) && !lacks(s, c).length && !blocked(s, c);

  function eligible(s, e) {
    if (e.age !== undefined ? e.age !== s.age : (s.age < e.min || s.age > e.max)) return false;
    // 이어지는 사건(chained)은 고른 선택지로만 오므로 몇 번이든 다시 열립니다.
    if (!e.chained && (e.repeat ? s.age - (s.seen[e.id] ?? -99) < e.repeat : s.done.includes(e.id))) return false;
    if (!flagsOk(s, e) || (e.when && !e.when(s))) return false;
    return e.choices.some((c) => available(s, c));
  }

  function nextEvent(s, events) {
    if (isOver(s)) return null;
    const fixed = events.find((e) => e.age !== undefined && eligible(s, e));
    if (fixed) return fixed;
    const pend = s.pending && events.find((e) => e.id === s.pending);
    return pend && eligible(s, pend) ? pend : null;
  }

  // rng를 주면 지원은 떨어질 수 있습니다. 주지 않으면 늘 붙습니다(테스트용).
  function choose(s, event, index, rng) {
    const raw = event.choices[index];
    if (!raw) throw new Error("없는 선택지: " + event.id + " #" + index);
    if (!available(s, raw)) throw new Error("고를 수 없는 선택지: " + event.id + " #" + index);
    const p = odds(s, raw), failed = Boolean(rng) && p !== null && rng() >= p;
    const uni = Boolean((raw.life || {}).major);
    const c = !failed ? { ...raw, clears: uni ? (raw.clears || []).concat("failedUni", "lowered", "retook") : raw.clears } : {
      // failFx: 떨어져도 드는 비용(예: 선거 기탁금).
      text: raw.text, effects: raw.failFx || { happiness: -6, knowledge: 1 },
      result: ((raw.fails || (uni ? UNI_FAILS : FAILS)))[Math.floor(rng() * (raw.fails || (uni ? UNI_FAILS : FAILS)).length)],
      sets: uni ? ["failedUni"] : raw.failSets || [], clears: uni ? ["lowered"] : raw.failClears || [], life: raw.failLife,
    };
    const stats = { ...s.stats }, fx = c.effects || {};
    KEYS.forEach((k) => { stats[k] = Life.gain(stats[k], fx[k] || 0); });
    const life = { ...(s.life || {}), ...(c.life || {}) };
    Object.entries(c.add || {}).forEach(([k, v]) => { life[k] = (life[k] || 0) + v; });
    // 선수 생활: 다른 직업으로 옮기면 리그 기록을 지우고, 이적하면 구단·리그가 바뀌며 연봉도 달라집니다.
    if (c.life && "job" in c.life && !("sport" in c.life)) life.sport = null;
    // 해외 이주: 목적지(dest)를 정하고, 비자 종류에 따라 시작합니다. 돌아오면 머문 햇수를 쌓습니다.
    if (c.emigrate) { life.home = "해외"; life.abroad = life.dest; life.visa = c.emigrate; life.abroadSince = s.age; life.dest = null; life.cost = Math.max(life.cost || 0, 800); }
    if (c.visa) life.visa = c.visa;
    if (c.naturalize) { life.nation = life.abroad; life.visa = "시민권"; }
    if (c.returnHome) {
      life.abroadYears = (life.abroadYears || 0) + (s.age - (life.abroadSince || s.age)); life.abroadLast = life.abroad;
      life.home = c.returnHome; life.abroad = null; life.visa = null; life.abroadSince = null; life.cost = 300;
    }
    // 수상: 받은 해와 이름을 쌓습니다. big은 최고 영예로 연봉이 오르고 이름이 알려집니다.
    if (c.honor) {
      const nm = String(c.honor).replace("{리그}", life.sport ? Sports.leagueName(life.sport, s.name) : "리그");
      life.honors = (life.honors || []).concat({ n: nm, a: s.age, b: c.big ? 1 : 0 });
      if (c.big) life.pay = Math.round((life.pay || 0) * 1.15);
    }
    if (c.sportMove && life.sport) { life.sport = Sports.move(life.sport, c.sportMove); life.pay = Math.round((life.pay || 0) * (Sports.PAY[c.sportMove] || 1)); }
    if (c.life && "job" in c.life) {
      if ((s.life || {}).job) { life.jobHist = (life.jobHist || []).concat({ t: title(s), a: s.life.since == null ? s.age : s.life.since, b: s.age }); life.lastTitle = title(s); life.lastJob = s.life.job; life.worked = (life.worked || 0) + s.age - (s.life.since || s.age); }
      if (c.life.job) { life.since = s.age; life.rank = c.life.rank || 0; }
    }
    // 결혼하면 연인 표시를 지웁니다. 남아 있으면 이혼 뒤에도 연인이 있는 것처럼 보입니다.
    if (c.life && c.life.spouse) { life.marriedAt = s.age; life.partner = null; }
    // 연애를 시작한 해를 적어 두면, 두 해쯤 지난 뒤 청혼 이야기가 나옵니다.
    if (c.life && "partner" in c.life && c.life.partner && !(s.life || {}).partner) life.dateSince = s.age;
    if (!life.partner) life.dateSince = null;
    if (c.widow) life.widowed = s.age;
    const yearly = { ...(s.yearly || {}) };
    Object.entries(c.yearly || {}).forEach(([k, v]) => { yearly[k] = (yearly[k] || 0) + v; });
    const flags = s.flags.concat(c.sets || []).filter((f) => !(c.clears || []).includes(f));
    // 사람, 반려동물, 취미, 병
    const people = { kids: [], ...(s.people || {}) };
    if (c.life && c.life.partner) people.partner = Life.meet(s);
    if (c.life && c.life.spouse) people.spouse = Life.marry({ ...s, people });
    if (c.life && (c.life.partner === null || c.life.spouse)) people.partner = null;
    if (c.life && c.life.spouse === null && people.spouse) { people.ex = people.spouse; people.spouse = null; }
    for (let i = 0; i < ((c.add || {}).kids || 0); i++) people.kids = people.kids.concat(Life.baby({ ...s, people }));
    // 같은 이름이 이미 있으면 "2세"를 붙입니다.
    const petName = c.pet && (s.pets || []).some((p) => p.name === c.pet.name) ? `${c.pet.name} 2세` : c.pet && c.pet.name;
    const pets = c.pet ? (s.pets || []).concat({ ...c.pet, name: petName, since: s.age }) : s.pets || [];
    // 취미는 여러 개를 가질 수 있습니다. 이미 하던 취미를 다시 고르면 실력이 오릅니다.
    let hobbies = s.hobbies || [];
    if (c.hobby) hobbies = hobbies.some((h) => h.name === c.hobby) ? hobbies.map((h) => (h.name === c.hobby ? { ...h, lv: Math.min(99, h.lv + 2) } : h)) : hobbies.concat({ name: c.hobby, lv: 1 });
    if (c.hobbyUp) hobbies = upTop(hobbies, c.hobbyUp);
    let ills = s.ills || [];
    if (c.ill && !ills.includes(c.ill)) ills = ills.concat(c.ill);
    if (c.cure) ills = ills.slice(1);
    let next = { ...s, focus: grownFocus({ ...s, life }), stats, life, yearly, flags, people, pets, hobbies, ills, money: Math.round(s.money + (fx.money || 0)) };
    if (c.buy && !Life.buyBlock(next, c.buy)) next = Life.buy(next, c.buy);
    // 집을 팔면 집값에서 남은 대출을 뺀 돈이 들어옵니다.
    if (c.sell && next.house) next = { ...next, money: next.money + next.house - (next.loan || 0), house: 0, loan: 0, owned: (next.owned || []).filter((k) => k !== "house"), life: { ...next.life, owner: false } };
    if (c.houseUp && next.house) next = { ...next, house: Math.round(next.house * (1 + c.houseUp)) };
    // invest: { 종류: 비율 } 양수는 현금의 그 비율만큼 사고, 음수는 가진 것의 그 비율만큼 팝니다.
    Object.entries(c.invest || {}).forEach(([kind, r]) => {
      const amount = r > 0 ? Math.floor(next.money * r) : Math.ceil(((next.assets || {})[kind] || 0) * r);
      if (amount && !Life.investBlock({ ...next, age: Math.max(next.age, 19) }, kind, amount)) next = Life.invest({ ...next, age: Math.max(next.age, 19) }, kind, amount);
      next = { ...next, age: s.age };
    });
    // 몇 해를 건너뛰면 그 해들도 인생 지도에 남깁니다.
    const to = c.jumpTo > s.age ? c.jumpTo : s.age + (c.skip || 0);
    const hist = (next.hist || []).slice();
    for (let a = s.age; a < to; a++) if (!hist.some((h) => h.age === a)) hist.push({ age: a, ...Object.fromEntries(KEYS.map((k) => [k, Math.round(next.stats[k])])), focus: s.focus });
    return {
      ...next,
      hist,
      age: to,
      done: s.done.concat(event.id),
      seen: { ...(s.seen || {}), [event.id]: s.age },
      pending: c.then || (s.pending === event.id ? null : s.pending),
      dead: s.dead || Boolean(c.ends),
      cause: c.ends || s.cause,
      tally: SelfNow.addTally(s.tally, c.effects),
      log: s.log.concat({ id: event.id, age: s.age, place: event.place || sceneFor(next), text: event.text, choice: c.text, result: String(c.result || "").replace(/\{나라\}/g, life.abroad || life.abroadLast || "그 나라"), failed, whatIf: Boolean(event.whatIf) || (Boolean(event.real) && !c.real) }),
    };
  }

  // 직업마다 해마다 오르는 연봉이 다릅니다(첫 연봉은 직업 표의 값 그대로).
  const G = (s) => s.split(" ");
  const RAISE_HIGH = G("doctor dentist oriental lawyer judge prosecutor patent pilot quant fund banker consultant vc ai dev data cloud chip blockchain autonomous devops embedded actuary analyst");
  const RAISE_LOW = G("civil police firefighter soldier public corrections court coastGuard guard teacher librarian social caregiver nurseAide familyCare farmer fisher cleaner courier building warehouse craft");
  const RAISE_ART = G("writer musician actor creator webtoon painter photo dancer composer voice progamer");
  const TEAM = G("progamer soccer baseball basketball volleyball golf swimmer trackfield fighter athlete");
  function yearlyRaise(s, rng) {
    const job = (s.life || {}).job;
    if (!job || job === "founder" || job === "politician") return 0;
    if (TEAM.includes(job)) return s.age <= 30 ? 0.06 : s.age <= 34 ? 0 : -0.06;
    if (RAISE_ART.includes(job)) return rng ? (rng() - 0.35) * 0.2 : 0.01;
    if (RAISE_HIGH.includes(job)) return 0.04;
    if (RAISE_LOW.includes(job)) return 0.012;
    return 0.025;
  }
  function applyPerk(s, perk) {
    const life = { ...(s.life || {}) }, yearly = { ...(s.yearly || {}) };
    if (perk.pay && life.pay) life.pay = Math.round(life.pay * (1 + perk.pay));
    if (perk.rank && life.job) life.rank = (life.rank || 0) + perk.rank;
    if (perk.cost) life.cost = (life.cost || 0) + perk.cost;
    Object.entries(perk.yearly || {}).forEach(([k, v]) => { yearly[k] = (yearly[k] || 0) + v; });
    return {
      ...s, life, yearly,
      stats: Life.bump(s.stats, perk.effects),
      flags: s.flags.concat((perk.sets || []).filter((x) => !s.flags.includes(x))),
      hobbies: perk.hobby ? upTop(s.hobbies || [], perk.hobby) : s.hobbies,
      moments: (s.moments || []).concat({ age: s.age, text: perk.text, good: true, perk: true }),
    };
  }

  const title = (s) => {
    const l = s.life || {};
    if (!l.job) return null;
    const ranks = l.ranks || [l.job];
    if (l.sport && Sports.has(l.sport.kind)) {
      // 뛰는 동안에는 감독이 될 수 없고, 국가대표는 1·2부 선수에게만 어울립니다.
      let i = Math.min(l.rank || 0, 2); if (i === 2 && l.sport.tier > 1) i = 1;
      return `${Sports.label(l.sport, s.name)} ${ranks[i]}`;
    }
    const r = ranks[Math.min(l.rank || 0, ranks.length - 1)];
    return l.coachAbroad ? `해외 구단 ${r}` : r;
  };

  // 직급 승진: 한 직장에서 일한 햇수만큼 한 단계씩 오릅니다(직급이 많을수록 간격이 짧습니다).
  // 선수·정치·군·고위 공직·창업은 자기 방식(성적·선거·시험)으로 오르니 건드리지 않습니다.
  const NO_PROMO = G("writer musician actor creator webtoon farmer fisher soccer baseball basketball volleyball golf swimmer trackfield fighter athlete progamer politician founder officer senior staffer spy creator");
  function promote(s) {
    const l = s.life || {}, ranks = l.ranks || [];
    if (!l.job || NO_PROMO.includes(l.job) || ranks.length < 2) return s;
    const rank = l.rank || 0, top = ranks.length - 1;
    if (rank >= top) return s;
    const step = Math.max(3, Math.round(28 / top)), last = l.promoAt == null ? (l.since == null ? s.age : l.since) : l.promoAt;
    if (s.age - last < step) return s;
    // 맨 위 자리는 실력(지식 60)이 있어야 합니다. 오르지 못해도 다음 해에 다시 따져 봅니다.
    if (rank === top - 1 && top >= 3 && s.stats.knowledge < 60) return s;
    const nl = { ...l, rank: rank + 1, promoAt: s.age, pay: Math.round((l.pay || 0) * 1.08) };
    const ns = { ...s, life: nl };
    return { ...ns, moments: (s.moments || []).concat({ age: s.age, text: `${title(ns)}(으)로 한 단계 올랐다.`, good: true }) };
  }
  // 나이 제약이 있는 일: 이 나이가 되면 그만두게 됩니다(선수는 뛰는 동안만, 감독·대표가 된 뒤에는 계속).
  // 프로게이머는 반응 속도가 중요해 30살 안팎에 은퇴하고, 법정 정년이 있는 공직은 60살 안팎입니다.
  const AGE_LIMIT = { progamer: 30, swimmer: 32, trackfield: 36, soccer: 38, basketball: 38, volleyball: 38, fighter: 38, athlete: 38, baseball: 40, golf: 52, dancer: 45, attendant: 55, soldier: 55, police: 60, firefighter: 60, civil: 60, teacher: 62, pilot: 62 };
  const PLAYER_JOBS = G("progamer swimmer trackfield soccer basketball volleyball fighter athlete baseball golf");
  function retireByAge(s) {
    const l = s.life || {}, lim = AGE_LIMIT[l.job];
    if (!l.job || !lim || s.age < lim) return s;
    if (PLAYER_JOBS.includes(l.job) && (l.rank || 0) >= (l.ranks || []).length - 1) return s; // 감독·대표 자리는 계속
    const t = title(s), jobHist = (l.jobHist || []).concat({ t, a: l.since == null ? s.age : l.since, b: s.age });
    const life = { ...l, jobHist, lastTitle: t, lastJob: l.job, worked: (l.worked || 0) + s.age - (l.since == null ? s.age : l.since), job: null, pay: 0, sport: null, rank: 0, ranks: null };
    return { ...s, life, moments: (s.moments || []).concat({ age: s.age, text: `${s.age}살, ${t} 생활을 마치고 은퇴했다.`, good: false }) };
  }
  // 한 해가 지납니다. rng를 주지 않으면 무작위 사건과 우연한 죽음은 없습니다.
  function advance(s, rng, events, moments) {
    if (isOver(s)) return s;
    const age = s.age + 1;
    const hist = (s.hist || []).concat({ age: s.age, ...Object.fromEntries(KEYS.map((k) => [k, Math.round(s.stats[k])])), focus: s.focus });
    const focusYears = { ...(s.focusYears || {}) };
    if (s.age >= 20) focusYears[s.focus] = (focusYears[s.focus] || 0) + 1;
    // 지금의 삶이 끄는 쪽으로 움직이고, 초점과 습관이 더해지고, 작은 일들이 일어납니다.
    let stats = Life.drift(s, s.stats, rng);
    // 외로움: 관계가 25 밑으로 가라앉아 있으면 행복이 해마다 조금씩 깎입니다.
    if (s.age >= 12 && s.stats.bond < 25) stats.happiness = Life.gain(stats.happiness, -1.5);
    if (age > 50) stats.health = clamp(stats.health - (age > 70 ? 1 : 0.5));
    const f = FOCUS[s.focus] || { effects: {} };
    // 같은 초점을 이어 갈수록 효과가 커집니다 (해마다 8%씩, 열 해까지).
    const on = age >= 6 && age >= (f.from || 0);
    const streak = on ? (s.lastFocus === s.focus ? (s.streak || 0) + 1 : 1) : 0;
    const gain = 1 + 0.08 * Math.min(Math.max(streak - 1, 0), 10);
    const boost = {};
    if (on) Object.entries(f.effects).forEach(([k, v]) => { boost[k] = v > 0 ? v * gain : v; });
    Object.entries(s.yearly || {}).forEach(([k, v]) => { boost[k] = (boost[k] || 0) + v; });
    KEYS.forEach((k) => { if (boost[k]) stats[k] = Life.gain(stats[k], boost[k]); });
    const small = Life.moments({ ...s, age }, moments, rng);
    small.forEach((m) => { stats = Life.bump(stats, m.effects); });
    const life = s.life || {};
    const yearMoney = Life.yearMoney(s, rng);
    const income = Life.netPay(life.pay) * SAVE_RATE * 1.12 + (boost.money || 0) - (life.cost || 0);
    // 반려동물은 열네 해쯤 함께합니다.
    const pets = (s.pets || []).map((p) => (!p.gone && age - p.since >= 14 ? { ...p, gone: age } : p));
    const farewells = pets.filter((p, i) => p.gone === age && !(s.pets[i] || {}).gone).map((p) => ({ age, text: `${p.name}(${p.kind})가 무지개다리를 건넜다.`, good: false }));
    // 취미에 초점을 두면 해마다 2씩, 아니면 두 해에 1씩 늘고 99에서 멈춥니다.
    const hobbies = (s.hobbies || []).map((h) => ({ ...h, lv: Math.min(99, h.lv + (s.focus === "hobby" ? 2 : age % 2)) }));
    let next = {
      ...s, age, stats, pending: null, hist, focusYears, pets, hobbies, focus: grownFocus({ ...s, age }),
      money: Math.round(yearMoney.money + income), assets: yearMoney.assets, loan: yearMoney.loan, house: yearMoney.house, estate: yearMoney.estate, lastReturn: yearMoney.ret,
      moments: (s.moments || []).concat(Object.keys(yearMoney.jack || {}).map((k) => ({ age, text: k === "coin" ? `코인이 ${Math.round(yearMoney.ret.coin * 100)}% 올랐다. 공부해 둔 것이 통했다.` : `주식이 ${Math.round(yearMoney.ret.stock * 100)}% 올랐다. 공부해 둔 것이 통했다.`, good: true })), small.map((m) => ({ age, text: m.text, good: Object.values(m.effects || {}).reduce((t, v) => t + v, 0) >= 0 })), farewells),
    };
    next = { ...next, streak, lastFocus: on ? s.focus : s.lastFocus };
    if ((next.life || {}).job && next.life.pay && age - (next.life.since || age) >= 1) next = { ...next, life: { ...next.life, pay: Math.max(600, Math.round(next.life.pay * (1 + yearlyRaise(next, rng)))) } };
    next = retireByAge(promote(next));
    const perk = on && (PERKS[s.focus] || []).find((x) => x.at === streak);
    if (perk) next = applyPerk(next, perk);
    if (rng && rng() < risk(next)) return { ...next, dead: true };
    if (rng && events) {
      // 정해진 추억이 있는 해에도 무작위 사건이 하나 더 올 수 있습니다.
      const pool = events.filter((e) => e.age === undefined && !e.chained && eligible(next, e));
      const fixed = events.some((e) => e.age === age && eligible(next, e));
      // 20대는 삶이 가장 바쁜 때라 사건이 더 자주 옵니다. 조용한 해가 이어질수록 다음 사건이 올 확률이 오릅니다.
      const lastAt = next.log.length ? next.log[next.log.length - 1].age : 0;
      const quiet = Math.max(0, age - lastAt - 2) * 0.15;
      const base = age < 6 ? 0.3 : age < 13 ? 0.5 : age >= 20 && age < 35 ? 0.78 : 0.65;
      const chance = Math.min(0.95, (base + quiet) * (fixed ? 0.5 : 1));
      if (pool.length && rng() < chance) {
        const w = (e) => (typeof e.weight === "function" ? e.weight(next) : e.weight || 1);
        let r = rng() * pool.reduce((t, e) => t + w(e), 0);
        const pick = pool.find((e) => (r -= w(e)) < 0) || pool[pool.length - 1];
        next = { ...next, pending: pick.id };
      }
      // 연애한 지 두 해(그 뒤로는 두 해마다)가 지나면 청혼 이야기가 꼭 나옵니다.
      const l = next.life || {};
      if (l.partner && !l.spouse) {
        if (l.dateSince == null) next = { ...next, life: { ...l, dateSince: age } };
        else {
          const yrs = age - l.dateSince, pe = events.find((e) => e.id === "propose");
          if (yrs >= 2 && yrs % 2 === 0 && pe && eligible(next, pe)) next = { ...next, pending: "propose" };
        }
      }
    }
    return next;
  }

  // 신원 카드의 직업 칸. 일을 쉬는 중인 젊은 사람을 '은퇴'라고 쓰지 않습니다.
  function jobNow(s) {
    const t = title(s); if (t) return t;
    const l = s.life || {}, a = s.age;
    if (l.lastTitle && (l.retired || a >= 65)) return `${l.lastTitle} · 은퇴`;
    if (a < 8) return "미취학 아동";
    if (l.student || a < 20) return "학생";
    return a >= 65 || l.retired ? "은퇴" : "일을 찾는 중";
  }

  // 삶이 끝난 이유. 우연한 죽음은 나이에 따라 정해진 목록에서 고릅니다.
  // 사인은 나이대마다 다릅니다: 젊어서는 사고·불치병, 중년에는 암·심근경색·과로, 노년에는 뇌졸중·폐렴·노환.
  const CAUSES = [
    [0, 39, ["교통사고", "추락 사고", "희귀 불치병", "급성 폐렴", "뇌출혈", "화재 사고"]],
    [40, 59, ["암", "심근경색", "간 질환", "교통사고", "뇌출혈", "과로", "희귀 불치병"]],
    [60, 79, ["암", "뇌졸중", "폐렴", "심부전", "당뇨 합병증", "낙상 사고", "만성 폐 질환"]],
    [80, 200, ["노환", "노환", "노환", "폐렴", "심부전", "치매 합병증", "뇌졸중", "대상포진 합병증"]],
  ];
  function causeOf(s) {
    if (s.cause) return s.cause;
    const pool = CAUSES.find(([a, b]) => s.age >= a && s.age <= b)[2];
    const pick = (list) => list[Math.floor(Life.hash(`${s.name}/${s.age}/cause`) * list.length)];
    if (s.stats.health <= 0) return pick(["오랜 병", "만성 질환 악화", ...pool.filter((x) => !/사고/.test(x))]);
    return pick(pool);
  }

  const josa = (word, a, b) => {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    return word + (code >= 0 && code <= 11171 && code % 28 ? a : b);
  };

  const wealth = Life.wealth;


  // 끝에 남는 한 사람의 이야기 ("80억 분의 1"의 부고처럼).
  // 수상 경력 한 줄: 큰 상부터, 같은 상은 횟수로 묶는다.
  function honorsOf(s, max = 4) {
    const list = (s.life || {}).honors || [], by = new Map();
    list.forEach((h) => { const o = by.get(h.n) || { n: h.n, k: 0, b: 0 }; o.k++; o.b = Math.max(o.b, h.b); by.set(h.n, o); });
    const all = [...by.values()].sort((a, b) => b.b - a.b || b.k - a.k).map((o) => (o.k > 1 ? `${o.n} ×${o.k}` : o.n));
    return all.length ? all.slice(0, max).join(", ") + (all.length > max ? ` 외 ${all.length - max}` : "") : "";
  }
  function story(s, birthPlace) {
    const l = s.life || {}, out = [`${birthPlace}에서 태어났습니다.`];
    if (has(s, "sw")) out.push("부산의 소프트웨어 고등학교를 다녔습니다.");
    else if (l.hs) out.push(`${l.hs}를 다녔습니다.`);
    else if (has(s, "academic")) out.push("인문계 고등학교를 다녔습니다.");
    else if (has(s, "other")) out.push("특성화 고등학교를 다녔습니다.");
    if (l.major) out.push(`대학에서 ${josa(l.major, "을", "를")} 공부했습니다.`);
    if (has(s, "served")) out.push("군 복무를 마쳤습니다.");
    const years = (l.worked || 0) + (l.job ? s.age - (l.since || s.age) : 0);
    if (l.job) out.push(`${years}년을 일했고, 마지막엔 ${josa(title(s), "이었습니다.", "였습니다.")}`);
    else if (l.lastTitle && (l.retired || s.age >= 65)) out.push(`${years}년을 일했고, ${josa(l.lastTitle, "으로", "로")} 일하다 은퇴했습니다.`);
    else if (l.lastTitle) out.push(`${years}년을 일했고, 마지막 일은 ${josa(l.lastTitle, "이었습니다.", "였습니다.")}`);
    const hon = honorsOf(s, 5);
    if (hon) out.push(`선수로서 ${hon}의 영예를 안았습니다.`);
    const abroadYears = (l.abroadYears || 0) + (l.abroad ? s.age - (l.abroadSince || s.age) : 0), where = l.abroad || l.abroadLast;
    if (where && abroadYears) out.push(`${where}에서 ${abroadYears}년을 살았습니다.`);
    else if (where) out.push(`${where}에서 살았습니다.`);
    if (l.nation) out.push(`${l.nation} 시민권을 얻어 국적을 바꿨습니다.`);
    else if (l.visa === "영주권") out.push("영주권을 받고 그곳에 터를 잡았습니다.");
    const sp = (s.people || {}).spouse, who = sp ? `배우자 ${sp.name}` : "배우자";
    if (l.spouse) out.push(l.widowed ? `${josa(who, "과", "와")} ${l.widowed - l.marriedAt}년을 함께하다 먼저 떠나보냈습니다.` : `${josa(who, "과", "와")} ${s.age - l.marriedAt}년을 함께 살았습니다.`);
    else if (l.divorced) out.push("결혼했다가 헤어졌습니다.");
    if (l.kids) out.push(`아이 ${l.kids}명을 키웠습니다.`);
    if (l.grandkids) out.push(`손주 ${l.grandkids}명을 보았습니다.`);
    const long = (s.hobbies || []).filter((h) => h.lv >= 10).map((h) => h.name);
    if (long.length) out.push(`${long.join(", ")}에 오래 마음을 쏟았습니다.`);
    if (has(s, "caregiver")) out.push("나이 드신 부모님을 곁에서 돌봤습니다.");
    if (has(s, "scholarship")) out.push("고향에 장학금을 만들었습니다.");
    if (has(s, "maker")) out.push("추억을 게임으로 만들었습니다.");
    const nw = Life.netWorth(s), kidNames = ((s.people || {}).kids || []).map((k) => k.name).join(", ");
    if (l.will === "kids" && nw > 0) out.push(`재산 ${wealth(nw)}을 ${kidNames ? kidNames + "에게" : "아이들에게"} 남겼습니다.`);
    else if (l.will === "half" && nw > 0) out.push(`유언으로 재산의 절반인 ${wealth(Math.round(nw / 2))}을 기부했습니다.`);
    else if (l.will === "all" && nw > 0) out.push(`유언으로 재산 ${wealth(nw)} 전부를 기부했습니다.`);
    out.push(`남긴 재산 ${wealth(nw)}.`);
    out.push(`${s.age}세에 ${josa(causeOf(s), "으로", "로")} 세상을 떠났습니다.`);
    return out;
  }

  // 살아생전의 일: 거쳐 온 직업을 순서대로 {t, a, b}로 돌려줍니다(현재 직업 포함).
  function careerOf(s) {
    const l = s.life || {}, out = (l.jobHist || []).slice();
    if (l.job) out.push({ t: title(s), a: l.since == null ? s.age : l.since, b: s.age });
    return out.filter((x) => x.t && x.b >= x.a);
  }
  const api = { careerOf, KEYS, FOCUS, PERKS, nextPerk, odds, fits, setFocus, pauseDue, reflect, sceneFor, createState, maxAge, isOver, nextEvent, choose, advance, shown, lacks, blocked, available, title, jobNow, causeOf, promote, retireByAge, AGE_LIMIT, wealth, story, honorsOf, yearlyRaise };
  if (typeof module !== "undefined") module.exports = api;
  else root.Engine = api;
})(this);
