// 배경은 흑백 평면 그림, 사람은 컬러 도트, 초상화는 흑백 도트입니다.
(function (root) {
  const W = 768, H = 300, GROUND = 236, PX = 5;
  const SKY = {
    home: ["#f3cfa8", "#fbeedb"], yard: ["#a9d3e8", "#e6f2f0"], school: ["#9fcde6", "#e4f1ef"],
    middle: ["#b6c8ec", "#f8e3d8"], busan: ["#46548a", "#e3aaa6"], city: ["#3a436b", "#b3a0bd"], river: ["#e9a883", "#f9e5c4"], highschool: ["#a9c4e0", "#eef0e4"], workshop: ["#b9d6cf", "#f4ecd8"],
  };
  let ctx;
  const rect = (x, y, w, h, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  const hill = (top, amp, phase, c) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, top + Math.sin(x / 110 + phase) * amp + Math.sin(x / 47 + phase) * (amp / 4));
    ctx.lineTo(W, H); ctx.fill();
  };
  const cloud = (x, y) => { rect(x, y, 96, 24, "#fff", 12); dot(x + 34, y + 2, 19, "#fff"); dot(x + 62, y + 5, 14, "#fff"); };
  const tree = (x, leaf, fruit) => {
    rect(x - 5, GROUND - 52, 10, 52, "#7a5844", 3); dot(x, GROUND - 68, 32, leaf); dot(x - 20, GROUND - 50, 20, leaf); dot(x + 21, GROUND - 52, 19, leaf);
    if (fruit) [[-18, 58], [10, 80], [18, 48], [-4, 66]].forEach(([a, b]) => dot(x + a, GROUND - b, 5, fruit));
  };
  const house = (x) => {
    rect(x, GROUND - 76, 132, 76, "#f4ecdc"); ctx.fillStyle = "#4b5663"; ctx.beginPath();
    ctx.moveTo(x - 20, GROUND - 72); ctx.quadraticCurveTo(x + 66, GROUND - 142, x + 152, GROUND - 72); ctx.fill();
    rect(x + 22, GROUND - 50, 30, 50, "#8a6249", 3); rect(x + 78, GROUND - 52, 34, 28, "#f6cf74", 3);
  };
  const school = (x, floors, w) => {
    const h = floors * 40 + 18;
    rect(x, GROUND - h, w, h, "#efe4cc", 4); rect(x - 6, GROUND - h - 10, w + 12, 12, "#8c1d3c", 3);
    for (let f = 0; f < floors; f++) for (let i = 18; i < w - 30; i += 42) rect(x + i, GROUND - h + 14 + f * 40, 26, 22, "#6f93ad", 2);
    rect(x + w / 2 - 14, GROUND - 34, 28, 34, "#7a5844", 3);
  };
  const towers = (list, c) => list.forEach(([x, w, h]) => {
    rect(x, GROUND - h, w, h, c, 4);
    for (let y = GROUND - h + 12; y < GROUND - 14; y += 18) for (let i = x + 9; i < x + w - 10; i += 16) if ((i * 7 + y * 3) % 5 < 3) rect(i, y, 7, 9, "#f6cf74", 1);
  });

  // 큰 머리의 도트 인물. k=외곽선, h=머리, s=피부, c=옷, d=옷 그늘, p=바지, w=흰색
  const BODY = {
    baby: ["....kkkkkk....", "...khhsssssk..", "..kssssssssk..", "..kssksskssk..", "..kssssssssk..", "...kssssssk...", "..kkcccccckk..", ".kscccccccdsk.", "..kcccccccdk..", "...kssk.kssk.."],
    grown: ["...kkkkkkk....", "..khhhhhhhk...", ".khhhhhhhhhk..", ".khhhhhhhhhhk.", ".khhsssssshhk.", ".khsssssssshk.", ".kssskssksssk.", ".kssskssksssk.", "..ksssssssssk.", "...kssssssk...", "..kkcwwwcckk..", ".kcccccccccdk.", ".kckcccccdkck.", ".kskcccccdksk.", "...kppppppk...", "...kppkkppk...", "...kppk.kppk..", "...kkkk.kkkk.."],
  };
  const bodyFor = (age) => (age < 3 ? BODY.baby : BODY.grown);
  const scaleFor = (age) => (age < 8 ? 4 : age < 14 ? 4.5 : 5.5);
  function sprite(target, x, y, size, age, shirt) {
    const colors = { k: "#17120f", h: age >= 60 ? "#d8d8d8" : "#3a2a22", s: "#f2c6a0", c: shirt, d: "rgba(0,0,0,.35)", p: "#34384a", w: "#ffffff" };
    bodyFor(age).forEach((row, j) => [...row].forEach((k, i) => {
      if (!colors[k]) return;
      if (k === "d") { target.fillStyle = shirt; target.fillRect(x + i * size, y + j * size, size + .5, size + .5); }
      target.fillStyle = colors[k]; target.fillRect(x + i * size, y + j * size, size + .5, size + .5);
    }));
  }
  const person = (x, age, shirt) => { const z = scaleFor(age); sprite(ctx, x, GROUND - bodyFor(age).length * z + 6, z, age, shirt); };

  // 신원 기록 카드의 컬러 증명사진 (56×64). 큰 머리 인물의 윗부분만 보입니다.
  function badge(canvas, age, shirt = "#2f8f83") {
    const c = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
    const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#cfdde6"); bg.addColorStop(1, "#e9d9c4");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(0, h * .62, w, 3);
    const z = age < 3 ? 4 : 3.4, rows = bodyFor(age), x = (w - 14 * z) / 2;
    sprite(c, x, age < 3 ? 14 : 6, z, age, shirt);
  }

  // 흑백 1비트 초상화 (24×26). k=검정, w=흰색
  function portrait(canvas, age) {
    const c = canvas.getContext("2d");
    const dot1 = (x, y, w, h, col = "#111") => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    c.clearRect(0, 0, 24, 26);
    const baby = age < 5, old = age >= 60;
    dot1(7, 4, 11, 16); dot1(6, 6, 13, 12); // 얼굴 외곽
    dot1(8, 5, 9, 14, "#fff"); dot1(7, 7, 11, 10, "#fff");
    dot1(4, 11, 3, 5); dot1(5, 12, 2, 3, "#fff"); // 귀
    if (baby) { dot1(10, 3, 4, 2); dot1(13, 2, 2, 1); }
    else if (old) { dot1(8, 3, 9, 1); dot1(7, 4, 2, 5); dot1(16, 4, 2, 5); [9, 11, 13, 15].forEach((x) => dot1(x, 5, 1, 1)); }
    else { dot1(8, 1, 9, 2); dot1(6, 2, 13, 4); dot1(5, 4, 4, 6); dot1(9, 6, 5, 2); dot1(11, 8, 2, 1); dot1(17, 4, 2, 6); dot1(9, 3, 4, 1, "#fff"); }
    dot1(10, 10, 2, 1); dot1(15, 10, 2, 1); dot1(11, 11, 1, 2); dot1(15, 11, 1, 2); // 눈썹과 눈
    dot1(14, 13, 1, 2); dot1(13, 15, 2, 1); dot1(12, 17, 4, 1); // 코와 입
    if (old) { dot1(9, 10, 4, 4); dot1(10, 11, 2, 2, "#fff"); dot1(14, 10, 4, 4); dot1(15, 11, 2, 2, "#fff"); dot1(13, 11, 1, 1); dot1(11, 12, 1, 1); dot1(15, 12, 1, 1); }
    dot1(9, 19, 6, 3); dot1(10, 20, 4, 1, "#fff"); // 목
    dot1(5, 22, 15, 4); dot1(3, 24, 19, 2); dot1(8, 22, 1, 2, "#fff"); dot1(16, 22, 1, 2, "#fff"); dot1(9, 24, 6, 1, "#fff");
  }

  const PLACES = {
    home: () => { house(250); tree(520, "#d99a4e", "#c9482f"); },
    yard: () => { house(90); tree(600, "#4f8b5c"); dot(470, GROUND - 9, 9, "#13212a"); dot(506, GROUND - 9, 9, "#13212a"); rect(466, GROUND - 28, 42, 9, "#8c1d3c", 4); },
    school: () => { school(420, 2, 270); tree(60, "#4f8b5c"); tree(722, "#639c66"); },
    middle: () => { school(400, 3, 320); tree(48, "#eab3c1"); tree(110, "#eab3c1"); },
    busan: () => { towers([[440, 64, 160], [514, 48, 212], [572, 80, 132], [662, 56, 184]], "#2c3559"); rect(20, GROUND - 76, 390, 9, "#b4574a", 3); [90, 320].forEach((x) => rect(x, GROUND - 150, 11, 150, "#b4574a", 3)); },
    city: () => { towers([[24, 72, 150], [106, 56, 196], [474, 88, 170], [576, 56, 220], [648, 96, 128]], "#2a3152"); },
    river: () => { house(70); tree(480, "#c9713f", "#c9482f"); tree(580, "#d99a4e", "#c9482f"); tree(690, "#9a6a45"); },
  };

  // 추억마다 다른 소품과 사람. [x, 나이, 옷 색]
  const ball = (x, y, r, c) => dot(x, y, r, c);
  const wheel = (x, r) => { ball(x, GROUND - r, r, "#2a2622"); ball(x, GROUND - r, r - 5, "#cfd8d4"); };
  const bike = (x, small) => { wheel(x, small ? 11 : 18); wheel(x + (small ? 44 : 66), small ? 11 : 18); if (small) wheel(x + 22, 7); rect(x, GROUND - (small ? 30 : 46), small ? 46 : 68, 8, "#b3392c", 4); rect(x + (small ? 36 : 54), GROUND - (small ? 50 : 70), 8, 26, "#2a2622", 3); };
  const table = (x, w) => { rect(x, GROUND - 34, w, 10, "#8a6249", 3); rect(x + 10, GROUND - 24, 8, 24, "#6d4c37"); rect(x + w - 18, GROUND - 24, 8, 24, "#6d4c37"); };
  const desk = (x) => { table(x, 110); rect(x + 38, GROUND - 76, 56, 38, "#2a2622", 4); rect(x + 43, GROUND - 71, 46, 28, "#9fe0f0", 2); rect(x + 62, GROUND - 38, 8, 5, "#2a2622"); };
  const night = () => { ctx.fillStyle = "rgba(25,32,68,.45)"; ctx.fillRect(0, 0, W, GROUND + 20); };
  const tile = (x, y, c) => { rect(x, GROUND - y, 22, 10, c, 1); rect(x + 7, GROUND - y + 3, 8, 4, "rgba(255,255,255,.6)"); };
  const sign = (x, labels) => { rect(x, GROUND - 110, 8, 110, "#6d4c37"); labels.forEach((c, i) => rect(x + (i % 2 ? -52 : 6), GROUND - 106 + i * 24, 54, 16, c, 3)); };
  const snow = (t) => { for (let i = 0; i < 70; i++) ball((i * 89 + t) % W, (i * 53 + t * 5) % GROUND, 2.5, "#fff"); };
  const cup = (x) => { rect(x, GROUND - 70, 34, 28, "#e3b23c", 6); rect(x + 13, GROUND - 44, 8, 12, "#e3b23c"); rect(x + 4, GROUND - 34, 26, 8, "#6d4c37", 2); };
  const crib = (x) => { rect(x, GROUND - 30, 80, 24, "#c89b6d", 5); [6, 26, 46, 66].forEach((d) => rect(x + d, GROUND - 48, 6, 22, "#c89b6d", 2)); };
  const crew = (age, xs) => xs.map((x, i) => [x, age, ["#d3a13b", "#6a5c94", "#2f6b64", "#c46a86", "#8c1d3c"][i % 5]]);
  const MOMENTS = {
    empty: () => [], // 사람 없는 풍경 (공유 포스터용)
    birth: () => { crib(300); return [[318, 1, "#fffdf8"], [220, 40, "#8c1d3c"], [420, 35, "#6a5c94"], [476, 7, "#c46a86"]]; },
    sister: () => { crib(380); return [[398, 1, "#c46a86"], [290, 4, "#f7f7f2"], [190, 40, "#8c1d3c"], [500, 35, "#6a5c94"]]; },
    tall: () => { [[330, 10, "#b3392c"], [362, 14, "#274690"], [398, 8, "#e3b23c"]].forEach(([x, y, c]) => tile(x, y, c)); tile(366, 52, "#2f6b64"); return [[270, 9, "#f7f7f2"], ...crew(6, [450, 520])]; },
    bike: () => { bike(300, true); return [[296, 6, "#f7f7f2"]]; },
    smallschool: () => [[300, 8, "#f7f7f2"], ...crew(8, [220, 380])],
    bigschool: () => [[250, 9, "#f7f7f2"], ...crew(9, [60, 120, 340, 400, 460, 520, 580, 640])],
    twowheel: () => { bike(320, false); return [[338, 10, "#f7f7f2"]]; },
    bestfriend: () => { ball(372, GROUND - 6, 7, "#e3b23c"); return [[300, 11, "#f7f7f2"], [410, 11, "#d3a13b"]]; },
    entry: () => { desk(360); rect(210, GROUND - 96, 10, 66, "#b8905f"); rect(196, GROUND - 40, 38, 9, "#9a744a"); rect(160, GROUND - 24, 30, 24, "#c9a273", 2); return [[236, 12, "#f7f7f2"]]; },
    friends: () => [[300, 14, "#f7f7f2"], ...crew(14, [180, 240, 366, 430])],
    self: () => { night(); desk(340); return [[280, 15, "#f7f7f2"]]; },
    dad: () => { night(); return [[190, 16, "#f7f7f2"], [520, 50, "#8c1d3c"]]; },
    february: (t) => { rect(250, GROUND - 22, 270, 9, "#8a6249", 3); snow(t); return [[286, 16, "#f7f7f2"], ...crew(16, [120, 180, 380, 450, 590])]; },
    highschool: () => { sign(400, ["#274690", "#2f6b64", "#9a742f"]); return [[320, 17, "#f7f7f2"]]; },
    contest: () => { desk(320); cup(490); return [[260, 17, "#f7f7f2"]]; },
    endure: () => { night(); desk(340); ball(480, GROUND - 78, 20, "rgba(255,220,130,.85)"); return [[280, 17, "#f7f7f2"]]; },
    study: () => { night(); table(340, 110); [0, 1, 2, 3].forEach((i) => rect(352 + i * 3, GROUND - 42 - i * 9, 44, 8, ["#b3392c", "#274690", "#2f6b64", "#e3b23c"][i], 2)); return [[280, 17, "#f7f7f2"]]; },
    craft: () => { table(340, 150); [362, 412, 456].forEach((x, i) => ball(x, GROUND - 46, 12 - i * 2, "#7b8794")); return [[280, 17, "#f7f7f2"]]; },
    exam: () => { table(340, 90); rect(362, GROUND - 40, 46, 6, "#fffdf8"); return [[280, 19, "#f7f7f2"]]; },
    job: () => { sign(400, ["#274690", "#9a742f"]); return [[320, 19, "#f7f7f2"]]; },
    memoir: () => { desk(330); [[500, 120], [560, 96], [620, 132]].forEach(([x, y]) => { rect(x, GROUND - y, 46, 40, "#fffdf8", 2); rect(x + 5, GROUND - y + 5, 36, 24, "#a9d3e8"); }); return [[270, 17, "#f7f7f2"]]; },
    reunion: () => { table(250, 280); return [...crew(20, [200, 300, 380, 460]), [540, 20, "#f7f7f2"]]; },
    adult: () => { sign(400, ["#274690", "#9a742f"]); return [[320, 21, "#f7f7f2"]]; },
    launch: (t) => { desk(250); const y = 150 - (t % 60); rect(470, y, 30, 62, "#fffdf8", 15); ball(485, y + 20, 7, "#274690"); ball(485, y + 70, 9, "#e3772e"); return [[190, 24, "#f7f7f2"]]; },
    home: () => { table(260, 250); [300, 360, 420].forEach((x) => ball(x, GROUND - 40, 9, "#fffdf8")); return [[200, 28, "#f7f7f2"], [270, 60, "#8c1d3c"], [336, 55, "#6a5c94"], [402, 30, "#c46a86"], [520, 25, "#2f6b64"]]; },
    mid: () => [[360, 40, "#b3392c"]],
    blind: () => { desk(340); return [[280, 55, "#f7f7f2"]]; },
    old: () => { rect(320, GROUND - 26, 140, 10, "#8a6249", 3); school(540, 2, 180); return [[364, 70, "#f7f7f2"]]; },
  };
  PLACES.highschool = () => { school(430, 3, 280); tree(66, "#4f8b5c"); };
  PLACES.workshop = () => { school(450, 2, 250); towers([[40, 74, 100], [124, 34, 150]], "#6b7480"); };

  function draw(canvas, opt) {
    ctx = canvas.getContext("2d");
    const { place, age = 8, family = 0, friends = 0, tick = 0, moment } = opt;
    const [a, b] = SKY[place] || SKY.yard;
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, a); sky.addColorStop(1, b);
    rect(0, 0, W, H, sky);
    dot(88, 64, 24, "#fbe3a0");
    [[130, 38], [400, 76], [650, 30]].forEach(([x, y], i) => cloud(((x + tick * (1 + i / 3)) % (W + 120)) - 110, y));
    hill(142, 26, 1, "#a8c2c4"); hill(176, 18, 4, "#7da596"); hill(208, 9, 2, "#5f8f74");
    (PLACES[place] || PLACES.yard)();
    rect(0, GROUND, W, 20, "#8fb36b"); rect(0, GROUND + 20, W, H - GROUND - 20, "#7295a8");
    [40, 230, 450, 640].forEach((x, i) => rect((x + tick * 2) % W, GROUND + 32 + (i % 2) * 15, 54, 3, "rgba(255,255,255,.55)", 2));
    const people = MOMENTS[moment] ? MOMENTS[moment](tick) : null;
    if (people) return people.forEach(([x, a, shirt]) => person(x, a, shirt));
    const shirts = ["#8c1d3c", "#d3a13b", "#6a5c94", "#2f6b64", "#c46a86"];
    for (let i = 0; i < friends; i++) person(150 + i * 62 + (i > 1 ? 86 : 0), age, shirts[(i + 1) % 5]);
    for (let i = 0; i < family; i++) person(190 + i * 58 + (i > 1 ? 84 : 0), [50, 40, 10][i] || 30, shirts[(i + 1) % 5]);
    person(296, age, "#f7f7f2");
  }

  root.Scene = { draw, portrait, badge, sprite };
})(this);
