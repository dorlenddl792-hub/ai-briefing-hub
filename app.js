(() => {
  const FAV_KEY = "ai-briefing-favorites-v1";
  const THEME_KEY = "ai-briefing-theme-v2";

  const state = {
    briefings: [],
    selectedDate: null,
    viewMode: "png",
    query: "",
    onlyFav: false,
    favorites: new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")),
  };

  const els = {
    metaStats: document.getElementById("metaStats"),
    searchInput: document.getElementById("searchInput"),
    onlyFav: document.getElementById("onlyFav"),
    archiveList: document.getElementById("archiveList"),
    viewerToolbar: document.getElementById("viewerToolbar"),
    viewDate: document.getElementById("viewDate"),
    viewOrigin: document.getElementById("viewOrigin"),
    modePng: document.getElementById("modePng"),
    modeHtml: document.getElementById("modeHtml"),
    favBtn: document.getElementById("favBtn"),
    zoomBtn: document.getElementById("zoomBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    stageWrap: document.getElementById("stageWrap"),
    notesCard: document.getElementById("notesCard"),
    notesList: document.getElementById("notesList"),
    sourcesLine: document.getElementById("sourcesLine"),
    copyNotesBtn: document.getElementById("copyNotesBtn"),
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

  function saveFavs() {
    localStorage.setItem(FAV_KEY, JSON.stringify([...state.favorites]));
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
    els.themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
    });
  }

  function getSelected() {
    return state.briefings.find((b) => b.date === state.selectedDate) || null;
  }

  function filteredBriefings() {
    const q = state.query.trim().toLowerCase();
    return state.briefings.filter((b) => {
      if (state.onlyFav && !state.favorites.has(b.date)) return false;
      if (!q) return true;
      const hay = [b.date, b.date_label, b.headline, b.sources, ...(b.titles || []), ...(b.notes || [])]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  function renderList() {
    const list = filteredBriefings();
    if (!list.length) {
      els.archiveList.innerHTML = `<div class="empty-msg">조건에 맞는 브리핑이 없습니다.</div>`;
      return;
    }
    els.archiveList.innerHTML = list
      .map((b) => {
        const active = b.date === state.selectedDate ? " active" : "";
        const star = state.favorites.has(b.date) ? `<span class="archive-star">★</span>` : "";
        const titles = (b.titles || []).slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join("");
        return `
          <button class="archive-item${active}" type="button" data-date="${esc(b.date)}">
            <div class="archive-item-top">
              <span class="archive-date">${esc(b.date_label || b.date)}</span>
              ${star}
            </div>
            <ul class="archive-titles">${titles}</ul>
          </button>
        `;
      })
      .join("");
  }

  function scaleHtmlFrame() {
    const shell = els.stageWrap.querySelector(".html-frame-shell");
    const frame = els.stageWrap.querySelector(".html-frame");
    if (!shell || !frame) return;
    const scale = shell.clientWidth / 720;
    frame.style.transform = `scale(${scale})`;
  }

  function renderViewer() {
    const item = getSelected();
    if (!item) {
      els.viewerToolbar.hidden = true;
      els.notesCard.hidden = true;
      els.stageWrap.innerHTML = `<div class="empty-msg">왼쪽 목록에서 브리핑 날짜를 선택하세요.</div>`;
      return;
    }

    els.viewerToolbar.hidden = false;
    els.viewDate.textContent = item.headline || item.date_label || item.date;
    els.viewOrigin.textContent = `생성 출처: ${item.origin || "AI Briefing Hub"} · 기준일 ${item.date_label || item.date}`;

    const isFav = state.favorites.has(item.date);
    els.favBtn.textContent = isFav ? "★ 즐겨찾기됨" : "☆ 즐겨찾기";

    const canPng = Boolean(item.has_png && item.png);
    const canHtml = Boolean(item.has_html && item.html);
    if (state.viewMode === "png" && !canPng && canHtml) {
      state.viewMode = "html";
    }

    els.modePng.classList.toggle("active", state.viewMode === "png");
    els.modeHtml.classList.toggle("active", state.viewMode === "html");
    els.modePng.disabled = !canPng;
    els.modeHtml.disabled = !canHtml;

    if (canPng) {
      const pngUrl = `./${item.png}`;
      els.downloadBtn.href = pngUrl;
      els.downloadBtn.setAttribute("download", item.png.split("/").pop());
      els.downloadBtn.hidden = false;
      els.zoomBtn.hidden = state.viewMode !== "png";
    } else {
      els.downloadBtn.hidden = true;
      els.zoomBtn.hidden = true;
    }

    if (state.viewMode === "png" && canPng) {
      const pngUrl = `./${item.png}?t=${encodeURIComponent(item.date)}`;
      els.stageWrap.innerHTML = `
        <img id="activePng" class="briefing-png" src="${esc(pngUrl)}" alt="${esc(item.headline || item.date)}" />
      `;
      document.getElementById("activePng")?.addEventListener("click", () => openLightbox(pngUrl));
    } else if (canHtml) {
      els.stageWrap.innerHTML = `
        <div class="html-frame-shell">
          <iframe class="html-frame" src="./${esc(item.html)}" title="${esc(item.headline || item.date)}"></iframe>
        </div>
      `;
      requestAnimationFrame(scaleHtmlFrame);
    } else {
      els.stageWrap.innerHTML = `<div class="empty-msg">이 날짜의 PNG/HTML 파일을 찾을 수 없습니다.</div>`;
    }

    const notes = item.notes || [];
    if (notes.length || item.sources) {
      els.notesCard.hidden = false;
      els.notesList.innerHTML = notes.map((n) => `<li>${esc(n)}</li>`).join("");
      els.sourcesLine.textContent = item.sources ? `출처: ${item.sources}` : "";
    } else {
      els.notesCard.hidden = true;
    }
  }

  function openLightbox(src) {
    els.lightboxImg.src = src;
    els.lightbox.hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  async function loadAll() {
    try {
      const res = await fetch(`./data/briefings.json?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.briefings = data.briefings || [];
      els.metaStats.textContent = `총 ${state.briefings.length}회 저장 · 최근 갱신 ${data.updated_kst || "-"}`;

      const hashDate = location.hash.replace(/^#/, "");
      if (hashDate && state.briefings.some((b) => b.date === hashDate)) {
        state.selectedDate = hashDate;
      } else if (state.briefings.length) {
        state.selectedDate = state.briefings[0].date;
      }
      renderList();
      renderViewer();
    } catch (err) {
      els.archiveList.innerHTML = `<div class="empty-msg">인덱스를 불러오지 못했습니다 (${esc(err.message)}).</div>`;
      els.stageWrap.innerHTML = `<div class="empty-msg">GitHub Actions 실행 후 새로고침해 주세요.</div>`;
    }
  }

  function bindEvents() {
    els.archiveList.addEventListener("click", (e) => {
      const btn = e.target.closest(".archive-item");
      if (!btn) return;
      state.selectedDate = btn.dataset.date;
      history.replaceState(null, "", `#${state.selectedDate}`);
      renderList();
      renderViewer();
    });

    els.searchInput.addEventListener("input", (e) => {
      state.query = e.target.value;
      renderList();
    });

    els.onlyFav.addEventListener("change", (e) => {
      state.onlyFav = e.target.checked;
      renderList();
    });

    els.modePng.addEventListener("click", () => {
      state.viewMode = "png";
      renderViewer();
    });

    els.modeHtml.addEventListener("click", () => {
      state.viewMode = "html";
      renderViewer();
    });

    els.favBtn.addEventListener("click", () => {
      if (!state.selectedDate) return;
      if (state.favorites.has(state.selectedDate)) state.favorites.delete(state.selectedDate);
      else state.favorites.add(state.selectedDate);
      saveFavs();
      renderList();
      renderViewer();
    });

    els.zoomBtn.addEventListener("click", () => {
      const item = getSelected();
      if (item?.png) openLightbox(`./${item.png}`);
    });

    els.copyNotesBtn.addEventListener("click", async () => {
      const item = getSelected();
      if (!item) return;
      const text = [
        item.headline,
        ...(item.titles || []),
        "",
        ...(item.notes || []).map((n) => `• ${n}`),
        item.sources ? `출처: ${item.sources}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      try {
        await navigator.clipboard.writeText(text);
        els.copyNotesBtn.textContent = "복사 완료 ✓";
        setTimeout(() => (els.copyNotesBtn.textContent = "텍스트 복사"), 1600);
      } catch {
        // ignore clipboard denial
      }
    });

    els.promptBtn.addEventListener("click", async () => {
      els.promptModal.hidden = false;
      try {
        const res = await fetch(`./prompts/daily_briefing_prompt.txt?t=${Date.now()}`);
        els.promptText.textContent = res.ok ? await res.text() : "프롬프트 파일을 찾을 수 없습니다.";
      } catch {
        els.promptText.textContent = "프롬프트 파일을 불러오지 못했습니다.";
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
