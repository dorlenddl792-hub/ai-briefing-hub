(() => {
  const FAV_KEY = "ai-hub-favs-v3";
  const PROFILES_KEY = "ai-hub-profiles-v3";
  const ACTIVE_PROFILE_KEY = "ai-hub-active-profile-v3";

  const AI_STAGES = [
    {
      id: "brain",
      step: "STEP 01",
      title: "두뇌 (모델·학습)",
      q: "어떻게 생각하고 기억할까?",
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="2"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.3 11L15.7 7.2M8.3 13L15.7 16.8"/></svg>`,
    },
    {
      id: "hands",
      step: "STEP 02",
      title: "손발 (에이전트·실행)",
      q: "어떻게 도구를 쓰고 스스로 일할까?",
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="2"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15"/><path d="M4 20v-5h5"/></svg>`,
    },
    {
      id: "shield",
      step: "STEP 03",
      title: "안전장치 (격리·보안)",
      q: "사고를 어떻게 막고 통제할까?",
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="2"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.5-3.8"/></svg>`,
    },
    {
      id: "score",
      step: "STEP 04",
      title: "성적표 (비용·검증)",
      q: "얼마나 싸고, 진짜 잘할까?",
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="2"><rect x="3" y="12" width="4" height="8" rx="1"/><rect x="10" y="7" width="4" height="13" rx="1"/><rect x="17" y="4" width="4" height="16" rx="1"/></svg>`,
    },
  ];

  const STAGE_FROM_LEVEL = {
    "Lv.1 모델 기초": "brain",
    "Lv.2 비용·경량화": "score",
    "Lv.3 에이전트·도구": "hands",
    "Lv.4 평가·벤치마크": "score",
    "Lv.5 보안·통제": "shield",
  };

  const RADAR_AXES = [
    "에이전트 보안",
    "프론티어·평가",
    "초저가·경량화",
    "자율 에이전트",
    "피지컬·인프라",
  ];

  const RADAR_SHORT = {
    "에이전트 보안": "보안",
    "프론티어·평가": "프론티어",
    "초저가·경량화": "초저가",
    "자율 에이전트": "에이전트",
    "피지컬·인프라": "인프라",
  };

  const PLAYER_COLS = ["Anthropic", "Google", "OpenAI", "중국·오픈소스"];

  const SIGNAL_RULES = [
    { key: "보안", label: "보안·감시", terms: ["보안", "감시", "스캐너", "취약점", "해킹", "metr", "프롬프트 주입", "탈출"] },
    { key: "Claude", label: "Claude 5.6", terms: ["claude", "클로드", "opus", "sonnet", "앤스로픽"] },
    { key: "Flash", label: "초저가 Flash", terms: ["flash", "초저가", "moe", "단가", "hy4.1", "kimi", "미스트랄"] },
    { key: "샌드박스", label: "샌드박스", terms: ["샌드박스", "sandbox", "샤오다", "daytona", "격리"] },
    { key: "Gemini", label: "Gemini", terms: ["gemini", "제미나이", "딥마인드", "google"] },
    { key: "에이전트", label: "자율 에이전트", terms: ["에이전트", "하네스", "rsibench", "멀티에이전트", "무인"] },
    { key: "칩·로봇", label: "칩·로봇", terms: ["칩", "수출", "휴머노이드", "로봇", "피규어", "voyager"] },
  ];

  const STORY_KEYWORDS = [
    ["anthropic", "앤스로픽", "claude", "클로드", "opus", "sonnet"],
    ["google", "구글", "deepmind", "딥마인드", "gemini", "제미나이"],
    ["openai", "오픈ai", "chatgpt", "챗gpt", "gpt"],
    ["샌드박스", "sandbox", "daytona", "sysbox", "격리", "샤오다"],
    ["보안", "해킹", "감시", "스캐너", "취약점", "프롬프트 주입", "metr"],
    ["flash", "초저가", "경량", "moe", "단가", "토큰", "kimi", "hy4.1", "미스트랄"],
    ["에이전트", "하네스", "루프", "멀티에이전트", "rsibench", "자가"],
    ["벤치마크", "평가", "회계", "과적합", "dualentry", "terminal-bench"],
    ["휴머노이드", "로봇", "피규어", "칩", "수출", "바이트댄스", "바이두"],
  ];

  const state = {
    activeTab: "daily",
    briefings: [],
    concepts: [],
    weekly: [],
    selectedDate: null,
    calYear: 2026,
    calMonth: 11,
    dateQuery: "",
    onlyFav: false,
    radarPeriod: "7",
    activeSignal: "all",
    selectedWeekIdx: 0,
    selectedConceptId: null,
    glossFilter: "all",
    glossQuery: "",
    pendingHighlightCard: null,
    favorites: new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")),
    profiles: JSON.parse(localStorage.getItem(PROFILES_KEY) || '{"기본":[]}'),
    activeProfile: localStorage.getItem(ACTIVE_PROFILE_KEY) || "기본",
  };

  if (!state.profiles[state.activeProfile]) {
    state.profiles[state.activeProfile] = [];
  }

  const els = {
    mainTabs: document.getElementById("mainTabs"),
    conceptCountBadge: document.getElementById("conceptCountBadge"),
    topProgress: document.getElementById("topProgress"),
    profileBtn: document.getElementById("profileBtn"),
    profileName: document.getElementById("profileName"),
    calMonthLabel: document.getElementById("calMonthLabel"),
    calPrev: document.getElementById("calPrev"),
    calNext: document.getElementById("calNext"),
    miniCal: document.getElementById("miniCal"),
    totalDaysMeta: document.getElementById("totalDaysMeta"),
    dateSearch: document.getElementById("dateSearch"),
    onlyFav: document.getElementById("onlyFav"),
    dateList: document.getElementById("dateList"),
    viewDate: document.getElementById("viewDate"),
    viewOrigin: document.getElementById("viewOrigin"),
    favBtn: document.getElementById("favBtn"),
    zoomBtn: document.getElementById("zoomBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    stageWrap: document.getElementById("stageWrap"),
    dailyGrid: document.getElementById("dailyGrid"),
    datesDrawer: document.getElementById("datesDrawer"),
    mobDateLabel: document.getElementById("mobDateLabel"),
    mobPrevDate: document.getElementById("mobPrevDate"),
    mobNextDate: document.getElementById("mobNextDate"),
    mobCalToggle: document.getElementById("mobCalToggle"),
    mobileBottomNav: document.getElementById("mobileBottomNav"),
    articleModal: document.getElementById("articleModal"),
    artBadge: document.getElementById("artBadge"),
    artTitle: document.getElementById("artTitle"),
    artPrimaryUrl: document.getElementById("artPrimaryUrl"),
    artStoryWrap: document.getElementById("artStoryWrap"),
    artStoryList: document.getElementById("artStoryList"),
    artRelatedWrap: document.getElementById("artRelatedWrap"),
    artRelatedBtns: document.getElementById("artRelatedBtns"),
    notesBox: document.getElementById("notesBox"),
    notesList: document.getElementById("notesList"),
    sourcesLine: document.getElementById("sourcesLine"),
    copyNotesBtn: document.getElementById("copyNotesBtn"),
    sideMiniCards: document.getElementById("sideMiniCards"),
    openGlossaryBtn: document.getElementById("openGlossaryBtn"),
    periodBar: document.getElementById("periodBar"),
    radarKpiStrip: document.getElementById("radarKpiStrip"),
    radarSignals: document.getElementById("radarSignals"),
    radarTotalMeta: document.getElementById("radarTotalMeta"),
    radarSvgWrap: document.getElementById("radarSvgWrap"),
    radarBars: document.getElementById("radarBars"),
    radarHeatmap: document.getElementById("radarHeatmap"),
    weekSelect: document.getElementById("weekSelect"),
    weeklyList: document.getElementById("weeklyList"),
    playerShareLine: document.getElementById("playerShareLine"),
    fourColBoard: document.getElementById("fourColBoard"),
    sideProgress: document.getElementById("sideProgress"),
    sideProgressBar: document.getElementById("sideProgressBar"),
    glossSearch: document.getElementById("glossSearch"),
    pipelineGrid: document.getElementById("pipelineGrid"),
    studyPanel: document.getElementById("studyPanel"),
    profileModal: document.getElementById("profileModal"),
    profileChips: document.getElementById("profileChips"),
    newProfileInput: document.getElementById("newProfileInput"),
    addProfileBtn: document.getElementById("addProfileBtn"),
    syncLinkInput: document.getElementById("syncLinkInput"),
    copySyncBtn: document.getElementById("copySyncBtn"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    promptBtn: document.getElementById("promptBtn"),
    promptModal: document.getElementById("promptModal"),
    promptText: document.getElementById("promptText"),
  };

  function esc(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function currentLearnedSet() {
    return new Set(state.profiles[state.activeProfile] || []);
  }

  function saveStorage() {
    localStorage.setItem(FAV_KEY, JSON.stringify([...state.favorites]));
    localStorage.setItem(PROFILES_KEY, JSON.stringify(state.profiles));
    localStorage.setItem(ACTIVE_PROFILE_KEY, state.activeProfile);
  }

  function conceptStage(c) {
    if (c.stage && AI_STAGES.some((s) => s.id === c.stage)) return c.stage;
    return STAGE_FROM_LEVEL[c.level] || "brain";
  }

  function conceptShort(c) {
    return (c.term || "").split(" (")[0];
  }

  function conceptHook(c) {
    return c.hook || c.subtitle || c.analogy || "";
  }

  function sortConceptsRecentFirst(list) {
    return [...list].sort((a, b) => {
      const da = (a.seen_dates && a.seen_dates[0]) || "";
      const db = (b.seen_dates && b.seen_dates[0]) || "";
      if (da !== db) return db.localeCompare(da);
      const fa = (a.seen_dates || []).length;
      const fb = (b.seen_dates || []).length;
      if (fa !== fb) return fb - fa;
      return (a.term || "").localeCompare(b.term || "", "ko");
    });
  }

  function toggleLearned(id) {
    const set = currentLearnedSet();
    if (set.has(id)) set.delete(id);
    else set.add(id);
    state.profiles[state.activeProfile] = [...set];
    saveStorage();
    updateProgress();
    renderDailyCenter();
    renderGlossary();
    renderProfileModal();
  }

  function applySyncFromHash() {
    const hash = location.hash || "";
    if (!hash.startsWith("#sync=")) return false;
    try {
      const b64 = decodeURIComponent(hash.slice(6));
      const payload = JSON.parse(decodeURIComponent(escape(atob(b64))));
      if (payload && typeof payload.u === "string" && Array.isArray(payload.d)) {
        const name = payload.u.trim().slice(0, 16) || "기본";
        state.profiles[name] = [...new Set(payload.d.map(String))];
        state.activeProfile = name;
        saveStorage();
        history.replaceState(null, "", "#glossary");
        return true;
      }
    } catch {
      // ignore malformed sync link
    }
    return false;
  }

  function switchTab(tab, updateHash = true) {
    state.activeTab = tab;
    document.querySelectorAll(".tab-view").forEach((v) => {
      v.hidden = v.id !== `tab-${tab}`;
    });
    els.mainTabs.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    els.mobileBottomNav?.querySelectorAll(".mob-nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    if (updateHash) {
      if (tab === "daily" && state.selectedDate) history.replaceState(null, "", `#${state.selectedDate}`);
      else if (tab === "radar") history.replaceState(null, "", "#radar");
      else if (tab === "glossary") {
        history.replaceState(null, "", state.selectedConceptId ? `#concept/${state.selectedConceptId}` : "#glossary");
      }
    }
    if (tab === "daily") requestAnimationFrame(scaleHtmlFrame);
  }

  function updateProgress() {
    const total = state.concepts.length;
    const learned = currentLearnedSet();
    const done = state.concepts.filter((c) => learned.has(c.id)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    els.conceptCountBadge.textContent = total;
    els.topProgress.textContent = `내 학습 ${done} / ${total}`;
    els.profileName.textContent = state.activeProfile;
    els.sideProgress.textContent = `${done} / ${total} 학습`;
    els.sideProgressBar.style.width = `${pct}%`;
  }

  function getSelectedBriefing() {
    return state.briefings.find((b) => b.date === state.selectedDate) || null;
  }

  function getConcept(id) {
    return state.concepts.find((c) => c.id === id) || null;
  }

  /* ==================== 01. DAILY BRIEFING ==================== */
  function syncCalendarToDate(dateStr) {
    const parts = (dateStr || "").split("-").map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      state.calYear = parts[0];
      state.calMonth = parts[1] - 1;
    }
  }

  function renderMiniCalendar() {
    const y = state.calYear;
    const m = state.calMonth;
    els.calMonthLabel.textContent = `${y}년 ${m + 1}월`;
    els.totalDaysMeta.textContent = `${state.briefings.length}일`;

    const prefix = `${y}-${String(m + 1).padStart(2, "0")}-`;
    const dateSet = new Set(state.briefings.filter((b) => b.date.startsWith(prefix)).map((b) => b.date));

    const firstDow = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const dows = ["일", "월", "화", "수", "목", "금", "토"].map((d) => `<div class="cal-dow">${d}</div>`).join("");
    const blanks = Array.from({ length: firstDow }, () => `<div></div>`).join("");

    let cells = "";
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${prefix}${String(day).padStart(2, "0")}`;
      const has = dateSet.has(iso);
      const sel = iso === state.selectedDate;
      const cls = `cal-day${has ? " has-data" : ""}${sel ? " selected" : ""}`;
      cells += `<button class="${cls}" type="button" ${has ? `data-cal-date="${iso}"` : "disabled"}><span>${day}</span>${has ? `<span class="cal-dot"></span>` : ""}</button>`;
    }
    els.miniCal.innerHTML = dows + blanks + cells;
  }

  function renderDateList() {
    const q = state.dateQuery.trim().toLowerCase();
    const monthPrefix = `${state.calYear}-${String(state.calMonth + 1).padStart(2, "0")}-`;

    const list = state.briefings.filter((b) => {
      if (state.onlyFav && !state.favorites.has(b.date)) return false;
      if (q) {
        const hay = [b.date, b.date_label, ...(b.tags || []), ...(b.titles || []), ...(b.notes || [])].join(" ").toLowerCase();
        return hay.includes(q);
      }
      return b.date.startsWith(monthPrefix);
    });

    if (!list.length) {
      els.dateList.innerHTML = `<div class="empty-msg">${q ? "검색 결과가 없습니다." : "이 달에 저장된 브리핑이 없습니다."}</div>`;
      return;
    }

    els.dateList.innerHTML = list
      .map((b) => {
        const active = b.date === state.selectedDate ? " active" : "";
        const star = state.favorites.has(b.date) ? "★" : "";
        const tagText = (b.tags || []).slice(0, 3).join(" · ");
        return `
          <button class="date-row${active}" type="button" data-date="${esc(b.date)}">
            <div class="date-row-top">
              <span>${esc(b.date_label || b.date)}</span>
              <span>${star}</span>
            </div>
            ${tagText ? `<div class="date-row-tags">${esc(tagText)}</div>` : ""}
          </button>
        `;
      })
      .join("");
  }

  function scaleHtmlFrame() {
    const shell = els.stageWrap.querySelector(".html-frame-shell");
    const frame = els.stageWrap.querySelector(".html-frame");
    if (!shell || !frame) return;

    const isMobile = window.innerWidth <= 860;
    const nativeW = Number(frame.dataset.nativeW || 720);
    const nativeH = Number(frame.dataset.nativeH || 1280);
    const availW = Math.max(280, els.stageWrap.clientWidth - 2);

    if (isMobile) {
      const scale = availW / nativeW;
      shell.style.width = `${Math.floor(nativeW * scale)}px`;
      shell.style.height = `${Math.ceil(nativeH * scale)}px`;
      frame.style.width = `${nativeW}px`;
      frame.style.height = `${nativeH}px`;
      frame.style.transform = `scale(${scale})`;
      return;
    }

    const availH = Math.max(460, els.stageWrap.clientHeight - 2);
    const scale = Math.min(availW / nativeW, availH / nativeH, 1.18);
    shell.style.width = `${Math.floor(nativeW * scale)}px`;
    shell.style.height = `${Math.floor(nativeH * scale)}px`;
    frame.style.width = `${nativeW}px`;
    frame.style.height = `${nativeH}px`;
    frame.style.transform = `scale(${scale})`;
  }

  function extractStoryGroups(text) {
    const lower = (text || "").toLowerCase();
    const matched = new Set();
    STORY_KEYWORDS.forEach((group, idx) => {
      if (group.some((kw) => lower.includes(kw))) matched.add(idx);
    });
    return matched;
  }

  function findRelatedStoryline(item, cardNo) {
    const idx = cardNo - 1;
    const curTitle = (item.titles && item.titles[idx]) || "";
    const curArt = (item.articles || []).find((a) => Number(a.card_no) === cardNo) || {};
    const curGroups = extractStoryGroups(`${curTitle} ${curArt.source || ""} ${curArt.evidence || ""}`);
    const curConcepts = new Set(
      (item.concept_links || []).filter((lk) => Number(lk.card_no) === cardNo).map((lk) => lk.concept_id)
    );
    const curTheme = (item.themes && item.themes[idx]) || "";

    const candidates = [];
    for (const other of state.briefings) {
      if (other.date === item.date) continue;
      (other.titles || []).forEach((otitle, oidx) => {
        const oCardNo = oidx + 1;
        const oArt = (other.articles || []).find((a) => Number(a.card_no) === oCardNo) || {};
        const oGroups = extractStoryGroups(`${otitle} ${oArt.source || ""} ${oArt.evidence || ""}`);
        const oConcepts = new Set(
          (other.concept_links || []).filter((lk) => Number(lk.card_no) === oCardNo).map((lk) => lk.concept_id)
        );
        const oTheme = (other.themes && other.themes[oidx]) || "";

        let score = 0;
        let reason = "";
        for (const g of curGroups) {
          if (oGroups.has(g)) {
            score += g <= 2 ? 3 : 2;
            if (!reason) reason = g <= 2 ? "동일 기업" : "동일 이슈";
          }
        }
        for (const cid of curConcepts) {
          if (oConcepts.has(cid)) {
            score += 2;
            if (!reason) reason = "연계 기술";
          }
        }
        if (curTheme && oTheme && curTheme === oTheme) {
          score += 1;
          if (!reason) reason = curTheme;
        }
        if (score >= 3) {
          candidates.push({
            date: other.date,
            cardNo: oCardNo,
            title: otitle.replace(/^\d+\.\s*/, ""),
            reason: reason || "연관 흐름",
            score,
          });
        }
      });
    }

    candidates.sort((a, b) => b.score - a.score || b.date.localeCompare(a.date));
    const picked = [];
    const usedDates = new Set();
    for (const c of candidates) {
      if (usedDates.has(c.date)) continue;
      usedDates.add(c.date);
      picked.push(c);
      if (picked.length >= 3) break;
    }
    return picked;
  }

  /* Ultra-Slim 3-Block Article Modal: 1) 원문 기사 버튼 2) 연결 흐름 3) 연계 기본기 */
  function openArticleModal(item, cardNo) {
    const idx = cardNo - 1;
    const title = (item.titles && item.titles[idx]) || `브리핑 ${cardNo}번`;
    const art = (item.articles || []).find((a) => Number(a.card_no) === cardNo) || {};

    els.artBadge.textContent = `${item.date_label || item.date} · 브리핑 ${cardNo}번`;
    els.artTitle.textContent = title;

    if (art.url) {
      els.artPrimaryUrl.href = art.url;
      els.artPrimaryUrl.hidden = false;
    } else {
      els.artPrimaryUrl.hidden = true;
    }

    const stories = findRelatedStoryline(item, cardNo);
    if (stories.length) {
      els.artStoryWrap.hidden = false;
      els.artStoryList.innerHTML = stories
        .map(
          (st) => `
          <button class="story-btn" type="button" data-jump-date="${esc(st.date)}" data-jump-card="${st.cardNo}">
            <span class="story-date">${esc(st.date.slice(5).replace("-", "."))}</span>
            <span class="story-title">${esc(st.title)}</span>
            <span class="story-tag">${esc(st.reason)} ↗</span>
          </button>`
        )
        .join("");
    } else {
      els.artStoryWrap.hidden = true;
    }

    const linked = (item.concept_links || [])
      .filter((lk) => Number(lk.card_no) === cardNo)
      .map((lk) => getConcept(lk.concept_id))
      .filter(Boolean);

    if (linked.length) {
      els.artRelatedWrap.hidden = false;
      els.artRelatedBtns.innerHTML = linked
        .map((c) => `<button class="rel-chip" type="button" data-open-concept="${esc(c.id)}">${esc(conceptShort(c))} 깊이 공부 →</button>`)
        .join("");
    } else {
      els.artRelatedWrap.hidden = true;
    }
    els.articleModal.hidden = false;
  }

  function highlightCardInIframe(cardNo) {
    const frame = els.stageWrap.querySelector(".html-frame");
    const doc = frame?.contentDocument;
    if (!doc) return;
    const card = doc.querySelector(`.card-${cardNo}`) || doc.querySelectorAll(".card")[cardNo - 1];
    if (!card) return;
    card.style.transition = "box-shadow 0.25s ease";
    card.style.boxShadow = "0 0 0 3px #1D4ED8";
    setTimeout(() => {
      card.style.boxShadow = "";
    }, 1500);
  }

  function enhanceBriefingIframe(frame, item) {
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      const isMobile = window.innerWidth <= 860;
      const style = doc.createElement("style");
      const pcCompactCss = !isMobile
        ? `
          html, body { width: 880px !important; height: auto !important; overflow: hidden !important; }
          .page { width: 880px !important; height: auto !important; padding: 15px 22px 13px 22px !important; }
          .header { width: 836px !important; padding-bottom: 8px !important; margin-bottom: 10px !important; }
          .title { font-size: 23px !important; }
          .subtitle { margin-top: 2px !important; font-size: 13px !important; }
          .card { width: 836px !important; padding: 11px 16px !important; margin-bottom: 9px !important; }
          .card-4 { margin-bottom: 0 !important; }
          .card-title { font-size: 16.4px !important; margin-bottom: 7px !important; }
          .graphic-box { width: 798px !important; padding: 7px 10px !important; margin-bottom: 7px !important; display: flex; justify-content: center; }
          .desc { font-size: 13.4px !important; line-height: 1.46 !important; }
          .desc br { display: none; }
          .footer { position: static !important; margin-top: 9px !important; padding-top: 7px !important; }
        `
        : `
          html, body { width: 720px !important; height: auto !important; overflow: hidden !important; }
          .page { height: auto !important; padding-bottom: 18px !important; }
          .footer { position: static !important; margin-top: 14px !important; }
        `;
      style.textContent = `
        ${pcCompactCss}
        .card-title { cursor: pointer; transition: color 0.14s ease; }
        .card-title:hover { color: #1D4ED8 !important; text-decoration: underline; text-underline-offset: 3px; }
        .card-ref-hint {
          display: inline-block; margin-left: 7px; font-size: 11px; font-weight: 700;
          color: #1D4ED8; background: #EFF6FF; border: 1px solid #BFDBFE;
          padding: 1px 6px; border-radius: 4px; vertical-align: middle;
        }
      `;
      doc.head.appendChild(style);
      doc.querySelectorAll(".card").forEach((cardEl, idx) => {
        const titleEl = cardEl.querySelector(".card-title");
        if (!titleEl) return;
        const cardNo = idx + 1;
        if (!titleEl.querySelector(".card-ref-hint")) {
          const hint = doc.createElement("span");
          hint.className = "card-ref-hint";
          hint.textContent = "원문·흐름 ↗";
          titleEl.appendChild(hint);
        }
        titleEl.title = "클릭하여 원문 기사·연결 흐름·연계 기본기 보기";
        titleEl.addEventListener("click", () => openArticleModal(item, cardNo));
      });

      const nativeW = isMobile ? 720 : 880;
      const pageEl = doc.querySelector(".page") || doc.body;
      const nativeH = Math.ceil(pageEl.scrollHeight || 1100);
      frame.dataset.nativeW = String(nativeW);
      frame.dataset.nativeH = String(nativeH);
      scaleHtmlFrame();
      if (state.pendingHighlightCard) {
        const cno = state.pendingHighlightCard;
        state.pendingHighlightCard = null;
        highlightCardInIframe(cno);
      }
    } catch {
      // ignore if cross-origin
    }
  }

  function renderDailyCenter() {
    const item = getSelectedBriefing();
    if (!item) {
      els.stageWrap.innerHTML = `<div class="empty-msg">날짜를 선택해 주세요.</div>`;
      els.notesBox.hidden = true;
      return;
    }

    els.viewDate.textContent = item.date_label || item.date;
    if (els.mobDateLabel) els.mobDateLabel.textContent = item.date_label || item.date;
    els.viewOrigin.textContent = "각 카드 제목을 클릭하면 원문 기사·연결 흐름·연계 기본기를 바로 볼 수 있습니다";
    els.favBtn.textContent = state.favorites.has(item.date) ? "★" : "☆";
    els.datesDrawer?.classList.remove("mob-open");

    const canPng = Boolean(item.has_png && item.png);
    const canHtml = Boolean(item.has_html && item.html);

    if (canPng) {
      els.downloadBtn.href = `./${item.png}`;
      els.downloadBtn.setAttribute("download", item.png.split("/").pop());
      els.downloadBtn.hidden = false;
      els.zoomBtn.hidden = false;
    } else {
      els.downloadBtn.hidden = true;
      els.zoomBtn.hidden = true;
    }

    if (canHtml) {
      els.stageWrap.innerHTML = `
        <div class="html-frame-shell">
          <iframe id="briefingIframe" class="html-frame" src="./${esc(item.html)}?t=${encodeURIComponent(item.date)}" title="${esc(item.headline || item.date)}"></iframe>
        </div>
      `;
      const frame = document.getElementById("briefingIframe");
      if (frame) {
        frame.addEventListener("load", () => enhanceBriefingIframe(frame, item));
      }
      requestAnimationFrame(scaleHtmlFrame);
    } else if (canPng) {
      const url = `./${item.png}?t=${encodeURIComponent(item.date)}`;
      els.stageWrap.innerHTML = `<img id="activePng" class="briefing-png" src="${esc(url)}" alt="${esc(item.headline || item.date)}" />`;
      document.getElementById("activePng")?.addEventListener("click", () => openLightbox(url));
    }

    const notes = item.notes || [];
    if (notes.length || item.sources) {
      els.notesBox.hidden = false;
      els.notesList.innerHTML = notes.map((n) => `<li>${esc(n)}</li>`).join("");
      els.sourcesLine.textContent = item.sources ? `출처: ${item.sources}` : "";
    } else {
      els.notesBox.hidden = true;
    }

    renderSideMiniCards(item);
  }

  /* Clean Right Panel: Strictly 1->2->3->4 Ascending, Single [브리핑 N번] Badge, Contrast Strip, ZERO 뉴스연결/Stat-Bar */
  function renderSideMiniCards(item) {
    const learned = currentLearnedSet();
    const rawLinks =
      Array.isArray(item.concept_links) && item.concept_links.length
        ? item.concept_links
        : (item.concept_ids || []).map((cid, i) => ({ concept_id: cid, card_no: (i % 4) + 1 }));

    const entries = [];
    for (const lk of rawLinks) {
      const c = getConcept(lk.concept_id);
      if (c && !entries.some((e) => e.concept.id === c.id)) {
        entries.push({ concept: c, cardNo: Number(lk.card_no) || 9 });
      }
      if (entries.length >= 3) break;
    }
    if (entries.length < 3) {
      for (const c of sortConceptsRecentFirst(state.concepts)) {
        if (!entries.some((e) => e.concept.id === c.id)) {
          entries.push({ concept: c, cardNo: 99 });
        }
        if (entries.length >= 3) break;
      }
    }

    // Strict ascending briefing card number order (1 -> 2 -> 3 -> 4)
    entries.sort((a, b) => a.cardNo - b.cardNo);

    els.sideMiniCards.innerHTML = entries
      .map(({ concept: c, cardNo }) => {
        const done = learned.has(c.id);
        const cardBadge =
          cardNo >= 1 && cardNo <= 4
            ? `<button class="card-link-badge" type="button" data-highlight-card="${cardNo}" title="좌측 브리핑 ${cardNo}번 카드 강조">브리핑 ${cardNo}번</button>`
            : `<span class="card-link-badge" style="cursor:default;">추천 기본기</span>`;
        return `
          <article class="mini-term-card">
            <div class="mini-term-top">
              ${cardBadge}
              <span class="status-tag${done ? " done" : ""}">${done ? "✓ 학습 완료" : "미학습"}</span>
            </div>
            <h3>${esc(c.term)}</h3>
            <div class="contrast-strip">${esc(conceptHook(c))}</div>
            <p class="mini-analogy">${esc(c.analogy)}</p>
            <button class="deep-jump-btn" type="button" data-open-concept="${esc(c.id)}">
              AI 작동 지도에서 원리 보기 →
            </button>
          </article>
        `;
      })
      .join("");
  }

  /* ==================== 02. TREND RADAR (KPI + SIGNALS + PENTAGON + 4x5 HEATMAP + 4-COL BOARD) ==================== */
  function getBriefingsInPeriod() {
    if (state.radarPeriod === "all") return state.briefings;
    const days = Number(state.radarPeriod) || 7;
    if (!state.briefings.length) return [];
    const latest = new Date(`${state.briefings[0].date}T00:00:00Z`);
    const cutoff = new Date(latest.getTime() - (days - 1) * 86400000);
    return state.briefings.filter((b) => new Date(`${b.date}T00:00:00Z`) >= cutoff);
  }

  function renderRadarSvg(counts) {
    const cx = 180, cy = 144, maxR = 84, n = RADAR_AXES.length;
    const maxVal = Math.max(1, ...RADAR_AXES.map((k) => counts[k] || 0));
    const pt = (i, r) => {
      const a = (Math.PI * 2 * i) / n - Math.PI / 2;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };

    const rings = [0.25, 0.5, 0.75, 1]
      .map((ratio) => `<polygon points="${RADAR_AXES.map((_, i) => pt(i, maxR * ratio).map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#E5E7EB"/>`)
      .join("");
    const spokes = RADAR_AXES.map((_, i) => {
      const [x, y] = pt(i, maxR);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E5E7EB"/>`;
    }).join("");
    const poly = RADAR_AXES.map((k, i) => pt(i, Math.max(12, ((counts[k] || 0) / maxVal) * maxR)).map((v) => v.toFixed(1)).join(",")).join(" ");
    const marks = RADAR_AXES.map((k, i) => {
      const val = counts[k] || 0;
      const [dx, dy] = pt(i, Math.max(12, (val / maxVal) * maxR));
      const [lx, ly] = pt(i, maxR + 24);
      const anchor = Math.abs(lx - cx) < 16 ? "middle" : lx > cx ? "start" : "end";
      return `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4.2" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="2"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" fill="#111827" font-size="11" font-weight="700">${esc(RADAR_SHORT[k] || k)} (${val})</text>`;
    }).join("");

    return `<svg viewBox="0 0 360 288" style="width:100%;max-width:340px;height:auto;display:block;" xmlns="http://www.w3.org/2000/svg">${rings}${spokes}<polygon points="${poly}" fill="rgba(29,78,216,0.14)" stroke="#1D4ED8" stroke-width="2"/>${marks}</svg>`;
  }

  function classifyThemeFromText(text) {
    const low = (text || "").toLowerCase();
    const hits = [];
    if (/(보안|감시|스캐너|취약점|해킹|탈출|metr|샌드박스|주입|rattle|검증)/.test(low)) hits.push("에이전트 보안");
    if (/(flash|초저가|경량|moe|단가|1달러|5\.5%|토큰|효율)/.test(low)) hits.push("초저가·경량화");
    if (/(1위|2위|트래픽|점유율|평가|벤치마크|과적합|출시|voyager|opus|sonnet|gemini|chatgpt)/.test(low)) hits.push("프론티어·평가");
    if (/(에이전트|하네스|rsibench|샤오다|무인|멀티에이전트|자동화)/.test(low)) hits.push("자율 에이전트");
    if (/(로봇|휴머노이드|칩|수출|인프라|퇴사|이탈)/.test(low)) hits.push("피지컬·인프라");
    return hits.length ? hits : ["프론티어·평가"];
  }

  function renderRadar() {
    const subset = getBriefingsInPeriod();
    const counts = Object.fromEntries(RADAR_AXES.map((k) => [k, 0]));
    let totalThemes = 0;
    const conceptFreq = {};

    subset.forEach((b) => {
      (b.themes || []).forEach((t) => {
        if (t in counts) {
          counts[t] += 1;
          totalThemes += 1;
        }
      });
      (b.concept_ids || []).forEach((cid) => {
        conceptFreq[cid] = (conceptFreq[cid] || 0) + 1;
      });
    });

    // 4-Column Player aggregation + 4x5 Company×Theme Heatmap matrix
    const byCol = Object.fromEntries(PLAYER_COLS.map((c) => [c, []]));
    const heat = Object.fromEntries(PLAYER_COLS.map((c) => [c, Object.fromEntries(RADAR_AXES.map((t) => [t, 0]))]));
    let totalP = 0;

    subset.forEach((b) => {
      (b.players || []).forEach((p) => {
        const col = p.company in byCol ? p.company : "중국·오픈소스";
        byCol[col].push({ date: b.date, summary: p.summary });
        totalP += 1;
        classifyThemeFromText(p.summary).forEach((th) => {
          if (th in heat[col]) heat[col][th] += 1;
        });
      });
    });

    // 1) Top 4-Cell KPI Strip
    const sortedAxes = [...RADAR_AXES].sort((a, b) => (counts[b] || 0) - (counts[a] || 0));
    const topTheme = sortedAxes[0];
    const topThemePct = totalThemes ? Math.round(((counts[topTheme] || 0) / totalThemes) * 100) : 0;
    const topPlayer = [...PLAYER_COLS].sort((a, b) => byCol[b].length - byCol[a].length)[0];
    const topConceptEntry = Object.entries(conceptFreq).sort((a, b) => b[1] - a[1])[0];
    const topConceptObj = topConceptEntry ? getConcept(topConceptEntry[0]) : state.concepts[0];
    const totalArticles = subset.reduce((acc, b) => acc + (b.titles || []).length, 0);

    els.radarKpiStrip.innerHTML = `
      <div class="kpi-cell">
        <span class="kpi-lbl">최다 집중 테마</span>
        <span class="kpi-val">${esc(topTheme)}</span>
        <span class="kpi-sub">${counts[topTheme] || 0}건 · 전체 ${topThemePct}%</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-lbl">가장 활발한 플레이어</span>
        <span class="kpi-val">${esc(topPlayer)}</span>
        <span class="kpi-sub">${byCol[topPlayer].length}건 등장</span>
      </div>
      <button class="kpi-cell" type="button" ${topConceptObj ? `data-open-concept="${esc(topConceptObj.id)}"` : ""}>
        <span class="kpi-lbl">최다 연계 AI 기본기 (클릭 → 공부)</span>
        <span class="kpi-val">${esc(topConceptObj ? conceptShort(topConceptObj) : "-")}</span>
        <span class="kpi-sub">${topConceptEntry ? `${topConceptEntry[1]}회 등장 ↗` : "도감 열기 ↗"}</span>
      </button>
      <div class="kpi-cell">
        <span class="kpi-lbl">기간 분석 현황</span>
        <span class="kpi-val">${subset.length}일 · ${totalArticles}건</span>
        <span class="kpi-sub">기본기 도감 ${state.concepts.length}개 축적</span>
      </div>
    `;

    // 2) Rising Keyword Signal Chips (Live counted from player summaries + titles)
    const sigCounts = SIGNAL_RULES.map((rule) => {
      let cnt = 0;
      subset.forEach((b) => {
        const hay = [...(b.titles || []), ...(b.players || []).map((p) => p.summary)].join(" ").toLowerCase();
        if (rule.terms.some((t) => hay.includes(t))) cnt += 1;
      });
      return { ...rule, cnt };
    })
      .filter((r) => r.cnt > 0)
      .sort((a, b) => b.cnt - a.cnt);

    els.radarSignals.innerHTML =
      sigCounts
        .map(
          (s) =>
            `<button class="sig-chip${state.activeSignal === s.key ? " active" : ""}" type="button" data-signal="${esc(s.key)}">${esc(s.label)} <span class="sig-up">${s.cnt}일 ▲</span></button>`
        )
        .join("") +
      `<button class="sig-chip${state.activeSignal === "all" ? " active" : ""}" type="button" data-signal="all">전체 보기</button>`;

    // 3) 5-Axis Pentagon SVG Radar + Bars
    const dateSpan = subset.length ? `${subset[subset.length - 1].date.slice(5)} – ${subset[0].date.slice(5)}` : "-";
    els.radarTotalMeta.textContent = `${totalThemes}건 (${subset.length}일 · ${dateSpan})`;
    els.radarSvgWrap.innerHTML = renderRadarSvg(counts);

    const maxVal = Math.max(1, ...Object.values(counts));
    els.radarBars.innerHTML = sortedAxes
      .map((k, idx) => {
        const c = counts[k] || 0;
        const pct = totalThemes ? Math.round((c / totalThemes) * 100) : 0;
        const w = Math.round((c / maxVal) * 100);
        const color = idx === 0 ? "#1D4ED8" : "#111827";
        const op = idx === 0 ? "1" : "0.35";
        return `
          <div>
            <div class="rbar-head">
              <span>${esc(k)}</span>
              <span style="color:${idx === 0 ? "#1D4ED8" : "#6B7280"}">${c}건 · ${pct}%</span>
            </div>
            <div class="rbar-track">
              <div class="rbar-fill" style="width:${w}%;background:${color};opacity:${op}"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // 4) 4 Companies x 5 Themes Focus Heatmap
    const maxHeat = Math.max(1, ...PLAYER_COLS.flatMap((co) => RADAR_AXES.map((ax) => heat[co][ax])));
    els.radarHeatmap.innerHTML = `
      <table class="heat-table">
        <thead>
          <tr>
            <th>플레이어</th>
            ${RADAR_AXES.map((ax) => `<th>${esc(RADAR_SHORT[ax] || ax)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${PLAYER_COLS.map((co) => {
            const cells = RADAR_AXES.map((ax) => {
              const v = heat[co][ax];
              const lvl = v === 0 ? "h-0" : v >= maxHeat && v >= 2 ? "h-3" : v >= 2 ? "h-2" : "h-1";
              return `<td class="${lvl}">${v}</td>`;
            }).join("");
            return `<tr><td>${esc(co)}</td>${cells}</tr>`;
          }).join("")}
        </tbody>
      </table>
    `;

    // 5) Weekly selector & list
    els.weekSelect.innerHTML = state.weekly
      .map((w, i) => `<option value="${i}"${i === state.selectedWeekIdx ? " selected" : ""}>${esc(w.week)} (${esc(w.range)})</option>`)
      .join("");
    const wk = state.weekly[state.selectedWeekIdx];
    els.weeklyList.innerHTML = wk
      ? (wk.takeaways || [])
          .map(
            (t, idx) => `
          <div class="weekly-row">
            <span class="weekly-num">0${idx + 1}</span>
            <div>
              <div class="weekly-title">${esc(t.title.replace(/^\d+\.\s*/, ""))}</div>
              <p class="weekly-detail">${esc(t.detail)}</p>
            </div>
          </div>`
          )
          .join("")
      : `<div class="empty-msg">주간 요약 데이터가 없습니다.</div>`;

    // 6) 4-Column Player Comparison Board (100% Preserved + Signal Highlight!)
    els.playerShareLine.textContent = PLAYER_COLS.map((co) => {
      const pct = totalP ? Math.round((byCol[co].length / totalP) * 100) : 0;
      return `${co} ${pct}% (${byCol[co].length}건)`;
    }).join(" · ");

    const activeRule = SIGNAL_RULES.find((r) => r.key === state.activeSignal);
    els.fourColBoard.innerHTML = PLAYER_COLS.map((co) => {
      const rows = byCol[co];
      return `
        <div class="player-col">
          <div class="player-col-head">
            <strong>${esc(co)}</strong>
            <span>${rows.length}건</span>
          </div>
          <div class="player-col-body">
            ${
              rows.length
                ? rows
                    .map((r) => {
                      const isHl =
                        activeRule &&
                        activeRule.terms.some((t) => `${co} ${r.summary}`.toLowerCase().includes(t));
                      return `
                        <button class="player-entry${isHl ? " sig-hl" : ""}" type="button" data-jump-date="${esc(r.date)}">
                          <div class="pe-date">${esc(r.date.slice(5).replace("-", "."))} ↗</div>
                          <div class="pe-text">${esc(r.summary)}</div>
                        </button>`;
                    })
                    .join("")
                : `<div class="empty-msg">기간 내 기록 없음</div>`
            }
          </div>
        </div>
      `;
    }).join("");
  }

  /* ==================== 03. AI ARCHITECTURE ONE-PAGE MAP + VISUAL STUDY PANEL ==================== */
  function renderGlossary() {
    if (!state.concepts.length) {
      els.pipelineGrid.innerHTML = `<div class="empty-msg">도감 데이터를 불러오는 중…</div>`;
      return;
    }

    const learned = currentLearnedSet();
    const recentDates = new Set(state.briefings.slice(0, 7).map((b) => b.date));
    const ordered = sortConceptsRecentFirst(state.concepts);
    const active = getConcept(state.selectedConceptId) || ordered[0];
    state.selectedConceptId = active.id;

    // Bidirectional related concepts highlighted simultaneously across all 4 stages
    const relIds = new Set(active.related || []);
    (active.related_questions || []).forEach((rq) => relIds.add(rq.id));
    state.concepts.forEach((c) => {
      if ((c.related || []).includes(active.id)) relIds.add(c.id);
    });
    relIds.delete(active.id);

    const q = state.glossQuery.trim().toLowerCase();

    // 1) Render 4-Stage Always-Visible Pipeline Map (Scalable internal scroll, recent-first per stage)
    els.pipelineGrid.innerHTML = AI_STAGES.map((st, idx) => {
      const items = ordered.filter((c) => {
        if (conceptStage(c) !== st.id) return false;
        if (state.glossFilter === "recent" && !(c.seen_dates || []).some((d) => recentDates.has(d))) return false;
        if (q) {
          const hay = [c.term, c.question, c.hook, c.analogy, c.definition].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const isActStage = conceptStage(active) === st.id;
      const arrow = idx < AI_STAGES.length - 1 ? `<div class="pipe-arrow">→</div>` : "";
      return `
        <div class="stage-node${isActStage ? " active-stage" : ""}">
          <div class="stage-head">
            <div class="stage-icon">${st.icon}</div>
            <div>
              <div class="stage-step">${esc(st.step)}</div>
              <div class="stage-title">${esc(st.title)}</div>
              <div class="stage-q">${esc(st.q)}</div>
            </div>
          </div>
          <div class="stage-chips">
            ${
              items.length
                ? items
                    .map((c) => {
                      const isAct = c.id === active.id;
                      const isRel = !isAct && relIds.has(c.id);
                      const isDone = learned.has(c.id);
                      const dimStyle = state.glossFilter === "unlearned" && isDone && !isAct ? ' style="opacity:0.42;"' : "";
                      return `
                        <button class="map-chip${isAct ? " active" : ""}${isRel ? " is-related" : ""}" type="button" data-select-concept="${esc(c.id)}"${dimStyle}>
                          <span class="chip-main">
                            <span class="chip-name">${esc(conceptShort(c))}</span>
                            <span class="chip-hook">${esc(conceptHook(c))}</span>
                          </span>
                          <span class="chip-right">
                            ${isRel ? `<span class="rel-badge">연관</span>` : ""}
                            <span class="done-dot${isDone ? " yes" : ""}">${isDone ? "✓" : "○"}</span>
                          </span>
                        </button>
                      `;
                    })
                    .join("")
                : `<div class="muted-meta" style="padding:10px 4px;">일치하는 개념 없음</div>`
            }
          </div>
        </div>
        ${arrow}
      `;
    }).join("");

    // 2) Render Full-Width Visual Study Panel Directly Under the Map
    const stInfo = AI_STAGES.find((s) => s.id === conceptStage(active)) || AI_STAGES[0];
    const done = learned.has(active.id);
    const beforeList =
      active.before && active.before.length
        ? active.before
        : (active.compare || []).slice(0, 2).map((r) => `${r[0]}: ${r[1]}`);
    const afterList =
      active.after && active.after.length
        ? active.after
        : (active.compare || []).slice(0, 2).map((r) => `${r[0]}: ${r[2]}`);

    const trailItems =
      active.related_questions && active.related_questions.length
        ? active.related_questions
            .map((rq) => {
              const rc = getConcept(rq.id);
              return rc ? { id: rc.id, q: rq.q, name: conceptShort(rc) } : null;
            })
            .filter(Boolean)
        : (active.related || [])
            .map((rid) => {
              const rc = getConcept(rid);
              return rc ? { id: rc.id, q: rc.question || conceptHook(rc), name: conceptShort(rc) } : null;
            })
            .filter(Boolean);

    const historyItems =
      (active.news_history || []).length
        ? active.news_history
        : (active.seen_dates || []).map((d) => ({ date: d, text: `${d} 데일리 브리핑에서 등장` }));

    els.studyPanel.innerHTML = `
      <div class="sp-header">
        <div>
          <span class="sp-loc">${esc(stInfo.step)} · ${esc(stInfo.title)}</span>
          <h3 class="sp-question">${esc(active.question || active.subtitle || active.term)}</h3>
          <div class="sp-term">핵심 개념: ${esc(active.term)}</div>
        </div>
        <div class="sp-actions">
          <button id="shareConceptBtn" class="btn-subtle" type="button">개념 링크 복사</button>
          <button class="${done ? "btn-accent" : "btn-dark"}" type="button" data-toggle-learn="${esc(active.id)}">
            ${done ? "✓ 학습 완료됨" : "학습 완료 체크"}
          </button>
        </div>
      </div>

      <div class="sp-body">
        <div>
          <div class="sec-label">01 · 한눈에 보는 작동 원리 구조도</div>
          <div class="hero-diagram">${active.big_svg || active.svg || ""}</div>

          ${
            beforeList.length || afterList.length
              ? `
          <div class="sec-label">02 · 기존 방식 vs 핵심 변화 한눈에 비교</div>
          <div class="ba-grid">
            <div class="ba-card">
              <span class="ba-tag">기존 방식 (BEFORE)</span>
              <ul class="ba-list">${beforeList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
            <div class="ba-card after">
              <span class="ba-tag">핵심 변화 (AFTER)</span>
              <ul class="ba-list">${afterList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
          </div>`
              : ""
          }

          <div class="sec-label">실제 브리핑 등장 기록</div>
          <div class="history-list">
            ${
              historyItems.length
                ? historyItems
                    .map(
                      (h) => `
                  <button class="history-btn" type="button" data-jump-date="${esc(h.date)}">
                    <strong>${esc(h.date)}</strong>${esc(h.text)}
                  </button>`
                    )
                    .join("")
                : `<span class="muted-meta">기록 없음</span>`
            }
          </div>
        </div>

        <div>
          <div class="sec-label">03 · 10초 직관 비유 &amp; 핵심 원리</div>
          <div class="analogy-callout">${esc(active.analogy)}</div>
          <p class="def-text" style="margin-bottom:18px;">${esc(active.definition || active.analogy)}</p>

          ${
            (active.pitfalls || []).length
              ? `
          <div class="sec-label">04 · 실무·뉴스 해석 시 주의할 함정</div>
          <div class="history-list" style="margin-bottom:18px;">
            ${active.pitfalls
              .map(
                (p, i) => `
              <div class="pitfall-card">
                <strong>주의점 0${i + 1}</strong>
                ${esc(p)}
              </div>`
              )
              .join("")}
          </div>`
              : ""
          }

          ${
            active.self_check && active.self_check.q
              ? `
          <div class="sec-label">05 · 스스로 이해 확인 (1문항)</div>
          <div class="self-check-box" style="margin-bottom:18px;">
            <div class="self-check-q">Q. ${esc(active.self_check.q)}</div>
            <details>
              <summary>핵심 해설 펼쳐보기</summary>
              <p class="self-check-a">${esc(active.self_check.a)}</p>
            </details>
          </div>`
              : ""
          }

          ${
            trailItems.length
              ? `
          <div class="sec-label">이어서 보면 딱 좋은 다음 개념 (꼬리물기)</div>
          <div class="next-trail">
            ${trailItems
              .map(
                (t) => `
              <button class="trail-btn" type="button" data-select-concept="${esc(t.id)}">
                <span class="trail-q">${esc(t.q)}</span>
                <span class="trail-term">${esc(t.name)} →</span>
              </button>`
              )
              .join("")}
          </div>`
              : ""
          }
        </div>
      </div>
    `;
  }

  /* ==================== PROFILE MODAL ($0 METHOD 1) ==================== */
  function renderProfileModal() {
    els.profileChips.innerHTML = Object.keys(state.profiles)
      .map((name) => {
        const active = name === state.activeProfile ? " active" : "";
        const cnt = (state.profiles[name] || []).length;
        return `<button class="profile-chip${active}" type="button" data-switch-profile="${esc(name)}">${esc(name)} (${cnt})</button>`;
      })
      .join("");

    const payload = { u: state.activeProfile, d: state.profiles[state.activeProfile] || [] };
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    els.syncLinkInput.value = `${location.origin}${location.pathname}#sync=${encodeURIComponent(code)}`;
  }

  function openLightbox(src) {
    els.lightboxImg.src = src;
    els.lightbox.hidden = false;
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  async function loadAll() {
    const synced = applySyncFromHash();
    const bust = Date.now();
    const [bRes, cRes, wRes] = await Promise.all([
      fetch(`./data/briefings.json?t=${bust}`),
      fetch(`./data/concepts.json?t=${bust}`).catch(() => null),
      fetch(`./data/weekly_insights.json?t=${bust}`).catch(() => null),
    ]);

    if (bRes.ok) state.briefings = (await bRes.json()).briefings || [];
    if (cRes && cRes.ok) state.concepts = (await cRes.json()).concepts || [];
    if (wRes && wRes.ok) state.weekly = (await wRes.json()).weeks || [];

    const ordered = sortConceptsRecentFirst(state.concepts);
    if (ordered.length) state.selectedConceptId = ordered[0].id;
    if (state.briefings.length) state.selectedDate = state.briefings[0].date;

    const h = location.hash || "";
    if (synced || h === "#glossary") {
      switchTab("glossary", false);
    } else if (h.startsWith("#concept/")) {
      const cid = decodeURIComponent(h.slice(9));
      if (getConcept(cid)) state.selectedConceptId = cid;
      switchTab("glossary", false);
    } else if (h === "#radar") {
      switchTab("radar", false);
    } else {
      const rawDate = h.replace(/^#/, "");
      if (rawDate && state.briefings.some((b) => b.date === rawDate)) {
        state.selectedDate = rawDate;
      }
      switchTab("daily", false);
    }

    if (state.selectedDate) syncCalendarToDate(state.selectedDate);
    updateProgress();
    renderMiniCalendar();
    renderDateList();
    renderDailyCenter();
    renderRadar();
    renderGlossary();
    renderProfileModal();
  }

  function bindEvents() {
    els.mainTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".nav-tab");
      if (!btn) return;
      switchTab(btn.dataset.tab);
    });

    els.mobileBottomNav?.addEventListener("click", (e) => {
      const btn = e.target.closest(".mob-nav-btn");
      if (!btn) return;
      switchTab(btn.dataset.tab);
    });

    els.openGlossaryBtn.addEventListener("click", () => {
      switchTab("glossary");
      renderGlossary();
    });

    els.mobCalToggle?.addEventListener("click", () => {
      els.datesDrawer?.classList.toggle("mob-open");
    });

    els.mobPrevDate?.addEventListener("click", () => {
      const idx = state.briefings.findIndex((b) => b.date === state.selectedDate);
      if (idx >= 0 && idx < state.briefings.length - 1) {
        state.selectedDate = state.briefings[idx + 1].date;
        syncCalendarToDate(state.selectedDate);
        history.replaceState(null, "", `#${state.selectedDate}`);
        renderMiniCalendar();
        renderDateList();
        renderDailyCenter();
      }
    });

    els.mobNextDate?.addEventListener("click", () => {
      const idx = state.briefings.findIndex((b) => b.date === state.selectedDate);
      if (idx > 0) {
        state.selectedDate = state.briefings[idx - 1].date;
        syncCalendarToDate(state.selectedDate);
        history.replaceState(null, "", `#${state.selectedDate}`);
        renderMiniCalendar();
        renderDateList();
        renderDailyCenter();
      }
    });

    document.querySelectorAll("[data-mob-pane]").forEach((btn) => {
      if (!btn.classList.contains("mob-subtab")) return;
      btn.addEventListener("click", () => {
        const pane = btn.dataset.mobPane;
        els.dailyGrid?.setAttribute("data-mob-pane", pane);
        document.querySelectorAll(".mob-subtab").forEach((b) => b.classList.toggle("active", b === btn));
        if (pane === "brief") requestAnimationFrame(scaleHtmlFrame);
      });
    });

    els.calPrev.addEventListener("click", () => {
      state.calMonth -= 1;
      if (state.calMonth < 0) { state.calMonth = 11; state.calYear -= 1; }
      renderMiniCalendar();
      renderDateList();
    });

    els.calNext.addEventListener("click", () => {
      state.calMonth += 1;
      if (state.calMonth > 11) { state.calMonth = 0; state.calYear += 1; }
      renderMiniCalendar();
      renderDateList();
    });

    els.miniCal.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cal-date]");
      if (!btn) return;
      state.selectedDate = btn.dataset.calDate;
      history.replaceState(null, "", `#${state.selectedDate}`);
      renderMiniCalendar();
      renderDateList();
      renderDailyCenter();
    });

    els.dateList.addEventListener("click", (e) => {
      const btn = e.target.closest(".date-row");
      if (!btn) return;
      state.selectedDate = btn.dataset.date;
      syncCalendarToDate(state.selectedDate);
      history.replaceState(null, "", `#${state.selectedDate}`);
      renderMiniCalendar();
      renderDateList();
      renderDailyCenter();
    });

    els.dateSearch.addEventListener("input", (e) => {
      state.dateQuery = e.target.value;
      renderDateList();
    });

    els.onlyFav.addEventListener("change", (e) => {
      state.onlyFav = e.target.checked;
      renderDateList();
    });

    els.favBtn.addEventListener("click", () => {
      if (!state.selectedDate) return;
      if (state.favorites.has(state.selectedDate)) state.favorites.delete(state.selectedDate);
      else state.favorites.add(state.selectedDate);
      saveStorage();
      renderDateList();
      renderDailyCenter();
    });

    els.zoomBtn.addEventListener("click", () => {
      const item = getSelectedBriefing();
      if (item?.png) openLightbox(`./${item.png}`);
    });

    els.copyNotesBtn.addEventListener("click", async () => {
      const item = getSelectedBriefing();
      if (!item) return;
      const text = [item.headline, ...(item.notes || []).map((n) => `• ${n}`), item.sources ? `출처: ${item.sources}` : ""]
        .filter(Boolean)
        .join("\n");
      try {
        await navigator.clipboard.writeText(text);
        els.copyNotesBtn.textContent = "복사됨 ✓";
        setTimeout(() => (els.copyNotesBtn.textContent = "검증 내용 복사"), 1400);
      } catch { /* ignore */ }
    });

    els.periodBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".period-btn");
      if (!btn) return;
      state.radarPeriod = btn.dataset.period;
      els.periodBar.querySelectorAll(".period-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderRadar();
    });

    els.weekSelect.addEventListener("change", (e) => {
      state.selectedWeekIdx = Number(e.target.value) || 0;
      renderRadar();
    });

    els.glossSearch.addEventListener("input", (e) => {
      state.glossQuery = e.target.value;
      renderGlossary();
    });

    document.querySelectorAll(".gf-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.glossFilter = btn.dataset.gfilter;
        document.querySelectorAll(".gf-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderGlossary();
      });
    });

    els.profileBtn.addEventListener("click", () => {
      renderProfileModal();
      els.profileModal.hidden = false;
    });

    els.addProfileBtn.addEventListener("click", () => {
      const name = els.newProfileInput.value.trim().slice(0, 16);
      if (!name) return;
      if (!state.profiles[name]) state.profiles[name] = [];
      state.activeProfile = name;
      els.newProfileInput.value = "";
      saveStorage();
      updateProgress();
      renderDailyCenter();
      renderGlossary();
      renderProfileModal();
    });

    els.copySyncBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(els.syncLinkInput.value);
        els.copySyncBtn.textContent = "복사됨 ✓";
        setTimeout(() => (els.copySyncBtn.textContent = "링크 복사"), 1400);
      } catch { /* ignore */ }
    });

    els.promptBtn.addEventListener("click", async () => {
      els.promptModal.hidden = false;
      try {
        const res = await fetch(`./prompts/daily_briefing_prompt.txt?t=${Date.now()}`);
        els.promptText.textContent = res.ok ? await res.text() : "프롬프트를 찾을 수 없습니다.";
      } catch {
        els.promptText.textContent = "프롬프트를 불러오지 못했습니다.";
      }
    });

    document.body.addEventListener("click", async (e) => {
      const hlCard = e.target.closest("[data-highlight-card]");
      if (hlCard) {
        highlightCardInIframe(Number(hlCard.dataset.highlightCard));
        return;
      }

      const sigBtn = e.target.closest("[data-signal]");
      if (sigBtn) {
        state.activeSignal = sigBtn.dataset.signal;
        renderRadar();
        return;
      }

      const openC = e.target.closest("[data-open-concept]");
      if (openC) {
        closeModal("articleModal");
        state.selectedConceptId = openC.dataset.openConcept;
        switchTab("glossary");
        renderGlossary();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const selC = e.target.closest("[data-select-concept]");
      if (selC) {
        state.selectedConceptId = selC.dataset.selectConcept;
        history.replaceState(null, "", `#concept/${state.selectedConceptId}`);
        renderGlossary();
        return;
      }

      const tglLearn = e.target.closest("[data-toggle-learn]");
      if (tglLearn) {
        toggleLearned(tglLearn.dataset.toggleLearn);
        return;
      }

      const shareC = e.target.closest("#shareConceptBtn");
      if (shareC) {
        const url = `${location.origin}${location.pathname}#concept/${state.selectedConceptId || ""}`;
        try {
          await navigator.clipboard.writeText(url);
          shareC.textContent = "링크 복사됨 ✓";
          setTimeout(() => (shareC.textContent = "개념 링크 복사"), 1400);
        } catch { /* ignore */ }
        return;
      }

      const jumpD = e.target.closest("[data-jump-date]");
      if (jumpD) {
        const d = jumpD.dataset.jumpDate;
        const cardNo = Number(jumpD.dataset.jumpCard || 0);
        if (state.briefings.some((b) => b.date === d)) {
          closeModal("articleModal");
          state.selectedDate = d;
          state.pendingHighlightCard = cardNo || null;
          syncCalendarToDate(d);
          switchTab("daily");
          renderMiniCalendar();
          renderDateList();
          renderDailyCenter();
        }
        return;
      }

      const swProf = e.target.closest("[data-switch-profile]");
      if (swProf) {
        state.activeProfile = swProf.dataset.switchProfile;
        saveStorage();
        updateProgress();
        renderDailyCenter();
        renderGlossary();
        renderProfileModal();
        return;
      }

      const closer = e.target.closest("[data-close]");
      if (closer) closeModal(closer.getAttribute("data-close"));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal("lightbox");
        closeModal("promptModal");
        closeModal("profileModal");
        closeModal("articleModal");
      }
    });

    window.addEventListener("resize", () => {
      if (state.activeTab === "daily") scaleHtmlFrame();
    });
  }

  bindEvents();
  loadAll();
})();
