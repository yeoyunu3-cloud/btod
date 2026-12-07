// 처음 하는 사람을 위한 안내. 실제 화면에서 설명할 부분만 밝게 비추고 한 단계씩 넘깁니다.
// 모바일(760px 이하)에서는 말풍선이 화면 아래 시트로, 그보다 넓으면 대상 옆에 뜹니다.
// 처음 한 번만 저절로 뜨고, 신원 카드의 ? 버튼으로 언제든 다시 볼 수 있습니다.
(function (root) {
  const KEY = "btod.tour.v1";
  const STEPS = [
    { target: ".speed", title: "시간은 저절로 흘러요", text: "1×이면 1년에 5초. 멈추거나 빠르게 하고 싶으면 여기를 누르세요. 스페이스바로도 멈출 수 있어요." },
    { target: "#jump", title: "건너뛰기와 자동 결정", text: "‘다음 추억까지’는 조용한 해를 건너뛰고, ‘자동 결정’은 갈림길을 대신 골라 줘요." },
    { target: "#stats", title: "네 가지 상태", text: "건강·행복·지식·관계. 고른 길과 한 해를 보낸 방식에 따라 오르내려요." },
    { target: "#focus", title: "올해의 초점", text: "한 해를 어디에 쓸지 골라요. 같은 초점을 오래 이어 갈수록 효과가 커져요." },
    { target: "#lifeGrid", title: "인생 지도", text: "한 칸이 1년. 진할수록 행복했던 해예요. 점선 칸은 ‘만약에’를 고른 해예요." },
    { target: null, title: "갈림길에서는 멈춰요", text: "실선 선택지는 실제의 나가 고른 길, 점선은 ‘만약에’. 어느 쪽이든 골라 보세요." },
  ];

  // 저장소가 꺼진 곳(사생활 보호 모드, data: 주소 등)에서는 window.localStorage를 읽기만 해도 오류가 납니다.
  const storage = (win) => { try { return win.localStorage; } catch (_) { return null; } };
  const seen = (store) => { try { return Boolean(store) && store.getItem(KEY) === "1"; } catch (_) { return false; } };
  const markSeen = (store) => { try { if (store) store.setItem(KEY, "1"); } catch (_) {} };

  // 화면 안에 말풍선을 둘 자리: 대상 아래가 넉넉하면 아래, 아니면 위. 가로는 화면 밖으로 나가지 않게.
  function place(rect, box, view, gap = 14, margin = 12) {
    const below = rect.bottom + gap + box.h <= view.h - margin;
    const top = below ? rect.bottom + gap : Math.max(margin, rect.top - gap - box.h);
    const left = Math.min(Math.max(margin, rect.left + rect.width / 2 - box.w / 2), view.w - margin - box.w);
    return { top: Math.round(top), left: Math.round(Math.max(margin, left)) };
  }

  function run(doc, win, opts = {}) {
    const store = opts.store || storage(win);
    let i = 0, target = null;
    const wrap = doc.createElement("div"); wrap.id = "tour"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-labelledby", "tourTitle");
    wrap.innerHTML = `<div class="tour-hole"></div><div class="tour-box"><p class="tour-step"></p><h3 id="tourTitle"></h3><p class="tour-text"></p>
      <div class="tour-btns"><button type="button" class="tour-skip">건너뛰기</button><span></span><button type="button" class="tour-prev">이전</button><button type="button" class="tour-next pill">다음</button></div></div>`;
    doc.body.append(wrap);
    const $ = (s) => wrap.querySelector(s), hole = $(".tour-hole"), box = $(".tour-box");
    const mobile = () => win.innerWidth <= 760;
    const still = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function layout() {
      box.classList.toggle("sheet", mobile());
      if (!target) { hole.style.cssText = "left:50%;top:50%;width:0;height:0"; box.style.cssText = mobile() ? "" : "left:50%;top:50%;transform:translate(-50%,-50%)"; return; }
      const r = target.getBoundingClientRect(), pad = 8;
      hole.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
      if (mobile()) { box.style.cssText = ""; return; }
      const p = place({ top: r.top - pad, bottom: r.bottom + pad, left: r.left, width: r.width }, { w: box.offsetWidth, h: box.offsetHeight }, { w: win.innerWidth, h: win.innerHeight });
      box.style.cssText = `left:${p.left}px;top:${p.top}px`;
    }

    function show(n) {
      i = n; const s = STEPS[i];
      target = s.target ? doc.querySelector(s.target) : null;
      if (target && s.target !== ".speed" && s.target !== "#jump") target = target.closest(".card") || target;
      $(".tour-step").textContent = `${i + 1} / ${STEPS.length}`;
      $("#tourTitle").textContent = s.title; $(".tour-text").textContent = s.text;
      $(".tour-prev").hidden = i === 0;
      $(".tour-next").textContent = i === STEPS.length - 1 ? "시작하기" : "다음";
      // 모바일에서는 아래 시트가 화면 아래를 가리므로 대상을 화면 위쪽에 둡니다.
      if (target) target.scrollIntoView({ block: mobile() ? "start" : "center", behavior: still ? "auto" : "instant" });
      if (target && mobile()) win.scrollBy(0, -16);
      layout();
      $(".tour-next").focus({ preventScroll: true });
    }

    function end() {
      markSeen(store);
      win.removeEventListener("resize", layout); win.removeEventListener("scroll", layout, true); doc.removeEventListener("keydown", key, true);
      wrap.remove(); win.scrollTo(0, 0);
      if (opts.onEnd) opts.onEnd();
    }
    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); i < STEPS.length - 1 ? show(i + 1) : end(); }
      else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); show(i - 1); }
    }
    $(".tour-skip").onclick = end;
    $(".tour-prev").onclick = () => show(i - 1);
    $(".tour-next").onclick = () => (i < STEPS.length - 1 ? show(i + 1) : end());
    win.addEventListener("resize", layout); win.addEventListener("scroll", layout, true); doc.addEventListener("keydown", key, true);
    show(0);
    return { end, show };
  }

  const api = { KEY, STEPS, storage, seen, markSeen, place, run };
  if (typeof module !== "undefined") module.exports = api;
  else root.Tour = api;
})(this);
