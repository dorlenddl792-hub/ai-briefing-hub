(() => {
  const FAV_KEY = "ai-hub-favs-v3";
  const PROFILES_KEY = "ai-hub-profiles-v3";
  const ACTIVE_PROFILE_KEY = "ai-hub-active-profile-v3";

  const CANONICAL_LEVELS = [
    "Lv.1 모델 기초",
    "Lv.2 비용·경량화",
    "Lv.3 에이전트·도구",
    "Lv.4 평가·벤치마크",
    "Lv.5 보안·통제",
  ];

  const RADAR_AXES = [
    "에이전트 보안",
    "프론티어·평가",
    "초저가·경량화",
    "자율 에이전트",
    "피지컬·인프라",
  ];

  const PLAYER_COLS = ["Anthropic", "Google", "OpenAI", "중국·오픈소스"];

  const state = {
    activeTab: "daily",
    briefings: [],
    concepts: [],
    weekly: [],
    selectedDate: null,
    calYear: 2026,
    calMonth: 11, // 0-indexed (11 = Dec)
    dateQuery: "",
    onlyFav: false,
    radarPeriod: "7",
    selectedWeekIdx: 0,
    glossaryView: "browse", // "browse" (spread-out cards) | "detail" (2-col map + study sheet)
    selectedConceptId: null,
    glossLevelFilter: "all",
    glossFilter: "all",
    glossQuery: "",
    detailMapQuery: "",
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
    artEvidence: document.getElementById("artEvidence"),
    artSourceName: document.getElementById("artSourceName"),
    artUrlPreview: document.getElementById("artUrlPreview"),
    artPrimaryUrl: document.getElementById("artPrimaryUrl"),
    artSecondaryUrl: document.getElementById("artSecondaryUrl"),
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
    radarTotalMeta: document.getElementById("radarTotalMeta"),
    radarSvgWrap: document.getElementById("radarSvgWrap"),
    radarBars: document.getElementById("radarBars"),
    weekSelect: document.getElementById("weekSelect"),
    weeklyList: document.getElementById("weeklyList"),
    playerShareLine: document.getElementById("playerShareLine"),
    fourColBoard: document.getElementById("fourColBoard"),
    sideProgress: document.getElementById("sideProgress"),
    sideProgressBar: document.getElementById("sideProgressBar"),
    glossSearch: document.getElementById("glossSearch"),
    glossaryBrowse: document.getElementById("glossaryBrowse"),
    glossaryDetailWrap: document.getElementById("glossaryDetailWrap"),
    backToGalleryBtn: document.getElementById("backToGalleryBtn"),
    detailMapRail: document.getElementById("detailMapRail"),
    detailMapProgress: document.getElementById("detailMapProgress"),
    detailMapSearch: document.getElementById("detailMapSearch"),
    detailMapList: document.getElementById("detailMapList"),
    mobMapToggle: document.getElementById("mobMapToggle"),
    levelPills: document.getElementById("levelPills"),
    glossarySections: document.getElementById("glossarySections"),
    studySheet: document.getElementById("studySheet"),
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
        history.replaceState(null, "", state.glossaryView === "detail" && state.selectedConceptId ? `#concept/${state.selectedConceptId}` : "#glossary");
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
    els.sideProgress.textContent = `${done} / ${total}`;
    els.sideProgressBar.style.width = `${pct}%`;
    if (els.detailMapProgress) els.detailMapProgress.textContent = `${done} / ${total}`;
  }

  function sortedConcepts() {
    const rank = Object.fromEntries(CANONICAL_LEVELS.map((lv, i) => [lv, i]));
    return [...state.concepts].sort((a, b) => {
      const ra = a.level in rank ? rank[a.level] : 99;
      const rb = b.level in rank ? rank[b.level] : 99;
      if (ra !== rb) return ra - rb;
      return (a.term || "").localeCompare(b.term || "", "ko");
    });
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
    const dows = ["일", "월", "화", "수", "목", "금", "토"]
      .map((d) => `<div class="cal-dow">${d}</div>`)
      .join("");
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
        const hay = [b.date, b.date_label, ...(b.tags || []), ...(b.titles || []), ...(b.notes || [])]
          .join(" ")
          .toLowerCase();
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

    // PC Desktop: Fit BOTH width AND height cleanly into 1 screen (ZERO vertical scrollbar!)
    const availH = Math.max(460, els.stageWrap.clientHeight - 2);
    const scale = Math.min(availW / nativeW, availH / nativeH, 1.15);
    shell.style.width = `${Math.floor(nativeW * scale)}px`;
    shell.style.height = `${Math.floor(nativeH * scale)}px`;
    frame.style.width = `${nativeW}px`;
    frame.style.height = `${nativeH}px`;
    frame.style.transform = `scale(${scale})`;
  }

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
    // Keep at most 1 best card per other date, top 3 total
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

  function openArticleModal(item, cardNo) {
    const idx = cardNo - 1;
    const title = (item.titles && item.titles[idx]) || `브리핑 ${cardNo}번`;
    const art = (item.articles || []).find((a) => Number(a.card_no) === cardNo) || {};

    els.artBadge.textContent = `${item.date_label || item.date} · 브리핑 ${cardNo}번`;
    els.artTitle.textContent = title;
    els.artEvidence.textContent =
      art.evidence ||
      (item.notes || []).join(" ") ||
      "세부 근거 데이터가 등록되지 않았습니다.";
    els.artSourceName.textContent = art.source || item.sources || "공식 출처";

    if (art.url) {
      els.artUrlPreview.textContent = art.url;
      els.artPrimaryUrl.href = art.url;
      els.artPrimaryUrl.textContent = "원문 기사 바로 열기 ↗";
      els.artPrimaryUrl.hidden = false;
    } else {
      els.artUrlPreview.textContent = "개별 기사 직링크가 등록되지 않은 항목입니다.";
      els.artPrimaryUrl.hidden = true;
    }

    if (art.secondary_url) {
      els.artSecondaryUrl.href = art.secondary_url;
      els.artSecondaryUrl.textContent = `${art.secondary_source || "보조 출처"} ↗`;
      els.artSecondaryUrl.hidden = false;
    } else {
      els.artSecondaryUrl.hidden = true;
    }

    // Automatic cross-date storyline continuity ($0)
    const stories = findRelatedStoryline(item, cardNo);
    if (stories.length && els.artStoryWrap && els.artStoryList) {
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
    } else if (els.artStoryWrap) {
      els.artStoryWrap.hidden = true;
    }

    const linked = (item.concept_links || [])
      .filter((lk) => Number(lk.card_no) === cardNo)
      .map((lk) => getConcept(lk.concept_id))
      .filter(Boolean);

    if (linked.length) {
      els.artRelatedWrap.hidden = false;
      els.artRelatedBtns.innerHTML = linked
        .map((c) => `<button class="rel-chip" type="button" data-open-concept="${esc(c.id)}">${esc(c.term.split(" (")[0])} 깊이 공부 →</button>`)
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
      // Remove dead bottom whitespace & widen cleanly on PC so ALL 4 vertical cards fit 1 screen at crisp readable size!
      const pcCompactCss = !isMobile
        ? `
          html, body { width: 820px !important; height: auto !important; overflow: hidden !important; }
          .page { width: 820px !important; height: auto !important; padding: 16px 22px 14px 22px !important; }
          .header { width: 776px !important; padding-bottom: 9px !important; margin-bottom: 10px !important; }
          .title { font-size: 23px !important; }
          .subtitle { margin-top: 2px !important; font-size: 13px !important; }
          .card { width: 776px !important; padding: 11px 16px !important; margin-bottom: 9px !important; }
          .card-4 { margin-bottom: 0 !important; }
          .card-title { font-size: 16.2px !important; margin-bottom: 7px !important; }
          .graphic-box { width: 738px !important; padding: 7px 10px !important; margin-bottom: 7px !important; display: flex; justify-content: center; }
          .desc { font-size: 13.2px !important; line-height: 1.46 !important; }
          .desc br { display: none; }
          .footer { position: static !important; margin-top: 10px !important; padding-top: 7px !important; }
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
          hint.textContent = "근거·원문 ↗";
          titleEl.appendChild(hint);
        }
        titleEl.title = "클릭하여 세부 근거 및 원문 기사 보기";
        titleEl.addEventListener("click", () => openArticleModal(item, cardNo));
      });

      const nativeW = isMobile ? 720 : 820;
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
    els.viewOrigin.textContent = "각 카드 제목을 클릭하면 세부 근거·원문 기사를 볼 수 있습니다";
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

  function renderSideMiniCards(item) {
    const learned = currentLearnedSet();
    const ordered = sortedConcepts();

    // Build exact 3-slot list preserving briefing card_no link!
    const rawLinks =
      Array.isArray(item.concept_links) && item.concept_links.length
        ? item.concept_links
        : (item.concept_ids || []).map((cid, i) => ({ concept_id: cid, card_no: (i % 4) + 1 }));

    const entries = [];
    for (const lk of rawLinks) {
      const c = getConcept(lk.concept_id);
      if (c && !entries.some((e) => e.concept.id === c.id)) {
        entries.push({ concept: c, cardNo: Number(lk.card_no) || 1 });
      }
      if (entries.length >= 3) break;
    }
    if (entries.length < 3) {
      for (const c of ordered) {
        if (!entries.some((e) => e.concept.id === c.id)) {
          entries.push({ concept: c, cardNo: null });
        }
        if (entries.length >= 3) break;
      }
    }

    els.sideMiniCards.innerHTML = entries
      .map(({ concept: c, cardNo }) => {
        const done = learned.has(c.id);
        const cardBadge = cardNo
          ? `<button class="card-link-badge" type="button" data-highlight-card="${cardNo}" title="좌측 브리핑 ${cardNo}번 카드 위치 강조">브리핑 ${cardNo}번 연계</button>`
          : "";
        const newsMatch =
          (c.news_history || []).find((h) => h.date === item.date)?.text ||
          (c.news_history && c.news_history[0]?.text) ||
          c.subtitle ||
          "";
        return `
          <article class="mini-term-card">
            <div class="mini-term-top">
              <div class="mini-term-badges">
                ${cardBadge}
                <span class="lv-tag">${esc(c.level)}</span>
              </div>
              <span class="status-tag${done ? " done" : ""}">${done ? "✓ 학습 완료" : "미학습"}</span>
            </div>
            <h3>${esc(c.term)}</h3>
            <div class="mini-svg-box">${c.mini_svg || c.svg || ""}</div>
            <p class="mini-analogy">${esc(c.analogy)}</p>
            ${newsMatch ? `<p class="mini-news-context"><strong>뉴스 연결:</strong> ${esc(newsMatch)}</p>` : ""}
            <button class="deep-jump-btn" type="button" data-open-concept="${esc(c.id)}">
              도감에서 깊이 공부하기 (비교표·함정) →
            </button>
          </article>
        `;
      })
      .join("");
  }

  /* ==================== 02. TREND RADAR & 4-COL BOARD ==================== */
  function getBriefingsInPeriod() {
    if (state.radarPeriod === "all") return state.briefings;
    const days = Number(state.radarPeriod) || 7;
    if (!state.briefings.length) return [];
    const latest = new Date(`${state.briefings[0].date}T00:00:00Z`);
    const cutoff = new Date(latest.getTime() - (days - 1) * 86400000);
    return state.briefings.filter((b) => new Date(`${b.date}T00:00:00Z`) >= cutoff);
  }

  function renderRadarSvg(counts) {
    const cx = 190, cy = 148, maxR = 90, n = RADAR_AXES.length;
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
      const [lx, ly] = pt(i, maxR + 26);
      const anchor = Math.abs(lx - cx) < 16 ? "middle" : lx > cx ? "start" : "end";
      return `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4.5" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="2"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" fill="#111827" font-size="11.5" font-weight="700">${esc(k)} (${val})</text>`;
    }).join("");

    return `<svg viewBox="0 0 380 296" style="width:100%;max-width:380px;height:auto;display:block;" xmlns="http://www.w3.org/2000/svg">${rings}${spokes}<polygon points="${poly}" fill="rgba(29,78,216,0.14)" stroke="#1D4ED8" stroke-width="2"/>${marks}</svg>`;
  }

  function renderRadar() {
    const subset = getBriefingsInPeriod();
    const counts = Object.fromEntries(RADAR_AXES.map((k) => [k, 0]));
    let totalThemes = 0;

    subset.forEach((b) => {
      (b.themes || []).forEach((t) => {
        if (t in counts) {
          counts[t] += 1;
          totalThemes += 1;
        }
      });
    });

    const dateSpan = subset.length ? `${subset[subset.length - 1].date.slice(5)} – ${subset[0].date.slice(5)}` : "-";
    els.radarTotalMeta.textContent = `${totalThemes}건 분석 (${subset.length}일 · ${dateSpan})`;
    els.radarSvgWrap.innerHTML = renderRadarSvg(counts);

    const maxVal = Math.max(1, ...Object.values(counts));
    const sortedAxes = [...RADAR_AXES].sort((a, b) => (counts[b] || 0) - (counts[a] || 0));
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

    // Weekly selector & list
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

    // 4-Column Player Comparison Board (Swiss A)
    const byCol = Object.fromEntries(PLAYER_COLS.map((c) => [c, []]));
    let totalP = 0;
    subset.forEach((b) => {
      (b.players || []).forEach((p) => {
        const col = p.company in byCol ? p.company : "중국·오픈소스";
        byCol[col].push({ date: b.date, summary: p.summary });
        totalP += 1;
      });
    });

    els.playerShareLine.textContent = PLAYER_COLS.map((co) => {
      const pct = totalP ? Math.round((byCol[co].length / totalP) * 100) : 0;
      return `${co} ${pct}% (${byCol[co].length}건)`;
    }).join(" · ");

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
                    .map(
                      (r) => `
                  <button class="player-entry" type="button" data-jump-date="${esc(r.date)}">
                    <div class="pe-date">${esc(r.date.slice(5).replace("-", "."))} ↗</div>
                    <div class="pe-text">${esc(r.summary)}</div>
                  </button>`
                    )
                    .join("")
                : `<div class="empty-msg">기간 내 기록 없음</div>`
            }
          </div>
        </div>
      `;
    }).join("");
  }

  /* ==================== 03. AI FUNDAMENTALS GALLERY + DEEP-DIVE DETAIL ==================== */
  function renderGlossary() {
    const ordered = sortedConcepts();
    const learned = currentLearnedSet();
    const q = state.glossQuery.trim().toLowerCase();
    const recentDates = new Set(state.briefings.slice(0, 3).map((b) => b.date));

    const isDetail = state.glossaryView === "detail" && Boolean(getConcept(state.selectedConceptId));
    els.glossaryBrowse.hidden = isDetail;
    els.glossaryDetailWrap.hidden = !isDetail;

    // 1) Level Category Filter Pills (Always strictly Lv.1 -> Lv.5)
    const pillLevels = ["all", ...CANONICAL_LEVELS];
    els.levelPills.innerHTML = pillLevels
      .map((lv) => {
        const cnt = lv === "all" ? ordered.length : ordered.filter((c) => c.level === lv).length;
        const active = state.glossLevelFilter === lv ? " active" : "";
        const label = lv === "all" ? "전체 카테고리" : lv;
        return `<button class="lv-pill${active}" type="button" data-lv-filter="${esc(lv)}"><span>${esc(label)}</span><span class="lv-pill-cnt">${cnt}</span></button>`;
      })
      .join("");

    // 2) Filtered Concepts for Spread-Out Gallery
    const filtered = ordered.filter((c) => {
      if (state.glossLevelFilter !== "all" && c.level !== state.glossLevelFilter) return false;
      if (state.glossFilter === "unlearned" && learned.has(c.id)) return false;
      if (state.glossFilter === "recent" && !(c.seen_dates || []).some((d) => recentDates.has(d))) return false;
      if (!q) return true;
      return [c.term, c.subtitle, c.analogy, c.definition, c.level, ...(c.pitfalls || [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    const sectionHtml = [];
    for (const lv of CANONICAL_LEVELS) {
      const items = filtered.filter((c) => c.level === lv);
      if (!items.length) continue;
      const doneInLv = items.filter((c) => learned.has(c.id)).length;
      sectionHtml.push(`
        <section class="gloss-section">
          <div class="gloss-section-head">
            <h3>${esc(lv)}</h3>
            <span class="muted-meta">${doneInLv} / ${items.length} 완료</span>
          </div>
          <div class="gloss-cards-grid">
            ${items
              .map((c) => {
                const done = learned.has(c.id);
                const latestDate = (c.seen_dates && c.seen_dates[0]) || "";
                return `
                  <article class="gloss-card" data-select-concept="${esc(c.id)}">
                    <div class="gloss-card-top">
                      <span class="lv-tag">${esc(c.level)}</span>
                      <span class="status-tag${done ? " done" : ""}">${done ? "✓ 학습 완료" : "미학습"}</span>
                    </div>
                    <h4>${esc(c.term)}</h4>
                    <div class="mini-svg-box">${c.mini_svg || c.svg || ""}</div>
                    <p class="gloss-card-sub">${esc(c.analogy)}</p>
                    <div class="gloss-card-foot">
                      <span class="muted-meta">${latestDate ? `최근 등장 ${esc(latestDate.slice(5))}` : "기본기 도감"}</span>
                      <span style="color:var(--accent);font-weight:700;">깊이 보기 →</span>
                    </div>
                  </article>
                `;
              })
              .join("")}
          </div>
        </section>
      `);
    }

    els.glossarySections.innerHTML = sectionHtml.length
      ? sectionHtml.join("")
      : `<div class="empty-msg">해당 조건에 맞는 기본기 개념이 없습니다.</div>`;

    if (!isDetail) return;

    const c = getConcept(state.selectedConceptId) || ordered[0];
    if (!c) return;

    // 3) Render Sticky Left Category Map (Lv.1 -> Lv.5) with Simultaneous Related-Concept Highlights!
    if (els.detailMapList) {
      const mq = (state.detailMapQuery || "").trim().toLowerCase();
      const relatedIds = new Set(c.related || []);
      ordered.forEach((other) => {
        if ((other.related || []).includes(c.id)) relatedIds.add(other.id);
      });
      relatedIds.delete(c.id);

      const mapHtml = [];
      for (const lv of CANONICAL_LEVELS) {
        const items = ordered.filter((x) => {
          if (x.level !== lv) return false;
          if (!mq) return true;
          return [x.term, x.subtitle, x.analogy, x.level].join(" ").toLowerCase().includes(mq);
        });
        if (!items.length) continue;
        const doneInLv = items.filter((x) => learned.has(x.id)).length;
        mapHtml.push(`
          <div class="dmap-group">
            <div class="dmap-group-head">
              <strong>${esc(lv)}</strong>
              <span>${doneInLv}/${items.length}</span>
            </div>
            <div class="dmap-items">
              ${items
                .map((x) => {
                  const isAct = x.id === c.id;
                  const isRel = !isAct && relatedIds.has(x.id);
                  const xDone = learned.has(x.id);
                  const shortName = x.term.split(" (")[0];
                  return `
                    <button class="dmap-item${isAct ? " active" : ""}${isRel ? " is-related" : ""}" type="button" data-select-concept="${esc(x.id)}" title="${esc(x.term)}">
                      <span class="dmap-item-left">
                        <span class="dmap-title">${esc(shortName)}</span>
                        ${isRel ? `<span class="dmap-rel-pill">연관</span>` : ""}
                      </span>
                      <span class="dmap-check${xDone ? " done" : ""}">${xDone ? "✓" : "○"}</span>
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>
        `);
      }
      els.detailMapList.innerHTML = mapHtml.length
        ? mapHtml.join("")
        : `<div class="empty-msg">일치하는 개념이 없습니다.</div>`;
    }

    const done = learned.has(c.id);
    const idx = ordered.findIndex((x) => x.id === c.id);
    const prevC = idx > 0 ? ordered[idx - 1] : null;
    const nextC = idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null;

    const compareRows = (c.compare || [])
      .map(
        (row) => `
        <tr>
          <td>${esc(row[0])}</td>
          <td>${esc(row[1])}</td>
          <td>${esc(row[2])}</td>
        </tr>`
      )
      .join("");

    const pitfallsHtml = (c.pitfalls || [])
      .map(
        (p, i) => `
        <div class="pitfall-card">
          <strong>주의점 0${i + 1}</strong>
          ${esc(p)}
        </div>`
      )
      .join("");

    const relatedHtml = (c.related || [])
      .map(getConcept)
      .filter(Boolean)
      .map((rc) => `<button class="rel-chip" type="button" data-select-concept="${esc(rc.id)}">${esc(rc.term.split(" (")[0])} →</button>`)
      .join("");

    const historyItems =
      (c.news_history || []).length
        ? c.news_history
        : (c.seen_dates || []).map((d) => ({ date: d, text: `${d} 데일리 브리핑에서 등장` }));

    const historyHtml = historyItems
      .map(
        (h) => `
        <button class="history-btn" type="button" data-jump-date="${esc(h.date)}">
          <strong>${esc(h.date)}</strong>${esc(h.text)}
        </button>`
      )
      .join("");

    els.studySheet.innerHTML = `
      <div class="sheet-header">
        <div>
          <span class="kicker">${esc(c.level)}</span>
          <h2>${esc(c.term)}</h2>
          <p class="sheet-sub">${esc(c.subtitle || c.analogy)}</p>
        </div>
        <div class="sheet-actions">
          <button id="shareConceptBtn" class="btn-subtle" type="button">개념 링크 복사</button>
          <button class="${done ? "btn-accent" : "btn-dark"}" type="button" data-toggle-learn="${esc(c.id)}">
            ${done ? "✓ 학습 완료됨" : "학습 완료 체크"}
          </button>
        </div>
      </div>

      <div class="sheet-section">
        <div class="sec-label">01 · 한눈에 보는 작동 원리</div>
        <div class="big-svg-frame">${c.big_svg || c.mini_svg || c.svg || ""}</div>
      </div>

      <div class="sheet-section">
        <div class="sec-label">02 · 직관 비유 &amp; 핵심 원리</div>
        <div class="analogy-callout">핵심 비유: ${esc(c.analogy)}</div>
        <p class="def-text">${esc(c.definition || c.analogy)}</p>
      </div>

      ${
        compareRows
          ? `
      <div class="sheet-section">
        <div class="sec-label">03 · 기존 방식 vs 새 방식 비교</div>
        <table class="compare-table">
          <thead>
            <tr>
              <th>구분</th>
              <th>기존 방식 (Before)</th>
              <th>새 방식 (After)</th>
            </tr>
          </thead>
          <tbody>${compareRows}</tbody>
        </table>
      </div>`
          : ""
      }

      ${
        pitfallsHtml
          ? `
      <div class="sheet-section">
        <div class="sec-label">04 · 실무·뉴스 해석 시 꼭 알아야 할 함정</div>
        <div class="pitfalls-grid">${pitfallsHtml}</div>
      </div>`
          : ""
      }

      ${
        c.self_check && c.self_check.q
          ? `
      <div class="sheet-section">
        <div class="sec-label">05 · 스스로 이해 확인 (1문항)</div>
        <div class="self-check-box">
          <div class="self-check-q">Q. ${esc(c.self_check.q)}</div>
          <details>
            <summary>핵심 해설 펼쳐보기</summary>
            <p class="self-check-a">${esc(c.self_check.a)}</p>
          </details>
        </div>
      </div>`
          : ""
      }

      <div class="sheet-bottom-split">
        <div>
          <div class="sec-label">연관 개념 꼬리물기</div>
          <div class="related-chips">${relatedHtml || '<span class="muted-meta">없음</span>'}</div>
        </div>
        <div>
          <div class="sec-label">실제 브리핑 등장 기록</div>
          <div class="history-list">${historyHtml || '<span class="muted-meta">기록 없음</span>'}</div>
        </div>
      </div>

      <div class="seq-nav">
        ${prevC ? `<button class="btn-subtle" type="button" data-select-concept="${esc(prevC.id)}">← 이전: ${esc(prevC.term.split(" (")[0])}</button>` : `<span></span>`}
        ${nextC ? `<button class="btn-dark" type="button" data-select-concept="${esc(nextC.id)}">다음 공부: ${esc(nextC.term.split(" (")[0])} →</button>` : `<span></span>`}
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
    document.getElementById(id).hidden = true;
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

    const ordered = sortedConcepts();
    if (ordered.length) state.selectedConceptId = ordered[0].id;
    if (state.briefings.length) state.selectedDate = state.briefings[0].date;

    // Route initial hash
    const h = location.hash || "";
    if (synced || h === "#glossary") {
      state.glossaryView = "browse";
      switchTab("glossary", false);
    } else if (h.startsWith("#concept/")) {
      const cid = decodeURIComponent(h.slice(9));
      if (getConcept(cid)) {
        state.selectedConceptId = cid;
        state.glossaryView = "detail";
      }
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
      if (btn.dataset.tab === "glossary") {
        state.glossaryView = "browse";
        renderGlossary();
      }
      switchTab(btn.dataset.tab);
    });

    els.mobileBottomNav?.addEventListener("click", (e) => {
      const btn = e.target.closest(".mob-nav-btn");
      if (!btn) return;
      if (btn.dataset.tab === "glossary") {
        state.glossaryView = "browse";
        renderGlossary();
      }
      switchTab(btn.dataset.tab);
    });

    els.openGlossaryBtn.addEventListener("click", () => {
      state.glossaryView = "browse";
      renderGlossary();
      switchTab("glossary");
    });

    els.backToGalleryBtn?.addEventListener("click", () => {
      state.glossaryView = "browse";
      history.replaceState(null, "", "#glossary");
      renderGlossary();
      window.scrollTo({ top: 0, behavior: "smooth" });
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
        setTimeout(() => (els.copyNotesBtn.textContent = "텍스트 복사"), 1400);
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

    els.detailMapSearch?.addEventListener("input", (e) => {
      state.detailMapQuery = e.target.value;
      renderGlossary();
    });

    els.mobMapToggle?.addEventListener("click", () => {
      const opened = els.detailMapRail?.classList.toggle("mob-open");
      if (els.mobMapToggle) els.mobMapToggle.textContent = opened ? "맵 접기 ▴" : "맵 펼치기 ▾";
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

      const openC = e.target.closest("[data-open-concept]");
      if (openC) {
        closeModal("articleModal");
        state.selectedConceptId = openC.dataset.openConcept;
        state.glossaryView = "detail";
        switchTab("glossary");
        renderGlossary();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const selC = e.target.closest("[data-select-concept]");
      if (selC) {
        state.selectedConceptId = selC.dataset.selectConcept;
        state.glossaryView = "detail";
        els.detailMapRail?.classList.remove("mob-open");
        if (els.mobMapToggle) els.mobMapToggle.textContent = "맵 펼치기 ▾";
        history.replaceState(null, "", `#concept/${state.selectedConceptId}`);
        renderGlossary();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const lvBtn = e.target.closest("[data-lv-filter]");
      if (lvBtn) {
        state.glossLevelFilter = lvBtn.dataset.lvFilter;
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

    window.addEventListener("resize", scaleHtmlFrame);
  }

  bindEvents();
  loadAll();
})();
