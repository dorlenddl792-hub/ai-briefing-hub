(() => {
  const FAV_KEY = "ai-briefing-favorites-v2";
  const LEARNED_KEY = "ai-briefing-learned-concepts-v1";
  const THEME_KEY = "ai-briefing-theme-v2";

  const RADAR_AXES = [
    { key: "에이전트 보안", color: "#dc2626" },
    { key: "초저가·경량화", color: "#0d9488" },
    { key: "프론티어·평가", color: "#2563eb" },
    { key: "자율 에이전트", color: "#4f46e5" },
    { key: "피지컬·인프라", color: "#d97706" },
  ];

  const COMPANY_COLORS = {
    Anthropic: "#d97706",
    Google: "#2563eb",
    OpenAI: "#0d9488",
    "중국·오픈소스": "#dc2626",
  };

  const state = {
    activeTab: "daily",
    briefings: [],
    concepts: [],
    levels: [],
    weekly: [],
    selectedDate: null,
    viewMode: "png",
    dateQuery: "",
    onlyFav: false,
    conceptLevel: "all",
    conceptQuery: "",
    companyFilter: "all",
    favorites: new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")),
    learned: new Set(JSON.parse(localStorage.getItem(LEARNED_KEY) || "[]")),
  };

  const els = {
    mainTabs: document.getElementById("mainTabs"),
    conceptCountBadge: document.getElementById("conceptCountBadge"),
    progressBadge: document.getElementById("progressBadge"),
    briefingCountMeta: document.getElementById("briefingCountMeta"),
    dateSearch: document.getElementById("dateSearch"),
    onlyFav: document.getElementById("onlyFav"),
    dateList: document.getElementById("dateList"),
    viewDate: document.getElementById("viewDate"),
    viewOrigin: document.getElementById("viewOrigin"),
    modePng: document.getElementById("modePng"),
    modeHtml: document.getElementById("modeHtml"),
    favBtn: document.getElementById("favBtn"),
    zoomBtn: document.getElementById("zoomBtn"),
    shareBtn: document.getElementById("shareBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    stageWrap: document.getElementById("stageWrap"),
    notesBox: document.getElementById("notesBox"),
    notesList: document.getElementById("notesList"),
    sourcesLine: document.getElementById("sourcesLine"),
    copyNotesBtn: document.getElementById("copyNotesBtn"),
    linkedConcepts: document.getElementById("linkedConcepts"),
    openAllConceptsBtn: document.getElementById("openAllConceptsBtn"),
    curriculumPct: document.getElementById("curriculumPct"),
    curriculumBar: document.getElementById("curriculumBar"),
    conceptSearch: document.getElementById("conceptSearch"),
    levelFilters: document.getElementById("levelFilters"),
    conceptGrid: document.getElementById("conceptGrid"),
    radarTotalBadge: document.getElementById("radarTotalBadge"),
    radarSvgWrap: document.getElementById("radarSvgWrap"),
    themeBars: document.getElementById("themeBars"),
    heatmapWrap: document.getElementById("heatmapWrap"),
    weekBadge: document.getElementById("weekBadge"),
    weeklyWrap: document.getElementById("weeklyWrap"),
    companyFilters: document.getElementById("companyFilters"),
    companyShareBar: document.getElementById("companyShareBar"),
    timelineGrid: document.getElementById("timelineGrid"),
    lightbox: document.getElementById("lightbox"),
    lightboxImg: document.getElementById("lightboxImg"),
    promptBtn: document.getElementById("promptBtn"),
    promptModal: document.getElementById("promptModal"),
    promptText: document.getElementById("promptText"),
    themeToggle: document.getElementById("themeToggle"),
  };

  function esc(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function saveState() {
    localStorage.setItem(FAV_KEY, JSON.stringify([...state.favorites]));
    localStorage.setItem(LEARNED_KEY, JSON.stringify([...state.learned]));
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
    els.themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
      renderRadar();
    });
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".tab-view").forEach((v) => {
      v.hidden = v.id !== `tab-${tab}`;
    });
    els.mainTabs.querySelectorAll(".main-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    if (tab === "daily") requestAnimationFrame(scaleHtmlFrame);
  }

  function updateProgress() {
    const total = state.concepts.length;
    const done = state.concepts.filter((c) => state.learned.has(c.id)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    els.conceptCountBadge.textContent = total;
    els.progressBadge.textContent = `✓ ${done} / ${total} 학습`;
    els.curriculumPct.textContent = `${pct}% (${done}/${total})`;
    els.curriculumBar.style.width = `${pct}%`;
  }

  function getSelected() {
    return state.briefings.find((b) => b.date === state.selectedDate) || null;
  }

  function conceptById(id) {
    return state.concepts.find((c) => c.id === id) || null;
  }

  /* ==================== TAB 1: DAILY BRIEFING ==================== */
  function renderDateList() {
    const q = state.dateQuery.trim().toLowerCase();
    const list = state.briefings.filter((b) => {
      if (state.onlyFav && !state.favorites.has(b.date)) return false;
      if (!q) return true;
      const hay = [b.date, b.date_label, ...(b.tags || []), ...(b.titles || []), ...(b.notes || [])]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    els.briefingCountMeta.textContent = `${state.briefings.length}일치`;
    if (!list.length) {
      els.dateList.innerHTML = `<div class="empty-msg">검색 결과가 없습니다.</div>`;
      return;
    }

    els.dateList.innerHTML = list
      .map((b) => {
        const active = b.date === state.selectedDate ? " active" : "";
        const star = state.favorites.has(b.date) ? `<span class="date-star">★</span>` : "";
        const tags = (b.tags || []).slice(0, 3).map((t) => `<span class="mini-tag">#${esc(t)}</span>`).join("");
        return `
          <button class="date-btn${active}" type="button" data-date="${esc(b.date)}">
            <div class="date-btn-row">
              <span class="date-btn-label">${esc(b.date_label || b.date)}</span>
              ${star}
            </div>
            ${tags ? `<div class="tag-row">${tags}</div>` : ""}
          </button>
        `;
      })
      .join("");
  }

  function scaleHtmlFrame() {
    const shell = els.stageWrap.querySelector(".html-frame-shell");
    const frame = els.stageWrap.querySelector(".html-frame");
    if (!shell || !frame) return;
    frame.style.transform = `scale(${shell.clientWidth / 720})`;
  }

  function renderDailyCenter() {
    const item = getSelected();
    if (!item) {
      els.stageWrap.innerHTML = `<div class="empty-msg">날짜를 선택해 주세요.</div>`;
      els.notesBox.hidden = true;
      return;
    }

    els.viewDate.textContent = item.date_label || item.date;
    els.viewOrigin.textContent = item.origin || "AI Briefing Hub";
    els.favBtn.textContent = state.favorites.has(item.date) ? "★" : "☆";

    const canPng = Boolean(item.has_png && item.png);
    const canHtml = Boolean(item.has_html && item.html);
    if (state.viewMode === "png" && !canPng && canHtml) state.viewMode = "html";

    els.modePng.classList.toggle("active", state.viewMode === "png");
    els.modeHtml.classList.toggle("active", state.viewMode === "html");
    els.modePng.disabled = !canPng;
    els.modeHtml.disabled = !canHtml;

    if (canPng) {
      els.downloadBtn.href = `./${item.png}`;
      els.downloadBtn.setAttribute("download", item.png.split("/").pop());
      els.downloadBtn.hidden = false;
      els.zoomBtn.hidden = state.viewMode !== "png";
    } else {
      els.downloadBtn.hidden = true;
      els.zoomBtn.hidden = true;
    }

    if (state.viewMode === "png" && canPng) {
      const url = `./${item.png}?t=${encodeURIComponent(item.date)}`;
      els.stageWrap.innerHTML = `<img id="activePng" class="briefing-png" src="${esc(url)}" alt="${esc(item.headline || item.date)}" />`;
      document.getElementById("activePng")?.addEventListener("click", () => openLightbox(url));
    } else if (canHtml) {
      els.stageWrap.innerHTML = `
        <div class="html-frame-shell">
          <iframe class="html-frame" src="./${esc(item.html)}" title="${esc(item.headline || item.date)}"></iframe>
        </div>
      `;
      requestAnimationFrame(scaleHtmlFrame);
    }

    const notes = item.notes || [];
    if (notes.length || item.sources) {
      els.notesBox.hidden = false;
      els.notesList.innerHTML = notes.map((n) => `<li>${esc(n)}</li>`).join("");
      els.sourcesLine.textContent = item.sources ? `출처: ${item.sources}` : "";
    } else {
      els.notesBox.hidden = true;
    }

    renderLinkedConcepts(item);
  }

  function renderLinkedConcepts(item) {
    const ids = (item.concept_ids || []).slice(0, 3);
    let cards = ids.map(conceptById).filter(Boolean);
    if (cards.length < 3) {
      for (const c of state.concepts) {
        if (!cards.some((x) => x.id === c.id)) cards.push(c);
        if (cards.length >= 3) break;
      }
    }

    els.linkedConcepts.innerHTML = cards
      .map((c) => {
        const done = state.learned.has(c.id);
        return `
          <article class="side-concept-card">
            <div class="concept-card-top">
              <span class="level-pill">${esc(c.level)}</span>
              <button class="check-btn${done ? " done" : ""}" type="button" data-toggle-learned="${esc(c.id)}">
                ${done ? "✓ 이해 완료" : "+ 완료 체크"}
              </button>
            </div>
            <h3 class="concept-term">${esc(c.term)}</h3>
            <div class="concept-svg-box">${c.svg || ""}</div>
            <p class="concept-analogy">💡 ${esc(c.analogy)}</p>
            <p class="concept-news"><strong>뉴스 연결:</strong> ${esc(c.why_news)}</p>
          </article>
        `;
      })
      .join("");
  }

  /* ==================== TAB 2: AI FUNDAMENTALS GLOSSARY ==================== */
  function renderConceptFilters() {
    const levels = ["all", ...state.levels];
    els.levelFilters.innerHTML = levels
      .map((lv) => {
        const count = lv === "all" ? state.concepts.length : state.concepts.filter((c) => c.level === lv).length;
        const label = lv === "all" ? `전체 (${count})` : `${lv} (${count})`;
        const active = state.conceptLevel === lv ? " active" : "";
        return `<button class="filter-pill${active}" type="button" data-level="${esc(lv)}">${esc(label)}</button>`;
      })
      .join("");
  }

  function renderConceptGrid() {
    const q = state.conceptQuery.trim().toLowerCase();
    const list = state.concepts.filter((c) => {
      if (state.conceptLevel !== "all" && c.level !== state.conceptLevel) return false;
      if (!q) return true;
      return `${c.term} ${c.analogy} ${c.why_news} ${c.level}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      els.conceptGrid.innerHTML = `<div class="empty-msg">조건에 맞는 기본기 개념이 없습니다.</div>`;
      return;
    }

    els.conceptGrid.innerHTML = list
      .map((c) => {
        const done = state.learned.has(c.id);
        const dates = (c.seen_dates || [])
          .map((d) => `<button class="date-chip-link" type="button" data-jump-date="${esc(d)}">${esc(d.slice(5))}</button>`)
          .join("");
        return `
          <article class="glossary-card">
            <div class="concept-card-top">
              <span class="level-pill">${esc(c.level)}</span>
              <button class="check-btn${done ? " done" : ""}" type="button" data-toggle-learned="${esc(c.id)}">
                ${done ? "✓ 이해 완료" : "+ 완료 체크"}
              </button>
            </div>
            <h3 class="concept-term">${esc(c.term)}</h3>
            <div class="concept-svg-box">${c.svg || ""}</div>
            <p class="concept-analogy">💡 <strong>쉽게 이해하기:</strong> ${esc(c.analogy)}</p>
            <p class="concept-news">📰 <strong>실전 트렌드 사례:</strong> ${esc(c.why_news)}</p>
            <div class="glossary-footer">
              <div class="seen-links"><span>등장 브리핑:</span>${dates || "<span>-</span>"}</div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* ==================== TAB 3: VISUAL AI TREND RADAR ==================== */
  function buildRadarSvg(counts) {
    const cx = 140;
    const cy = 132;
    const maxR = 88;
    const maxVal = Math.max(1, ...RADAR_AXES.map((a) => counts[a.key] || 0));
    const n = RADAR_AXES.length;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const gridStroke = isDark ? "#334155" : "#cbd5e1";
    const labelColor = isDark ? "#e2e8f0" : "#1e293b";

    const pt = (idx, radius) => {
      const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    };

    const rings = [0.25, 0.5, 0.75, 1].map((ratio) => {
      const pts = RADAR_AXES.map((_, i) => pt(i, maxR * ratio).map((v) => v.toFixed(1)).join(",")).join(" ");
      return `<polygon points="${pts}" fill="none" stroke="${gridStroke}" stroke-width="1" stroke-dasharray="${ratio < 1 ? "3,3" : "none"}"/>`;
    });

    const spokes = RADAR_AXES.map((_, i) => {
      const [x, y] = pt(i, maxR);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${gridStroke}" stroke-width="1"/>`;
    });

    const polyPoints = RADAR_AXES.map((a, i) => {
      const val = counts[a.key] || 0;
      const r = Math.max(14, (val / maxVal) * maxR);
      return pt(i, r).map((v) => v.toFixed(1)).join(",");
    }).join(" ");

    const dotsAndLabels = RADAR_AXES.map((a, i) => {
      const val = counts[a.key] || 0;
      const r = Math.max(14, (val / maxVal) * maxR);
      const [dx, dy] = pt(i, r);
      const [lx, ly] = pt(i, maxR + 24);
      const anchor = Math.abs(lx - cx) < 12 ? "middle" : lx > cx ? "start" : "end";
      return `
        <circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5" fill="${a.color}" stroke="#ffffff" stroke-width="1.5"/>
        <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" fill="${labelColor}" font-size="10.5" font-weight="800">${esc(a.key)} (${val})</text>
      `;
    });

    return `
      <svg viewBox="0 0 280 264" width="280" height="264" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="radarFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#0d9488" stop-opacity="0.18"/>
          </radialGradient>
        </defs>
        ${rings.join("")}
        ${spokes.join("")}
        <polygon points="${polyPoints}" fill="url(#radarFill)" stroke="#2563eb" stroke-width="2.2"/>
        ${dotsAndLabels.join("")}
      </svg>
    `;
  }

  function renderRadar() {
    const counts = {};
    RADAR_AXES.forEach((a) => (counts[a.key] = 0));
    let totalItems = 0;

    state.briefings.forEach((b) => {
      (b.themes || []).forEach((t) => {
        if (t in counts) {
          counts[t] += 1;
          totalItems += 1;
        }
      });
    });

    els.radarTotalBadge.textContent = `${totalItems}건 분석 (${state.briefings.length}일)`;
    els.radarSvgWrap.innerHTML = buildRadarSvg(counts);

    const maxCount = Math.max(1, ...Object.values(counts));
    els.themeBars.innerHTML = RADAR_AXES.map((a) => {
      const cnt = counts[a.key] || 0;
      const pct = totalItems ? Math.round((cnt / totalItems) * 100) : 0;
      const barW = Math.round((cnt / maxCount) * 100);
      return `
        <div>
          <div class="theme-row-head">
            <span>${esc(a.key)}</span>
            <span style="color:${a.color}">${cnt}건 (${pct}%)</span>
          </div>
          <div class="theme-bar-track">
            <div class="theme-bar-fill" style="width:${barW}%;background:${a.color}"></div>
          </div>
        </div>
      `;
    }).join("");

    // Date x Theme Heatmap
    const recent = state.briefings.slice(0, 7);
    const headCols = RADAR_AXES.map((a) => `<th>${esc(a.key.split("·")[0])}</th>`).join("");
    const rows = recent
      .map((b) => {
        const dayCounts = {};
        (b.themes || []).forEach((t) => (dayCounts[t] = (dayCounts[t] || 0) + 1));
        const cells = RADAR_AXES.map((a) => {
          const n = dayCounts[a.key] || 0;
          const cls = n >= 2 ? "hm-2" : n === 1 ? "hm-1" : "hm-0";
          return `<td><span class="hm-cell ${cls}">${n}</span></td>`;
        }).join("");
        return `<tr><td>${esc(b.date.slice(5))}</td>${cells}</tr>`;
      })
      .join("");
    els.heatmapWrap.innerHTML = `<table class="heatmap-table"><thead><tr><th>날짜</th>${headCols}</tr></thead><tbody>${rows}</tbody></table>`;

    // Weekly Insights
    const w = state.weekly[0];
    if (w) {
      els.weekBadge.textContent = w.week;
      els.weeklyWrap.innerHTML = (w.takeaways || [])
        .map(
          (tk) => `
          <div class="weekly-item">
            <div class="weekly-item-title">${esc(tk.title)}</div>
            <p class="weekly-item-detail">${esc(tk.detail)}</p>
          </div>`
        )
        .join("");
    }

    // Company Share + Timeline
    const allPlayers = [];
    const coCounts = {};
    state.briefings.forEach((b) => {
      (b.players || []).forEach((p) => {
        allPlayers.push({ date: b.date, company: p.company, summary: p.summary });
        coCounts[p.company] = (coCounts[p.company] || 0) + 1;
      });
    });

    const totalP = allPlayers.length || 1;
    const companies = Object.keys(COMPANY_COLORS);
    els.companyFilters.innerHTML = ["all", ...companies]
      .map((co) => {
        const label = co === "all" ? `전체 (${allPlayers.length})` : `${co} (${coCounts[co] || 0})`;
        const active = state.companyFilter === co ? " active" : "";
        return `<button class="filter-pill${active}" type="button" data-company="${esc(co)}">${esc(label)}</button>`;
      })
      .join("");

    const segs = companies
      .filter((co) => coCounts[co] > 0)
      .map((co) => {
        const pct = Math.round((coCounts[co] / totalP) * 100);
        return `<div class="stacked-seg" style="width:${pct}%;background:${COMPANY_COLORS[co]}" title="${esc(co)} ${pct}%">${pct >= 14 ? `${esc(co)} ${pct}%` : ""}</div>`;
      })
      .join("");
    const legend = companies
      .map((co) => `<span><i class="legend-dot" style="background:${COMPANY_COLORS[co]}"></i>${esc(co)} ${coCounts[co] || 0}건</span>`)
      .join("");
    els.companyShareBar.innerHTML = `<div class="stacked-share">${segs}</div><div class="share-legend">${legend}</div>`;

    const shown = state.companyFilter === "all" ? allPlayers : allPlayers.filter((x) => x.company === state.companyFilter);
    els.timelineGrid.innerHTML = shown
      .map((x) => {
        const color = COMPANY_COLORS[x.company] || "#2563eb";
        return `
          <div class="tl-card" style="border-left-color:${color}" data-jump-date="${esc(x.date)}">
            <div class="tl-top">
              <span class="tl-co" style="color:${color}">${esc(x.company)}</span>
              <span class="tl-date">${esc(x.date)} ↗</span>
            </div>
            <p class="tl-text">${esc(x.summary)}</p>
          </div>
        `;
      })
      .join("");
  }

  function openLightbox(src) {
    els.lightboxImg.src = src;
    els.lightbox.hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  async function loadAll() {
    const bust = Date.now();
    const [bRes, cRes, wRes] = await Promise.all([
      fetch(`./data/briefings.json?t=${bust}`),
      fetch(`./data/concepts.json?t=${bust}`).catch(() => null),
      fetch(`./data/weekly_insights.json?t=${bust}`).catch(() => null),
    ]);

    if (bRes.ok) {
      const bData = await bRes.json();
      state.briefings = bData.briefings || [];
    }
    if (cRes && cRes.ok) {
      const cData = await cRes.json();
      state.concepts = cData.concepts || [];
      state.levels = cData.levels || [];
    }
    if (wRes && wRes.ok) {
      const wData = await wRes.json();
      state.weekly = wData.weeks || [];
    }

    const hashDate = location.hash.replace(/^#/, "");
    if (hashDate && state.briefings.some((b) => b.date === hashDate)) {
      state.selectedDate = hashDate;
    } else if (state.briefings.length) {
      state.selectedDate = state.briefings[0].date;
    }

    updateProgress();
    renderDateList();
    renderDailyCenter();
    renderConceptFilters();
    renderConceptGrid();
    renderRadar();
  }

  function bindEvents() {
    els.mainTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".main-tab");
      if (btn) switchTab(btn.dataset.tab);
    });

    els.openAllConceptsBtn.addEventListener("click", () => switchTab("concepts"));

    els.dateList.addEventListener("click", (e) => {
      const btn = e.target.closest(".date-btn");
      if (!btn) return;
      state.selectedDate = btn.dataset.date;
      history.replaceState(null, "", `#${state.selectedDate}`);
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

    els.modePng.addEventListener("click", () => {
      state.viewMode = "png";
      renderDailyCenter();
    });

    els.modeHtml.addEventListener("click", () => {
      state.viewMode = "html";
      renderDailyCenter();
    });

    els.favBtn.addEventListener("click", () => {
      if (!state.selectedDate) return;
      if (state.favorites.has(state.selectedDate)) state.favorites.delete(state.selectedDate);
      else state.favorites.add(state.selectedDate);
      saveState();
      renderDateList();
      renderDailyCenter();
    });

    els.zoomBtn.addEventListener("click", () => {
      const item = getSelected();
      if (item?.png) openLightbox(`./${item.png}`);
    });

    els.shareBtn.addEventListener("click", async () => {
      const url = `${location.origin}${location.pathname}#${state.selectedDate || ""}`;
      try {
        await navigator.clipboard.writeText(url);
        els.shareBtn.textContent = "복사됨 ✓";
        setTimeout(() => (els.shareBtn.textContent = "링크 복사"), 1400);
      } catch {
        // ignore
      }
    });

    els.copyNotesBtn.addEventListener("click", async () => {
      const item = getSelected();
      if (!item) return;
      const text = [item.headline, ...(item.notes || []).map((n) => `• ${n}`), item.sources ? `출처: ${item.sources}` : ""]
        .filter(Boolean)
        .join("\n");
      try {
        await navigator.clipboard.writeText(text);
        els.copyNotesBtn.textContent = "복사됨 ✓";
        setTimeout(() => (els.copyNotesBtn.textContent = "복사"), 1400);
      } catch {
        // ignore
      }
    });

    els.levelFilters.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (!btn) return;
      state.conceptLevel = btn.dataset.level;
      renderConceptFilters();
      renderConceptGrid();
    });

    els.conceptSearch.addEventListener("input", (e) => {
      state.conceptQuery = e.target.value;
      renderConceptGrid();
    });

    els.companyFilters.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (!btn) return;
      state.companyFilter = btn.dataset.company;
      renderRadar();
    });

    document.body.addEventListener("click", (e) => {
      const learnBtn = e.target.closest("[data-toggle-learned]");
      if (learnBtn) {
        const id = learnBtn.dataset.toggleLearned;
        if (state.learned.has(id)) state.learned.delete(id);
        else state.learned.add(id);
        saveState();
        updateProgress();
        renderDailyCenter();
        renderConceptGrid();
        return;
      }

      const jump = e.target.closest("[data-jump-date]");
      if (jump) {
        const d = jump.dataset.jumpDate;
        if (state.briefings.some((b) => b.date === d)) {
          state.selectedDate = d;
          history.replaceState(null, "", `#${d}`);
          switchTab("daily");
          renderDateList();
          renderDailyCenter();
        }
      }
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

    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => closeModal(el.getAttribute("data-close")));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal("lightbox");
        closeModal("promptModal");
      }
    });

    window.addEventListener("resize", scaleHtmlFrame);
  }

  initTheme();
  bindEvents();
  loadAll();
})();
