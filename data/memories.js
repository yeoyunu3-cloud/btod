// 내 추억과 삶의 사건을 적는 파일입니다. 실제 이야기는 Figma "나의 이야기"를 바탕으로 합니다.
// 친구는 실명 대신 별명으로 적습니다. 가족의 나이와 출생연도는 적지 않습니다.
//
// 사건 형식:
//   id       겹치지 않는 이름
//   age      정해진 나이에 꼭 일어나는 추억
//   min, max 이 나이 사이에 무작위로 일어나는 사건 (age 대신)
//   weight   무작위 사건이 뽑힐 비중 (기본 1)
//   repeat   몇 년마다 다시 일어날 수 있는지 (없으면 한 번만)
//   real     실제로 있었던 일이면 true
//   requires / excludes  이 표시가 있어야 / 있으면 안 나옴
//   when(s)  추가 조건 (예: 직업이 있을 때)
//   place    장면 (없으면 나이와 갈래로 정함)
//   choices  아래 형식의 선택지
//
// 선택지 형식:
//   text, result, real(실제 내 선택이면 true)
//   effects  health(건강), happiness(행복), knowledge(지식), bond(관계), money(만 원)
//   need     이만큼 있어야 고를 수 있음 (모자라면 잠긴 채 보임)
//   when(s)  틀리면 선택지를 숨김
//   sets / clears  남기거나 지울 표시
//   life     삶의 상태를 바꿈 (job, ranks, pay(연봉, 만 원), major, spouse, partner, home, abroad...)
//   add      삶의 숫자를 더함 (rank, pay, kids, cost(해마다 드는 돈)...)
//   yearly   해마다 더해질 효과 (예: 담배는 건강 -0.4)
//   jumpTo / skip  건너뛸 나이 / 건너뛸 햇수
//   ends     삶이 끝나는 이유
(function (root) {
  const profile = {
    currentAge: 17, birthPlace: "경상남도 하동",
    family: ["아빠", "엄마", "누나", "여동생"],
  };

  const c = (text, effects, result, extra) => ({ text, effects, result, ...extra });
  const e = (id, age, text, choices, extra) => ({ id, age, text, choices, ...extra });
  const r = (id, min, max, text, choices, extra) => ({ id, min, max, text, choices, ...extra });
  const mine = { real: true };
  const no = (n) => (s) => !(s.hobbies || []).some((h) => h.name === n);
  // 고교 유형 고르기 도우미. g는 바로 입학, a는 시험이 있어 떨어질 수 있는 학교입니다.
  const PICKS = ["pickGeneral", "pickSpecial", "pickElite", "pickVoc", "pickAlt"];
  const pick = (flag) => ({ whatIf: true, requires: [flag] });
  const g = (name, result, fx, flags) => c(name, fx, result, { sets: flags, clears: PICKS, life: { hs: name } });
  const HS_FAILS = ["불합격. 하동의 인문계 고등학교에 배정되었다.", "면접에서 떨어졌다. 동네 친구들과 같은 학교에 가게 됐다.", "커트라인에 1점이 모자랐다. 결국 하동의 인문계 고등학교로 갔다."];
  const a = (name, result, fx, flags, need, more) => c(name, fx, result, { admit: true, need: { knowledge: need, ...(more || {}) }, sets: flags, clears: PICKS, life: { hs: name },
    fails: HS_FAILS, failSets: ["academic"], failClears: PICKS, failLife: { hs: "인문계 고등학교" } });
  const back = c("그냥 하동의 인문계 고등학교에 간다", { knowledge: 5, bond: 4 }, "익숙한 얼굴들과 교실에 앉았다.", { sets: ["academic"], clears: PICKS, life: { hs: "인문계 고등학교" } });
  const sw = { real: true, requires: ["sw"] };
  const academic = { whatIf: true, requires: ["academic"] };
  const other = { whatIf: true, requires: ["other"] };

  // 삶의 상태를 묻는 짧은 말
  const L = (s) => s.life || {};
  // 지금 하동에 사는지. 중학교까지와 하동의 고등학교는 하동, 부산·기숙사 고교와 하동 밖에 정착한 어른은 밖.
  const inHadong = (s) => s.age < 17 || (s.age < 20 ? !s.flags.includes("sw") && !s.flags.includes("dorm") : L(s).home === "하동");
  const away = (s) => !inHadong(s);
  const working = (s) => Boolean(L(s).job);
  const free = (s) => !L(s).job && !L(s).student && !L(s).retired;
  const single = (s) => !L(s).partner && !L(s).spouse;
  const dating = (s) => Boolean(L(s).partner) && !L(s).spouse;
  const married = (s) => Boolean(L(s).spouse) && !L(s).widowed;
  const founder = (s) => L(s).job === "founder";
  // 사무실에서 일어나는 일(팀장·야근·회식)은 운동선수나 창업가에게는 맞지 않습니다.
  const ATHLETE_JOBS = ["soccer", "baseball", "basketball", "volleyball", "golf", "swimmer", "trackfield", "fighter", "athlete", "coach"];
  // 상사가 있는 일(회사·기관 소속)과 없는 일(프리랜서·자영업·정치·프로게이머·선수·가장 높은 자리)을 가릅니다.
  const NO_BOSS = ["progamer", "writer", "musician", "actor", "creator", "webtoon", "painter", "photo", "dancer", "composer", "voice", "farmer", "fisher", "smartfarm", "shop", "founder", "politician"];
  const topSeat = (s) => { const l = L(s); return (l.ranks || []).length >= 2 && (l.rank || 0) >= l.ranks.length - 1; };
  const hasBoss = (s) => working(s) && !ATHLETE_JOBS.includes(L(s).job) && !NO_BOSS.includes(L(s).job) && !topSeat(s);
  const desk = hasBoss;
  // 나라에서 일하는 직업은 권고사직이나 부도가 없습니다.
  const STATE = ["civil", "public", "teacher", "police", "firefighter", "soldier", "judge", "prosecutor", "officer", "senior", "spy", "staffer", "diplomat", "court", "corrections", "investigator", "coastGuard", "politician"];
  const rank = (s) => L(s).rank || 0;
  const PASSED = [
    "진급자 명단에 내 이름이 없었다. 이번에도 누락.",
    "심사위원 중에 내 편은 없었다. 다음 해를 기다리기로 했다.",
    "같은 기수 동기가 먼저 올라갔다.",
  ];
  const LOSE = [
    "개표 방송 내내 2등이었다. 차이는 천 표도 안 됐다.",
    "공천에서 떨어졌다. 이유는 끝내 듣지 못했다.",
    "상대 후보의 지역 인맥이 더 두꺼웠다. 낙선.",
    "현수막을 내리는 손이 무거웠다. 다음을 기약했다.",
  ];
  const H = (s) => ({ 서울: 80000, 부산: 40000, 하동: 15000, 해외: 60000 })[L(s).home] || 45000;
  // 마이스터고를 졸업하면 3년 동안 대학에 갈 수 없습니다 (19살 졸업 → 22살부터).
  const meister = (s) => s.flags.includes("sw") && !s.flags.includes("dropout");
  const MEISTER_LOCK = "마이스터고 졸업 후 3년 동안은 대학에 갈 수 없다";
  const kidAged = (lo, hi) => (s) => ((s.people || {}).kids || []).some((k) => s.age - k.bornAt >= lo && s.age - k.bornAt <= hi);
const RETAKE = { student: false, major: null, uni: null, uniTier: 0, uniRegion: null };
const UNI = (n, t, reg) => ({ uni: n, uniTier: t, uniRegion: reg });
const major = (...m) => (s) => m.includes(L(s).major);

// 전공 → 첫 직업. [라벨, 직업키, 필요 지식, 결과 문장, {grad}]
const MAJOR_PATHS = [
  [["의학"], [["의사(전공의)가 된다", "doctor", 70, "흰 가운에 내 이름이 박혔다."], ["의과대학 교수가 된다", "professor", 80, "첫 강의 날 분필을 꼭 쥐었다.", { grad: true }], ["연구원이 된다", "research", 60, "명함에 '연구원'이 찍혔다."]]],
  [["치의학"], [["치과의사가 된다", "dentist", 65, "환자가 아프지 않았다며 웃었다."], ["연구원이 된다", "research", 60, "명함에 '연구원'이 찍혔다."]]],
  [["한의학"], [["한의사가 된다", "oriental", 65, "침 놓는 손이 떨리지 않게 되었다."], ["연구원이 된다", "research", 60, "명함에 '연구원'이 찍혔다."]]],
  [["약학"], [["약사가 된다", "pharmacist", 60, "동네 어르신들이 약국에 들러 수다를 떨었다."], ["제약 연구원이 된다", "research", 60, "명함에 '연구원'이 찍혔다."]]],
  [["간호학"], [["간호사가 된다", "nurse", 40, "밤 근무 중에 환자가 고맙다고 했다."]]],
  [["법학"], [["변호사가 된다", "lawyer", 70, "법정에 처음 섰다."], ["판사가 된다", "judge", 85, "법복이 생각보다 무거웠다."], ["검사가 된다", "prosecutor", 85, "기록 더미가 책상을 덮었다."]]],
  [["경영학", "경제학", "회계학", "무역학"], [["회계사·세무사가 된다", "accountant", 70, "숫자가 맞아떨어지는 밤이 늘었다."], ["은행에 들어간다", "banker", 55, "창구에 앉아 첫 고객을 맞았다."], ["컨설턴트가 된다", "consultant", 70, "발표 자료로 밤을 새웠다."]]],
  [["컴퓨터공학", "소프트웨어학", "인공지능학", "데이터사이언스", "정보보안", "통계학", "수학"], [["개발자가 된다", "dev", 50, "첫 배포 알림이 울렸다."], ["AI·데이터 직군에 들어간다", "ai", 65, "모델이 처음으로 제대로 답했다."], ["연구원이 된다", "research", 60, "명함에 '연구원'이 찍혔다."]]],
  [["기계공학", "전자공학", "화학공학", "신소재공학", "반도체공학", "로봇공학", "산업공학"], [["엔지니어가 된다", "mech", 50, "도면 위에 첫 서명을 했다."], ["연구원이 된다", "research", 60, "명함에 '연구원'이 찍혔다."]]],
  [["교육학", "국어교육", "수학교육", "영어교육", "유아교육", "특수교육", "체육교육"], [["교사가 된다", "teacher", 50, "아이들이 '선생님' 하고 불렀다."]]],
  [["사회복지학", "사회학", "심리학"], [["사회복지사가 된다", "social", 0, "도움이 필요한 집 문을 두드렸다."], ["상담사가 된다", "counselor", 50, "말없이 들어 주는 법을 배웠다."]]],
  [["생명공학", "생명과학", "화학", "물리학", "지구과학·천문학"], [["연구원이 된다", "research", 55, "명함에 '연구원'이 찍혔다."]]],
];
  const it = (s) => meister(s) || L(s).major === "컴퓨터공학";

  // 직업마다 오를 수 있는 자리와 첫 연봉(만 원). 분야는 직업 분야 표를 따릅니다.
  const J = (ranks, pay) => ({ ranks, pay });
  const JOBS = {
    // 경영·사무·금융·보험
    consultant: J(["경영 컨설턴트", "선임 컨설턴트", "파트너"], 4800),
    accountant: J(["회계사", "시니어 회계사", "회계 법인 파트너"], 4600),
    tax: J(["세무사", "세무 법인 대표"], 4200),
    banker: J(["행원", "대리", "과장", "차장", "부지점장", "지점장", "본부장", "임원"], 4000),
    fund: J(["펀드매니저", "수석 펀드매니저", "운용 본부장"], 5200),
    actuary: J(["보험계리사", "수석 계리사"], 4800),
    marketer: J(["마케팅 담당자", "마케팅 팀장", "마케팅 이사"], 3400),
    office: J(["사원", "대리", "과장", "차장", "부장", "임원"], 3600),
    // 연구·공학·IT
    dev: J(["주니어 개발자", "개발자", "시니어 개발자", "개발 팀장", "CTO"], 3400),
    ai: J(["AI 엔지니어", "시니어 AI 엔지니어", "AI 리드", "AI 연구소장"], 4600),
    data: J(["데이터 사이언티스트", "시니어 데이터 사이언티스트", "데이터 팀장"], 4300),
    security: J(["보안 엔지니어", "선임 보안 엔지니어", "보안 팀장", "최고 보안 책임자"], 3700),
    robot: J(["로봇공학자", "선임 로봇공학자", "로봇 연구소장"], 4400),
    mech: J(["기계 엔지니어", "선임 기계 엔지니어", "설계 팀장"], 3800),
    elec: J(["전자 엔지니어", "선임 전자 엔지니어", "개발 팀장"], 3900),
    chem: J(["화학 엔지니어", "선임 화학 엔지니어", "공정 팀장"], 4000),
    civilEng: J(["토목 엔지니어", "현장 소장", "기술 이사"], 3700),
    game: J(["게임 개발자", "시니어 게임 개발자", "리드 개발자", "게임 디렉터"], 3100),
    research: J(["연구원", "선임 연구원", "책임 연구원", "연구소장"], 4200),
    founder: J(["스타트업 대표", "회사 대표"], 0),
    // 보건·의료·복지
    doctor: J(["전공의", "전문의", "과장", "병원장"], 6000),
    dentist: J(["치과의사", "치과 원장"], 6500),
    oriental: J(["한의사", "한의원 원장"], 5500),
    nurse: J(["간호사", "책임 간호사", "수간호사", "간호부장"], 3600),
    pharmacist: J(["약사", "약국 대표"], 5000),
    physio: J(["물리치료사", "치료실장"], 3200),
    lab: J(["임상병리사", "검사실장"], 3300),
    social: J(["사회복지사", "복지관 팀장", "복지관장"], 2800),
    counselor: J(["상담사", "상담 센터장"], 3000),
    // 교육·법률·공공
    teacher: J(["교사", "부장 교사", "교감", "교장"], 3000),
    professor: J(["시간 강사", "조교수", "부교수", "교수"], 3500),
    librarian: J(["사서", "도서관장"], 3000),
    lawyer: J(["변호사", "파트너 변호사"], 6000),
    judge: J(["판사", "부장 판사", "법원장"], 6500),
    prosecutor: J(["검사", "부장 검사", "검사장"], 6300),
    patent: J(["변리사", "특허 법인 대표"], 5500),
    civil: J(["공무원", "주무관", "팀장", "과장"], 2900),
    police: J(["순경", "경장", "경사", "경위", "경감"], 3000),
    firefighter: J(["소방사", "소방교", "소방장", "소방위"], 3000),
    soldier: J(["하사", "중사", "상사", "원사"], 3000),
    public: J(["공기업 사원", "주임", "대리", "차장", "부장"], 3500),
    // 문화·예술·미디어
    writer: J(["작가", "인기 작가"], 1500),
    reporter: J(["기자", "차장 기자", "편집국장"], 3400),
    pd: J(["조연출", "PD", "책임 PD"], 3500),
    announcer: J(["아나운서", "간판 아나운서"], 4000),
    designer: J(["디자이너", "시니어 디자이너", "아트 디렉터", "디자인 총괄"], 3000),
    musician: J(["음악가", "인기 음악가"], 1800),
    actor: J(["단역 배우", "조연 배우", "주연 배우"], 1500),
    creator: J(["유튜버", "인기 유튜버", "크리에이터 회사 대표"], 1200),
    curator: J(["큐레이터", "수석 큐레이터", "미술관장"], 3000),
    webtoon: J(["웹툰 작가 지망생", "웹툰 작가", "인기 웹툰 작가"], 1500),
    // 서비스·관광·스포츠
    chef: J(["주방 보조", "요리사", "수석 셰프", "식당 대표"], 2600),
    patissier: J(["파티시에", "제과점 대표"], 2500),
    barista: J(["바리스타", "카페 대표"], 2300),
    hotelier: J(["호텔리어", "객실 지배인", "총지배인"], 2900),
    attendant: J(["항공 승무원", "사무장", "수석 사무장"], 3500),
    travel: J(["여행상품 기획자", "기획 팀장"], 3000),
    athlete: J(["스포츠 선수", "국가대표 선수", "감독"], 3000),
    coach: J(["트레이너", "수석 트레이너", "체육관 대표"], 2800),
    // 운동선수는 종목별로 나눕니다(athlete는 예전 저장을 위해 남겨 둡니다).
    soccer: J(["신인 선수", "주전 선수", "국가대표 선수", "감독"], 3200),
    baseball: J(["신인 선수", "주전 선수", "올스타 선수", "감독"], 3600),
    basketball: J(["신인 선수", "주전 선수", "국가대표 선수", "감독"], 3200),
    volleyball: J(["신인 선수", "주전 선수", "국가대표 선수", "감독"], 2800),
    golf: J(["투어 프로", "프로 골퍼", "메이저 대회 우승자", "골프 아카데미 대표"], 3000),
    swimmer: J(["실업팀 수영 선수", "국가대표 수영 선수", "올림픽 메달리스트", "수영 감독"], 2200),
    trackfield: J(["실업팀 육상 선수", "국가대표 육상 선수", "육상 감독"], 2200),
    fighter: J(["격투기 선수", "프로 파이터", "챔피언", "체육관 관장"], 2400),
    progamer: J(["프로게이머 연습생", "프로게이머", "프로팀 감독"], 2000),
    // 생산·교통·농림어업
    architect: J(["건축가", "건축 사무소 대표"], 3600),
    mechanic: J(["정비사", "정비 반장", "정비소 대표"], 3000),
    pilot: J(["부기장", "기장", "수석 기장"], 7000),
    train: J(["기관사", "수석 기관사"], 4000),
    captain: J(["항해사", "선장"], 5000),
    logistics: J(["물류 기사", "물류 센터장"], 3200),
    smartfarm: J(["스마트팜 농부", "스마트팜 대표"], 2800),
    farmer: J(["녹차 농부", "녹차 농장 주인"], 2200),
    fisher: J(["섬진강 어부", "재첩 가게 사장"], 2200),
    craft: J(["기술자", "선임 기술자", "기술 반장", "공장장"], 3100),
    // 정치·국가 기관
    officer: J(["소위", "중위", "대위", "소령", "중령", "대령", "준장", "소장", "중장", "대장", "국방부 장관"], 3300),
    senior: J(["5급 사무관", "서기관", "부이사관", "국장", "차관", "장관"], 3600),
    spy: J(["국정원 요원", "선임 요원", "팀장", "국장"], 4000),
    staffer: J(["대통령실 행정관", "선임 행정관", "비서관", "수석 비서관", "비서실장"], 4500),
    politician: J(["정당 당원", "군의원", "도의원", "국회의원", "당 대표", "대통령"], 1800),
    // 더 늘어난 직업 (분야 순서)
    quant: J(["퀀트","시니어 퀀트","퀀트 팀장"], 6000),
    analyst: J(["애널리스트","선임 애널리스트","리서치 센터장"], 4800),
    adjuster: J(["손해사정사","선임 손해사정사","손해사정 법인 대표"], 3800),
    customs: J(["관세사","관세 법인 대표"], 4400),
    labor: J(["노무사","노무 법인 대표"], 4300),
    appraiser: J(["감정평가사","감정평가 법인 대표"], 5000),
    vc: J(["심사역","수석 심사역","투자 파트너"], 5000),
    cfp: J(["재무설계사","수석 재무설계사"], 3300),
    purchase: J(["구매 담당","구매 팀장","구매 본부장"], 3600),
    strategy: J(["기획 담당","전략 팀장","전략 이사"], 4000),
    md: J(["MD","선임 MD","상품 본부장"], 3600),
    hr: J(["사원","대리","총무 팀장"], 3100),
    secretary: J(["비서","수석 비서","비서실장"], 3000),
    cloud: J(["클라우드 엔지니어","클라우드 아키텍트","인프라 총괄"], 4500),
    devops: J(["DevOps 엔지니어","시니어 DevOps","플랫폼 팀장"], 4000),
    embedded: J(["임베디드 개발자","선임 연구원","책임 연구원"], 3800),
    blockchain: J(["블록체인 개발자","시니어 개발자","프로토콜 리드"], 4200),
    autonomous: J(["자율주행 엔지니어","선임 엔지니어","자율주행 팀장"], 4800),
    aerospace: J(["연구원","선임 연구원","책임 연구원","발사체 총괄"], 4300),
    chip: J(["설계 엔지니어","선임 엔지니어","수석 엔지니어"], 5000),
    physchem: J(["연구원","선임 연구원","책임 연구원"], 3900),
    urban: J(["도시계획가","선임 계획가","도시계획 본부장"], 3700),
    materials: J(["연구원","선임 연구원","책임 연구원"], 4100),
    bioinfo: J(["연구원","선임 연구원","책임 연구원"], 4000),
    bio: J(["연구원","선임 연구원","책임 연구원"], 3700),
    radiology: J(["방사선사","선임 방사선사","방사선실장"], 3500),
    dentalTech: J(["치과기공사","기공소 실장","기공소 원장"], 3000),
    hygienist: J(["치과위생사","실장"], 3000),
    dietitian: J(["영양사","영양 팀장"], 3000),
    speech: J(["언어재활사","센터장"], 3100),
    youth: J(["청소년지도사","수련관 팀장","수련관장"], 2800),
    caregiver: J(["요양보호사","센터장"], 2500),
    familyCare: J(["건강가정사","센터장"], 2800),
    nurseAide: J(["간호조무사","수간호조무사"], 2600),
    healthEdu: J(["보건교육사","보건 팀장"], 3000),
    bioEng: J(["의공학사","선임 의공학사","의공학 팀장"], 3700),
    emt: J(["응급구조사","구급 팀장"], 3200),
    special: J(["특수교사","부장 교사","교감","교장"], 3200),
    schoolLib: J(["사서교사","부장 교사"], 3200),
    jobCounsel: J(["직업상담사","센터 팀장"], 2900),
    eduPlan: J(["교육기획가","교육 팀장","교육 본부장"], 3500),
    scrivener: J(["법무사","법무사 사무소 대표"], 4000),
    court: J(["법원 서기","주무관","사무관","법원 사무국장"], 3000),
    corrections: J(["교도관","교위","교감","교도소장"], 3000),
    investigator: J(["수사관","수사 계장","수사 과장"], 3300),
    coastGuard: J(["순경","경장","경위","해양경찰서장"], 3100),
    guard: J(["경호원","경호 팀장","경호 실장"], 3000),
    safety: J(["안전지도사","안전 컨설팅 대표"], 3800),
    disaster: J(["방재 연구원","선임 연구원","방재 팀장"], 3600),
    aide: J(["비서관","보좌관","수석 보좌관"], 3800),
    intl: J(["프로그램 담당관","선임 담당관","국장"], 5000),
    diplomat: J(["외무 사무관","서기관","참사관","대사"], 4000),
    uxd: J(["UI/UX 디자이너","시니어 디자이너","디자인 리드"], 3400),
    product: J(["제품 디자이너","선임 디자이너","디자인 실장"], 3300),
    motion: J(["모션 디자이너","시니어 모션 디자이너","아트 디렉터"], 3000),
    composer: J(["작곡가 지망생","작곡가","히트곡 프로듀서"], 1800),
    voice: J(["신인 성우","성우","간판 성우"], 2200),
    sound: J(["음향 스태프","음향감독","수석 음향감독"], 2800),
    camera: J(["촬영 스태프","촬영감독","영화 촬영감독"], 2600),
    editor: J(["편집자","선임 편집자","편집장"], 2900),
    copy: J(["카피라이터","시니어 카피라이터","크리에이티브 디렉터"], 3100),
    photo: J(["사진작가 지망생","사진작가","이름난 사진작가"], 2000),
    dancer: J(["연습생","무용수","수석 무용수"], 1800),
    referee: J(["심판","1급 심판","국제 심판"], 2600),
    esports: J(["코치","감독","해설가"], 2800),
    painter: J(["무명 화가","화가","이름난 화가"], 1500),
    sommelier: J(["소믈리에","헤드 소믈리에"], 3000),
    qgrader: J(["큐그레이더","수석 큐그레이더","커피 수입사 대표"], 3000),
    guide: J(["가이드","인솔 팀장","여행사 대표"], 2500),
    logistician: J(["물류관리사","물류 센터장"], 3300),
    trade: J(["무역 사무원","무역 대리","무역 팀장"], 3200),
    perf: J(["퍼포먼스 마케터","그로스 팀장"], 3500),
    brand: J(["브랜드 매니저","브랜드 팀장","브랜드 이사"], 3700),
    ae: J(["AE","선임 AE","광고 본부장"], 3600),
    wedding: J(["웨딩플래너","수석 플래너","웨딩 업체 대표"], 2700),
    makeup: J(["메이크업 아티스트","수석 아티스트","숍 원장"], 2400),
    nail: J(["네일아티스트","숍 원장"], 2200),
    florist: J(["플로리스트","꽃집 사장"], 2300),
    hair: J(["미용사","디자이너","미용실 원장"], 2400),
    sales: J(["영업 사원","영업 대리","영업 팀장","영업 이사"], 3300),
    welder: J(["용접공","용접 반장","용접 명장"], 3500),
    electrician: J(["전기 기사","전기 반장","전기 공사 대표"], 3600),
    tiler: J(["보조","기술자","인테리어 사장"], 3200),
    heavy: J(["굴착기 기사","중장비 반장","중장비 업체 대표"], 3800),
    machinist: J(["기능공","기능장","금형 명장"], 3300),
    qc: J(["품질관리원","품질 팀장"], 3200),
    forest: J(["산림 기술자","선임 기술자","산림 사업소장"], 3200),
    landscape: J(["조경원","조경 반장","조경 업체 대표"], 2800),
    gardener: J(["원예사","농원 대표"], 2500),
    aqua: J(["양식 기술자","양식장 장","양식 업체 대표"], 3000),
    warehouse: J(["작업자","조장","센터 관리자"], 2600),
    building: J(["관리원","관리 소장"], 2500),
    carpenter: J(["목수 보조","목수","대목장"], 3200),
    plumber: J(["배관공","배관 반장","설비 업체 대표"], 3300),
    cleaner: J(["환경 미화원","반장"], 3300),
    courier: J(["택배 기사","택배 대리점장"], 3400),
  };
  Object.keys(JOBS).forEach((k) => { JOBS[k].job = k; });
  const COUNTRIES = ["미국", "캐나다", "영국", "일본", "호주", "독일", "프랑스", "뉴질랜드"];
  const TEMP = ["유학 비자", "취업 비자", "워킹홀리데이", "배우자 비자"];
  const abroadNow = (s) => L(s).home === "해외";
  const yrsAbroad = (s) => s.age - (L(s).abroadSince || s.age);
  const teamAthlete = (s) => Boolean((s.life || {}).sport);
  const SP = (s) => (s.life || {}).sport || {};
  const TRANSFER = [
    c("한 단계 높은 리그 구단의 제안을 받아들인다", { happiness: 4, bond: -2 }, "새 유니폼을 입고 낯선 라커룸에 들어섰다.", { sportMove: "up", need: { health: 72 }, when: (s) => s.age <= 34 && SP(s).tier > 0 }),
    c("같은 리그의 다른 구단으로 이적한다", { happiness: 1, bond: -3 }, "이적료는 내가 아니라 구단 사이에서 오갔다.", { sportMove: "side" }),
    c("해외 리그에 도전한다", { happiness: 5, bond: -5, health: -1 }, "공항에서 가족과 인사하고 비행기에 올랐다.", { sportMove: "abroad", need: { health: 78 }, when: (s) => !SP(s).abroad && SP(s).tier <= 1 && s.age <= 34 }),
    c("국내 리그로 돌아온다", { happiness: 3, bond: 4 }, "익숙한 응원가가 다시 들렸다.", { sportMove: "home", when: (s) => Boolean(SP(s).abroad) }),
    c("하위 리그로 내려가 출전 기회를 찾는다", { happiness: -1, health: 2 }, "벤치보다 하위 리그의 주전이 낫다고 생각했다.", { sportMove: "down", when: (s) => SP(s).tier < (SP(s).abroad || SP(s).kind !== "soccer" ? 2 : 3) }),
  ];
  const DATE_FAILS = ["할 말이 입 안에서 맴돌다 끝났다. 연락은 이어지지 않았다.", "어색한 침묵 끝에 '다음에 봐요'가 마지막 인사가 됐다.", "사람 앞에만 서면 말이 줄어드는 나를 또 확인했다."];
  const PROPOSE_FAILS = ["마음을 꺼내지 못했다. 반지는 서랍에 들어갔다.", "'조금 더 생각해 보자'는 말이 돌아왔다."];
  const hasHonor = (s, n) => ((L(s).honors) || []).some((h) => h.n === n);
  const top = (s) => teamAthlete(s) ? SP(s).tier === 0 : true;
  const top1 = (s) => (teamAthlete(s) ? SP(s).tier <= 1 : true);
  const overseas = (s) => (teamAthlete(s) ? SP(s).abroad && SP(s).tier === 0 : true);
  // [버튼, 수상 이름, 필요한 건강, 결과 문장, 옵션]  옵션: big(최고 영예) once(한 번만) when(조건)
  const AWARDS = {
    soccer: [
      ["득점왕에 도전한다", "득점왕", 74, "시즌 마지막 경기에서 골이 터졌다. 득점 1위.", { when: top1 }],
      ["도움왕에 도전한다", "도움왕", 72, "내 패스 뒤에서 골이 열여섯 번 나왔다.", { when: top1 }],
      ["골든글러브(선방왕)에 도전한다", "골든글러브(선방왕)", 74, "마지막 승부차기를 막아 낸 손이 시상대에 올랐다.", { when: top1 }],
      ["{리그} 우승에 도전한다", "{리그} 우승", 76, "우승 트로피에 샴페인이 쏟아졌다.", { when: top1, big: true }],
      ["챔피언스리그 우승에 도전한다", "챔피언스리그 우승", 84, "빅이어를 번쩍 들어 올렸다.", { when: overseas, big: true, once: true }],
      ["발롱도르에 도전한다", "발롱도르 위너", 88, "시상식 무대에서 내 이름이 호명됐다.", { when: (s) => overseas(s) && s.age >= 23, big: true, once: true }],
      ["월드컵 우승에 도전한다", "월드컵 우승", 90, "국가대표 유니폼 위로 금빛 종이가 쏟아졌다.", { when: top1, big: true, once: true }],
    ],
    baseball: [
      ["홈런왕에 도전한다", "홈런왕", 74, "담장을 넘긴 타구가 마흔 개를 넘었다.", { when: top1 }],
      ["다승왕에 도전한다", "다승왕", 74, "스무 번째 승리투수가 됐다.", { when: top1 }],
      ["세이브왕에 도전한다", "세이브왕", 72, "9회 마운드는 늘 내 차지였다.", { when: top1 }],
      ["골든글러브에 도전한다", "골든글러브", 74, "수비 하나로 한 시즌을 지켜 낸 상이었다.", { when: top1 }],
      ["정규시즌 MVP에 도전한다", "정규시즌 MVP", 82, "기자단 투표에서 압도적 1위였다.", { when: top, big: true }],
      ["한국시리즈 우승에 도전한다", "한국시리즈 우승", 80, "마지막 아웃카운트에 모두가 마운드로 달려 나왔다.", { when: top, big: true }],
      ["월드시리즈 우승에 도전한다", "월드시리즈 우승", 88, "대형 반지가 손가락에 맞지 않을 만큼 컸다.", { when: overseas, big: true, once: true }],
      ["사이영상에 도전한다", "사이영상", 90, "리그 최고 투수라는 한 줄이 이름 앞에 붙었다.", { when: overseas, big: true, once: true }],
    ],
    basketball: [
      ["득점왕에 도전한다", "득점왕", 74, "경기당 30점. 상대 수비는 이름만 들어도 긴장했다.", { when: top1 }],
      ["리바운드왕에 도전한다", "리바운드왕", 72, "공은 늘 내 손 안으로 떨어졌다.", { when: top1 }],
      ["어시스트왕에 도전한다", "어시스트왕", 72, "패스 하나하나가 득점이 되었다.", { when: top1 }],
      ["챔피언결정전 우승에 도전한다", "챔피언결정전 우승", 78, "버저가 울리자 코트 위로 팬들이 쏟아졌다.", { when: top, big: true }],
      ["시즌 MVP에 도전한다", "시즌 MVP", 84, "트로피보다 가족 얼굴이 먼저 떠올랐다.", { when: top, big: true }],
      ["NBA 우승에 도전한다", "NBA 우승", 90, "우승 퍼레이드 버스 위에서 도시가 들썩였다.", { when: overseas, big: true, once: true }],
      ["올림픽 메달에 도전한다", "올림픽 메달", 88, "태극기가 올라가는 걸 코트에서 올려다봤다.", { when: top1, big: true, once: true }],
    ],
    volleyball: [
      ["득점왕에 도전한다", "득점왕", 74, "마지막 세트까지 공은 내 손끝으로 모였다.", { when: top1 }],
      ["블로킹왕에 도전한다", "블로킹왕", 72, "네트 위에서 손바닥으로 담을 쌓았다.", { when: top1 }],
      ["서브왕에 도전한다", "서브왕", 72, "서브 에이스 한 방으로 분위기가 넘어왔다.", { when: top1 }],
      ["챔피언결정전 우승에 도전한다", "챔피언결정전 우승", 78, "5세트 접전 끝에 코트 위에서 얼싸안았다.", { when: top, big: true }],
      ["시즌 MVP에 도전한다", "시즌 MVP", 84, "MVP 이름이 호명되자 팀 동료들이 먼저 일어났다.", { when: top, big: true }],
      ["올림픽 메달에 도전한다", "올림픽 메달", 88, "시상대에서 메달이 목에 걸렸다.", { when: top1, big: true, once: true }],
    ],
    golf: [
      ["투어 첫 우승에 도전한다", "투어 첫 우승", 72, "마지막 퍼트가 들어가자 캐디가 달려와 안았다.", { once: true }],
      ["상금왕에 도전한다", "상금왕", 78, "한 시즌 상금이 통장에 처음 보는 자릿수로 찍혔다.", {}],
      ["메이저 대회 우승에 도전한다", "메이저 우승", 86, "챔피언 재킷이 어깨에 걸렸다.", { big: true }],
      ["올해의 선수에 도전한다", "올해의 선수", 84, "한 해 내내 리더보드 맨 위에 이름이 있었다.", { big: true }],
      ["커리어 그랜드슬램에 도전한다", "커리어 그랜드슬램", 92, "네 개의 메이저 트로피가 한 사람의 이름 아래 모였다.", { big: true, once: true, when: (s) => ((L(s).honors) || []).filter((h) => h.n === "메이저 우승").length >= 2 }],
    ],
    swimmer: [
      ["전국체전 금메달에 도전한다", "전국체전 금메달", 74, "터치패드를 먼저 찍고 전광판을 올려다봤다.", {}],
      ["아시안게임 금메달에 도전한다", "아시안게임 금메달", 82, "애국가가 수영장에 울려 퍼졌다.", { big: true }],
      ["세계선수권 메달에 도전한다", "세계선수권 메달", 86, "세계 무대 시상대 가장자리에 섰다.", { big: true }],
      ["올림픽 금메달에 도전한다", "올림픽 금메달", 92, "물 밖으로 나오자 사방에서 이름이 들렸다.", { big: true, once: true }],
      ["세계 신기록에 도전한다", "세계 신기록", 94, "기록판에 0.01초가 새로 새겨졌다.", { big: true, once: true }],
    ],
    trackfield: [
      ["전국체전 금메달에 도전한다", "전국체전 금메달", 74, "결승선을 가슴으로 끊었다.", {}],
      ["아시안게임 금메달에 도전한다", "아시안게임 금메달", 82, "출발 총성 뒤 트랙은 나만 달리는 것 같았다.", { big: true }],
      ["세계선수권 메달에 도전한다", "세계선수권 메달", 86, "월드 트랙 위에서 태극기를 펼쳤다.", { big: true }],
      ["올림픽 금메달에 도전한다", "올림픽 금메달", 92, "10초 안에 이십 년이 지나갔다.", { big: true, once: true }],
      ["한국 신기록에 도전한다", "한국 신기록", 80, "기록 위에 내 이름이 처음 적혔다.", { big: true, once: true }],
    ],
    fighter: [
      ["지역 대회 우승에 도전한다", "지역 대회 우승", 72, "심판이 내 손을 들어 올렸다.", {}],
      ["챔피언 벨트에 도전한다", "챔피언 벨트", 80, "허리에 감긴 벨트의 무게가 낯설고 좋았다.", { big: true, once: true }],
      ["타이틀 방어에 도전한다", "타이틀 방어", 82, "도전자의 주먹을 받아 내고 벨트를 지켰다.", { when: (s) => hasHonor(s, "챔피언 벨트") }],
      ["통합 챔피언에 도전한다", "통합 챔피언", 90, "두 개의 벨트가 한 어깨에 걸렸다.", { big: true, once: true, when: (s) => hasHonor(s, "챔피언 벨트") }],
      ["올해의 파이터에 도전한다", "올해의 파이터", 84, "한 해 가장 화끈했던 경기로 뽑혔다.", { big: true }],
    ],
  };
  const awardEvents = () => Object.keys(AWARDS).map((k) => r(`aw_${k}`, 19, 44, "시즌이 끝나간다. 시상식 시즌에 어떤 타이틀에 도전할까?",
    AWARDS[k].map(([text, name, health, result, o]) => c(text, { happiness: o.big ? 8 : 4, health: -2 }, result, {
      honor: name, big: Boolean(o.big), admit: true, need: { health }, sets: o.big ? ["known"] : [],
      fails: ["아쉽게 2위였다. 내년을 기약했다.", "경쟁자가 한 끗 앞섰다. 박수는 쳐 줬다.", "후보에는 올랐지만 이름이 불리지 않았다."], failFx: { happiness: -3 },
      when: (s) => (!o.once || !hasHonor(s, name)) && (!o.when || o.when(s)),
    })).concat([c("이번 시즌은 무난히 보낸다", { health: 2 }, "상보다 건강한 몸이 먼저라고 생각했다.")]),
    { weight: 5, repeat: 2, when: (s) => L(s).job === k }));
  const hire = (key, extra) => ({ ...JOBS[key], student: false, retired: false, ...extra });

  const events = [
    // ── 실제 추억 ─────────────────────────────────────────
    e("birth", 0, "경상남도 하동에서 내가 태어났다. 아빠, 엄마, 누나가 있다.", [
      c("가족의 품에서 자란다", { bond: 3 }, "아주 어릴 때의 일은 잘 기억나지 않는다.", { real: true, jumpTo: 3 }),
    ], mine),
    e("sister", 3, "여동생이 태어났다. 이제 우리 가족은 다섯이다.", [
      c("기억이 시작되는 곳으로", { bond: 4 }, "어느새 다섯 살이 되었다.", { real: true, jumpTo: 5 }),
    ], mine),
    e("tall", 5, "유치원생. 나는 남들보다 키가 컸다.", [
      c("친구들과 딱지를 친다", { bond: 5, happiness: 4 }, "딱지 넘어가는 소리에 다들 소리를 질렀다.", { real: true, sets: ["mixer"] }),
      c("혼자 조용히 논다", { knowledge: 3, bond: -3 }, "조용한 오후가 지나갔다.", { sets: ["loner"] }),
      c("큰 키로 친구들을 지켜 준다", { bond: 4, health: 2 }, "작은 친구들이 내 뒤를 졸졸 따라왔다."),
    ], mine),
    e("bike", 7, "세발자전거를 탈 시간이다.", [
      c("신나게 달린다", { health: 4, happiness: 4 }, "세발자전거를 참 많이도 탔다.", { real: true }),
      c("집에서 쉰다", { health: -2 }, "창밖에서 친구들 목소리가 들렸다."),
      c("누나 뒤를 따라 동네를 돈다", { bond: 4, health: 2 }, "누나는 일부러 천천히 달려 주었다."),
    ], mine),
    e("smallschool", 8, "작은 초등학교. 한 학년에 반이 하나뿐이다.", [
      c("반 친구들과 지낸다", { bond: 5 }, "모두가 서로를 아는 교실이었다.", { real: true }),
      c("혼자 지내는 데 익숙해진다", { knowledge: 3, bond: -4 }, "교실이 조금 멀게 느껴졌다.", { sets: ["loner"] }),
      c("선생님 심부름을 도맡는다", { knowledge: 2, bond: 3 }, "선생님이 내 이름을 제일 먼저 외웠다."),
    ], mine),
    e("bigschool", 9, "읍내 초등학교에 왔다. 반이 다섯 개나 있어서 놀랐다.", [
      c("유치원 때 알던 애들에게 다가간다", { bond: 7, happiness: 3 }, "생각보다 빨리 친해졌다.", { real: true }),
      c("먼저 말 걸기를 기다린다", { bond: -3 }, "친해지는 데 시간이 오래 걸렸다."),
      c("새 친구들에게 먼저 말을 건다", { bond: 6, happiness: 2 }, "낯선 이름들이 금방 익숙해졌다."),
    ], mine),
    e("twowheel", 10, "두발자전거 앞에 섰다.", [
      c("넘어져도 다시 탄다", { health: 4, happiness: 5 }, "두발자전거 타는 법을 깨달았다.", { real: true }),
      c("세발자전거가 편하다며 미룬다", { happiness: -3 }, "친구들이 먼저 달려 나갔다."),
      c("아빠에게 뒤를 잡아 달라고 한다", { bond: 5, happiness: 3 }, "아빠는 몰래 손을 놓았고, 나는 혼자 달리고 있었다."),
    ], mine),
    e("bestfriend", 11, "초등학교 4학년 무렵, 킁킁이와 가까워지기 시작했다.", [
      c("같이 어울린다", { bond: 10, happiness: 6 }, "처음으로 제일 친한 친구가 생겼다.", { real: true, sets: ["mixer"] }),
      c("거리를 둔다", { bond: -6 }, "그 애와는 인사만 하는 사이로 남았다.", { sets: ["loner"] }),
      c("우리 집에 놀러 오라고 한다", { bond: 9, happiness: 4 }, "엄마가 차려 준 간식을 같이 먹었다."),
    ], mine),
    e("entry", 12, "게임과 기계를 만지는 게 좋다. 장래희망은 운동선수, 프로게이머, 기계 쪽 일.", [
      c("박스로 총과 칼을 만들고, 엔트리로 게임도 만든다", { knowledge: 8, happiness: 5 }, "내가 만든 게임이 움직였다.", { real: true, sets: ["coder"] }),
      c("운동에 모든 시간을 쓴다", { health: 7, knowledge: -2 }, "운동장이 제일 편한 곳이 되었다.", { sets: ["athlete"] }),
      c("프로게이머를 꿈꾸며 게임만 한다", { happiness: 6, health: -3 }, "랭킹이 조금씩 올라갔다.", { sets: ["gamer"] }),
      c("고장 난 기계를 뜯어 본다", { knowledge: 6 }, "다시 조립하니 나사 하나가 남았다.", { sets: ["fixer"] }),
    ], mine),
    e("friends", 14, "중학교. 킁킁이, 왕코, 토끼, 초콜릿이 곁에 있다. 다른 친구들과도 친하게 지낸다.", [
      c("친구들과 몰려다닌다", { bond: 9, happiness: 7 }, "지금도 가장 그리운 날들이다.", { real: true, sets: ["mixer"] }),
      c("공부에만 집중한다", { knowledge: 8, bond: -7 }, "성적표는 남았고 추억은 줄었다.", { sets: ["loner"] }),
      c("친구들과 같이 공부한다", { knowledge: 5, bond: 5 }, "도서관 구석이 우리 자리가 되었다."),
    ], mine),
    e("self", 15, "좋아하는 애가 있다. 그런데 살이 좀 있고, 운동도 공부도 특별하지 않은 내가 조금 싫다.", [
      c("마음에만 담아 둔다", { happiness: -4 }, "컴퓨터 앞에서 프로그래머라는 꿈을 생각했다.", { real: true }),
      c("용기 내어 먼저 말을 건다", { happiness: 5, bond: 4 }, "결과는 몰라도, 그날의 나는 조금 마음에 들었다."),
      c("운동을 시작해 나를 바꾼다", { health: 8, happiness: 2 }, "줄넘기 횟수가 매일 늘었다.", { yearly: { health: 0.2 } }),
    ], mine),
    e("dad", 16, "아빠에게 심한 행동을 하고 말았다.", [
      c("미안함을 마음에 품고 지낸다", { happiness: -5, bond: -3 }, "아빠한테 너무 미안하다.", { real: true }),
      c("그날 바로 사과한다", { bond: 8, happiness: 3 }, "어렵게 꺼낸 말을 아빠가 끝까지 들어 주었다."),
      c("편지로 마음을 전한다", { bond: 6 }, "아빠는 편지를 지갑에 넣고 다녔다."),
    ], mine),
    e("february", 16, "중학교를 마치기 전 겨울. 여러 무리가 한데 모여 하루를 놀았다.", [
      c("평소처럼 놀고 헤어진다", { bond: 3 }, "조금 더 놀걸. 조금 더 얘기할걸.", { real: true }),
      c("조금 더 놀고, 조금 더 얘기한다", { happiness: 8, bond: 6 }, "해가 지도록 이야기했다. 그 하루가 오래 남았다.", { sets: ["talked"] }),
      c("처음 보는 얼굴에게 먼저 말을 건다", { happiness: 6, bond: 3 }, "새 번호 하나가 저장되었다.", { sets: ["talked", "number"] }),
    ], mine),
    e("highschool", 17, "고등학교를 정해야 한다. 어디로 갈까?", [
      c("부산의 소프트웨어 고등학교에 진학한다", { knowledge: 7, bond: 2 }, "새로운 친구들을 만나서 좋았다.", { real: true, sets: ["sw"], life: { hs: "소프트웨어 고등학교" } }),
      c("하동의 인문계 고등학교에 진학한다", { knowledge: 5, bond: 4 }, "익숙한 얼굴들과 교실에 앉았다.", { sets: ["academic"], life: { hs: "인문계 고등학교" } }),
      c("다른 일반고를 알아본다 (종합고·중점학교·자공고)", {}, "", { sets: ["pickGeneral"] }),
      c("특목고에 도전한다 (과학고·외고·국제고·예고·체고·마이스터고)", {}, "", { sets: ["pickSpecial"] }),
      c("자사고·영재학교에 도전한다", {}, "", { sets: ["pickElite"] }),
      c("특성화고에 진학한다 (공업·상업·농생명·수산해양·대안)", {}, "", { sets: ["pickVoc"] }),
      c("다른 길을 간다 (대안학교·방통고·학력인정 시설)", {}, "", { sets: ["pickAlt"] }),
    ], mine),
    // 고교 유형별 두 번째 목록. 선발하는 학교는 떨어질 수 있고, 떨어지면 하동의 인문계 고등학교로 배정됩니다.
    e("hs_general", 17, "일반고에도 여러 학교가 있다.", [
      g("종합고등학교", "읍내 종합고에 들어갔다. 옆 반은 자동차과였다.", { knowledge: 4, bond: 4 }, ["academic"]),
      a("과학중점 일반고", "합격. 실험 수업이 일주일에 세 번 있었다.", { knowledge: 6 }, ["academic", "science"], 26),
      a("예술중점 일반고", "합격. 미술실 불이 늦게까지 켜져 있었다.", { happiness: 6, knowledge: 3 }, ["academic", "arts"], 14, { happiness: 50 }),
      a("체육중점 일반고", "합격. 아침마다 운동장 열 바퀴로 하루를 시작했다.", { health: 7, knowledge: 2 }, ["academic", "athlete"], 10, { health: 60 }),
      a("외국어중점 일반고", "합격. 영어 말하기 대회 포스터가 복도에 붙었다.", { knowledge: 5, bond: 2 }, ["academic"], 24),
      a("AI·정보중점 일반고", "합격. 코딩 수업이 정규 시간표에 들어 있었다.", { knowledge: 6 }, ["academic", "coder"], 25),
      a("자율형 공립고등학교", "합격. 지역 대학과 함께하는 수업이 열렸다.", { knowledge: 5, bond: 3 }, ["academic"], 20),
      back,
    ], pick("pickGeneral")),
    e("hs_special", 17, "특목고는 시험과 면접이 있다. 어디에 도전할까?", [
      a("과학고등학교", "합격. 진주의 기숙사로 짐을 옮겼다.", { knowledge: 9, health: -2 }, ["academic", "dorm", "science", "studious"], 38),
      a("외국어고등학교", "합격. 전공어 수업이 하루 네 시간이었다.", { knowledge: 8, bond: 2 }, ["academic", "dorm", "studious"], 34),
      a("국제고등학교", "합격. 토론 수업은 전부 영어였다.", { knowledge: 8, bond: 3 }, ["academic", "dorm", "studious"], 35),
      a("예술고등학교", "합격. 실기실에서 밤을 새우는 게 일상이 됐다.", { happiness: 8, knowledge: 3 }, ["academic", "dorm", "arts"], 26, { happiness: 60 }),
      a("체육고등학교", "합격. 새벽 훈련으로 손바닥이 단단해졌다.", { health: 9, knowledge: 1 }, ["academic", "dorm", "athlete"], 20, { health: 75 }),
      a("마이스터고 (반도체·항공·기계)", "합격. 작업복을 입고 기숙사에 들어갔다.", { knowledge: 6, health: 2 }, ["other", "dorm", "license"], 30),
      back,
    ], pick("pickSpecial")),
    e("hs_elite", 17, "자사고와 영재학교. 문이 좁다.", [
      a("전국단위 자율형 사립고", "합격. 전국에서 모인 친구들 사이에서 처음으로 작아졌다.", { knowledge: 9, happiness: -2 }, ["academic", "dorm", "studious"], 37),
      a("광역단위 자율형 사립고", "합격. 창원으로 통학 버스를 탔다.", { knowledge: 7 }, ["academic", "dorm", "studious"], 31),
      a("과학영재학교", "합격. 고등학생인데 연구실이 생겼다.", { knowledge: 11, health: -3 }, ["academic", "dorm", "science", "studious"], 42),
      a("과학예술영재학교", "합격. 실험과 작품을 함께 만들었다.", { knowledge: 10, happiness: 3 }, ["academic", "dorm", "science", "arts", "studious"], 41),
      back,
    ], pick("pickElite")),
    e("hs_voc", 17, "특성화고. 어떤 기술을 배울까?", [
      a("공업고등학교", "합격. 선반 앞에서 처음으로 쇠를 깎았다.", { knowledge: 4, health: 2 }, ["other", "fixer"], 14),
      a("상업고등학교", "합격. 주산 대신 회계 프로그램을 배웠다.", { knowledge: 5 }, ["other"], 16),
      a("농업생명산업고등학교", "합격. 학교 온실에서 녹차 묘목을 길렀다.", { health: 4, happiness: 3 }, ["other"], 8, { health: 40 }),
      a("수산·해양고등학교", "합격. 실습선을 타고 남해로 나갔다.", { health: 5, knowledge: 2 }, ["other", "dorm"], 8, { health: 50 }),
      a("조리·미용·가사 계열 고등학교", "합격. 첫 실기 시험에서 손이 떨렸다.", { happiness: 4, knowledge: 3 }, ["other"], 12, { happiness: 40 }),
      g("대안교육 특성화고등학교", "시험 대신 농사와 여행으로 한 학기를 보냈다.", { happiness: 7, bond: 3 }, ["other", "dorm"]),
      back,
    ], pick("pickVoc")),
    e("hs_alt", 17, "꼭 보통의 고등학교가 아니어도 된다.", [
      g("인가 대안학교", "선생님을 이름으로 부르는 학교였다.", { happiness: 7, bond: 4, knowledge: 2 }, ["other"]),
      g("방송통신고등학교", "낮에는 일하고 밤에는 온라인 수업을 들었다.", { knowledge: 4, money: 300 }, ["academic"]),
      g("학력인정 평생교육시설", "나이가 제각각인 친구들과 같은 교실에 앉았다.", { bond: 5, knowledge: 3 }, ["other"]),
      back,
    ], pick("pickAlt")),
    e("contest", 17, "하고 싶은 게 생겼다. 간단한 프로젝트, 그리고 해커톤과 경진대회.", [
      c("나가 본다", { knowledge: 8, happiness: 6 }, "본선에 진출해 창의상을 받았다.", { real: true, sets: ["award"] }),
      c("아직 실력이 부족하다며 미룬다", { happiness: -4 }, "접수 마감일이 그냥 지나갔다."),
      c("친구들과 팀을 꾸려 나간다", { knowledge: 6, bond: 6 }, "상은 못 받았지만 팀은 남았다."),
    ], sw),
    e("endure", 17, "시험 성적은 하위권. 솔직히 자퇴하고 싶다.", [
      c("이 악물고 버틴다", { knowledge: 5, health: -3, happiness: -2 }, "힘들지만 아직 여기 서 있다.", { real: true }),
      c("자퇴하고 다른 길을 찾는다", { happiness: 3, bond: -3 }, "낯선 길이 시작되었다.", { sets: ["dropout"] }),
      c("잘하는 친구에게 도움을 청한다", { knowledge: 6, bond: 4 }, "모르는 걸 묻는 게 생각보다 쉬웠다."),
      c("성적은 두고 프로젝트에 집중한다", { knowledge: 4, happiness: 4 }, "점수 대신 깃허브 잔디가 쌓였다."),
    ], sw),
    e("study", 17, "고등학교의 밤. 야간 자율학습이 길다.", [
      c("끝까지 앉아 있는다", { knowledge: 9, health: -4 }, "책상 위에 문제집이 쌓였다."),
      c("몰래 노트에 게임을 설계한다", { happiness: 6, knowledge: 3 }, "만들고 싶은 마음은 여기서도 자랐다."),
      c("야자를 빼고 운동한다", { health: 6, knowledge: -2 }, "운동장 조명 아래를 뛰었다."),
    ], academic),
    e("craft", 17, "특성화 고등학교의 실습실. 첫 자격증 시험이 다가온다.", [
      c("실습실에 남아 연습한다", { knowledge: 7, happiness: 3 }, "첫 자격증을 손에 쥐었다.", { sets: ["license"] }),
      c("친구들과 놀러 나간다", { bond: 7, knowledge: -2 }, "시험은 다음에 보기로 했다."),
      c("선배에게 요령을 배운다", { knowledge: 5, bond: 4 }, "선배의 공구 쥐는 법을 따라 했다.", { sets: ["license"] }),
    ], other),
    e("memoir", 17, "중학교 친구들이 보고 싶다. 다니던 학교에도 가 보고 싶다.", [
      c("추억을 게임으로 만든다", { knowledge: 6, happiness: 6 }, "중학생 때를 그리워하는 마음이 이 게임이 되었다.", { real: true, sets: ["maker"] }),
      c("바쁜 일상에 묻어 둔다", { happiness: -4 }, "그리움은 가끔 불쑥 찾아왔다."),
      c("주말에 하동에 내려간다", { bond: 6, happiness: 5 }, "운동장 철봉은 그대로였다.", { when: away }),
      c("학교 끝나고 중학교에 들러 본다", { bond: 6, happiness: 5 }, "운동장 철봉은 그대로였다.", { when: inHadong }),
    ], mine),

    // ── 정해진 갈림길 ──────────────────────────────────────
    e("after", 19, "졸업이 다가온다. 이제 무엇을 할까?", [
      c("대학에 간다", {}, "", { when: meister, lock: () => MEISTER_LOCK }),
      c("대학에 간다", { knowledge: 3 }, "어느 과에 갈지 고민했다.", { when: (s) => !meister(s), need: { knowledge: 30 }, then: "major" }),
      c("체육 특기자로 대학에 간다", { health: 3, knowledge: 2 }, "실기 시험장에서 운동복 번호표를 달았다.", { when: (s) => s.flags.includes("athlete") && !meister(s), need: { health: 70 }, life: { student: true, major: "체육" } }),
      c("프로 구단 입단 테스트를 본다", { health: 3, happiness: 2 }, "테스트장 가장자리에서 스카우트가 수첩을 펼쳤다.", { when: (s) => s.flags.includes("athlete") && !meister(s), need: { health: 78 }, then: "f_athlete" }),
      c("바로 개발자로 취업한다", { happiness: 4, knowledge: 3 }, "첫 월급으로 가족에게 밥을 샀다.", { requires: ["sw"], need: { knowledge: 35 }, life: hire("dev") }),
      c("보안 회사에 들어간다", { knowledge: 4, happiness: 2 }, "화이트해커라는 명함을 받았다.", { requires: ["sw"], need: { knowledge: 50 }, life: hire("security") }),
      c("공기업에 입사한다", { happiness: 4 }, "부모님이 동네에 자랑을 하셨다.", { when: (s) => meister(s) || s.flags.includes("other"), need: { knowledge: 45 }, life: hire("public") }),
      c("게임 회사에 들어간다", { happiness: 5 }, "좋아하던 게임의 크레딧에 이름이 실렸다.", { requires: ["sw"], need: { knowledge: 40 }, life: hire("game") }),
      c("기술자로 취업한다", { happiness: 3 }, "작업복에 이름이 새겨졌다.", { requires: ["other"], life: hire("craft") }),
      c("만들던 것으로 창업한다", { knowledge: 5, happiness: 5, health: -4 }, "밤을 새워 첫 결과물을 내놓았다.", { need: { knowledge: 45 }, life: hire("founder") }),
      c("1년 쉬면서 하고 싶은 걸 찾는다", { happiness: 5, health: 3 }, "느리게 흐르는 한 해였다.", { sets: ["gap"] }),
    ]),
    e("military", 20, "입대할 나이가 되었다.", [
      c("육군으로 입대한다", { health: 4, bond: -3, knowledge: -2 }, "전역하는 날, 하늘이 유난히 넓었다.", { sets: ["served"], skip: 2 }),
      c("공군에 지원한다", { health: 3, knowledge: 2 }, "활주로 끝에서 해가 졌다.", { need: { knowledge: 40 }, sets: ["served"], skip: 2 }),
      c("산업기능요원으로 일하며 복무한다", { knowledge: 6, money: 3000 }, "회사에서 일하며 복무를 마쳤다.", { requires: ["sw"], need: { knowledge: 45 }, sets: ["served"], skip: 3 }),
      c("학업을 마치고 가기로 미룬다", { knowledge: 3 }, "입영 통지서를 서랍에 넣었다.", { when: (s) => L(s).student, sets: ["deferred"] }),
    ], { excludes: ["served"] }),
    e("reunion", 22, "문득 중학교 친구들의 이름이 떠오른다.", [
      c("먼저 연락해 하동에서 만난다", { bond: 10, happiness: 8 }, "킁킁이, 왕코, 토끼, 초콜릿과 밀린 이야기를 나눴다.", { sets: ["kept"] }),
      c("다음에 하기로 한다", { bond: -5 }, "다음이라는 말이 길어졌다."),
      c("단체방에 사진 한 장을 올린다", { bond: 5, happiness: 4 }, "답장이 밤새 이어졌다."),
    ]),
    e("testament", 70, "남길 것을 정리할 때가 왔다. 유언장에 무엇을 적을까?", [
      c("재산을 아이들에게 물려준다", { bond: 4, happiness: 3 }, "아이들이 유언장 앞에서 말없이 손을 잡았다.", { when: (s) => (L(s).kids || 0) > 0, life: { will: "kids" } }),
      c("재산의 절반을 기부한다", { happiness: 6 }, "남은 절반은 가족에게, 절반은 필요한 곳으로 가기로 했다.", { life: { will: "half" } }),
      c("재산 전부를 기부한다", { happiness: 8, bond: 2 }, "이름 없는 장학재단이 내 이름으로 문을 열기로 했다.", { life: { will: "all" } }),
      c("따로 정하지 않는다", { happiness: -1 }, "서랍 속 빈 봉투만 남겼다.", { life: { will: "none" } }),
    ]),
    e("blind", 55, "눈은 바깥만 보았다. 이제 나를 들여다볼 시간이 생겼다.", [
      c("회고록을 쓴다", { knowledge: 6, happiness: 6 }, "추억 속에서 몰랐던 내가 보였다."),
      c("계속 앞만 본다", { happiness: -2, money: 1000 }, "하루는 여전히 빠르게 지나갔다."),
      c("오래된 친구에게 편지를 쓴다", { bond: 8 }, "답장은 생각보다 빨리 왔다."),
    ]),
    e("old", 70, "일흔. 하동의 학교와 강이 다시 생각난다.", [
      c("다니던 학교를 걸어 본다", { happiness: 10, health: 4 }, "운동장은 작아 보였고, 추억은 그대로였다.", { place: "school" }),
      c("지금 사는 곳에 머문다", { bond: 5 }, "곁의 사람들과 시간을 보냈다."),
      c("가족을 데리고 섬진강에 간다", { bond: 8, happiness: 6 }, "아이들이 강물에 돌을 던졌다."),
    ]),

    // ── 어린 시절 (무작위) ──────────────────────────────────
    r("toy", 5, 9, "아끼던 장난감이 부서졌다.", [
      c("직접 고쳐 본다", { knowledge: 4, happiness: 2 }, "테이프 자국이 훈장처럼 남았다."),
      c("새로 사 달라고 조른다", { bond: -3, happiness: 2 }, "엄마는 한숨을 쉬었다."),
      c("누나에게 도와 달라고 한다", { bond: 5 }, "누나 손이 생각보다 야무졌다."),
    ], { place: "home" }),
    r("sibfight", 6, 13, "여동생과 크게 싸웠다.", [
      c("먼저 사과한다", { bond: 6 }, "여동생이 아끼던 과자를 반 나눠 주었다."),
      c("끝까지 우긴다", { bond: -5, happiness: -2 }, "저녁 식탁이 조용했다."),
      c("엄마에게 이른다", { bond: -2 }, "둘 다 혼났다."),
    ], { place: "home", repeat: 3, when: (s) => s.age >= 6 }),
    r("swim", 6, 15, "여름. 섬진강에 물놀이를 갔다.", [
      c("친구들과 깊은 곳까지 헤엄친다", { health: 4, happiness: 6 }, "물살이 차고 시원했다.", { need: { health: 60 } }),
      c("얕은 곳에서 다슬기를 잡는다", { happiness: 4, bond: 2 }, "양동이가 금세 찼다."),
      c("그늘에서 수박만 먹는다", { happiness: 2 }, "매미 소리가 길었다."),
    ], { place: "river", repeat: 4 }),
    r("academy", 7, 12, "엄마가 학원을 하나 다녀 보자고 한다.", [
      c("태권도 학원", { health: 6, bond: 2 }, "노란 띠가 검은 띠가 되었다.", { sets: ["athlete"] }),
      c("피아노 학원", { happiness: 4, knowledge: 2 }, "체르니 책이 두꺼워졌다.", { sets: ["music"] }),
      c("컴퓨터 학원", { knowledge: 6 }, "타자 속도가 반에서 제일 빨라졌다.", { sets: ["coder"] }),
      c("다니지 않는다", { happiness: 3, money: 0 }, "오후 내내 동네를 뛰어다녔다."),
    ]),
    r("library", 7, 13, "읍내 도서관에 처음 가 봤다.", [
      c("만화책을 쌓아 놓고 읽는다", { happiness: 5, knowledge: 2 }, "해가 지는 줄도 몰랐다."),
      c("과학책을 빌린다", { knowledge: 6 }, "우주에 관한 책을 세 번 읽었다."),
      c("다시는 안 온다", { knowledge: -1 }, "도서관 카드는 서랍 속에 남았다."),
    ]),
    r("cold", 5, 12, "독감에 걸려 열이 펄펄 난다.", [
      c("병원에 가서 주사를 맞는다", { health: 3, happiness: -2 }, "울었지만 금방 나았다."),
      c("엄마 죽 먹으며 버틴다", { health: -2, bond: 4 }, "이불 속에서 엄마 손이 따뜻했다."),
    ], { place: "home" }),
    r("pet", 7, 14, "학교 앞에서 떠돌이 강아지가 따라온다.", [
      c("키우자고 조른다", { happiness: 8, bond: 3 }, "강아지 이름을 '하동이'라고 지었다.", { pet: { name: "하동이", kind: "강아지" } }),
      c("먹이만 주고 보낸다", { happiness: 2 }, "다음 날에도 그 자리에 있었다."),
      c("무서워서 도망간다", { happiness: -1 }, "강아지는 꼬리를 흔들고 있었다."),
    ], { when: (s) => !(s.pets || []).some((p) => !p.gone) }),
    r("pet2", 25, 75, "반려동물을 들일까 이야기가 나왔다.", [
      c("유기견 보호소에서 강아지를 데려온다", { happiness: 7, bond: 3, money: -50 }, "겁 많던 '섬진이'가 꼬리를 흔들었다.", { pet: { name: "섬진이", kind: "강아지" } }),
      c("길고양이를 들인다", { happiness: 6, money: -30 }, "'녹차'가 창가 자리를 차지했다.", { pet: { name: "녹차", kind: "고양이" } }),
      c("아직은 어렵다", {}, "사진만 한참 넘겨 보았다."),
    ], { repeat: 6, when: (s) => !(s.pets || []).some((p) => !p.gone) }),
    r("allnight", 10, 15, "새로 나온 게임이 너무 재밌다.", [
      c("밤새 한다", { happiness: 5, health: -4 }, "아침에 눈이 빨갰다."),
      c("하루 한 시간만 정해 둔다", { knowledge: 2, happiness: 3 }, "약속을 지킨 내가 조금 대견했다."),
      c("게임을 직접 만들어 본다", { knowledge: 6 }, "캐릭터가 겨우 한 칸 움직였다.", { sets: ["coder"] }),
    ], { repeat: 3 }),
    r("president", 10, 15, "반장 선거가 열린다.", [
      c("후보로 나선다", { bond: 6, knowledge: 2 }, "몇 표 차이로 반장이 되었다.", { need: { bond: 55 }, sets: ["leader"] }),
      c("친구를 추천한다", { bond: 4 }, "친구가 고맙다며 떡볶이를 샀다."),
      c("관심 없다", {}, "투표용지에 아무 이름이나 썼다."),
    ], { place: "school", repeat: 3 }),
    r("bully", 11, 16, "반에서 한 친구가 괴롭힘을 당하는 걸 봤다.", [
      c("그만하라고 막아선다", { bond: 5, happiness: 3, health: -2 }, "그 친구와 오래 친구가 되었다.", { need: { bond: 40 } }),
      c("선생님께 조용히 알린다", { bond: 3 }, "다음 주부터 교실이 조금 조용해졌다."),
      c("모른 척한다", { happiness: -5 }, "그 장면이 오래 마음에 걸렸다."),
    ]),

    // ── 십 대 (무작위) ─────────────────────────────────────
    r("phone", 12, 15, "첫 스마트폰이 생겼다.", [
      c("단톡방에서 친구들과 떠든다", { bond: 5, knowledge: -2 }, "알림이 쉬지 않았다."),
      c("코딩 영상을 찾아본다", { knowledge: 5 }, "처음 따라 친 코드가 돌아갔다.", { sets: ["coder"] }),
      c("게임만 깐다", { happiness: 4, health: -2 }, "배터리가 하루를 못 버텼다."),
    ]),
    r("workout", 14, 19, "살을 빼고 싶다는 생각이 든다.", [
      c("헬스장에 등록한다", { health: 8, happiness: 3, money: -30 }, "거울 속 내가 조금씩 달라졌다.", { yearly: { health: 0.2 } }),
      c("매일 강변을 걷는다", { health: 5, happiness: 2 }, "섬진강 바람이 좋았다.", { place: "river" }),
      c("다음 달부터 하기로 한다", { happiness: -2 }, "다음 달도 그렇게 지나갔다."),
    ]),
    r("smoke", 15, 19, "친구가 담배를 권한다.", [
      c("거절한다", { health: 1 }, "친구는 머쓱하게 웃었다."),
      c("한 번만 피워 본다", { health: -2 }, "기침만 나고 맛은 없었다."),
      c("같이 피우기 시작한다", { bond: 3, health: -5 }, "담배는 쉽게 끊어지지 않았다.", { sets: ["smoker"], yearly: { health: -0.4 } }),
    ]),
    // 청소년 알바: 만 15세 미만은 일할 수 없고, 18세 미만은 부모님 동의서가 있어야 하며 밤 10시~아침 6시에는 일할 수 없다.
    r("parttime", 17, 19, "용돈이 부족하다. 아르바이트를 해 볼까?", [
      c("편의점 주말 낮 알바", { money: 250, health: -1 }, "부모님 동의서와 가족관계증명서를 내고 주말 낮 근무를 시작했다. 시급은 어른과 똑같았다."),
      c("편의점 야간 알바를 하겠다고 한다", { money: 150, happiness: -1 }, "사장님이 고개를 저었다. 18세 미만은 밤 10시 넘어서는 일할 수 없다고 했다. 대신 주말 낮 자리를 줬다."),
      c("동네 식당 서빙", { money: 250, bond: 3 }, "하루 7시간을 넘기지 않았다. 사장님이 남은 반찬을 싸 주셨다."),
      c("외주로 웹사이트를 만든다", { money: 500, knowledge: 4 }, "내 코드로 처음 돈을 벌었다.", { need: { knowledge: 40 } }),
      c("공부에 집중한다", { knowledge: 4 }, "용돈은 아껴 썼다."),
    ]),
    r("pcbang", 13, 19, "친구들과 PC방에 왔다. 시계가 밤 10시를 가리킨다.", [
      c("집에 간다", { health: 1 }, "엄마가 현관 불을 켜 두고 기다리고 있었다."),
      c("한 판만 더 하겠다고 버틴다", { happiness: -1 }, "사장님이 청소년은 10시까지라며 컴퓨터를 꺼 버렸다."),
      c("노래방으로 자리를 옮긴다", { bond: 2 }, "노래방도 10시가 넘자 보호자 없이는 안 된다고 했다. 편의점 앞에서 컵라면을 먹고 헤어졌다."),
    ], { weight: 0.8, repeat: 3 }),
    // 법으로는 막혀 있지만 몰래 하는 사람이 있는 것들. 대가는 따라온다.
    r("drink", 16, 19, "수련회 밤, 누군가 가방에서 소주를 꺼냈다.", [
      c("마시지 않는다", { health: 1 }, "옆에서 과자만 먹었다. 다음 날 아침이 개운했다."),
      c("한 잔만 받는다", { bond: 2, health: -1 }, "목이 타들어 갔다. 왜 마시는지 모르겠었다."),
      c("같이 몰래 마신다", { bond: 3, health: -4, happiness: -3 }, "선생님에게 걸렸다. 반성문 세 장과 부모님 호출이 따라왔다."),
    ], { weight: 0.6 }),
    r("gamble", 15, 19, "친구가 휴대폰으로 불법 스포츠 도박 사이트를 보여 준다. 만 원이 오만 원이 됐다고 한다.", [
      c("안 한다", { knowledge: 1 }, "친구는 몇 달 뒤 용돈을 다 잃었다고 했다."),
      c("만 원만 걸어 본다", { money: -10, happiness: -2 }, "만 원은 금방 사라졌다. 다시 찾고 싶은 마음이 무서웠다."),
      c("빠져든다", { money: -300, happiness: -8, bond: -4 }, "알바비와 세뱃돈이 다 사라졌다. 결국 엄마에게 털어놓고 상담 센터에 갔다."),
    ], { weight: 0.5 }),
    r("nightcode", 17, 19, "만들던 프로젝트가 막혔다. 시계는 새벽 두 시.", [
      c("될 때까지 붙잡는다", { knowledge: 6, health: -4 }, "해 뜰 무렵 버그를 찾았다."),
      c("자고 내일 본다", { health: 2, knowledge: 3 }, "아침에 보니 오타였다."),
      c("친구에게 화면 공유를 부탁한다", { knowledge: 4, bond: 4 }, "둘이 보니 금방 보였다."),
    ], { requires: ["sw"], repeat: 2 }),
    r("crush", 16, 19, "요즘 자꾸 눈이 가는 사람이 있다.", [
      c("고백한다", { happiness: 6, bond: 3 }, "떨리는 목소리로 말했고, 그 사람이 웃었다.", { need: { happiness: 50 }, life: { partner: "첫사랑" } }),
      c("친구로 지낸다", { bond: 4 }, "같이 하교하는 길이 좋았다."),
      c("마음을 접는다", { happiness: -3 }, "노래 가사가 다 내 얘기 같았다."),
    ], { when: single }),
    r("burnout", 17, 19, "모든 게 버겁다. 아무것도 하기 싫다.", [
      c("상담 선생님을 찾아간다", { happiness: 6, health: 2 }, "말하고 나니 조금 가벼워졌다."),
      c("가족에게 털어놓는다", { bond: 6, happiness: 4 }, "엄마가 아무 말 없이 안아 주었다."),
      c("혼자 참는다", { happiness: -6, health: -3 }, "괜찮은 척이 늘었다."),
    ]),

    // ── 대학과 청년 (무작위) ────────────────────────────────
    r("club", 19, 24, "대학 동아리 박람회가 열렸다.", [
      c("개발 동아리에 들어간다", { knowledge: 6, bond: 4 }, "밤샘 해커톤이 일상이 되었다."),
      c("밴드 동아리에 들어간다", { happiness: 7, bond: 5 }, "첫 공연에서 손이 떨렸다."),
      c("축구 동아리에 들어간다", { health: 6, bond: 5 }, "주말마다 운동장을 뛰었다."),
      c("아무 데도 안 든다", { knowledge: 2 }, "도서관이 조용해서 좋았다."),
    ], { when: (s) => L(s).student }),
    r("grades", 19, 25, "시험 기간이다.", [
      c("밤새 공부한다", { knowledge: 7, health: -4 }, "장학금을 받았다.", { effects: { knowledge: 7, health: -4, money: 200 } }),
      c("적당히 한다", { knowledge: 3 }, "무난한 성적이 나왔다."),
      c("포기하고 논다", { happiness: 5, knowledge: -2 }, "학사경고 문자가 왔다."),
    ], { when: (s) => L(s).student, repeat: 2 }),
    r("exchange", 20, 25, "교환학생 모집 공고가 떴다.", [
      c("미국으로 지원한다", { knowledge: 8, happiness: 6, money: -800 }, "낯선 도시에서 한 학기를 보냈다.", { need: { knowledge: 60, money: 500 }, sets: ["abroad_once"] }),
      c("일본으로 지원한다", { knowledge: 6, happiness: 5, money: -500 }, "편의점 도시락이 유난히 맛있었다.", { need: { knowledge: 50, money: 300 }, sets: ["abroad_once"] }),
      c("지원하지 않는다", {}, "공고는 다음 학기에도 올라왔다."),
    ], { when: (s) => L(s).student }),
    r("graduate", 22, 40, "졸업이 다가온다.", [
      c("졸업하고 일자리를 찾는다", { knowledge: 3 }, "학사모를 하늘로 던졌다.", { life: { student: false }, then: "major_career" }),
      c("대학원에 간다", { knowledge: 8, money: -500 }, "연구실 불은 늘 마지막까지 켜져 있었다.", { need: { knowledge: 65 }, life: { student: true, grad: true }, sets: ["grad"] }),
      c("1년 휴학하고 여행한다", { happiness: 8, money: -400 }, "배낭 하나로 여러 나라를 걸었다."),
    ], { repeat: 1, weight: (s) => (s.age >= 23 ? 30 : 3), when: (s) => L(s).student && !L(s).grad }),
    // 전공과 이어지는 첫 직장. 졸업하면 전공에 맞는 길이 먼저 나온다.
    r("major_career", 0, 120, "졸업했다. 전공을 살려 어떤 길로 갈까?", MAJOR_PATHS.flatMap(([ms, list]) => list.map(([label, key, need, text, extra]) =>
      c(label, { knowledge: 3 }, text, { when: major(...ms), need: need ? { knowledge: need } : undefined, requires: extra && extra.grad ? ["grad"] : undefined, life: hire(key) }))).concat([
      c("전공과 상관없이 일자리를 찾아본다", {}, "", { then: "jobhunt" }),
    ]), { chained: true }),
    r("phd", 24, 45, "연구가 마무리되어 간다.", [
      c("연구소에 들어간다", { knowledge: 5 }, "명함에 '연구원'이 찍혔다.", { life: hire("research") }),
      c("학교에 남아 가르친다", { knowledge: 4, bond: 3 }, "학생들이 나를 '선생님'이라 불렀다.", { life: hire("teacher") }),
      c("논문을 하나 더 쓴다", { knowledge: 6, health: -3 }, "참고문헌이 세 쪽이 되었다."),
    ], { repeat: 1, weight: (s) => (s.age - (s.seen.graduate || 0) >= 2 ? 30 : 0.1), when: (s) => L(s).grad && L(s).student }),
    r("latearmy", 22, 28, "미뤄 둔 입대 날짜가 다가왔다.", [
      c("입대한다", { health: 4, bond: -2 }, "늦깎이 이병이 되었다.", { sets: ["served"], clears: ["deferred"], skip: 2 }),
      c("전문연구요원으로 복무한다", { knowledge: 6 }, "연구실에서 복무를 마쳤다.", { requires: ["grad"], need: { knowledge: 75 }, sets: ["served"], clears: ["deferred"] }),
    ], { requires: ["deferred"], excludes: ["served"], weight: 4, when: (s) => !L(s).student || s.age >= 26 }),
    r("retake", 19, 26, "대학에 떨어졌다. 다시 도전할까?", [
      c("재수한다", { knowledge: 6, happiness: -4 }, "학원 자습실에서 한 해를 보냈다.", { skip: 1, then: "major" }),
      c("눈을 낮춰 다시 지원한다", { happiness: -2 }, "가고 싶던 곳보다 갈 수 있는 곳을 골랐다.", { sets: ["lowered"], then: "major" }),
      c("대학 대신 일을 찾는다", { happiness: 1 }, "책상 대신 현장으로 나갔다.", { clears: ["failedUni"] }),
    ], { requires: ["failedUni"], weight: 60, repeat: 1 }),
    r("jobhunt", 20, 50, "일자리를 찾고 있다. 어느 분야에서 일할까?", [
      c("경영·사무·금융·보험", {}, "", { then: "f_biz" }),
      c("연구·공학·IT", {}, "", { then: "f_tech" }),
      c("보건·의료·복지", {}, "", { then: "f_care" }),
      c("교육·법률·공공", {}, "", { then: "f_public" }),
      c("문화·예술·미디어", {}, "", { then: "f_art" }),
      c("서비스·관광·스포츠", {}, "", { then: "f_service" }),
      c("생산·교통·농림어업", {}, "", { then: "f_make" }),
      c("정치·국가 기관", {}, "", { then: "f_state" }),
      c("창업한다", { happiness: 4, health: -3, money: -1000 }, "작은 사무실에 책상 두 개를 들였다.", { need: { knowledge: 55, money: 1000 }, life: hire("founder") }),
      c("조금 더 쉬며 생각한다", { health: 2 }, "구인 공고를 넘기다 잠들었다."),
    ], { weight: 5, repeat: 1, when: (s) => free(s) && (s.flags.includes("served") || s.age > 28 || !s.flags.includes("deferred")) }),
    r("f_biz", 0, 120, "경영·사무·금융·보험. 어디에 지원할까?", [
      c("경영 컨설턴트", { knowledge: 3, health: -2 }, "첫 보고서를 밤새 고쳤다.", { need: { knowledge: 65 }, life: hire("consultant") }),
      c("회계사", { knowledge: 4 }, "시험 합격 문자를 열 번 읽었다.", { when: major("경영학", "경제학", "회계학", "무역학"), need: { knowledge: 70 }, life: hire("accountant"), skip: 1 }),
      c("세무사", { knowledge: 3 }, "5월이면 전화가 끊이지 않았다.", { when: major("경영학", "경제학", "회계학", "무역학"), need: { knowledge: 65 }, life: hire("tax"), skip: 1 }),
      c("은행원", { happiness: 2 }, "창구에서 하루에 백 명을 만났다.", { need: { knowledge: 50 }, life: hire("banker") }),
      c("펀드매니저", { knowledge: 3, health: -3 }, "숫자가 오르내릴 때마다 심장도 뛰었다.", { when: major("경제학", "경영학", "회계학", "통계학", "수학"), need: { knowledge: 70 }, life: hire("fund") }),
      c("보험계리사", { knowledge: 4 }, "확률표가 책상을 덮었다.", { need: { knowledge: 70 }, life: hire("actuary") }),
      c("인사·마케팅 담당자", { bond: 3 }, "내가 만든 광고가 지하철에 걸렸다.", { need: { knowledge: 45 }, life: hire("marketer") }),
      c("대기업 공채", { happiness: 3 }, "사원증 목걸이가 무거웠다.", { need: { knowledge: 60 }, life: hire("office") }),
      c("다른 직업 더 보기", {}, "", { then: "f_biz2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_tech", 0, 120, "연구·공학·IT. 어디에 지원할까?", [
      c("소프트웨어·웹 개발자", { happiness: 5 }, "합격 메일을 세 번 다시 읽었다.", { need: { knowledge: 50 }, life: hire("dev") }),
      c("인공지능(AI) 전문가", { knowledge: 3 }, "모델이 처음으로 제대로 답했다.", { when: it, need: { knowledge: 70 }, life: hire("ai") }),
      c("데이터 사이언티스트", { knowledge: 3 }, "그래프 하나로 회의실이 조용해졌다.", { need: { knowledge: 65 }, life: hire("data") }),
      c("정보보안 분석가", { knowledge: 3 }, "새벽에 울린 경보를 막아 냈다.", { when: it, need: { knowledge: 55 }, life: hire("security") }),
      c("로봇공학자", { knowledge: 4 }, "로봇 팔이 처음으로 컵을 집었다.", { when: major("기계공학", "전자공학", "컴퓨터공학", "로봇공학", "반도체공학", "항공우주공학"), need: { knowledge: 65 }, life: hire("robot") }),
      c("기계 엔지니어", {}, "도면 속 부품이 실제로 돌아갔다.", { when: major("기계공학"), life: hire("mech") }),
      c("전자 엔지니어", {}, "만든 회로에 불이 들어왔다.", { when: major("전자공학"), life: hire("elec") }),
      c("화학 엔지니어", {}, "공장의 공정 하나를 내가 맡았다.", { when: major("화학공학"), life: hire("chem") }),
      c("토목 엔지니어", { health: -1 }, "내가 맡은 다리가 개통했다.", { when: major("건축학", "기계공학"), life: hire("civilEng") }),
      c("게임 개발자", { happiness: 6 }, "좋아하던 게임의 회사에 들어갔다.", { need: { knowledge: 45 }, life: hire("game") }),
      c("다른 직업 더 보기", {}, "", { then: "f_tech2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_care", 0, 120, "보건·의료·복지. 어디에서 일할까?", [
      c("의사", { knowledge: 5, health: -3 }, "흰 가운에 내 이름이 박혔다.", { when: major("의학"), life: hire("doctor") }),
      c("치과의사", { knowledge: 3 }, "환자가 아프지 않았다며 웃었다.", { when: major("치의학"), life: hire("dentist") }),
      c("한의사", { knowledge: 3 }, "침 놓는 손이 떨리지 않게 되었다.", { when: major("한의학"), life: hire("oriental") }),
      c("간호사", { bond: 4 }, "밤 근무 중에 환자가 고맙다고 했다.", { when: major("간호학"), life: hire("nurse") }),
      c("약사", { knowledge: 2 }, "동네 어르신들이 약국에 들러 수다를 떨었다.", { when: major("약학"), life: hire("pharmacist") }),
      c("물리·작업치료사", { bond: 3 }, "환자가 다시 혼자 걸었다.", { need: { knowledge: 45 }, life: hire("physio") }),
      c("임상병리사", { knowledge: 2 }, "현미경 너머로 작은 세상을 봤다.", { need: { knowledge: 50 }, life: hire("lab") }),
      c("사회복지사", { bond: 5 }, "도움이 필요한 집 문을 두드렸다.", { life: hire("social") }),
      c("상담사", { bond: 4 }, "말없이 들어 주는 법을 배웠다.", { need: { knowledge: 50 }, life: hire("counselor") }),
      c("다른 직업 더 보기", {}, "", { then: "f_care2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_public", 0, 120, "교육·법률·공공. 어떤 길로 갈까?", [
      c("교사", { bond: 5 }, "아이들이 나를 '선생님'이라 불렀다.", { when: major("교육학", "유아교육", "특수교육", "국어교육", "수학교육", "영어교육", "체육교육"), life: hire("teacher") }),
      c("교수", { knowledge: 5 }, "첫 강의 날 분필을 꼭 쥐었다.", { requires: ["grad"], need: { knowledge: 80 }, life: hire("professor") }),
      c("사서", { knowledge: 3, happiness: 2 }, "책 냄새 속에서 하루를 보냈다.", { need: { knowledge: 50 }, life: hire("librarian") }),
      c("변호사", { knowledge: 4, health: -2 }, "첫 재판에서 목소리가 떨렸다.", { when: major("법학"), need: { knowledge: 80 }, life: hire("lawyer"), skip: 2 }),
      c("판사", { knowledge: 4 }, "법복이 생각보다 무거웠다.", { when: major("법학"), need: { knowledge: 90 }, life: hire("judge"), skip: 2 }),
      c("검사", { knowledge: 4, health: -2 }, "사건 기록이 책상에 산처럼 쌓였다.", { when: major("법학"), need: { knowledge: 88 }, life: hire("prosecutor"), skip: 2 }),
      c("변리사", { knowledge: 4 }, "남의 발명을 지켜 주는 일을 했다.", { when: major("컴퓨터공학", "기계공학", "전자공학", "화학공학", "신소재공학", "반도체공학", "생명공학", "물리학", "화학"), need: { knowledge: 80 }, life: hire("patent"), skip: 1 }),
      c("공무원", { knowledge: 4, happiness: -4 }, "2년 만에 합격 문자를 받았다.", { need: { knowledge: 45 }, life: hire("civil"), skip: 1 }),
      c("경찰", { health: 2 }, "처음 받은 제복이 어깨에 꼭 맞았다.", { need: { health: 65, knowledge: 40 }, life: hire("police") }),
      c("소방관", { health: 3, bond: 3 }, "첫 출동에서 손이 떨렸다.", { need: { health: 75 }, life: hire("firefighter") }),
      c("직업 군인", { health: 3 }, "부대에 남기로 했다.", { requires: ["served"], need: { health: 65 }, life: hire("soldier") }),
      c("공기업", { happiness: 4 }, "안정이라는 말이 실감 났다.", { need: { knowledge: 55 }, life: hire("public") }),
      c("다른 직업 더 보기", {}, "", { then: "f_public2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_art", 0, 120, "문화·예술·미디어. 무엇을 할까?", [
      c("작가", { knowledge: 3, happiness: 3 }, "원고를 출판사에 보냈다.", { need: { knowledge: 50 }, life: hire("writer") }),
      c("기자", { knowledge: 3, health: -2 }, "내 이름이 박힌 기사가 실렸다.", { need: { knowledge: 55 }, life: hire("reporter") }),
      c("PD", { happiness: 3, health: -3 }, "엔딩 크레딧에 내 이름이 올라갔다.", { when: major("미디어·언론", "광고홍보학", "국어국문학", "문예창작"), life: hire("pd") }),
      c("아나운서", { happiness: 4 }, "첫 생방송에서 침을 꼴깍 삼켰다.", { when: major("미디어·언론", "광고홍보학", "국어국문학", "문예창작"), need: { happiness: 60 }, life: hire("announcer") }),
      c("그래픽·패션·인테리어 디자이너", { happiness: 5 }, "내가 그린 화면이 앱에 들어갔다.", { when: major("시각디자인", "게임 디자인", "산업디자인", "영상디자인", "애니메이션"), life: hire("designer") }),
      c("음악가", { happiness: 6 }, "작은 공연장이 꽉 찼다.", { when: (s) => major("음악")(s) || s.flags.includes("music"), life: hire("musician") }),
      c("배우", { happiness: 5 }, "대사 한 줄을 백 번 연습했다.", { need: { happiness: 65 }, life: hire("actor") }),
      c("크리에이터", { happiness: 5 }, "첫 영상의 조회수는 37이었다.", { life: hire("creator") }),
      c("큐레이터", { knowledge: 3 }, "내가 꾸민 전시에 사람들이 줄을 섰다.", { need: { knowledge: 60 }, life: hire("curator") }),
      c("웹툰 작가", { happiness: 4, health: -2 }, "첫 화에 댓글이 달렸다.", { life: hire("webtoon") }),
      c("다른 직업 더 보기", {}, "", { then: "f_art2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_service", 0, 120, "서비스·관광·스포츠. 무엇을 할까?", [
      c("요리사", { happiness: 4 }, "칼질 소리가 리듬처럼 들렸다.", { life: hire("chef") }),
      c("파티시에", { happiness: 5 }, "케이크 위 딸기 하나에 한참을 고민했다.", { life: hire("patissier") }),
      c("바리스타", { happiness: 4 }, "단골의 주문을 외우게 되었다.", { life: hire("barista") }),
      c("호텔리어", { bond: 3 }, "로비에서 손님을 맞았다.", { life: hire("hotelier") }),
      c("항공 승무원", { happiness: 4, health: -1 }, "구름 위에서 아침을 맞았다.", { need: { health: 65, knowledge: 45 }, life: hire("attendant") }),
      c("여행상품 기획자", { happiness: 4 }, "내가 짠 여행에 사람들이 떠났다.", { when: major("호텔관광"), life: hire("travel") }),
      c("스포츠 선수 (종목 고르기)", { health: 3 }, "어느 종목으로 갈지 정해야 했다.", { when: (s) => major("체육")(s) || s.flags.includes("athlete"), need: { health: 70 }, then: "f_athlete" }),
      c("트레이너·코치", { health: 4 }, "회원들의 운동 일지를 썼다.", { need: { health: 70 }, life: hire("coach") }),
      c("프로게이머", { happiness: 7, health: -3 }, "대회 무대의 조명이 눈부셨다.", { requires: ["gamer"], need: { happiness: 50 }, life: hire("progamer") }),
      c("다른 직업 더 보기", {}, "", { then: "f_service2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_make", 0, 120, "생산·교통·농림어업. 무엇을 할까?", [
      c("건축가", { knowledge: 3 }, "내가 그린 집에 누군가 이사 왔다.", { when: major("건축학"), life: hire("architect") }),
      c("정비사", { knowledge: 2 }, "엔진 소리만 듣고 고장을 찾았다.", { life: hire("mechanic") }),
      c("조종사", { happiness: 5 }, "활주로가 발밑에서 멀어졌다.", { need: { knowledge: 75, health: 75 }, life: hire("pilot"), skip: 2 }),
      c("기관사", { knowledge: 2 }, "새벽 첫차를 몰았다.", { need: { knowledge: 50 }, life: hire("train") }),
      c("선장·항해사", { health: 2, bond: -3 }, "몇 달 만에 항구로 돌아왔다.", { need: { health: 60 }, life: hire("captain") }),
      c("물류·운전직", { health: -1 }, "하루에 수백 개의 상자를 날랐다.", { life: hire("logistics") }),
      c("스마트팜 농부", { knowledge: 3, health: 2 }, "휴대폰으로 하우스 온도를 맞췄다.", { need: { knowledge: 45 }, life: hire("smartfarm") }),
      c("하동 녹차 농부", { health: 4, bond: 4 }, "새벽 차밭에 안개가 깔렸다.", { life: hire("farmer", { home: "하동", cost: 100 }) }),
      c("섬진강 어부", { health: 3, happiness: 3 }, "재첩 바구니가 묵직했다.", { life: hire("fisher", { home: "하동", cost: 100 }) }),
      c("공장 기술자", { health: -1 }, "작업복이 금세 익숙해졌다.", { life: hire("craft") }),
      c("다른 직업 더 보기", {}, "", { then: "f_make2" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_state", 0, 120, "정치·국가 기관. 나라 일을 해 볼까?", [
      c("장교 (학사장교·ROTC)", { health: 3, bond: 2 }, "소위 계급장을 단 날 엄마가 사진을 백 장 찍었다.", { need: { knowledge: 45, health: 60 }, life: hire("officer") }),
      c("부사관 (직업 군인)", { health: 3 }, "하사 계급장이 어깨에 무거웠다.", { need: { health: 65 }, life: hire("soldier") }),
      c("5급 행정고시", { knowledge: 5, happiness: -5, health: -3 }, "신림동 고시원에서 세 번의 봄을 보냈다. 세종시로 첫 출근했다.", { need: { knowledge: 68 }, life: hire("senior"), skip: 3 }),
      c("국가정보원", { knowledge: 3 }, "가족에게도 회사 이름을 말할 수 없게 됐다.", { need: { knowledge: 72 }, life: hire("spy") }),
      c("대통령실 행정관", { knowledge: 3, health: -3 }, "용산의 불은 밤에도 꺼지지 않았다.", { need: { knowledge: 78 }, life: hire("staffer") }),
      c("외교관", { knowledge: 5 }, "처음 받은 여권 색이 달랐다.", { need: { knowledge: 75 }, life: hire("diplomat") }),
      c("입법보좌관", { knowledge: 3, health: -3 }, "국회 불이 꺼지는 걸 본 적이 없다.", { need: { knowledge: 62 }, life: hire("aide") }),
      c("정당에 들어가 정치를 시작한다", { bond: 4, happiness: 2, health: -2 }, "하동 장터에서 명함을 돌렸다. 받는 사람보다 버리는 사람이 많았다.", { need: { knowledge: 45 }, life: hire("politician") }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_biz2", 0, 120, "경영·사무·금융·보험. 다른 길도 있다. 어디에 지원할까?", [
      c("금융공학자(퀀트)", { knowledge: 4, health: -2 }, "수식 한 줄에 수억이 움직였다.", { need: { knowledge: 75 }, life: hire("quant") }),
      c("애널리스트", { knowledge: 3, health: -2 }, "새벽 여섯 시에 보고서를 올렸다.", { need: { knowledge: 68 }, life: hire("analyst") }),
      c("손해사정사", { knowledge: 3 }, "사고 현장 사진을 하루에 수십 장 봤다.", { need: { knowledge: 58 }, life: hire("adjuster") }),
      c("관세사", { knowledge: 4 }, "부산항 컨테이너 서류가 매일 쌓였다.", { need: { knowledge: 68 }, life: hire("customs") }),
      c("노무사", { knowledge: 4, bond: 2 }, "억울한 해고 이야기를 끝까지 들었다.", { need: { knowledge: 68 }, life: hire("labor") }),
      c("감정평가사", { knowledge: 4 }, "땅 한 필지에 하루를 다 썼다.", { need: { knowledge: 72 }, life: hire("appraiser") }),
      c("투자심사역", { knowledge: 3, happiness: 2 }, "백 개의 사업계획서 중 하나에 투자했다.", { need: { knowledge: 68 }, life: hire("vc") }),
      c("재무설계사(CFP)", { bond: 3 }, "남의 노후를 계산하다 내 통장도 열어 봤다.", { need: { knowledge: 52 }, life: hire("cfp") }),
      c("구매·자재 관리자", { knowledge: 2 }, "볼트 하나 단가를 놓고 한 시간을 깎았다.", { need: { knowledge: 48 }, life: hire("purchase") }),
      c("기획·전략 담당자", { knowledge: 3, health: -1 }, "장표 마흔 장이 한 문장으로 줄었다.", { need: { knowledge: 60 }, life: hire("strategy") }),
      c("상품기획자(MD)", { happiness: 3 }, "내가 고른 물건이 매대 맨 앞에 놓였다.", { need: { knowledge: 50 }, life: hire("md") }),
      c("인사·총무 사무원", { bond: 2 }, "회사의 모든 생일을 기억하게 됐다.", { need: { knowledge: 40 }, life: hire("hr") }),
      c("비서", { bond: 3, health: -1 }, "남의 일정을 내 일정보다 잘 알게 됐다.", { need: { knowledge: 42 }, life: hire("secretary") }),
      c("앞 목록으로", {}, "", { then: "f_biz" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_tech2", 0, 120, "연구·공학·IT. 다른 길도 있다. 어디에 지원할까?", [
      c("클라우드 아키텍트", { knowledge: 3 }, "서버 천 대를 그림 한 장으로 그렸다.", { need: { knowledge: 60 }, life: hire("cloud") }),
      c("DevOps 엔지니어", { knowledge: 3, health: -2 }, "새벽 세 시 장애 알림에 눈이 떠졌다.", { need: { knowledge: 55 }, life: hire("devops") }),
      c("임베디드 시스템 개발자", { knowledge: 3 }, "작은 칩 하나에 불이 들어왔다.", { need: { knowledge: 58 }, life: hire("embedded") }),
      c("블록체인 개발자", { knowledge: 3, happiness: 2 }, "코인 시세 따라 회사 분위기가 바뀌었다.", { need: { knowledge: 58 }, life: hire("blockchain") }),
      c("자율주행 엔지니어", { knowledge: 4 }, "운전석이 빈 차가 처음으로 골목을 돌았다.", { need: { knowledge: 68 }, life: hire("autonomous") }),
      c("항공우주공학 기술자", { knowledge: 4 }, "카운트다운 소리에 숨을 참았다.", { need: { knowledge: 70 }, life: hire("aerospace") }),
      c("반도체 설계 엔지니어", { knowledge: 4, health: -2 }, "손톱보다 작은 도시를 설계했다.", { need: { knowledge: 70 }, life: hire("chip") }),
      c("물리·화학 연구원", { knowledge: 5 }, "실험이 백 번째에 처음 맞았다.", { need: { knowledge: 70 }, life: hire("physchem") }),
      c("도시계획가", { knowledge: 3, bond: 2 }, "지도 위에 없던 공원을 그렸다.", { need: { knowledge: 60 }, life: hire("urban") }),
      c("신소재 개발자", { knowledge: 4 }, "부러지지 않는 얇은 판을 손에 쥐었다.", { need: { knowledge: 66 }, life: hire("materials") }),
      c("바이오인포매틱스 연구원", { knowledge: 4 }, "유전자 서열이 화면 가득 흘렀다.", { need: { knowledge: 68 }, life: hire("bioinfo") }),
      c("생명과학 연구원", { knowledge: 4 }, "현미경 속 세포가 처음 갈라졌다.", { need: { knowledge: 66 }, life: hire("bio") }),
      c("앞 목록으로", {}, "", { then: "f_tech" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_care2", 0, 120, "보건·의료·복지. 다른 길도 있다. 어디에 지원할까?", [
      c("방사선사", { knowledge: 2 }, "숨 참으세요, 를 하루에 백 번 말했다.", { need: { knowledge: 52 }, life: hire("radiology") }),
      c("치과기공사", { knowledge: 2 }, "남의 웃음을 손으로 깎았다.", { need: { knowledge: 45 }, life: hire("dentalTech") }),
      c("치과위생사", { bond: 2 }, "입 벌리세요, 가 입버릇이 됐다.", { need: { knowledge: 45 }, life: hire("hygienist") }),
      c("영양사", { health: 3 }, "천 명의 점심 메뉴를 내가 정했다.", { need: { knowledge: 48 }, life: hire("dietitian") }),
      c("언어재활사", { bond: 4 }, "아이가 처음으로 내 이름을 불렀다.", { need: { knowledge: 52 }, life: hire("speech") }),
      c("청소년지도사", { bond: 4 }, "말 안 듣던 아이가 캠프 끝에 울었다.", { need: { knowledge: 42 }, life: hire("youth") }),
      c("요양보호사", { bond: 4, health: -3 }, "할머니가 나를 손녀라 불렀다.", { need: { knowledge: 30 }, life: hire("caregiver") }),
      c("건강가정사", { bond: 3 }, "다툰 가족이 한 식탁에 다시 앉았다.", { need: { knowledge: 45 }, life: hire("familyCare") }),
      c("간호조무사", { bond: 2, health: -1 }, "병원 문을 열고 닫는 사람이 됐다.", { need: { knowledge: 35 }, life: hire("nurseAide") }),
      c("보건교육사", { health: 2 }, "손 씻기 노래를 백 번 불렀다.", { need: { knowledge: 50 }, life: hire("healthEdu") }),
      c("의공학사", { knowledge: 3 }, "멈춘 인공호흡기를 다시 살렸다.", { need: { knowledge: 60 }, life: hire("bioEng") }),
      c("응급구조사", { bond: 3, health: -3 }, "사이렌 소리에 잠을 깨는 몸이 됐다.", { need: { knowledge: 45 }, life: hire("emt") }),
      c("앞 목록으로", {}, "", { then: "f_care" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_public2", 0, 120, "교육·법률·공공. 다른 길도 있다. 어디에 지원할까?", [
      c("특수교사", { bond: 5 }, "한 걸음씩, 아이보다 내가 더 배웠다.", { need: { knowledge: 58 }, life: hire("special") }),
      c("사서교사", { knowledge: 3 }, "도서관에 오는 아이가 하나씩 늘었다.", { need: { knowledge: 58 }, life: hire("schoolLib") }),
      c("직업상담사", { bond: 3 }, "남의 첫 출근을 내 일처럼 기뻐했다.", { need: { knowledge: 45 }, life: hire("jobCounsel") }),
      c("교육기획가", { knowledge: 3 }, "내가 짠 수업으로 천 명이 배웠다.", { need: { knowledge: 55 }, life: hire("eduPlan") }),
      c("법무사", { knowledge: 4 }, "등기 서류에 도장을 하루에 쉰 번 찍었다.", { need: { knowledge: 66 }, life: hire("scrivener") }),
      c("노무사", { knowledge: 4, bond: 2 }, "억울한 해고 이야기를 끝까지 들었다.", { need: { knowledge: 68 }, life: hire("labor") }),
      c("법원공무원", { knowledge: 3 }, "판결문이 내 손을 거쳐 나갔다.", { need: { knowledge: 60 }, life: hire("court") }),
      c("교정직 공무원", { health: -2 }, "철문 닫히는 소리에 익숙해졌다.", { need: { knowledge: 48 }, life: hire("corrections") }),
      c("검찰수사관", { knowledge: 3, health: -2 }, "압수 상자를 밤새 열었다.", { need: { knowledge: 62 }, life: hire("investigator") }),
      c("해양경찰관", { health: 3 }, "바다 위에서 새해 첫 해를 봤다.", { need: { knowledge: 48 }, life: hire("coastGuard") }),
      c("경호원", { health: 4 }, "누군가의 그림자로 하루를 보냈다.", { need: { knowledge: 35 }, life: hire("guard") }),
      c("산업안전지도사", { knowledge: 3 }, "내 말 한마디로 누군가 무사히 퇴근했다.", { need: { knowledge: 58 }, life: hire("safety") }),
      c("방재안전전문가", { knowledge: 3 }, "섬진강 범람 지도를 다시 그렸다.", { need: { knowledge: 60 }, life: hire("disaster") }),
      c("입법보좌관", { knowledge: 3, health: -3 }, "국회 불이 꺼지는 걸 본 적이 없다.", { need: { knowledge: 62 }, life: hire("aide") }),
      c("국제기구 전문가", { knowledge: 4, happiness: 3 }, "다섯 나라 말이 섞인 회의실에 앉았다.", { need: { knowledge: 72 }, life: hire("intl") }),
      c("외교관", { knowledge: 5 }, "처음 받은 여권 색이 달랐다.", { need: { knowledge: 75 }, life: hire("diplomat") }),
      c("앞 목록으로", {}, "", { then: "f_public" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_art2", 0, 120, "문화·예술·미디어. 다른 길도 있다. 어디에 지원할까?", [
      c("UI/UX 디자이너", { happiness: 3 }, "버튼 하나 위치로 회의를 두 시간 했다.", { need: { knowledge: 48 }, life: hire("uxd") }),
      c("제품·산업 디자이너", { happiness: 3 }, "내가 그린 의자에 모르는 사람이 앉았다.", { need: { knowledge: 50 }, life: hire("product") }),
      c("모션그래픽 디자이너", { happiness: 3 }, "3초짜리 장면에 사흘을 썼다.", { need: { knowledge: 42 }, life: hire("motion") }),
      c("작곡가·프로듀서", { happiness: 5 }, "내 곡이 편의점에서 흘러나왔다.", { need: { knowledge: 40 }, life: hire("composer") }),
      c("성우", { happiness: 4 }, "만화 속 목소리가 내 목소리였다.", { need: { knowledge: 40 }, life: hire("voice") }),
      c("음향감독", { happiness: 3 }, "아무도 모르는 발소리를 내가 넣었다.", { need: { knowledge: 42 }, life: hire("sound") }),
      c("촬영감독", { happiness: 4, health: -2 }, "새벽 노을을 기다려 하루를 보냈다.", { need: { knowledge: 42 }, life: hire("camera") }),
      c("편집자", { knowledge: 3 }, "남의 문장에 밑줄을 그으며 살았다.", { need: { knowledge: 50 }, life: hire("editor") }),
      c("카피라이터", { happiness: 3 }, "한 줄을 쓰려고 백 줄을 버렸다.", { need: { knowledge: 48 }, life: hire("copy") }),
      c("사진작가", { happiness: 5 }, "하동 녹차밭 사진이 잡지 표지에 실렸다.", { need: { knowledge: 35 }, life: hire("photo") }),
      c("무용가", { health: 4, happiness: 3 }, "무대 조명 아래 발끝이 떨렸다.", { need: { knowledge: 30 }, life: hire("dancer") }),
      c("심판", { health: 3 }, "관중석 야유를 등으로 받았다.", { need: { knowledge: 35 }, life: hire("referee") }),
      c("e스포츠 코치·해설가", { happiness: 4 }, "결승전 마이크 앞에서 목이 쉬었다.", { need: { knowledge: 40 }, life: hire("esports") }),
      c("화가", { happiness: 6 }, "첫 개인전에 엄마가 꽃을 들고 왔다.", { need: { knowledge: 35 }, life: hire("painter") }),
      c("앞 목록으로", {}, "", { then: "f_art" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    // ── 선수의 이적·시즌·은퇴 (팀 스포츠: 축구·야구·농구·배구) ──────────
    r("sp_offer", 22, 38, "시즌이 끝났다. 이적 시장이 열렸고 에이전트에게서 전화가 왔다.", TRANSFER.concat([
      c("재계약하고 남는다", { bond: 3 }, "팬들이 내 이름을 외쳤다."),
    ]), { weight: 5, repeat: 2, when: teamAthlete }),
    // 해외 구단이 먼저 연락해 오는 제안. 선수는 영입 제안을, 은퇴한 선수는 코치·감독 제안을 받는다.
    r("sp_abroad", 20, 35, "해외 구단 스카우트가 경기를 보러 왔다는 소식이 들렸다. 에이전트가 계약서 초안을 보내왔다.", [
      c("제안을 받아들여 해외로 간다", { happiness: 5, bond: -5, health: -1 }, "공항 출국장에서 가족과 마지막으로 손을 흔들었다.", { sportMove: "abroad", need: { health: 74 } }),
      c("몸값을 더 높여 협상한다", { happiness: 3, bond: -4 }, "밤샘 협상 끝에 연봉이 두 배가 됐다.", { sportMove: "abroad", add: { pay: 1500 }, need: { health: 84 }, admit: true, fails: ["협상은 결렬됐다. 구단은 다른 선수를 데려갔다."], failFx: { happiness: -4 } }),
      c("국내에 남는다", { bond: 3 }, "팬들 앞에서 '여기가 내 집'이라고 말했다."),
    ], { weight: 4, repeat: 3, when: (s) => teamAthlete(s) && !SP(s).abroad && SP(s).tier <= 1 && s.age <= 34 }),
    r("coach_abroad", 34, 58, "예전에 뛰던 종목의 해외 구단에서 지도자로 와 달라는 연락이 왔다.", [
      c("해외 구단 지도자로 간다", { happiness: 4, bond: -4, knowledge: 2 }, "낯선 언어로 전술 회의를 이끌었다.", { add: { pay: 1500 }, life: { coachAbroad: true, cost: 600 }, need: { knowledge: 45 } }),
      c("국내에서 가르친다", { bond: 3 }, "익숙한 운동장이 더 편했다."),
    ], { weight: 3, repeat: 5, excludes: [], when: (s) => L(s).job === "coach" && !L(s).coachAbroad && ["soccer", "baseball", "basketball", "volleyball"].includes(L(s).lastJob) }),
    r("act_transfer", 20, 45, "이적 시장을 알아본다. 어느 길을 고를까?", TRANSFER.concat([
      c("이적하지 않는다", {}, "지금 구단에 남기로 했다."),
    ]), { chained: true, when: teamAthlete }),
    r("sp_season", 22, 36, "새 시즌이 시작됐다. 감독이 나를 어떻게 쓸지 알 수 없다.", [
      c("훈련에 전부를 건다", { health: -2, happiness: 2 }, "주전 명단에 내 이름이 올랐다.", { need: { health: 70 }, add: { rank: 1 } }),
      c("벤치에서 때를 기다린다", { happiness: -2 }, "교체 투입 몇 분이 전부였다."),
    ], { weight: 4, repeat: 3, when: (s) => teamAthlete(s) && (L(s).rank || 0) < 2 }),
    r("sp_retire", 34, 44, "몸이 예전 같지 않다. 선수 생활을 계속할까?", [
      c("코치로 전향한다", { happiness: 3, knowledge: 2 }, "라커룸에서 후배들에게 전술판을 펼쳤다.", { life: hire("coach") }),
      c("선수 생활을 이어 간다", { health: -3, happiness: 1 }, "한 시즌만 더, 하고 다시 신발끈을 맸다."),
      c("은퇴하고 다른 일을 찾는다", { happiness: -2 }, "은퇴 경기에서 팬들이 일어서서 박수를 쳤다.", { life: { job: null, pay: 0 } }),
    ], { weight: 6, repeat: 2, when: (s) => teamAthlete(s) && s.age >= 34 }),
    // ── 종목별 수상: 시즌 끝에 도전할 타이틀을 고른다. 클수록 몸이 받쳐 줘야 하고, 실패할 수도 있다. ──
    ...awardEvents(),
    r("f_athlete", 0, 120, "프로 선수로 뛰어 보기로 했다. 어느 종목일까?", [
      c("축구 선수", { health: 5, happiness: 4 }, "운동장 가득한 응원가가 귀를 울렸다.", { need: { health: 80 }, life: hire("soccer", { sport: { kind: "soccer", tier: 2, abroad: false, clubNo: 0 } }) }),
      c("야구 선수", { health: 4, happiness: 4 }, "9회 말, 타석에 들어서며 숨을 골랐다.", { need: { health: 78 }, life: hire("baseball", { sport: { kind: "baseball", tier: 2, abroad: false, clubNo: 0 } }) }),
      c("농구 선수", { health: 5, happiness: 4 }, "체육관 마룻바닥에 운동화 소리가 울렸다.", { need: { health: 82 }, life: hire("basketball", { sport: { kind: "basketball", tier: 2, abroad: false, clubNo: 0 } }) }),
      c("배구 선수", { health: 4, happiness: 4 }, "마지막 세트, 코트 위에서 서로의 이름을 불렀다.", { need: { health: 80 }, life: hire("volleyball", { sport: { kind: "volleyball", tier: 2, abroad: false, clubNo: 0 } }) }),
      c("골프 선수", { health: 3, happiness: 4 }, "새벽 안개 낀 필드에서 첫 티샷을 쳤다.", { need: { health: 70, knowledge: 35 }, life: hire("golf") }),
      c("수영 선수", { health: 5, happiness: 3 }, "물속에서 듣는 건 내 숨소리뿐이었다.", { need: { health: 85 }, life: hire("swimmer") }),
      c("육상 선수", { health: 5, happiness: 3 }, "출발 총성이 울리고 0.01초를 다퉜다.", { need: { health: 85 }, life: hire("trackfield") }),
      c("격투기 선수", { health: 4, happiness: 3, bond: -1 }, "링 위에서 내 이름이 불렸다.", { need: { health: 80 }, life: hire("fighter") }),
      c("다시 생각한다", {}, "다른 길도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_service2", 0, 120, "서비스·관광·스포츠. 다른 길도 있다. 어디에 지원할까?", [
      c("소믈리에", { happiness: 3 }, "향만 맡고 산지를 맞혔다.", { need: { knowledge: 42 }, life: hire("sommelier") }),
      c("큐그레이더", { happiness: 3 }, "하루에 커피 백 잔을 맛보고 뱉었다.", { need: { knowledge: 45 }, life: hire("qgrader") }),
      c("여행가이드", { happiness: 4, health: -1 }, "같은 설명을 다섯 나라 말로 했다.", { need: { knowledge: 35 }, life: hire("guide") }),
      c("물류관리사", { knowledge: 2 }, "택배 십만 개의 길을 하루에 정했다.", { need: { knowledge: 48 }, life: hire("logistician") }),
      c("무역사무원", { knowledge: 2 }, "시차 때문에 밤에 메일을 보냈다.", { need: { knowledge: 45 }, life: hire("trade") }),
      c("퍼포먼스 마케터", { knowledge: 2 }, "클릭 한 번의 값을 원 단위로 쟀다.", { need: { knowledge: 50 }, life: hire("perf") }),
      c("브랜드 매니저", { happiness: 3 }, "로고 색 하나로 석 달을 싸웠다.", { need: { knowledge: 55 }, life: hire("brand") }),
      c("광고기획자(AE)", { bond: 2, health: -2 }, "경쟁 PT 전날 회사에서 잤다.", { need: { knowledge: 52 }, life: hire("ae") }),
      c("웨딩플래너", { bond: 3 }, "남의 결혼식에서 매주 울었다.", { need: { knowledge: 35 }, life: hire("wedding") }),
      c("메이크업 아티스트", { happiness: 3 }, "거울 속 얼굴이 환하게 웃었다.", { need: { knowledge: 30 }, life: hire("makeup") }),
      c("네일아티스트", { happiness: 2 }, "손톱 위에 작은 벚꽃을 그렸다.", { need: { knowledge: 25 }, life: hire("nail") }),
      c("플로리스트", { happiness: 4 }, "새벽 꽃시장 냄새로 하루를 시작했다.", { need: { knowledge: 30 }, life: hire("florist") }),
      c("미용사", { bond: 3 }, "단골의 머리 모양을 다 외웠다.", { need: { knowledge: 25 }, life: hire("hair") }),
      c("영업사원", { bond: 3, health: -2 }, "명함 한 통이 일주일 만에 비었다.", { need: { knowledge: 35 }, life: hire("sales") }),
      c("앞 목록으로", {}, "", { then: "f_service" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("f_make2", 0, 120, "생산·교통·농림어업. 다른 길도 있다. 어디에 지원할까?", [
      c("용접원", { health: -2 }, "불꽃 너머로 철판이 하나로 붙었다.", { need: { knowledge: 25 }, life: hire("welder") }),
      c("전기공사 기술자", { knowledge: 2 }, "내 손으로 마을 가로등이 켜졌다.", { need: { knowledge: 35 }, life: hire("electrician") }),
      c("도배·타일공", { health: -2 }, "줄눈 하나 틀어진 것도 눈에 보였다.", { need: { knowledge: 20 }, life: hire("tiler") }),
      c("중장비 운전원", { health: -1 }, "굴착기 팔이 내 팔처럼 움직였다.", { need: { knowledge: 25 }, life: hire("heavy") }),
      c("금형·공작기계 조작원", { knowledge: 2 }, "0.01밀리를 손끝으로 느꼈다.", { need: { knowledge: 30 }, life: hire("machinist") }),
      c("품질관리원", { knowledge: 2 }, "불량품 하나를 찾아 라인을 멈췄다.", { need: { knowledge: 38 }, life: hire("qc") }),
      c("산림공학 기술자", { health: 4 }, "지리산 자락에 나무 만 그루를 심었다.", { need: { knowledge: 45 }, life: hire("forest") }),
      c("조경원", { health: 3 }, "아파트 앞 소나무를 내가 세웠다.", { need: { knowledge: 22 }, life: hire("landscape") }),
      c("원예사", { health: 3, happiness: 3 }, "온실 문을 열면 흙냄새가 먼저 왔다.", { need: { knowledge: 22 }, life: hire("gardener") }),
      c("수산양식 기술자", { health: 2 }, "남해 바다 가두리에서 해가 떴다.", { need: { knowledge: 35 }, life: hire("aqua") }),
      c("창고정리·포장원", { health: -3 }, "하루 이만 보를 상자 사이에서 걸었다.", { life: hire("warehouse") }),
      c("건물관리원", { bond: 2 }, "주민들이 고장 나면 나부터 찾았다.", { need: { knowledge: 15 }, life: hire("building") }),
      c("목수", { happiness: 3, health: -1 }, "대패질 소리에 마음이 고요해졌다.", { need: { knowledge: 20 }, life: hire("carpenter") }),
      c("배관공", { health: -1 }, "한겨울 언 수도관을 녹였다.", { need: { knowledge: 20 }, life: hire("plumber") }),
      c("환경 미화원", { health: 2, bond: 2 }, "모두가 자는 새벽 거리를 깨끗이 했다.", { life: hire("cleaner") }),
      c("택배원", { health: -3 }, "엘리베이터 없는 5층을 하루 스무 번 올랐다.", { life: hire("courier") }),
      c("앞 목록으로", {}, "", { then: "f_make" }),
      c("다시 생각한다", {}, "다른 분야도 둘러보기로 했다."),
    ], { chained: true }),
    r("major", 0, 120, "어느 계열로 갈까?", [
      c("공학·IT 계열", {}, "", { then: "m_tech" }),
      c("의약 계열", {}, "", { then: "m_med" }),
      c("자연과학 계열", {}, "", { then: "m_sci" }),
      c("인문·교육 계열", {}, "", { then: "m_hum" }),
      c("사회·상경 계열", {}, "", { then: "m_soc" }),
      c("예술·체육·서비스 계열", {}, "", { then: "m_art" }),
    ], { chained: true }),
    // ── 대학 선택: 계열·과를 고르면 이어서 대학(과 지역)을 고릅니다. 높은 곳일수록 실력이 필요하고, 취업에 가산점이 붙습니다.
    r("uni_pick", 0, 120, "어느 대학에 갈까?", [
      c("서울대학교 (월드클래스 · 서울)", { knowledge: 6, bond: -2 }, "관악산 중턱의 캠퍼스에서 서울살이가 시작됐다.", { need: { knowledge: 70 }, life: UNI("서울대학교", 3, "서울") }),
      c("연세대학교 (월드클래스 · 서울)", { knowledge: 6 }, "신촌 거리에서 새내기 생활이 시작됐다.", { need: { knowledge: 70 }, life: UNI("연세대학교", 3, "서울") }),
      c("고려대학교 (월드클래스 · 서울)", { knowledge: 6 }, "안암 잔디밭에서 막걸리 잔이 돌았다.", { need: { knowledge: 70 }, life: UNI("고려대학교", 3, "서울") }),
      c("KAIST (월드클래스 · 대전)", { knowledge: 7, happiness: -2 }, "밤새 불 켜진 연구동이 집 같았다.", { need: { knowledge: 72 }, life: UNI("KAIST", 3, "대전") }),
      c("UNIST (월드클래스 · 울산)", { knowledge: 6 }, "울산 캠퍼스의 호수가 눈에 들어왔다.", { need: { knowledge: 70 }, life: UNI("UNIST", 3, "울산") }),
      c("한양대학교 (탑클래스 · 서울)", { knowledge: 4 }, "왕십리 역에서 캠퍼스까지 걸었다.", { need: { knowledge: 60 }, life: UNI("한양대학교", 2, "서울") }),
      c("부산대학교 (탑클래스 · 부산)", { knowledge: 4, happiness: 2 }, "금정산 아래 캠퍼스에서 바다 냄새가 났다.", { need: { knowledge: 60 }, life: UNI("부산대학교", 2, "부산") }),
      c("경상국립대학교 (진주)", { knowledge: 3, happiness: 2 }, "하동에서 가까워 주말마다 집에 갈 수 있었다.", { need: { knowledge: 50 }, life: UNI("경상국립대학교", 1, "진주") }),
      c("지역 사립대 (진주)", { knowledge: 2, happiness: 3 }, "작은 캠퍼스에서 모두가 서로를 알았다.", { life: UNI("지역 사립대", 0, "진주") }),
      c("이번에는 가지 않고 재수한다", { knowledge: 6, happiness: -5, money: -800 }, "학원 자습실에서 한 해를 보냈다. 수능 날 아침은 유난히 추웠다.", { skip: 1, sets: ["retook"], life: RETAKE, then: "major" }),
    ], { chained: true }),
    r("m_tech", 0, 120, "공학·IT 계열. 어느 과에 갈까?", [
      c("컴퓨터공학", { knowledge: 6 }, "강의실 맨 앞자리에 앉았다.", { life: { student: true, major: "컴퓨터공학" }, need: { knowledge: 40 } }),
      c("게임 디자인", { knowledge: 4, happiness: 4 }, "과제로 만든 게임을 친구들이 해 봤다.", { life: { student: true, major: "게임 디자인" } }),
      c("기계공학", { knowledge: 5 }, "공작실에서 기름 냄새가 났다.", { life: { student: true, major: "기계공학" }, need: { knowledge: 40 } }),
      c("전자공학", { knowledge: 5 }, "납땜 연기가 피어올랐다.", { life: { student: true, major: "전자공학" }, need: { knowledge: 45 } }),
      c("화학공학", { knowledge: 5 }, "실험복에 얼룩이 늘었다.", { life: { student: true, major: "화학공학" }, need: { knowledge: 50 } }),
      c("건축학", { knowledge: 4, health: -2 }, "모형을 만들다 밤을 새웠다.", { life: { student: true, major: "건축학" }, need: { knowledge: 45 } }),
      c("소프트웨어학", { knowledge: 6 }, "첫 학기에 자료구조로 밤을 새웠다.", { life: { student: true, major: "소프트웨어학" }, need: { knowledge: 45 } }),
      c("인공지능학", { knowledge: 7 }, "행렬 계산이 꿈에도 나왔다.", { life: { student: true, major: "인공지능학" }, need: { knowledge: 55 } }),
      c("데이터사이언스", { knowledge: 6 }, "엑셀 대신 파이썬을 켰다.", { life: { student: true, major: "데이터사이언스" }, need: { knowledge: 50 } }),
      c("정보보안", { knowledge: 6 }, "해킹 대회 동아리에 들어갔다.", { life: { student: true, major: "정보보안" }, need: { knowledge: 45 } }),
      c("반도체공학", { knowledge: 6 }, "방진복을 처음 입어 봤다.", { life: { student: true, major: "반도체공학" }, need: { knowledge: 55 } }),
      c("신소재공학", { knowledge: 5 }, "전자 현미경으로 금속 결정을 봤다.", { life: { student: true, major: "신소재공학" }, need: { knowledge: 45 } }),
      c("산업공학", { knowledge: 5 }, "공장 동선을 엑셀로 바꿔 그렸다.", { life: { student: true, major: "산업공학" }, need: { knowledge: 45 } }),
      c("토목공학", { knowledge: 5 }, "측량기를 메고 캠퍼스를 돌았다.", { life: { student: true, major: "토목공학" }, need: { knowledge: 40 } }),
      c("환경공학", { knowledge: 5 }, "섬진강 수질 조사 과제를 맡았다.", { life: { student: true, major: "환경공학" }, need: { knowledge: 40 } }),
      c("항공우주공학", { knowledge: 6 }, "풍동 실험실에서 날개 모형이 떨렸다.", { life: { student: true, major: "항공우주공학" }, need: { knowledge: 60 } }),
      c("조선해양공학", { knowledge: 5 }, "거제 조선소로 현장 실습을 갔다.", { life: { student: true, major: "조선해양공학" }, need: { knowledge: 45 } }),
      c("원자력공학", { knowledge: 6 }, "방사선 측정기 소리에 익숙해졌다.", { life: { student: true, major: "원자력공학" }, need: { knowledge: 55 } }),
      c("로봇공학", { knowledge: 6 }, "로봇 축구 대회에서 첫 골을 넣었다.", { life: { student: true, major: "로봇공학" }, need: { knowledge: 50 } }),
      c("생명공학", { knowledge: 6 }, "피펫 끝이 손에 익었다.", { life: { student: true, major: "생명공학" }, need: { knowledge: 50 } }),
      c("도시공학", { knowledge: 5 }, "하동 읍내 지도를 다시 그려 봤다.", { life: { student: true, major: "도시공학" }, need: { knowledge: 40 } }),
    ], { chained: true }),
    r("m_med", 0, 120, "의약 계열. 어느 과에 갈까?", [
      c("의학", { knowledge: 8, health: -3 }, "해부학 책이 베개보다 두꺼웠다.", { life: { student: true, major: "의학" }, need: { knowledge: 85 } }),
      c("치의학", { knowledge: 7 }, "치아 모형을 수백 번 깎았다.", { life: { student: true, major: "치의학" }, need: { knowledge: 82 } }),
      c("한의학", { knowledge: 7 }, "약초 이름을 외웠다.", { life: { student: true, major: "한의학" }, need: { knowledge: 78 } }),
      c("약학", { knowledge: 7 }, "분자 구조가 꿈에 나왔다.", { life: { student: true, major: "약학" }, need: { knowledge: 78 } }),
      c("간호학", { knowledge: 5, bond: 3 }, "실습 첫날, 환자의 손을 잡았다.", { life: { student: true, major: "간호학" }, need: { knowledge: 45 } }),
      c("수의학", { knowledge: 7 }, "실습견 이름을 하나하나 외웠다.", { life: { student: true, major: "수의학" }, need: { knowledge: 80 } }),
      c("물리치료학", { knowledge: 5, health: 2 }, "서로의 어깨를 풀어 주며 공부했다.", { life: { student: true, major: "물리치료학" }, need: { knowledge: 45 } }),
      c("작업치료학", { knowledge: 5, bond: 2 }, "젓가락 쥐는 법부터 다시 배웠다.", { life: { student: true, major: "작업치료학" }, need: { knowledge: 42 } }),
      c("임상병리학", { knowledge: 5 }, "시험관 수백 개에 이름표를 붙였다.", { life: { student: true, major: "임상병리학" }, need: { knowledge: 45 } }),
      c("방사선학", { knowledge: 5 }, "엑스레이 사진 속 뼈를 읽는 법을 배웠다.", { life: { student: true, major: "방사선학" }, need: { knowledge: 45 } }),
      c("치위생학", { knowledge: 4, bond: 2 }, "친구 입속을 들여다보며 실습했다.", { life: { student: true, major: "치위생학" }, need: { knowledge: 40 } }),
      c("응급구조학", { knowledge: 4, health: 3 }, "심폐소생술 마네킹을 수백 번 눌렀다.", { life: { student: true, major: "응급구조학" }, need: { knowledge: 40 } }),
      c("언어치료학", { knowledge: 4, bond: 3 }, "아이들 발음을 녹음해 듣고 또 들었다.", { life: { student: true, major: "언어치료학" }, need: { knowledge: 42 } }),
      c("보건행정학", { knowledge: 4 }, "병원이 돌아가는 숫자를 배웠다.", { life: { student: true, major: "보건행정학" }, need: { knowledge: 38 } }),
    ], { chained: true }),
    r("m_soc", 0, 120, "사회·상경 계열. 어느 과에 갈까?", [
      c("경영학", { knowledge: 4, bond: 2 }, "조별 과제에서 조장을 맡았다.", { life: { student: true, major: "경영학" }, need: { knowledge: 45 } }),
      c("경제학", { knowledge: 5 }, "그래프가 세상을 설명했다.", { life: { student: true, major: "경제학" }, need: { knowledge: 50 } }),
      c("법학", { knowledge: 6, health: -2 }, "법전 무게에 가방끈이 늘어났다.", { life: { student: true, major: "법학" }, need: { knowledge: 70 } }),
      c("사회복지학", { bond: 5 }, "봉사 시간이 쌓였다.", { life: { student: true, major: "사회복지학" } }),
      c("미디어·언론", { knowledge: 4, happiness: 3 }, "학보사에 첫 기사를 썼다.", { life: { student: true, major: "미디어·언론" }, need: { knowledge: 40 } }),
      c("행정학", { knowledge: 5 }, "공무원 시험 책이 과방에 쌓여 있었다.", { life: { student: true, major: "행정학" }, need: { knowledge: 48 } }),
      c("정치외교학", { knowledge: 5, bond: 2 }, "모의 유엔 회의에서 대사 역할을 맡았다.", { life: { student: true, major: "정치외교학" }, need: { knowledge: 55 } }),
      c("사회학", { knowledge: 4, bond: 2 }, "설문지 300장을 돌렸다.", { life: { student: true, major: "사회학" }, need: { knowledge: 42 } }),
      c("심리학", { knowledge: 5, bond: 2 }, "사람 마음을 실험으로 재 봤다.", { life: { student: true, major: "심리학" }, need: { knowledge: 50 } }),
      c("무역학", { knowledge: 4 }, "부산항 견학에서 컨테이너 숫자를 셌다.", { life: { student: true, major: "무역학" }, need: { knowledge: 42 } }),
      c("회계학", { knowledge: 5 }, "차변과 대변이 맞을 때 기뻤다.", { life: { student: true, major: "회계학" }, need: { knowledge: 45 } }),
      c("부동산학", { knowledge: 4 }, "등기부등본 읽는 법을 배웠다.", { life: { student: true, major: "부동산학" }, need: { knowledge: 38 } }),
      c("광고홍보학", { happiness: 3, knowledge: 3 }, "공모전 포스터를 밤새 만들었다.", { life: { student: true, major: "광고홍보학" }, need: { knowledge: 40 } }),
      c("경찰행정학", { health: 3, knowledge: 3 }, "체력 시험 준비로 매일 운동장을 뛰었다.", { life: { student: true, major: "경찰행정학" }, need: { knowledge: 45 } }),
      c("국제학", { knowledge: 5 }, "교환학생 신청서를 처음 써 봤다.", { life: { student: true, major: "국제학" }, need: { knowledge: 50 } }),
      c("군사학", { health: 4, knowledge: 3 }, "학군단 제복을 입고 강의실에 들어갔다.", { life: { student: true, major: "군사학" }, need: { knowledge: 45 } }),
    ], { chained: true }),
    r("m_sci", 0, 120, "자연과학 계열. 어느 과에 갈까?", [
      c("수학", { knowledge: 7 }, "증명 하나에 일주일을 썼다.", { life: { student: true, major: "수학" }, need: { knowledge: 55 } }),
      c("통계학", { knowledge: 6 }, "평균 뒤에 숨은 분포를 보게 됐다.", { life: { student: true, major: "통계학" }, need: { knowledge: 50 } }),
      c("물리학", { knowledge: 7 }, "칠판 가득한 수식이 우주를 설명했다.", { life: { student: true, major: "물리학" }, need: { knowledge: 55 } }),
      c("화학", { knowledge: 6 }, "실험복 소매에 구멍이 하나 늘었다.", { life: { student: true, major: "화학" }, need: { knowledge: 50 } }),
      c("생명과학", { knowledge: 6 }, "초파리를 키우며 한 학기를 보냈다.", { life: { student: true, major: "생명과학" }, need: { knowledge: 50 } }),
      c("지구과학·천문학", { knowledge: 5, happiness: 3 }, "지리산 관측소에서 별을 셌다.", { life: { student: true, major: "지구과학·천문학" }, need: { knowledge: 45 } }),
      c("식품영양학", { health: 3, knowledge: 3 }, "급식 식단표를 직접 짜 봤다.", { life: { student: true, major: "식품영양학" }, need: { knowledge: 38 } }),
      c("농생명과학", { health: 3, knowledge: 3 }, "하동 녹차밭 토양을 채취했다.", { life: { student: true, major: "농생명과학" }, need: { knowledge: 35 } }),
      c("해양학", { health: 2, knowledge: 4 }, "조사선을 타고 남해로 나갔다.", { life: { student: true, major: "해양학" }, need: { knowledge: 42 } }),
      c("산림·조경학", { health: 4, knowledge: 3 }, "지리산 나무 이름을 백 개 외웠다.", { life: { student: true, major: "산림·조경학" }, need: { knowledge: 35 } }),
    ], { chained: true }),
    r("m_hum", 0, 120, "인문·교육 계열. 어느 과에 갈까?", [
      c("국어국문학", { knowledge: 5 }, "옛 소설을 원문으로 읽었다.", { life: { student: true, major: "국어국문학" }, need: { knowledge: 45 } }),
      c("영어영문학", { knowledge: 5 }, "셰익스피어를 원서로 읽다 졸았다.", { life: { student: true, major: "영어영문학" }, need: { knowledge: 48 } }),
      c("중어중문학", { knowledge: 5 }, "성조 때문에 혀가 꼬였다.", { life: { student: true, major: "중어중문학" }, need: { knowledge: 42 } }),
      c("일어일문학", { knowledge: 5 }, "애니메이션 대사가 자막 없이 들리기 시작했다.", { life: { student: true, major: "일어일문학" }, need: { knowledge: 42 } }),
      c("사학", { knowledge: 5 }, "섬진강 나루터의 옛 기록을 찾았다.", { life: { student: true, major: "사학" }, need: { knowledge: 45 } }),
      c("철학", { knowledge: 6, happiness: 2 }, "왜 사는지에 대한 리포트를 썼다.", { life: { student: true, major: "철학" }, need: { knowledge: 48 } }),
      c("문헌정보학", { knowledge: 4 }, "책 분류 번호를 외웠다.", { life: { student: true, major: "문헌정보학" }, need: { knowledge: 40 } }),
      c("문예창작", { happiness: 4, knowledge: 3 }, "합평 시간마다 원고에 빨간 줄이 늘었다.", { life: { student: true, major: "문예창작" }, need: { knowledge: 35 } }),
      c("교육학 (교대)", { knowledge: 5, bond: 4 }, "칠판 앞에 서는 연습을 했다.", { life: { student: true, major: "교육학" }, need: { knowledge: 55 } }),
      c("유아교육", { bond: 5 }, "실습 유치원에서 이름표를 단 아이들이 달려왔다.", { life: { student: true, major: "유아교육" }, need: { knowledge: 42 } }),
      c("특수교육", { bond: 6 }, "기다리는 법을 배웠다.", { life: { student: true, major: "특수교육" }, need: { knowledge: 48 } }),
      c("국어교육", { knowledge: 5, bond: 3 }, "모의 수업에서 시를 읽어 줬다.", { life: { student: true, major: "국어교육" }, need: { knowledge: 58 } }),
      c("수학교육", { knowledge: 6, bond: 2 }, "학원 대신 교생 실습으로 첫 수업을 했다.", { life: { student: true, major: "수학교육" }, need: { knowledge: 60 } }),
      c("영어교육", { knowledge: 5, bond: 3 }, "영어로만 진행하는 수업을 연습했다.", { life: { student: true, major: "영어교육" }, need: { knowledge: 58 } }),
      c("체육교육", { health: 5, bond: 3 }, "임용 실기 시험을 위해 매일 뛰었다.", { life: { student: true, major: "체육교육" }, need: { knowledge: 50 } }),
    ], { chained: true }),
    r("m_art", 0, 120, "예술·체육·서비스 계열. 어느 과에 갈까?", [
      c("시각디자인", { happiness: 4 }, "포트폴리오가 두꺼워졌다.", { life: { student: true, major: "시각디자인" } }),
      c("음악", { happiness: 6 }, "연습실 불이 꺼지지 않았다.", { life: { student: true, major: "음악" }, need: { happiness: 60 } }),
      c("체육", { health: 6 }, "아침마다 운동장을 돌았다.", { life: { student: true, major: "체육" }, need: { health: 75 } }),
      c("호텔관광", { bond: 3, happiness: 3 }, "실습 호텔의 유니폼을 입었다.", { life: { student: true, major: "호텔관광" } }),
      c("산업디자인", { happiness: 4 }, "의자 하나를 열 번 다시 만들었다.", { life: { student: true, major: "산업디자인" }, need: { knowledge: 35 } }),
      c("패션디자인", { happiness: 5 }, "졸업 작품 쇼 런웨이 뒤에서 떨었다.", { life: { student: true, major: "패션디자인" }, need: { knowledge: 30 } }),
      c("실내디자인", { happiness: 3, knowledge: 2 }, "자취방을 과제 삼아 꾸몄다.", { life: { student: true, major: "실내디자인" }, need: { knowledge: 30 } }),
      c("영상디자인", { happiness: 4 }, "렌더링이 끝나길 기다리며 잤다.", { life: { student: true, major: "영상디자인" }, need: { knowledge: 32 } }),
      c("애니메이션", { happiness: 5, health: -2 }, "3초짜리 동작에 그림 72장을 그렸다.", { life: { student: true, major: "애니메이션" }, need: { knowledge: 32 } }),
      c("실용음악", { happiness: 6 }, "합주실에서 첫 자작곡을 연주했다.", { life: { student: true, major: "실용음악" }, need: { happiness: 55 } }),
      c("연극영화", { happiness: 6, bond: 2 }, "단편 영화 크레딧에 이름이 올라갔다.", { life: { student: true, major: "연극영화" } }),
      c("무용", { health: 5, happiness: 3 }, "연습실 거울 앞에서 하루를 보냈다.", { life: { student: true, major: "무용" }, need: { health: 65 } }),
      c("사진", { happiness: 4 }, "암실 빨간 불빛 아래서 첫 인화를 했다.", { life: { student: true, major: "사진" } }),
      c("공예", { happiness: 4 }, "하동 도자기 공방에서 물레를 돌렸다.", { life: { student: true, major: "공예" } }),
      c("조리·외식", { happiness: 3, health: 1 }, "칼질 소리가 리듬처럼 들리기 시작했다.", { life: { student: true, major: "조리·외식" } }),
      c("뷰티·미용", { happiness: 3, bond: 2 }, "마네킹 머리를 백 번 잘랐다.", { life: { student: true, major: "뷰티·미용" } }),
      c("항공서비스", { bond: 3, health: 2 }, "기내 방송 연습을 거울 앞에서 했다.", { life: { student: true, major: "항공서비스" }, need: { knowledge: 30 } }),
      c("스포츠과학", { health: 5, knowledge: 2 }, "운동선수들의 심박수를 기록했다.", { life: { student: true, major: "스포츠과학" }, need: { knowledge: 35 } }),
      c("e스포츠", { happiness: 5 }, "학교 대표로 대학 리그에 나갔다.", { life: { student: true, major: "e스포츠" } }),
    ], { chained: true }),
    r("college", 22, 24, "마이스터고를 졸업한 지 3년이 지났다. 이제 대학에 갈 수 있다.", [
      c("재직자 특별전형으로 야간 대학에 다닌다", { knowledge: 8, health: -3, money: -800 }, "퇴근하고 강의실로 향했다.", { when: (s) => working(s) && s.age - (L(s).since || s.age) >= 3, life: { major: "컴퓨터공학" } }),
      c("일을 그만두고 대학에 간다", { knowledge: 6, money: -500 }, "스무 살들 사이에서 새내기가 되었다.", { life: { job: null }, then: "major" }),
      c("지금 하는 일에 집중한다", { knowledge: 2 }, "학위 대신 경력이 쌓였다."),
    ], { requires: ["sw"], excludes: ["dropout"], repeat: 4, weight: 60, when: (s) => !L(s).major && !L(s).student }),
    r("progamer", 17, 23, "프로게임단에서 테스트를 보자는 연락이 왔다.", [
      c("프로게이머가 된다", { happiness: 8, health: -3 }, "대회 무대의 조명이 눈부셨다.", { need: { happiness: 50 }, life: hire("progamer") }),
      c("취미로 남긴다", { knowledge: 2 }, "랭크 게임은 주말에만 했다."),
    ], { requires: ["gamer"], when: free }),
    r("switch", 28, 55, "지금 일이 맞는지 모르겠다. 다른 일을 해 볼까?", [
      c("개발을 배워 전직한다", { knowledge: 6, money: -500 }, "첫 코드 리뷰에서 칭찬을 받았다.", { need: { knowledge: 60 }, when: (s) => !["dev", "ai", "security"].includes(L(s).job), life: hire("dev") }),
      c("요리사가 된다", { happiness: 5, money: -300 }, "내 이름을 건 메뉴가 생겼다.", { when: (s) => L(s).job !== "chef", life: hire("chef") }),
      c("하동으로 내려가 녹차 농사를 짓는다", { health: 5, happiness: 5 }, "찻잎 따는 손이 빨라졌다.", { when: (s) => away(s) && L(s).job !== "farmer", life: hire("farmer", { home: "하동", cost: 100 }) }),
      c("유튜브를 시작한다", { happiness: 4 }, "구독자가 조금씩 늘었다.", { when: (s) => L(s).job !== "creator", life: hire("creator") }),
      c("지금 일을 계속한다", { knowledge: 2 }, "익숙함도 하나의 재능이었다."),
    ], { repeat: 8, when: working }),
    r("viral", 20, 60, "올린 영상 하나가 갑자기 퍼졌다.", [
      c("더 열심히 찍는다", { happiness: 6, health: -3 }, "구독자가 열 배로 늘었다.", { add: { rank: 1, pay: 3000 } }),
      c("하던 대로 한다", { happiness: 3 }, "꾸준한 사람들이 남았다.", { add: { pay: 800 } }),
    ], { when: (s) => L(s).job === "creator", repeat: 6 }),

    // ── 일 (무작위) ───────────────────────────────────────
    // 정치인은 승진 대신 선거를 치릅니다. 실력과 유대가 표가 되지만, 떨어질 수도 있습니다.
    // 장교와 고위 공무원은 진급 심사로 한 계단씩 오릅니다. 떨어지면 다음 심사를 기다립니다.
    r("stars", 24, 66, "진급 심사가 다가왔다.", [
      ...JOBS.officer.ranks.slice(1).map((t, k) => c(`${t} 진급 심사를 받는다`, { health: -2, knowledge: 1 }, t === "국방부 장관" ? "대통령이 직접 임명장을 건넸다. 국방부 장관이 되었다." : `${t} 계급장을 달았다.`,
        { ladder: true, need: { knowledge: 34 + k * 4 }, when: (s) => L(s).job === "officer" && rank(s) === k, life: hire("officer", { rank: k + 1 }), fails: PASSED })),
      ...JOBS.senior.ranks.slice(1).map((t, k) => c(`${t} 자리에 도전한다`, { health: -2, knowledge: 1 }, t === "장관" ? "국무회의 자리에 내 이름표가 놓였다. 장관이 되었다." : `${t} 자리에 올랐다.`,
        { ladder: true, need: { knowledge: t === "장관" ? 80 : t === "차관" ? 72 : 50 + k * 4 }, when: (s) => L(s).job === "senior" && rank(s) === k, life: hire("senior", { rank: k + 1 }), fails: PASSED })),
      c("이번엔 다음을 기약한다", { health: 2, bond: 2 }, "동기가 먼저 올라갔다. 축하 화분을 보냈다."),
    ], { weight: 15, repeat: 1, when: (s) => ["officer", "senior"].includes(L(s).job) && rank(s) < L(s).ranks.length - 1 && s.age - (L(s).since || s.age) >= 1 }),
    r("election", 25, 80, "선거철이다. 출마할까?", [
      c("하동군의원에 출마한다", { health: -3, money: -300 }, "당선. 군청 앞 현수막에 내 얼굴이 걸렸다.", { vote: true, need: { knowledge: 42 }, when: (s) => rank(s) === 0, life: hire("politician", { rank: 1, pay: 4500 }), fails: LOSE }),
      c("경상남도의원에 출마한다", { health: -3, money: -500 }, "당선. 창원 도의회로 출근하게 됐다.", { vote: true, need: { knowledge: 48 }, when: (s) => rank(s) === 1, life: hire("politician", { rank: 2, pay: 7000 }), fails: LOSE }),
      c("국회의원에 출마한다", { health: -4, money: -1000 }, "당선. 금배지를 달고 여의도에 들어섰다.", { vote: true, need: { knowledge: 55 }, when: (s) => rank(s) === 2, life: hire("politician", { rank: 3, pay: 15000 }), fails: LOSE }),
      c("당 대표 경선에 나간다", { health: -4, bond: -2 }, "대표가 됐다. 어제의 동료가 오늘의 적이 됐다.", { vote: true, need: { knowledge: 60 }, when: (s) => rank(s) === 3, life: hire("politician", { rank: 4, pay: 15000 }), fails: LOSE }),
      c("대통령 선거에 출마한다", { health: -6, money: -2000 }, "새벽 개표 끝에 당선. 하동 읍내에 축하 현수막이 백 개 걸렸다.", { vote: true, need: { knowledge: 65 }, when: (s) => rank(s) === 4 && s.age >= 40, life: hire("politician", { rank: 5, pay: 25000 }), fails: LOSE }),
      c("이번엔 나가지 않는다", { health: 2, bond: 2 }, "다른 후보의 선거 사무실에 떡을 돌렸다."),
    ], { weight: 6, repeat: 4, when: (s) => L(s).job === "politician" && rank(s) < 5 }),
    // ── 직접 도전 ── 화면의 '도전' 칸 버튼으로만 열립니다(chained).
    // 지역구 국회의원: 피선거권은 만 18세, 기탁금 1500만 원. 표는 실력과 유대에서 나옵니다(bar가 기준선).
    r("act_assembly", 18, 100, "지역구 국회의원 선거에 나가기로 했다. 기탁금 1500만 원을 맡겨야 한다.", [
      c("정당 공천을 받아 출마한다", { health: -4, money: -1500 }, "당선. 금배지를 달고 여의도에 들어섰다.", { vote: true, bar: 52, need: { knowledge: 45, money: 1500 }, life: hire("politician", { rank: 3, pay: 15000 }), fails: LOSE, failFx: { happiness: -6, health: -3, money: -1500 } }),
      c("무소속으로 출마한다", { health: -5, money: -1500, bond: 3 }, "무소속 돌풍. 개표 마지막에 뒤집었다.", { vote: true, bar: 62, need: { money: 1500 }, life: hire("politician", { rank: 3, pay: 15000 }), fails: LOSE, failFx: { happiness: -6, health: -3, money: -1500 } }),
      c("이번에는 접는다", { health: 1 }, "선거 사무실 계약을 취소했다."),
    ], { chained: true, when: (s) => s.age >= 18 && !(L(s).job === "politician" && rank(s) >= 3) }),
    // 창업: 회사가 어떻게 될지는 그 뒤 투자·위기·매각 사건이 정합니다.
    r("act_startup", 19, 100, "내 일을 해 보기로 했다. 무엇으로 시작할까?", [
      c("앱 서비스 스타트업을 차린다", { knowledge: 4, happiness: 4, health: -3, money: -2000 }, "공유 오피스 한 칸에 간판 없는 회사를 차렸다.", { need: { knowledge: 45, money: 2000 }, life: hire("founder") }),
      c("하동 녹차 브랜드를 만든다", { happiness: 5, bond: 3, money: -1500 }, "녹차밭 사진으로 첫 상세 페이지를 만들었다.", { need: { knowledge: 30, money: 1500 }, life: hire("founder") }),
      c("동네에 가게를 연다", { happiness: 4, bond: 4, health: -2, money: -3000 }, "개업 떡을 돌렸다. 첫 손님은 옆집 할머니였다.", { need: { money: 3000 }, life: hire("founder") }),
      c("아직은 때가 아니다", {}, "사업 계획서를 서랍에 넣어 두었다."),
    ], { chained: true, when: (s) => s.age >= 19 && L(s).job !== "founder" && !L(s).student }),
    r("term", 45, 90, "5년 임기가 끝났다. 마지막 출근길이다.", [
      c("고향 하동으로 내려간다", { happiness: 6, health: 4, bond: 4 }, "평사리 들판을 걷는 전직 대통령을 동네 사람들이 반겼다.", { life: { job: null, pay: 0, retired: true } }),
      c("회고록을 쓴다", { knowledge: 4, money: 2000 }, "첫 장을 하동 녹차밭 이야기로 시작했다.", { life: { job: null, pay: 0, retired: true } }),
    ], { weight: 5, when: (s) => L(s).job === "politician" && rank(s) === 5 && s.age - (L(s).since || s.age) >= 5 }),
    r("scandal", 30, 75, "누군가 두툼한 봉투를 내민다. 후원금이라고 한다.", [
      c("받는다", { money: 3000, happiness: -2 }, "봉투는 생각보다 무거웠다. 그날 밤 잠이 오지 않았다.", { sets: ["dirty"] }),
      c("돌려보낸다", { bond: 3, happiness: 2 }, "융통성 없다는 소리를 들었다. 그래도 발 뻗고 잤다."),
    ], { weight: 0.6, when: (s) => ["politician", "senior", "staffer"].includes(L(s).job) }),
    r("indicted", 30, 85, "검찰이 사무실을 압수수색했다. 그 봉투 때문이다.", [
      c("모든 걸 인정한다", { happiness: -15, bond: -8, money: -3000 }, "직을 잃었다. 하동 사람들은 한동안 내 이름을 입에 올리지 않았다.", { clears: ["dirty"], life: { job: null, pay: 0 } }),
      c("끝까지 부인한다", { happiness: -10, health: -6 }, "재판은 3년을 끌었고, 결국 유죄였다.", { clears: ["dirty"], life: { job: null, pay: 0 } }),
    ], { weight: 0.8, requires: ["dirty"], when: working }),
    r("promote", 23, 64, "승진 기회가 왔다.", [
      c("받아들인다", { happiness: 4, health: -2, knowledge: 3 }, "책임이 늘었고 연봉도 올랐다.", { add: { rank: 1, pay: 900 } }),
      c("지금 자리에 남는다", { happiness: 2, bond: 2 }, "저녁이 있는 삶을 골랐다."),
      c("더 좋은 회사로 옮긴다", { happiness: 3 }, "새 명함을 받았다.", { need: { knowledge: 60 }, add: { rank: 1, pay: 1400 } }),
    ], { weight: 2, repeat: 4, when: (s) => desk(s) && !["politician", "officer", "senior"].includes(L(s).job) && (L(s).rank || 0) < (L(s).ranks || []).length - 1 && s.age - (L(s).since || 0) >= 2 }),
    r("overtime", 23, 60, "마감이 코앞이다. 오늘도 야근이다.", [
      c("끝까지 남는다", { knowledge: 3, health: -4, money: 200 }, "자정 넘어 택시를 탔다."),
      c("정시에 퇴근한다", { health: 2, happiness: 2 }, "저녁 하늘이 오랜만이었다."),
      c("팀원들과 나눠서 끝낸다", { bond: 4, knowledge: 1 }, "같이 시킨 야식이 맛있었다."),
    ], { repeat: 3, when: desk }),
    r("sideproject", 22, 45, "퇴근 후에 만들고 싶은 게 생겼다.", [
      c("주말마다 만든다", { knowledge: 5, health: -2 }, "앱 스토어에 내 이름이 올라갔다.", { effects: { knowledge: 5, health: -2, money: 300 } }),
      c("오픈소스로 공개한다", { knowledge: 4, bond: 4 }, "모르는 사람들이 별을 눌러 주었다."),
      c("쉬는 날엔 쉰다", { health: 3, happiness: 2 }, "소파에서 영화를 봤다."),
    ], { when: desk, repeat: 6 }),
    r("layoff", 28, 58, "회사가 어려워졌다. 구조조정 명단이 돈다.", [
      c("버틴다", { happiness: -5, health: -3 }, "남은 사람들끼리 눈치를 봤다."),
      c("위로금을 받고 나온다", { money: 2000, happiness: -3 }, "짐 상자 하나를 들고 나왔다.", { life: { job: null } }),
      c("이 기회에 창업한다", { money: 1000, happiness: 3, health: -2 }, "두려웠지만 설렜다.", { need: { knowledge: 55 }, life: hire("founder") }),
    ], { weight: 0.5, when: (s) => desk(s) && !STATE.includes(L(s).job) }),
    r("invest", 22, 55, "만든 서비스에 관심 있다는 투자자가 연락해 왔다.", [
      c("투자를 받는다", { happiness: 5, health: -3 }, "직원이 열 명으로 늘었다.", { add: { pay: 3000 } }),
      c("혼자 천천히 키운다", { happiness: 3 }, "작지만 단단한 회사가 되었다.", { add: { pay: 1500 } }),
      c("회사를 정리하고 취업한다", { happiness: -2, health: 3 }, "남은 건 경험이었다.", { life: hire("dev") }),
    ], { repeat: 4, when: founder }),
    r("exit", 30, 60, "큰 회사가 우리 회사를 사고 싶어 한다.", [
      c("판다", { happiness: 6, money: 30000 }, "계약서에 사인하고 한참을 걸었다.", { life: { job: null } }),
      c("계속 키운다", { happiness: 3, knowledge: 4 }, "회사 간판이 커졌다.", { add: { rank: 1, pay: 3000 } }),
      c("직원들에게 회사를 넘긴다", { bond: 8, money: 8000 }, "송별회에서 다들 울었다.", { life: { job: null } }),
    ], { when: (s) => founder(s) && (L(s).pay || 0) >= 3000 }),
    r("fail", 24, 55, "회사 통장이 바닥을 보인다.", [
      c("대출을 받아 버틴다", { money: -3000, happiness: -4 }, "한 번만 더 해 보기로 했다."),
      c("문을 닫는다", { happiness: -8, money: -1000 }, "마지막으로 사무실 불을 껐다.", { life: { job: null } }),
      c("방향을 틀어 다시 시작한다", { knowledge: 5, health: -3 }, "새 서비스가 조금씩 팔렸다.", { add: { pay: 1000 } }),
    ], { when: (s) => founder(s) && (L(s).pay || 0) < 3000, weight: 2 }),
    r("retire", 58, 70, "은퇴를 생각할 나이가 되었다.", [
      c("은퇴한다", { happiness: 5, health: 3 }, "마지막 출근길이 낯설었다.", { life: { job: null, retired: true, pay: 0 } }),
      c("몇 년 더 일한다", { money: 3000, health: -2 }, "후배들이 나를 찾았다.", { skip: 2 }),
      c("고향에서 작은 가게를 연다", { happiness: 6, money: -3000 }, "하동에 작은 가게가 생겼다.", { life: { job: "shop", ranks: ["가게 사장"], pay: 1500, home: "하동" } }),
    ], { weight: 4, repeat: 3, when: (s) => working(s) && L(s).job !== "shop" }),
    r("closeshop", 70, 90, "가게 문을 여는 게 힘에 부친다.", [
      c("문을 닫는다", { health: 3 }, "단골들이 꽃을 들고 왔다.", { life: { job: null, retired: true, pay: 0 } }),
      c("조금 더 연다", { bond: 3, health: -3 }, "아침마다 셔터를 올렸다."),
    ], { when: (s) => L(s).job === "shop", weight: 3 }),

    // ── 어릴 때의 선택이 이어지는 사건 ───────────────────────
    r("loner-work", 22, 45, "새 직장. 점심시간마다 다들 우르르 나가는데 나는 아직 말 거는 법을 모르겠다.", [
      c("이번에는 먼저 말을 걸어 본다", { bond: 5, happiness: 2 }, "어색했지만 한 명이 웃어 주었다. 혼자가 편하던 습관이 조금 풀렸다.", { clears: ["loner"], sets: ["opened"] }),
      c("혼자 점심을 먹는다", { bond: -4, happiness: -3 }, "일은 잘하는데 회사에 적응하지 못한다는 말이 돌았다."),
      c("회식에 억지로 따라간다", { bond: 2, happiness: -4, health: -2 }, "끝까지 앉아 있었지만 집에 와서 한참을 멍하니 있었다."),
    ], { requires: ["loner"], excludes: ["opened"], when: desk, weight: 6 }),
    r("loner-friend", 24, 55, "오랜만에 연락이 왔다. 모임에 나와 보라는데, 마지막으로 사람들과 길게 얘기한 게 언제였는지 모르겠다.", [
      c("용기를 내서 나간다", { bond: 6, happiness: 4 }, "생각보다 반가워해 주었다. 어릴 때는 몰랐던 일이다.", { clears: ["loner"], sets: ["opened"] }),
      c("바쁘다고 거절한다", { bond: -4, happiness: -2 }, "연락은 점점 뜸해졌다."),
    ], { requires: ["loner"], excludes: ["opened"], weight: 4 }),
    r("mixer-work", 22, 45, "새 직장. 어색한 것도 잠시, 점심 한 번에 팀 사람들과 금방 친해졌다.", [
      c("동료들과 어울려 지낸다", { bond: 5, happiness: 4 }, "어릴 때부터 사람들 사이에서 큰 덕을 본다."),
      c("일 얘기만 하고 선을 지킨다", { knowledge: 3 }, "편하지만 조금 거리가 있는 회사 생활이 이어졌다."),
    ], { requires: ["mixer"], excludes: ["loner"], when: desk, weight: 5 }),
    r("mixer-help", 25, 60, "힘든 일이 닥쳤다. 연락할 사람이 떠올랐다.", [
      c("옛 친구에게 털어놓는다", { bond: 4, happiness: 5, health: 2 }, "함께 지낸 시간이 이런 때 힘이 된다."),
      c("혼자 견딘다", { happiness: -3 }, "도움을 청하는 게 아직 서툴다."),
    ], { requires: ["mixer"], excludes: ["loner"], weight: 3 }),

    // ── 사랑과 가족 (무작위) ────────────────────────────────
    r("meet", 20, 45, "새로운 사람을 만날 기회가 생겼다.", [
      c("소개팅에 나간다", { happiness: 5 }, "카페 창가 자리에서 처음 만났다.", { life: { partner: "그 사람" }, date: true, fails: DATE_FAILS, failFx: { happiness: -3 } }),
      c("동호회에서 만난 사람에게 연락한다", { happiness: 5, bond: 3 }, "취미가 같아 할 말이 많았다.", { life: { partner: "그 사람" }, date: true, fails: DATE_FAILS, failFx: { happiness: -3 } }),
      c("지금은 일에 집중한다", { knowledge: 3 }, "혼자인 저녁도 나쁘지 않았다."),
      c("혼자 사는 삶을 정한다", { happiness: 2 }, "내 속도대로 살기로 했다.", { sets: ["solo"] }),
    ], { weight: 2, repeat: 2, excludes: ["solo"], when: single }),
    r("earlyblind", 21, 28, "친구가 소개팅을 주선하겠다고 한다. 결혼을 생각하는 사람이라고 한다.", [
      c("소개팅에 나간다", { happiness: 5, bond: 3 }, "첫 만남에서 오래 얘기했다. 결혼 얘기까지 나올 만큼 잘 맞았다.", { life: { partner: "그 사람" }, sets: ["early"], date: true, fails: DATE_FAILS, failFx: { happiness: -3 } }),
      c("아직은 이르다며 거절한다", { knowledge: 2 }, "친구는 아쉬워했다."),
    ], { weight: 3, repeat: 2, excludes: ["solo"], when: single }),
    r("act_blind", 20, 100, "소개팅 자리가 잡혔다. 어떤 만남을 해 볼까?", [
      c("친구가 소개해 준 사람을 만난다", { happiness: 5, bond: 3 }, "카페 창가 자리에서 오래 이야기했다.", { life: { partner: "그 사람" }, date: true, fails: DATE_FAILS, failFx: { happiness: -3 } }),
      c("모임·동호회에서 만난 사람에게 연락한다", { happiness: 5, bond: 3 }, "취미가 같아 할 말이 많았다.", { life: { partner: "그 사람" }, date: true, fails: DATE_FAILS, failFx: { happiness: -3 } }),
      c("결혼을 생각하는 사람과 진지하게 만난다", { happiness: 4, bond: 3, money: -50 }, "첫 만남부터 결혼 이야기가 자연스럽게 나왔다.", { life: { partner: "그 사람" }, sets: ["early"], date: true, fails: DATE_FAILS, failFx: { happiness: -3 } }),
      c("오늘은 그만둔다", {}, "약속을 다음으로 미뤘다."),
    ], { chained: true, when: (s) => s.age >= 20 && single(s) }),
    // ── 어릴 때의 선택이 어른이 되어 돌아온다 ───────────────────
    r("echo-coder", 24, 48, "책상 서랍에서 어릴 때 짜던 코드 공책이 나왔다. 줄마다 서툰 주석이 달려 있다.", [
      c("퇴근 후에 다시 코드를 짜 본다", { knowledge: 5, happiness: 4, health: -1 }, "열 살의 나와 같은 방식으로 버그를 잡았다."),
      c("아이에게 보여 주며 알려 준다", { bond: 5, happiness: 4 }, "작은 손이 키보드 위에서 신나게 움직였다.", { when: (s) => (L(s).kids || 0) > 0 }),
      c("웃으며 다시 서랍에 넣는다", { happiness: 1 }, "그때가 있어서 지금이 있다고 생각했다."),
    ], { requires: ["coder"], weight: 2, repeat: 8 }),
    r("echo-music", 22, 55, "동네 카페 사장이 작은 공연을 해 보지 않겠냐고 묻는다. 어릴 때 연습하던 악기가 떠오른다.", [
      c("기타를 꺼내 무대에 선다", { happiness: 7, bond: 4 }, "세 곡이 끝나자 앞자리에서 박수가 터졌다.", { hobby: "악기 연주" }),
      c("연습할 시간이 없다고 거절한다", { happiness: -2 }, "먼지 쌓인 악기 케이스가 마음에 걸렸다."),
    ], { requires: ["music"], weight: 2, repeat: 8 }),
    r("echo-athlete", 28, 60, "계단만 올라도 숨이 찬다. 어릴 때 운동장을 누비던 몸이 어디로 갔을까.", [
      c("다시 운동을 시작한다", { health: 7, happiness: 3 }, "몸이 옛 리듬을 기억해 냈다."),
      c("그때의 친구들과 조기 축구회에 나간다", { health: 5, bond: 6 }, "일요일 아침마다 공을 따라 달렸다."),
      c("바쁘다는 핑계로 넘긴다", { health: -3 }, "소파에서 옛날 경기 영상만 돌려 봤다."),
    ], { requires: ["athlete"], excludes: ["nosport"], weight: 2, repeat: 6, when: (s) => !ATHLETE_JOBS.includes(L(s).job) }),
    r("echo-smoker", 38, 70, "건강검진 결과지에 '폐 기능 저하'라고 적혀 있다. 대학 때 시작한 담배가 떠오른다.", [
      c("오늘부터 금연한다", { health: 4, happiness: -2 }, "손이 허전해 껌을 오래 씹었다.", { clears: ["smoker"] }),
      c("줄여 보겠다고 말한다", { health: -2 }, "말만 몇 번 반복됐다."),
      c("계속 피운다", { health: -5 }, "기침 소리가 점점 길어졌다."),
    ], { requires: ["smoker"], weight: 3, repeat: 5 }),
    r("echo-gamer", 22, 45, "예전 게임 친구가 십 년 만에 길드 방에 접속했다. '야, 우리 오프라인에서 한번 보자.'", [
      c("약속을 잡고 만나러 간다", { bond: 7, happiness: 5 }, "아이디로만 알던 얼굴이 생각보다 평범했다."),
      c("채팅만 하고 만다", { bond: 1 }, "접속 종료 후 방이 조용해졌다."),
    ], { requires: ["gamer"], weight: 2, repeat: 8 }),
    r("echo-leader", 26, 50, "회사 팀 프로젝트의 리더를 맡을 사람이 없다. 사람들이 자연스럽게 나를 본다.", [
      c("내가 해 보겠다고 한다", { knowledge: 3, bond: 4, health: -2 }, "반장 때 하던 방식대로 의견부터 모았다.", { when: desk, add: { pay: 300 } }),
      c("다른 사람에게 양보한다", { happiness: 1 }, "뒤에서 조용히 돕는 쪽이 편했다.", { when: desk }),
    ], { requires: ["leader"], weight: 3, repeat: 6, when: desk }),
    r("echo-kept", 24, 50, "중학교 때 친구가 결혼한다며 청첩장을 보내왔다. 그때 우리, 아직 연락하고 있었다.", [
      c("축사를 맡아 달려간다", { bond: 8, happiness: 6, money: -50 }, "사진 속 열네 살 얼굴이 슬라이드에 올라왔다."),
      c("축의금만 보낸다", { bond: 2 }, "바쁜 일이 겹쳐 얼굴은 못 봤다."),
    ], { requires: ["kept"], weight: 3, repeat: 5 }),
    r("echo-scholar", 35, 70, "고향에서 편지가 왔다. 내가 만든 장학금으로 대학에 간 학생의 손편지였다.", [
      c("답장을 쓰고 오래 편지를 주고받는다", { happiness: 9, bond: 5 }, "봉투를 열 때마다 하동의 냄새가 났다."),
      c("조용히 장학금을 늘린다", { happiness: 6, money: -300 }, "이름 없는 기부자로 남았다."),
    ], { requires: ["scholarship"], weight: 4, repeat: 10 }),
    r("bondlow", 14, 90, "며칠째 말을 한마디도 안 한 것 같다. 휴대폰에는 읽을 메시지가 없다.", [
      c("오랜 친구에게 먼저 연락한다", { bond: 7, happiness: 3 }, "'어, 웬일이야' 하는 반가운 목소리가 돌아왔다."),
      c("동네 모임에 나가 본다", { bond: 6, happiness: 2, money: -30 }, "이름표를 달고 어색하게 웃었다."),
      c("혼자인 시간을 그대로 둔다", { happiness: -5 }, "저녁 불을 끄고도 한참 잠들지 못했다."),
    ], { weight: 4, repeat: 3, when: (s) => s.stats.bond < 25 }),
    // 회사 안의 관계: 입사 확률이 아니라, 같이 일하는 사람들을 견딜 수 있는가의 문제.
    r("coworker", 22, 60, "같은 팀 사람들과 점심도, 회의도 겨우 버틴다. 오늘도 말이 엇갈렸다.", [
      c("참고 견딘다", { happiness: -5, health: -2 }, "퇴근길 지하철에서 한숨이 길게 나왔다."),
      c("한 사람씩 따로 대화해 본다", { bond: 6, happiness: 2, knowledge: 1 }, "일 얘기 말고 처음 나눈 대화가 의외로 편했다."),
      c("다른 팀으로 옮겨 달라고 한다", { happiness: 2, bond: -2 }, "새 팀 자리는 창가 쪽이었다. 아직 이름도 낯설다."),
      c("사람이 버거워 퇴사한다", { happiness: -3, bond: -2 }, "사직서를 내고 나오는 엘리베이터가 유난히 조용했다.", { life: { job: null, pay: 0 } }),
    ], { weight: 4, repeat: 3, when: (s) => desk(s) && s.stats.bond < 40 }),
    r("fight", 20, 50, "연인과 크게 다퉜다.", [
      c("먼저 연락한다", { bond: 5 }, "서로 미안하다는 말이 겹쳤다."),
      c("시간을 갖는다", { happiness: -3 }, "일주일 뒤 다시 만났다."),
      c("헤어진다", { happiness: -8 }, "사진첩을 한참 넘겼다.", { life: { partner: null } }),
    ], { repeat: 3, when: dating }),
    r("propose", 22, 50, "함께한 지 꽤 되었다. 결혼 이야기가 나온다.", [
      c("청혼한다", { happiness: 8, bond: 4 }, "떨리는 손으로 반지를 내밀었다. 대답은 '응'이었다.", { then: "ourwedding", date: true, fails: PROPOSE_FAILS, failFx: { happiness: -6 } }),
      c("조금 더 연애한다", { happiness: 2 }, "아직은 지금이 좋았다."),
      c("서로 다른 길을 간다", { happiness: -6 }, "좋은 사람이었다.", { life: { partner: null } }),
    ], { weight: 2, repeat: 12, when: (s) => dating(s) && s.age >= 22 && (L(s).dateSince == null || s.age - L(s).dateSince >= 2 || s.flags.includes("early")) }),
    r("ourwedding", 0, 120, "결혼식을 어떻게 할까?", [
      c("고향 하동에서 가족끼리 작은 결혼식", { bond: 6, happiness: 5, money: -1000 }, "섬진강이 보이는 마당에서 식을 올렸다.", { life: { spouse: "배우자" } }),
      c("예식장에서 크게 한다", { bond: 8, happiness: 6, money: -3500 }, "하객이 너무 많아 얼굴을 다 못 봤다.", { life: { spouse: "배우자" } }),
      c("식 없이 혼인신고만 하고 여행을 간다", { happiness: 7, money: -600 }, "둘만의 바다에서 반지를 꼈다.", { life: { spouse: "배우자" } }),
    ], { chained: true }),
    r("newlywed", 24, 60, "신혼집 살림을 합친다. 돈 관리를 어떻게 할까?", [
      c("통장을 하나로 합친다", { bond: 5 }, "가계부를 함께 썼다."),
      c("각자 관리하고 생활비만 나눈다", { happiness: 2 }, "서로의 지출엔 묻지 않기로 했다."),
      c("함께 목돈을 모아 투자한다", { knowledge: 2, money: -1000 }, "둘 이름으로 적금과 주식을 시작했다.", { when: (s) => s.money >= 1000 }),
    ], { weight: 3, when: (s) => married(s) && s.age - (L(s).marriedAt || 0) <= 2 }),
    r("spouseJob", 28, 60, "배우자가 일을 그만두고 새로운 걸 해 보고 싶어 한다.", [
      c("응원한다", { bond: 6, money: -1000 }, "배우자의 눈빛이 다시 반짝였다."),
      c("조금만 더 버텨 보자고 한다", { bond: -3, money: 500 }, "식탁에 말이 줄었다."),
      c("내가 일을 줄이고 집안일을 맡는다", { bond: 5, happiness: 2 }, "아이 등원 길이 내 담당이 되었다.", { when: working }),
    ], { repeat: 10, when: married }),
    r("anniversary", 26, 85, "결혼기념일이다.", [
      c("둘만의 여행을 떠난다", { bond: 6, happiness: 4, money: -300 }, "처음 만난 날 얘기를 했다."),
      c("집에서 조촐하게 저녁을 먹는다", { bond: 3 }, "케이크에 초를 하나 꽂았다."),
      c("일 때문에 깜빡한다", { bond: -6 }, "다음 날 꽃을 사 들고 들어갔다."),
    ], { repeat: 5, when: married }),
    r("baby", 26, 44, "아이 이야기가 나온다.", [
      c("아이를 갖는다", { happiness: 8, health: -2, money: -500 }, "작은 손이 내 손가락을 꽉 잡았다.", { add: { kids: 1, cost: 400 } }),
      c("조금 더 있다가", { happiness: 1 }, "둘만의 시간을 더 보냈다."),
      c("아이 없이 둘이 산다", { happiness: 3 }, "둘이서 여행을 자주 다녔다.", { sets: ["nokids"] }),
    ], { weight: 4, repeat: 2, excludes: ["nokids"], when: (s) => married(s) && (L(s).kids || 0) < 3 }),
    r("babynews", 25, 42, "병원에서 돌아온 배우자가 조용히 검사지를 내민다. 아이가 생겼다.", [
      c("기쁘게 맞는다", { happiness: 9, health: -1, money: -400 }, "초음파 사진을 냉장고에 붙였다.", { add: { kids: 1, cost: 400 } }),
      c("놀랐지만 함께 키우기로 한다", { happiness: 4, bond: 3, money: -400 }, "밤새 아기 이름을 적어 보았다.", { add: { kids: 1, cost: 400 } }),
      c("아직 준비가 안 됐다고 이야기한다", { happiness: -2, bond: -3 }, "긴 대화 끝에 시간을 더 갖기로 했다."),
    ], { weight: 3, repeat: 3, excludes: ["nokids"], when: (s) => married(s) && !(L(s).kids || 0) && s.age - (L(s).marriedAt || s.age) >= 2 }),
    r("kidschool", 33, 60, "아이가 학교에 들어갔다.", [
      c("학원을 여러 개 보낸다", { money: -800, bond: -2 }, "아이의 저녁이 바빠졌다."),
      c("주말마다 같이 논다", { bond: 7, happiness: 5 }, "아이는 나를 제일 좋아했다."),
      c("하고 싶은 걸 하게 둔다", { bond: 4, happiness: 3 }, "아이가 그린 그림이 냉장고에 붙었다."),
    ], { when: (s) => (L(s).kids || 0) > 0, repeat: 8 }),
    r("crisis", 30, 60, "배우자와 대화가 점점 줄어든다.", [
      c("둘만의 여행을 떠난다", { bond: 6, money: -300 }, "오래 잊었던 웃음이 돌아왔다."),
      c("상담을 받는다", { bond: 4, happiness: 2 }, "몰랐던 마음을 알게 되었다."),
      c("각자의 길을 간다", { happiness: -8, money: -5000 }, "서류에 도장을 찍고 한참 앉아 있었다.", { life: { spouse: null, divorced: true } }),
    ], { weight: 0.5, repeat: 8, when: married }),
    r("loss", 60, 95, "배우자가 많이 아프다.", [
      c("마지막까지 곁을 지킨다", { bond: 6, happiness: -10, health: -3 }, "손을 잡은 채 작별했다.", { widow: true }),
      c("좋은 병원을 찾아다닌다", { money: -3000, happiness: -6 }, "함께한 시간을 몇 해 더 얻었다.", { skip: 2, widow: true }),
    ], { weight: 0.6, when: married }),
    r("grandkid", 55, 85, "아이가 아이를 낳았다.", [
      c("자주 봐 준다", { bond: 8, happiness: 6, health: -2 }, "손주가 내 이름을 부르며 달려왔다.", { add: { grandkids: 1 } }),
      c("가끔 만난다", { bond: 3, happiness: 4 }, "명절이 기다려졌다.", { add: { grandkids: 1 } }),
    ], { repeat: 4, when: (s) => (L(s).kids || 0) > 0 && (L(s).grandkids || 0) < 4 }),

    // ── 가족 (무작위) ─────────────────────────────────────
    r("wedding", 20, 40, "누나가 결혼한다.", [
      c("축가를 부른다", { bond: 6, happiness: 4 }, "목소리가 떨렸지만 누나가 울었다."),
      c("축의금을 넉넉히 낸다", { bond: 4, money: -100 }, "누나가 고맙다고 문자를 보냈다."),
      c("일 때문에 겨우 참석한다", { bond: -2 }, "사진 속 내 얼굴이 피곤해 보였다."),
    ], { place: "home" }),
    r("sisjob", 20, 40, "여동생이 진로 때문에 고민한다며 전화를 했다.", [
      c("밤새 이야기를 들어 준다", { bond: 7 }, "여동생이 덕분에 마음이 정해졌다고 했다."),
      c("내 경험을 들려준다", { bond: 4, knowledge: 1 }, "조언이 조금은 도움이 되었다."),
      c("바빠서 짧게 끊는다", { bond: -4 }, "전화가 그 뒤로 뜸해졌다."),
    ]),
    r("homecall", 25, 50, "엄마에게서 전화가 왔다. 언제 한번 내려오라고.", [
      c("이번 주말에 하동에 간다", { bond: 8, happiness: 4 }, "아빠, 엄마, 누나, 여동생과 밥을 먹었다.", { place: "home" }),
      c("용돈을 보낸다", { bond: 3, money: -100 }, "엄마가 쓸데없다며 웃었다."),
      c("바쁘다며 미룬다", { bond: -6, knowledge: 2 }, "통화는 짧게 끝났다."),
    ], { repeat: 5, when: away }),
    r("parents", 40, 65, "아빠가 쓰러지셨다는 연락을 받았다.", [
      c("일을 줄이고 곁에서 돌본다", { bond: 10, money: -2000, health: -3 }, "아빠의 손이 작아져 있었다.", { sets: ["caregiver"] }),
      c("병원비를 보탠다", { bond: 3, money: -3000 }, "형제들이 돌아가며 병실을 지켰다.", { need: { money: 3000 } }),
      c("주말마다 내려간다", { bond: 6, health: -2 }, "하동 가는 고속도로가 익숙해졌다.", { when: away }),
      c("퇴근길마다 병원에 들른다", { bond: 7, health: -2 }, "간호사들이 내 얼굴을 알아보았다.", { when: inHadong }),
    ], { weight: 2 }),
    r("trip", 25, 70, "가족 여행을 가자는 이야기가 나왔다.", [
      c("해외여행을 예약한다", { bond: 8, happiness: 6, money: -800 }, "공항에서 다 같이 사진을 찍었다.", { need: { money: 800 } }),
      c("가까운 바다로 간다", { bond: 6, happiness: 4, money: -100 }, "남해의 물빛이 맑았다."),
      c("다음에 가자고 한다", { bond: -3 }, "다음은 생각보다 멀었다."),
    ], { repeat: 6 }),

    // ── 집과 이주 (무작위) ─────────────────────────────────
    r("move", 21, 40, "살 곳을 정해야 한다.", [
      c("서울로 올라간다", { knowledge: 3, happiness: 2 }, "지하철 노선도를 외웠다.", { life: { home: "서울", cost: 600 } }),
      c("부산에 자리 잡는다", { happiness: 3 }, "광안리 바다가 가까웠다.", { life: { home: "부산", cost: 300 } }),
      c("하동 근처에 산다", { bond: 5, happiness: 2 }, "주말마다 부모님 얼굴을 봤다.", { life: { home: "하동", cost: 100 } }),
      c("해외로 떠난다 (나라와 비자 고르기)", { knowledge: 2 }, "낯선 나라의 지도를 펼쳤다.", { need: { knowledge: 65, money: 2000 }, then: "act_emigrate" }),
    ], { weight: 2, when: (s) => !L(s).home && !L(s).student }),
    // ── 해외 이민·영주권·귀화 ───────────────────────────────
    r("act_emigrate", 19, 100, "다른 나라에서 살아 보기로 했다. 어느 나라일까?", COUNTRIES.map((n) =>
      c(n, { knowledge: 1 }, `${n}행 지도를 펼쳤다.`, { life: { dest: n }, then: "mv_route" })).concat([c("가지 않는다", {}, "지금 있는 곳에서 살기로 했다.")]),
      { chained: true, when: (s) => !abroadNow(s) }),
    r("mv_route", 0, 120, "그 나라에서 어떤 자격으로 살아 볼까?", [
      c("유학·어학연수로 간다", { knowledge: 5, happiness: 3, money: -800 }, "{나라}의 강의실 맨 앞자리에 앉았다.", { need: { knowledge: 50, money: 800 }, when: (s) => s.age <= 40, emigrate: "유학 비자" }),
      c("취업 비자로 일하러 간다", { knowledge: 3, happiness: 2, money: -300 }, "{나라} 회사의 출입증을 받았다.", { need: { knowledge: 60 }, emigrate: "취업 비자" }),
      c("워킹홀리데이로 간다", { happiness: 5, bond: -3, money: -400 }, "{나라}의 농장에서 첫 주급을 받았다.", { need: { money: 400 }, when: (s) => s.age <= 30, emigrate: "워킹홀리데이" }),
      c("배우자·연인과 함께 간다", { happiness: 4, bond: -2, money: -300 }, "{나라} 이민국에서 가족 서류를 냈다.", { when: (s) => Boolean(L(s).spouse || L(s).partner), emigrate: "배우자 비자" }),
      c("투자 이민으로 간다", { happiness: 3, bond: -4, money: -15000 }, "{나라}에서 영주권 카드를 받았다.", { need: { money: 20000 }, emigrate: "영주권" }),
      c("가지 않는다", {}, "마음을 접고 짐을 풀었다.", { life: { dest: null } }),
    ], { chained: true, when: (s) => Boolean(L(s).dest) }),
    r("act_status", 21, 100, "체류 자격을 정리할 때가 됐다.", [
      c("체류를 연장한다", { money: -100 }, "{나라} 이민국 창구에서 도장을 받았다.", { when: (s) => TEMP.includes(L(s).visa) }),
      c("영주권을 신청한다", { knowledge: 1, money: -200 }, "{나라}의 영주권 카드를 받았다.", { need: { knowledge: 50, money: 500 }, admit: true, when: (s) => TEMP.includes(L(s).visa) && yrsAbroad(s) >= 2, visa: "영주권", fails: ["심사가 보류됐다. 서류를 더 내라는 편지가 왔다.", "영주권 신청이 반려됐다. 몇 해 뒤에 다시 해야 한다."], failFx: { money: -200, happiness: -4 } }),
      c("귀화를 신청한다 (시민권)", { happiness: 5, bond: -4 }, "선서를 하고 {나라} 시민권을 받았다. 대한민국 국적을 내려놓았다.", { need: { knowledge: 55 }, admit: true, when: (s) => L(s).visa === "영주권" && yrsAbroad(s) >= 5, naturalize: true, fails: ["귀화 시험에서 떨어졌다. 다음 기회를 기다려야 한다.", "귀화 심사가 길어졌다. 서류를 다시 냈다."], failFx: { money: -150, happiness: -3 } }),
      c("영주권을 유지한 채 산다", { bond: 1 }, "국적은 그대로, 그곳의 이웃이 되었다.", { when: (s) => L(s).visa === "영주권" }),
      c("귀국한다", { bond: 5, happiness: 2 }, "인천공항에 내리자 한국어 안내 방송이 들렸다.", { returnHome: "서울" }),
      c("지금처럼 산다", {}, "서류 폴더를 서랍에 넣었다."),
    ], { weight: 3, repeat: 3, when: abroadNow }),
    r("act_return", 19, 120, "고향으로 돌아갈까?", [
      c("고향 하동으로 돌아간다", { happiness: 8, bond: 6 }, "섬진강을 따라 아침 산책을 했다.", { returnHome: "하동" }),
      c("서울로 돌아온다", { happiness: 3, bond: 4 }, "익숙한 지하철 소리가 반가웠다.", { returnHome: "서울" }),
      c("더 머문다", {}, "이곳에서 조금 더 살아 보기로 했다."),
    ], { chained: true, when: abroadNow }),
    r("house", 30, 60, "내 집 마련을 고민한다.", [
      c("대출을 끼고 집을 산다 (집값의 30%가 있어야 함)", {}, "현관문 비밀번호를 내 생일로 바꿨다.", { when: (s) => s.money >= Math.round(H(s) * 0.3), buy: "house" }),
      c("전세로 산다", { happiness: 2, money: -3000 }, "2년마다 이삿짐을 쌌다.", { need: { money: 3000 } }),
      c("하동으로 내려가 오래된 집을 고친다", { bond: 4 }, "마당에 감나무를 심었다.", { need: { money: 5000 }, when: away, life: { home: "하동" }, buy: "house" }),
      c("지금 그대로 산다", {}, "월세 날짜를 달력에 적었다."),
    ], { when: (s) => !L(s).owner && s.money > 0 }),
    r("gohome", 50, 75, "도시 생활이 지친다. 하동이 그립다.", [
      c("하동으로 돌아간다", { happiness: 8, bond: 5 }, "섬진강을 따라 아침 산책을 했다.", { returnHome: "하동", life: { cost: 100 } }),
      c("지금 사는 곳에 머문다", { bond: 2 }, "이곳도 어느새 고향이 되었다."),
    ], { when: away }),

    // ── 건강과 취미 (무작위) ────────────────────────────────
    r("checkup", 35, 85, "건강검진 안내문이 왔다.", [
      c("검진을 받는다", { health: 4, money: -30 }, "작은 문제를 일찍 찾았다."),
      c("미룬다", { health: -3 }, "안내문은 쓰레기통으로 갔다."),
    ], { repeat: 5 }),
    r("ill", 40, 90, "몸이 예전 같지 않다. 병원에서 큰 병이라고 한다.", [
      c("수술을 받는다", { health: 15, money: -2000, happiness: -3 }, "회복실에서 가족의 얼굴이 보였다.", { need: { money: 1000 }, cure: true }),
      c("약으로 치료한다", { health: 6, money: -500 }, "약봉지가 식탁에 쌓였다.", { cure: true }),
      c("치료하지 않고 지낸다", { health: -15, happiness: 2 }, "하고 싶은 일을 먼저 했다."),
    ], { weight: 1.5, repeat: 10, when: (s) => s.stats.health < 70 }),
    r("chronic", 35, 85, "검사 결과에 빨간 글씨가 적혀 있다.", [
      c("고혈압: 약을 먹고 싱겁게 먹는다", { health: 2, happiness: -1 }, "라면 국물을 남기기 시작했다.", { ill: "고혈압" }),
      c("당뇨: 식단과 운동을 바꾼다", { health: 3, happiness: -2 }, "저녁마다 강변을 걸었다.", { ill: "당뇨" }),
      c("허리 디스크: 물리치료를 받는다", { health: 1, money: -100 }, "의자를 바꾸고 스트레칭을 했다.", { ill: "허리 디스크" }),
    ], { weight: 0.8, repeat: 8, when: (s) => (s.ills || []).length < 2 && s.stats.health < 80 }),
    r("quit", 20, 70, "담배를 끊고 싶다.", [
      c("오늘부터 끊는다", { health: 5, happiness: -3 }, "석 달째 버티고 있다.", { clears: ["smoker"], yearly: { health: 0.4 } }),
      c("줄이기만 한다", { health: 1 }, "하루 반 갑이 되었다."),
      c("그냥 핀다", { health: -2 }, "기침이 잦아졌다."),
    ], { requires: ["smoker"], repeat: 5 }),
    // 취미는 여러 개를 가질 수 있다. 이미 하는 취미는 목록에서 빠지고, 하던 걸 더 깊게 파는 선택지가 있다.
    r("hobby", 20, 85, "새로운 취미를 가져 볼까?", [
      c("마라톤", { health: 8, happiness: 4 }, "처음으로 풀코스를 완주했다.", { hobby: "마라톤", when: no("마라톤"), need: { health: 55 }, yearly: { health: 0.2 } }),
      c("낚시", { happiness: 6 }, "물고기보다 시간을 낚았다.", { hobby: "낚시", when: no("낚시"), place: "river" }),
      c("게임 만들기", { knowledge: 5, happiness: 5 }, "작은 게임을 친구들에게 보여 줬다.", { hobby: "게임 만들기", when: no("게임 만들기") }),
      c("그림", { happiness: 5, knowledge: 2 }, "하동 풍경을 화폭에 담았다.", { hobby: "그림", when: no("그림") }),
      c("기타", { happiness: 5 }, "코드 세 개로 노래 한 곡을 쳤다.", { hobby: "기타", when: no("기타") }),
      c("등산", { health: 5, happiness: 3 }, "지리산 천왕봉에서 해돋이를 봤다.", { hobby: "등산", when: no("등산") }),
      c("사진", { happiness: 4 }, "평사리 들판의 노을을 찍었다.", { hobby: "사진", when: no("사진") }),
      c("요가", { health: 4, happiness: 3 }, "굳은 허리가 조금씩 풀렸다.", { hobby: "요가", when: no("요가") }),
      c("베이킹", { happiness: 4, bond: 2 }, "구운 빵을 이웃과 나눴다.", { hobby: "베이킹", when: no("베이킹") }),
      c("텃밭 가꾸기", { health: 3, happiness: 4 }, "직접 키운 상추로 쌈을 쌌다.", { hobby: "텃밭 가꾸기", when: no("텃밭 가꾸기") }),
      c("외국어 공부", { knowledge: 5 }, "여행지에서 길을 물을 수 있게 됐다.", { hobby: "외국어 공부", when: no("외국어 공부") }),
      c("서예", { happiness: 3, knowledge: 2 }, "먹 가는 소리에 마음이 가라앉았다.", { hobby: "서예", when: no("서예") }),
      c("하던 취미를 더 깊게 판다", { happiness: 3 }, "동호회에서 실력자 소리를 들었다.", { hobbyUp: 4, when: (s) => (s.hobbies || []).length > 0 }),
      c("지금은 여유가 없다", {}, "달력에 동그라미만 그려 두었다."),
    ], { repeat: 4 }),
    r("kidhobby", 6, 16, "하고 싶은 게 생겼다. 엄마에게 말해 볼까?", [
      c("축구", { health: 4, bond: 3 }, "골대 앞에서 공을 기다렸다.", { hobby: "축구", when: no("축구") }),
      c("그림 그리기", { happiness: 4 }, "공책 귀퉁이마다 그림이 생겼다.", { hobby: "그림 그리기", when: no("그림 그리기") }),
      c("게임 만들기", { knowledge: 4 }, "엔트리 블록이 화면을 채웠다.", { hobby: "게임 만들기", when: no("게임 만들기"), sets: ["coder"] }),
      c("책 읽기", { knowledge: 4 }, "도서관 대출 카드가 꽉 찼다.", { hobby: "책 읽기", when: no("책 읽기") }),
      c("피아노", { happiness: 3, knowledge: 2 }, "학원 가는 길에 손가락으로 계단을 쳤다.", { hobby: "피아노", when: no("피아노"), sets: ["music"] }),
      c("태권도", { health: 5 }, "노란 띠를 매고 집에 뛰어왔다.", { hobby: "태권도", when: no("태권도"), sets: ["athlete"] }),
      c("수영", { health: 5 }, "섬진강 대신 수영장에서 물을 먹었다.", { hobby: "수영", when: no("수영") }),
      c("바둑", { knowledge: 4 }, "할아버지에게 처음으로 이겼다.", { hobby: "바둑", when: no("바둑") }),
      c("레고 조립", { knowledge: 3, happiness: 3 }, "설명서 없이 성을 쌓았다.", { hobby: "레고 조립", when: no("레고 조립"), sets: ["fixer"] }),
      c("곤충 관찰", { knowledge: 3, health: 2 }, "녹차밭에서 사슴벌레를 찾았다.", { hobby: "곤충 관찰", when: no("곤충 관찰") }),
      c("노래", { happiness: 4, bond: 2 }, "학예회 무대에서 마이크를 잡았다.", { hobby: "노래", when: no("노래"), sets: ["music"] }),
      c("요리", { happiness: 3, bond: 2 }, "엄마 옆에서 계란말이를 처음 말았다.", { hobby: "요리", when: no("요리") }),
      c("하던 걸 더 열심히 한다", { happiness: 3 }, "학교 대회에서 상장을 받아 왔다.", { hobbyUp: 4, when: (s) => (s.hobbies || []).length > 0 }),
      c("그냥 친구들이랑 논다", { bond: 3 }, "해 질 때까지 골목에서 뛰어놀았다."),
    ], { repeat: 2, weight: 1.5 }),

    // ── 돈과 투자 (무작위) ─────────────────────────────────
    r("market", 22, 85, "뉴스에서 주식 시장이 들썩인다는 소식이 나온다.", [
      c("모은 돈의 절반을 주식에 넣는다", { knowledge: 2 }, "증권 앱을 하루에도 몇 번씩 열었다.", { when: (s) => s.money >= 1000, invest: { stock: 0.5 } }),
      c("예금에 넣어 둔다", {}, "이자는 적어도 마음은 편했다.", { when: (s) => s.money >= 500, invest: { deposit: 0.5 } }),
      c("코인에 조금 넣어 본다", { happiness: 2 }, "밤마다 차트를 들여다봤다.", { when: (s) => s.money >= 300, invest: { coin: 0.2 } }),
      c("관심 없다", {}, "하던 일을 계속했다."),
    ], { repeat: 6, when: (s) => s.money >= 300 }),
    r("crash", 25, 85, "주식 시장이 크게 떨어졌다. 내 투자도 반토막이다.", [
      c("버틴다", { happiness: -4 }, "앱을 지우고 기다렸다."),
      c("겁나서 모두 판다", { happiness: -2 }, "손해를 확정했지만 잠은 잘 잤다.", { invest: { stock: -1, coin: -1 } }),
      c("오히려 더 산다", { knowledge: 2, happiness: -2 }, "남들이 팔 때 샀다.", { when: (s) => s.money >= 500, invest: { stock: 0.5 } }),
    ], { repeat: 8, weight: 0.6, when: (s) => ((s.assets || {}).stock || 0) + ((s.assets || {}).coin || 0) >= 500 }),
    r("windfall", 20, 80, "오래전에 사 둔 복권이 맞았다. 3등이다.", [
      c("가족에게 한턱낸다", { bond: 6, happiness: 4, money: 100 }, "온 가족이 고깃집에 모였다."),
      c("모두 예금에 넣는다", { money: 150 }, "통장 숫자가 조금 늘었다."),
    ], { weight: 0.3 }),
    // ── 냉정한 직장 ───────────────────────────────────────
    r("passover", 27, 60, "승진 명단에 내 이름이 없다. 나보다 늦게 온 사람이 올라갔다.", [
      c("말없이 참는다", { happiness: -5 }, "축하한다는 말이 목에 걸렸다."),
      c("상사에게 이유를 묻는다", { happiness: -2, bond: -4 }, "돌아온 건 '다음엔 꼭'이라는 말뿐이었다."),
      c("이직을 준비한다", { knowledge: 3, health: -2 }, "밤마다 이력서를 고쳤다."),
    ], { weight: 1.5, repeat: 5, when: (s) => desk(s) && s.age - (L(s).since || 0) >= 3 }),
    r("credit", 24, 58, "내가 만든 결과를 팀장이 자기 이름으로 보고했다.", [
      c("넘어간다", { happiness: -4 }, "다음 분기 평가표에 내 이름은 작게 적혔다."),
      c("증거를 모아 알린다", { bond: -3, knowledge: 2, happiness: 1 }, "회의실 공기가 얼어붙었다. 그래도 내 이름은 돌아왔다."),
      c("다음엔 먼저 공유한다", { knowledge: 2 }, "보고서마다 내 이름부터 적었다."),
    ], { repeat: 6, when: (s) => desk(s) }),
    r("fired", 32, 60, "인사팀이 조용히 불렀다. 권고사직이다.", [
      c("받아들인다", { happiness: -8, money: 1500 }, "열 해 가까운 일이 상자 하나에 들어갔다.", { life: { job: null, pay: 0 } }),
      c("나갈 수 없다고 버틴다", { happiness: -6, health: -4 }, "다음 날 내 자리는 창가 끝으로 옮겨져 있었다."),
      c("노동청에 문의한다", { happiness: -3, knowledge: 2, money: 2500 }, "법은 느렸지만 위로금은 조금 늘었다.", { life: { job: null, pay: 0 } }),
    ], { weight: 0.6, repeat: 8, when: (s) => desk(s) && !STATE.includes(L(s).job) }),
    r("bankrupt", 25, 60, "출근했더니 회사 문이 잠겨 있었다. 부도다.", [
      c("밀린 월급을 받으려 싸운다", { happiness: -6, health: -2, money: 500 }, "석 달 치 가운데 한 달 치를 받았다.", { life: { job: null, pay: 0 } }),
      c("털고 새 일을 찾는다", { happiness: -4 }, "남은 건 퇴직금 대신 사원증 하나였다.", { life: { job: null, pay: 0 } }),
      c("동료들과 다시 뭉쳐 창업한다", { happiness: 2, health: -3, money: -500 }, "망한 회사의 사람들로 새 회사를 차렸다.", { need: { knowledge: 55, money: 500 }, life: hire("founder") }),
    ], { weight: 0.3, when: (s) => desk(s) && !STATE.includes(L(s).job) }),
    r("gapyear", 24, 55, "일을 쉰 지 꽤 되었다. 면접마다 공백기를 묻는다.", [
      c("눈을 낮춰 아무 일이나 시작한다", { happiness: -3 }, "물류센터 야간 일을 시작했다.", { life: hire("logistics") }),
      c("자격증을 따며 버틴다", { knowledge: 5, money: -200 }, "책상 위에 문제집이 쌓였다."),
      c("부모님께 손을 벌린다", { happiness: -5, bond: -2, money: 300 }, "엄마는 아무 말 없이 계좌로 보냈다.", { when: (s) => s.age < 62 }),
    ], { weight: 2, repeat: 3, when: (s) => free(s) && s.log.filter((l) => l.failed).length >= 2 }),

    // ── 뜻밖의 행운 (드물게) ────────────────────────────────
    r("secondcall", 20, 50, "떨어졌던 곳에서 연락이 왔다. 합격자 한 명이 빠졌다고 한다.", [
      c("간다", { happiness: 8 }, "추가 합격 문자를 캡처해 두었다.", { life: hire("office") }),
      c("이미 다른 길을 정했다", { happiness: 2 }, "고맙다는 말만 남겼다."),
    ], { weight: 0.8, when: (s) => free(s) && s.log.some((l) => l.failed) }),
    r("mentor", 22, 50, "일로 만난 선배가 먼저 손을 내밀었다. 같이 일해 보자고.", [
      c("따라간다", { happiness: 4, knowledge: 4 }, "배울 게 많은 사람 밑에서 일했다.", { add: { rank: 1, pay: 1200 } }),
      c("지금 자리를 지킨다", { bond: 2 }, "선배는 언제든 연락하라고 했다."),
    ], { weight: 0.3, when: (s) => desk(s) && (L(s).rank || 0) < (L(s).ranks || []).length - 1 }),
    r("scout", 28, 55, "헤드헌터에게 연락이 왔다. 연봉을 크게 올려 주겠다고 한다.", [
      c("옮긴다", { happiness: 4, health: -2 }, "새 회사의 출입증은 무거웠지만 통장은 가벼워지지 않았다.", { add: { pay: 2500 } }),
      c("남는다", { bond: 3 }, "익숙한 사람들과 남기로 했다."),
    ], { weight: 0.25, repeat: 10, when: (s) => desk(s) && s.stats.knowledge >= 60 }),
    r("station", 30, 80, "집 근처에 새 역이 들어선다는 발표가 났다.", [
      c("팔고 시세 차익을 챙긴다", { happiness: 4 }, "계약서에 찍힌 숫자를 몇 번이나 셌다.", { effects: { happiness: 4, money: 0 }, sell: true }),
      c("그대로 산다", { happiness: 3 }, "집값이 올랐다는 뉴스를 남 일처럼 봤다.", { houseUp: 0.3 }),
    ], { weight: 0.3, when: (s) => (s.house || 0) > 0 }),

    // ── 노년 ─────────────────────────────────────────────
    r("obituary", 62, 95, "오랜 친구의 부고를 받았다.", [
      c("장례식에 간다", { bond: 3, happiness: -5 }, "옛 친구들이 오랜만에 한자리에 모였다. 이런 일로."),
      c("멀리서 명복을 빈다", { happiness: -4 }, "사진첩을 오래 넘겼다."),
      c("남은 친구들에게 먼저 연락한다", { bond: 6, happiness: -2 }, "다음 달에 밥 먹기로 했다. 꼭."),
    ], { weight: 1.5, repeat: 5 }),
    r("knee", 65, 95, "무릎이 예전 같지 않다. 계단이 무섭다.", [
      c("수술을 받는다", { health: 6, money: -800, happiness: -2 }, "석 달 동안 재활을 했다."),
      c("지팡이를 짚는다", { health: -2, happiness: -2 }, "지팡이 소리에 익숙해졌다."),
      c("매일 조금씩 걷는다", { health: 3 }, "강가 산책길 끝까지 걸었다."),
    ], { repeat: 8 }),
    r("scam", 63, 92, "은행이라며 전화가 왔다. 계좌가 위험하니 돈을 옮기라고 한다.", [
      c("시키는 대로 한다", { happiness: -8, money: -2000 }, "보이스피싱이었다. 돈은 돌아오지 않았다.", { when: (s) => s.money >= 2000 }),
      c("끊고 직접 은행에 간다", { knowledge: 1 }, "창구 직원이 사기라고 했다."),
      c("자식에게 먼저 물어본다", { bond: 2 }, "아이가 바로 신고해 주었다.", { when: (s) => (L(s).kids || 0) > 0 }),
    ], { weight: 0.3 }),
    r("classmates", 58, 80, "중학교 동창회 연락이 왔다. 몇십 년 만이다.", [
      c("간다", { bond: 8, happiness: 6 }, "다들 늙었는데 웃는 얼굴은 그대로였다."),
      c("가지 않는다", { happiness: -1 }, "단체 사진만 휴대폰으로 받아 보았다."),
    ]),
    r("grandsit", 58, 85, "아이 부부가 맞벌이라 손주를 봐 달라고 한다.", [
      c("맡아 준다", { bond: 8, health: -3, happiness: 3 }, "하루가 손주 시간표대로 흘렀다."),
      c("주말에만 본다", { bond: 3, happiness: 2 }, "토요일이 기다려졌다."),
      c("힘들다고 거절한다", { bond: -4, health: 1 }, "전화 너머로 서운함이 느껴졌다."),
    ], { repeat: 6, when: (s) => (L(s).grandkids || 0) > 0 }),
    r("lonely", 65, 95, "저녁이 길다. 집이 너무 조용하다.", [
      c("경로당에 나가 본다", { bond: 5, happiness: 3 }, "바둑 두는 친구가 생겼다."),
      c("고양이를 들인다", { happiness: 6 }, "'봄이'가 무릎 위에서 잠들었다.", { pet: { name: "봄이", kind: "고양이" } }),
      c("혼자도 괜찮다고 생각한다", { happiness: -2 }, "라디오를 켜 두고 잠들었다."),
    ], { repeat: 6, when: (s) => !married(s) }),
    r("will", 72, 95, "남길 것들을 정리할 때가 되었다.", [
      c("유언장을 쓴다", { bond: 3, happiness: 2 }, "몇 줄 쓰는 데 한 달이 걸렸다."),
      c("고향에 장학금을 만든다", { happiness: 6, bond: 3, money: -5000 }, "하동의 아이 한 명이 내 이름의 장학금을 받았다.", { need: { money: 5000 }, sets: ["scholarship"] }),
      c("아이들에게 미리 나눠 준다", { bond: 8, money: -3000 }, "아이들이 고맙다며 울었다.", { need: { money: 3000 }, when: (s) => (L(s).kids || 0) > 0 }),
    ]),

    // ── 자녀 교육: 교육비를 대 주면 입시 합격률이 오르고, 등록금을 도와주면 사이가 가까워집니다 ──
    r("kid_college", 36, 62, "아이가 대학 입시를 앞두고 있다.", [
      c("학원과 과외를 크게 지원한다", { bond: 3, money: -2000 }, "아이 책상 위에 새 문제집이 쌓였다.", { need: { money: 2000 }, sets: ["kidBoost"], then: "kid_admit" }),
      c("믿고 응원만 한다", { bond: 2 }, "야식으로 아이가 좋아하는 걸 끓였다.", { then: "kid_admit" }),
    ], { when: kidAged(17, 19), repeat: 3, weight: 3 }),
    r("kid_admit", 0, 120, "합격자 발표 날이 되었다.", [
      c("아이가 명문대에 지원했다", { happiness: 7, bond: 3 }, "합격 문자를 아이보다 내가 먼저 열어 봤다.", { admit: true, kid: true, ladder: true, need: { knowledge: 70 }, failFx: { happiness: -3, bond: 1 }, fails: ["아쉽게 떨어졌다. 아이 어깨를 말없이 두드렸다.", "예비 번호까지 갔지만 연락은 오지 않았다."], failClears: ["kidBoost"], clears: ["kidBoost"] }),
      c("아이가 갈 수 있는 대학에 지원했다", { happiness: 4, bond: 2 }, "아이가 교복을 벗고 캠퍼스 지도를 펼쳤다.", { admit: true, kid: true, ladder: true, need: { knowledge: 40 }, failFx: { happiness: -2 }, fails: ["아이가 한 해 더 해 보겠다고 했다."], failClears: ["kidBoost"], clears: ["kidBoost"] }),
    ], { chained: true }),
    r("kid_tuition", 40, 64, "아이 대학 등록금 고지서가 날아왔다.", [
      c("전액 내 준다", { bond: 8, money: -1500 }, "아이가 고지서를 들고 한참을 말없이 서 있었다.", { need: { money: 1500 } }),
      c("절반만 도와준다", { bond: 4, money: -750 }, "나머지는 아이가 아르바이트로 채웠다.", { need: { money: 750 } }),
      c("스스로 벌게 한다", { bond: -4, happiness: -1 }, "아이는 학자금 대출을 알아보기 시작했다."),
    ], { when: kidAged(19, 23), repeat: 3, weight: 3 }),

    r("friendcall", 25, 80, "킁킁이에게서 오랜만에 연락이 왔다.", [
      c("바로 만나러 간다", { bond: 8, happiness: 6 }, "중학교 때 얘기로 밤을 새웠다."),
      c("통화로 안부를 묻는다", { bond: 4 }, "목소리는 그대로였다."),
      c("나중에 답장한다", { bond: -3 }, "답장은 결국 보내지 못했다."),
    ], { repeat: 8 }),

    // ── 나이 든 뒤 (무작위) ────────────────────────────────
    r("give", 55, 85, "고향 학교에서 장학금 이야기를 꺼냈다.", [
      c("장학금을 만든다", { happiness: 8, bond: 5, money: -5000 }, "하동의 학생들이 학교를 마쳤다.", { need: { money: 8000 }, sets: ["scholarship"] }),
      c("후배들에게 코딩을 가르친다", { bond: 6, happiness: 6 }, "아이들이 만든 게임이 움직였다.", { need: { knowledge: 50 } }),
      c("마음만 전한다", { bond: 1 }, "편지 한 장을 보냈다."),
    ]),
    r("volunteer", 60, 88, "남는 시간이 많아졌다.", [
      c("마을 봉사를 한다", { bond: 6, happiness: 5 }, "동네 어르신들이 나를 반겼다."),
      c("책을 읽고 글을 쓴다", { knowledge: 5, happiness: 4 }, "책장이 한 칸 더 늘었다."),
      c("텃밭을 가꾼다", { health: 4, happiness: 5 }, "직접 키운 고추를 이웃과 나눴다."),
    ], { repeat: 6 }),
  ];

  // 해마다 일어나는 작은 일들. 결정은 아니고 수치만 조금 바뀝니다.
  const m = (min, max, text, effects, when) => ({ min, max, text, effects, when });
  const moments = [
    m(1, 4, "아빠 등에 업혀 동네를 한 바퀴 돌았다.", { bond: 2, happiness: 1 }),
    m(1, 4, "열이 나서 밤새 엄마 품에 안겨 있었다.", { health: -2, bond: 1 }),
    m(3, 9, "누나가 몰래 과자를 나눠 주었다.", { bond: 2, happiness: 1 }),
    m(4, 12, "여동생과 장난치다 둘 다 배꼽이 빠지게 웃었다.", { happiness: 2, bond: 2 }, (s) => s.age >= 4),
    m(5, 12, "섬진강 둑에서 연을 날렸다.", { happiness: 2, health: 1 }),
    m(5, 13, "명절에 친척들이 모두 모였다.", { bond: 2 }),
    m(6, 15, "받아쓰기에서 백 점을 맞았다.", { knowledge: 2, happiness: 1 }),
    m(6, 15, "넘어져서 무릎이 깨졌다.", { health: -2 }),
    m(7, 16, "친구와 싸우고 하루 종일 말을 안 했다.", { bond: -2, happiness: -1 }),
    m(8, 18, "감기에 걸려 일주일을 앓았다.", { health: -3 }),
    m(9, 18, "시험을 망쳤다.", { knowledge: -1, happiness: -3 }),
    m(10, 19, "밤늦게까지 친구들과 게임을 했다.", { happiness: 2, health: -1, bond: 1 }),
    m(12, 19, "선생님께 칭찬을 들었다.", { happiness: 2, knowledge: 1 }),
    m(13, 19, "부모님과 진로 문제로 다퉜다.", { bond: -3, happiness: -2 }),
    m(14, 19, "친구들과 하동 읍내 분식집에서 떡볶이를 먹었다.", { bond: 2, happiness: 2 }, inHadong),
    m(17, 19, "기숙사에서 룸메이트와 새벽까지 이야기를 했다.", { bond: 2 }, (s) => s.flags.includes("sw") || s.flags.includes("dorm")),
    m(20, 90, "오랜만에 하동 집에 내려가 엄마 밥을 먹었다.", { bond: 3, happiness: 2 }, (s) => away(s) && s.age < 62),
    m(20, 70, "야근이 이어져 몸살이 났다.", { health: -3, happiness: -2 }, (s) => Boolean(L(s).job)),
    m(20, 70, "일에서 칭찬을 받았다.", { happiness: 3, knowledge: 1 }, (s) => Boolean(L(s).job)),
    m(20, 80, "친구 결혼식에서 옛 친구들을 만났다.", { bond: 3 }),
    m(20, 85, "좋은 책 한 권을 만났다.", { knowledge: 2, happiness: 1 }),
    m(20, 85, "잠을 제대로 못 자는 날이 이어졌다.", { health: -2, happiness: -2 }),
    m(20, 85, "산책하다 노을이 너무 예뻐서 한참 서 있었다.", { happiness: 2 }),
    m(22, 85, "친구가 힘들다며 연락을 했고, 밤새 들어 주었다.", { bond: 3, health: -1 }),
    m(22, 85, "괜히 서운한 말을 해서 사이가 어색해졌다.", { bond: -3 }),
    m(25, 85, "배우자와 손을 잡고 동네를 걸었다.", { bond: 2, happiness: 2 }, married),
    m(25, 85, "배우자와 사소한 일로 크게 다퉜다.", { bond: -3, happiness: -2 }, married),
    m(27, 80, "아이가 처음으로 '아빠'라고 불렀다.", { happiness: 4, bond: 3 }, (s) => (s.people && s.people.kids || []).some((k) => s.age - k.bornAt === 1)),
    m(28, 80, "아이 운동회에서 같이 달리기를 했다.", { happiness: 3, bond: 2, health: 1 }, (s) => (s.people && s.people.kids || []).some((k) => s.age - k.bornAt >= 6 && s.age - k.bornAt <= 12)),
    m(28, 80, "아이가 사춘기라 말을 잘 안 한다.", { bond: -2, happiness: -1 }, (s) => (s.people && s.people.kids || []).some((k) => s.age - k.bornAt >= 13 && s.age - k.bornAt <= 17)),
    m(20, 90, "반려동물이 현관에서 나를 기다리고 있었다.", { happiness: 2 }, (s) => (s.pets || []).some((p) => !p.gone)),
    m(20, 90, "투자한 주식이 많이 올랐다.", { happiness: 2 }, (s) => ((s.assets || {}).stock || 0) > 0),
    m(20, 90, "카드값이 많이 나와 한숨이 나왔다.", { happiness: -2 }),
    m(40, 90, "무릎이 시큰거려 계단이 힘들어졌다.", { health: -2 }),
    m(40, 90, "건강검진 결과가 생각보다 좋았다.", { health: 1, happiness: 2 }),
    m(45, 90, "중학교 친구들 단체방이 오랜만에 시끄러웠다.", { bond: 2, happiness: 2 }),
    m(55, 95, "손주가 놀러 와서 집이 시끌벅적했다.", { happiness: 3, bond: 2 }, (s) => (L(s).grandkids || 0) > 0),
    m(60, 95, "이름이 잘 떠오르지 않는 일이 잦아졌다.", { knowledge: -2 }),
    m(60, 95, "섬진강 둑길을 천천히 걸었다.", { health: 1, happiness: 2 }),
    m(30, 90, "취미 모임에서 실력이 늘었다는 말을 들었다.", { happiness: 2 }, (s) => Boolean((s.hobbies || []).length)),
  ];

  const daily = ["평범한 한 해가 지나갔다.", "계절이 네 번 바뀌었다.", "가족과 밥을 먹는 날들이 쌓였다.", "조금 더 자랐고, 조금 더 알게 되었다.", "별일 없는 날들이 고마웠다.", "바쁘게 한 해가 지나갔다."];

  // 이직 버튼: 무작위 "전직" 사건과 같은 길에 더해, 같은 일로 더 큰 곳으로 옮기는 길을 둡니다.
  const sw0 = events.find((e) => e.id === "switch");
  events.push({ ...sw0, id: "act_switch", min: 22, max: 64, text: "다른 곳으로 옮겨 볼까? 어떤 길을 고를까?", repeat: undefined, chained: true,
    when: (s) => Boolean(L(s).job) && L(s).job !== "founder" && s.age >= 22,
    choices: [c("같은 일로 더 큰 회사에 옮긴다", { knowledge: 2, happiness: 2, bond: -2 }, "연봉이 올랐지만 새 팀에서 다시 시작이다.", { add: { pay: 400 } })]
      .concat(sw0.choices.slice(0, -1), [c("지금 자리에 남는다", { knowledge: 1 }, "익숙한 자리가 편했다.")]) });

  // ── 재수: 도전하기에서 언제든 학원에 다니며 수능을 다시 봅니다(마이스터고는 졸업 3년 뒤부터). ──
  events.push({ id: "act_retake", min: 19, max: 35, text: "수능을 다시 볼까? 한 해를 더 쓰게 된다.", chained: true, choices: [
    c("재수 학원에 등록해 수능을 다시 본다", { knowledge: 6, happiness: -4, money: -800 }, "새벽 자습실에서 한 해를 보냈다. 수능 날 아침은 유난히 추웠다.", { when: (s) => !L(s).job && (!meister(s) || s.age >= 22), skip: 1, sets: ["retook"], clears: ["failedUni"], life: RETAKE, then: "major" }),
    c("일을 그만두고 재수 학원에 등록한다", { knowledge: 6, happiness: -5, money: -800 }, "사직서를 내고 새벽 자습실로 향했다. 수능 날 아침은 유난히 추웠다.", { when: (s) => Boolean(L(s).job) && (!meister(s) || s.age >= 22), skip: 1, sets: ["retook"], clears: ["failedUni"], life: { ...RETAKE, job: null, pay: 0 }, then: "major" }),
    c("지금 가는 길을 간다", { happiness: 1 }, "책상 위 수험서를 상자에 담아 치웠다."),
  ] });

  // ── 회사에 원서 넣기: 도전하기에서 언제든 이력서를 낼 수 있습니다(합격 여부는 실력과 운). ──
  // 성인이거나, 마이스터고 학생(졸업 전 현장실습·조기 취업)이면 원서를 낼 수 있습니다.
  const canApply = (s) => s.age >= 19 || meister(s);
  events.push({ id: "act_apply", min: 17, max: 64, text: "이력서를 쓴다. 어디에 원서를 낼까?", chained: true, choices: [
    c("대기업에 원서를 넣는다", { knowledge: 2 }, "자기소개서를 열두 번 고쳐 썼다. 서류를 통과했다.", { need: { knowledge: 60 }, when: (s) => !L(s).job && canApply(s), life: hire("office", { pay: 4800 }) }),
    c("은행에 원서를 넣는다", { knowledge: 2 }, "필기 시험장에 수험표를 들고 들어갔다. 합격 메일이 왔다.", { need: { knowledge: 50 }, when: (s) => !L(s).job && canApply(s), life: hire("banker") }),
    c("IT 회사에 원서를 넣는다", { knowledge: 2 }, "코딩 테스트를 통과하고 면접을 봤다.", { need: { knowledge: 45 }, when: (s) => !L(s).job && canApply(s) && it(s), life: hire("dev") }),
    c("공기업에 원서를 넣는다", { knowledge: 2 }, "NCS 문제집을 세 권 풀었다. 최종 합격이었다.", { need: { knowledge: 55 }, when: (s) => !L(s).job && canApply(s), life: hire("public") }),
    c("9급 공무원 시험을 본다", { knowledge: 3 }, "노량진 독서실에서 한 해를 보냈다. 합격자 명단에 이름이 있었다.", { need: { knowledge: 50 }, when: (s) => !L(s).job && canApply(s), life: hire("civil"), skip: 1 }),
    c("중소기업에 원서를 넣는다", { knowledge: 1 }, "면접관이 내일부터 나올 수 있냐고 물었다.", { need: { knowledge: 25 }, when: (s) => !L(s).job && canApply(s), life: hire("office", { pay: 3000 }) }),
    c("조금 더 준비한다", { knowledge: 3 }, "이력서를 닫고 책을 다시 폈다."),
  ] });
  events.push({ id: "resume", min: 22, max: 45, text: "일을 구해야 할 때다. 이력서를 써 볼까?", weight: 5, repeat: 6, when: (s) => free(s) && s.age >= 22, choices: [
    c("원서를 넣으러 간다", { knowledge: 1 }, "사진관에서 증명사진을 찍었다.", { then: "act_apply" }),
    c("조금 더 쉬기로 한다", { happiness: 2 }, "통장 잔고를 한 번 보고 덮었다."),
  ] });

  // ── 평범한 사람으로 시작하기 ───────────────────────────────
  // 하동 이야기를 모르는 사람도 몰입할 수 있게, 실제 추억(어릴 때의 고정 사건)을 걷어 내고
  // 고향 이름·가족 호칭을 일반적인 말로 바꾼 판을 만듭니다. 선택지와 능력치 규칙은 그대로입니다.
  const REAL_IDS = ["birth", "sister", "tall", "bike", "smallschool", "bigschool", "twowheel", "bestfriend", "entry", "friends", "self", "dad", "february", "memoir"];
  const TERMS = [["하동의 인문계 고등학교", "집 근처 인문계 고등학교"], ["하동군의원", "시의원"], ["하동 읍내", "동네"], ["하동 가는 고속도로", "고향 가는 고속도로"],
    ["경상남도 하동", "고향"], ["하동 녹차 농부", "농부"], ["하동 녹차 브랜드", "지역 특산 브랜드"], ["하동 녹차밭", "고향 들판"], ["하동 도자기 공방", "도자기 공방"],
    ["하동 장터", "동네 장터"], ["하동 풍경", "고향 풍경"], ["하동 근처", "고향 근처"], ["하동", "고향"], ["섬진강 어부", "강 어부"], ["섬진강", "강"], ["녹차 농사", "농사"], ["녹차밭", "들판"], ["녹차 묘목", "묘목"],
    ["킁킁이, 왕코, 토끼, 초콜릿", "오랜 친구들"], ["킁킁이", "오랜 친구"], ["여동생", "동생"], ["누나", "형제"], ["'섬진이'", "'콩이'"], ["'녹차'", "'보리'"]];
  const swap = (t) => (typeof t === "string" ? TERMS.reduce((x, [from, to]) => x.split(from).join(to), t) : t);
  const reword = (ev) => ({ ...ev, text: swap(ev.text), choices: ev.choices.map((ch) => ({ ...ch, text: swap(ch.text), result: swap(ch.result) })) });
  const kid = (id, age, text, choices) => ({ id, age, text, choices });
  const OWN = [
    kid("o_birth", 0, "작은 도시에서 내가 태어났다. 아빠와 엄마가 있다.", [
      c("가족의 품에서 자란다", { bond: 3 }, "아주 어릴 때의 일은 잘 기억나지 않는다.", { jumpTo: 5 }),
    ]),
    kid("o_play", 5, "유치원생. 놀이터에는 처음 보는 아이들이 있다.", [
      c("친구들과 술래잡기를 한다", { bond: 5, happiness: 4 }, "웃음소리가 놀이터에 가득했다.", { sets: ["mixer"] }),
      c("혼자 조용히 블록을 쌓는다", { knowledge: 3, bond: -3 }, "조용한 오후가 지나갔다.", { sets: ["loner"] }),
      c("놀이터 구석에서 구경한다", { happiness: 1 }, "한참을 지켜보다 집에 갔다."),
    ]),
    kid("o_school", 8, "초등학교 저학년. 반에서 짝이 정해졌다.", [
      c("짝과 금방 친해진다", { bond: 5, happiness: 2 }, "쉬는 시간이 기다려졌다.", { sets: ["mixer"] }),
      c("혼자 지내는 데 익숙해진다", { knowledge: 3, bond: -4 }, "교실이 조금 멀게 느껴졌다.", { sets: ["loner"] }),
      c("선생님 심부름을 도맡는다", { knowledge: 2, bond: 3 }, "선생님이 내 이름을 제일 먼저 외웠다."),
    ]),
    kid("o_friend", 11, "초등학교 고학년. 같은 반 아이가 같이 놀자고 한다.", [
      c("같이 어울린다", { bond: 10, happiness: 6 }, "처음으로 제일 친한 친구가 생겼다.", { sets: ["mixer"] }),
      c("거리를 둔다", { bond: -6 }, "그 애와는 인사만 하는 사이로 남았다.", { sets: ["loner"] }),
    ]),
    kid("o_dream", 12, "장래희망을 적어 내라고 한다.", [
      c("좋아하는 걸 솔직하게 적는다", { happiness: 3 }, "선생님이 웃으며 고개를 끄덕였다."),
      c("부모님이 좋아할 만한 걸 적는다", { knowledge: 2 }, "칸을 채우고 나니 조금 허전했다."),
      c("아직 모르겠다고 쓴다", { knowledge: 1 }, "모르는 것도 답이라고 했다."),
    ]),
    kid("o_mid", 14, "중학교. 새 친구들과 한 반이 되었다.", [
      c("친구들과 몰려다닌다", { bond: 9, happiness: 7 }, "지금도 가장 그리운 날들이다.", { sets: ["mixer"] }),
      c("공부에만 집중한다", { knowledge: 8, bond: -7 }, "성적표는 남았고 추억은 줄었다.", { sets: ["loner"] }),
      c("친구들과 같이 공부한다", { knowledge: 5, bond: 5 }, "도서관 구석이 우리 자리가 되었다."),
    ]),
  ];
  // 과를 고르면 이어서 대학을 고릅니다(과 선택 선택지가 모두 같은 흐름을 갖도록 한 번에 붙입니다).
  events.forEach((ev) => { if (/^m_/.test(ev.id)) ev.choices.forEach((ch) => { if (ch.life && ch.life.major && !ch.then) ch.then = "uni_pick"; }); });
  const ordinary = () => {
    const keep = events.filter((e) => !REAL_IDS.includes(e.id)).map((e) => {
      const r = reword(e);
      return e.id === "highschool" ? { ...r, choices: r.choices.filter((ch) => !(ch.sets || []).includes("sw")) } : r;
    });
    return {
      events: OWN.concat(keep),
      moments: moments.map((x) => ({ ...x, text: swap(x.text) })),
      daily,
      profile: { ...profile, birthPlace: "작은 도시", family: ["아빠", "엄마", "형제", "동생"], currentAge: -1, ordinary: true },
    };
  };
  const real = { events, moments, daily, profile: { ...profile } };
  const api = { profile, events, daily, moments, jobs: JOBS, ordinary, real,
    // 평범한 사람 판으로 바꾸거나 되돌립니다. 화면은 api.events 같은 값을 그때그때 읽습니다.
    setOrdinary(on) { const set = on ? ordinary() : real; api.events = set.events; api.moments = set.moments; api.daily = set.daily; Object.keys(api.profile).forEach((k) => delete api.profile[k]); Object.assign(api.profile, set.profile); },
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.Memories = api;
})(this);
