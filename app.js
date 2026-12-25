(() => {
  const state = {
    data: null,
    category: "all",
    query: "",
    activeTopic: "",
  };

  const els = {
    updatedAt: document.getElementById("updatedAt"),
    totalItems: document.getElementById("totalItems"),
    sourcesOk: document.getElementById("sourcesOk"),
    categoryTabs: document.getElementById("categoryTabs"),
    searchInput: document.getElementById("searchInput"),
    clearFilters: document.getElementById("clearFilters"),
    topicsSection: document.getElementById("topicsSection"),
    topicPills: document.getElementById("topicPills"),
    feedGrid: document.getElementById("feedGrid"),
    sourceList: document.getElementById("sourceList"),
    archiveSelect: document.getElementById("archiveSelect"),
    themeToggle: document.getElementById("themeToggle"),
  };

  const CATEGORY_LABELS = {
    official: "공식 블로그",
    media: "테크 미디어",
    community: "커뮤니티",
    papers: "최신 논문",
  };

  function initTheme() {
    const saved = localStorage.getItem("ai-briefing-theme");
    if (saved) document.documentElement.setAttribute("data-theme", saved);
    els.themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("ai-briefing-theme", next);
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function loadArchiveIndex() {
    try {
      const res = await fetch(`./data/archive_index.json?t=${Date.now()}`);
      if (!res.ok) return;
      const idx = await res.json();
      const dates = idx.dates || [];
      els.archiveSelect.innerHTML = `<option value="latest">최신 브리핑</option>`;
      dates.forEach((d) => {
        const opt = document.createElement("option");
        opt.value = d;
        opt.textContent = d;
        els.archiveSelect.appendChild(opt);
      });
    } catch {
      // ignore archive index error
    }
  }

  async function loadBriefing(target = "latest") {
    const path =
      target === "latest"
        ? `./data/briefing.json?t=${Date.now()}`
        : `./data/history/${encodeURIComponent(target)}.json`;
    els.feedGrid.innerHTML = `<div class="empty-state">브리핑 데이터를 불러오는 중입니다…</div>`;
    try {
      const res = await fetch(path);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      renderSummary();
      renderTopics();
      renderSources();
      renderFeed();
    } catch (err) {
      els.feedGrid.innerHTML = `<div class="empty-state">데이터를 불러오지 못했습니다 (${escapeHtml(err.message)}). GitHub Actions 실행 후 새로고침해 주세요.</div>`;
    }
  }

  function renderSummary() {
    const d = state.data;
    els.updatedAt.textContent = d.updated_kst || "-";
    els.totalItems.textContent = `${d.total_items ?? 0}건`;
    els.sourcesOk.textContent = `${d.sources_ok ?? 0} / ${d.sources_total ?? 0}`;

    const counts = d.category_counts || {};
    document.querySelectorAll("[data-count]").forEach((node) => {
      const key = node.getAttribute("data-count");
      node.textContent = counts[key] ?? 0;
    });
  }

  function renderTopics() {
    const topics = state.data?.trending_topics || [];
    if (!topics.length) {
      els.topicsSection.hidden = true;
      return;
    }
    els.topicsSection.hidden = false;
    els.topicPills.innerHTML = topics
      .map((t) => {
        const active = state.activeTopic === t.topic ? " active" : "";
        return `<button class="topic-pill${active}" type="button" data-topic="${escapeHtml(t.topic)}">#${escapeHtml(t.topic)} (${t.count})</button>`;
      })
      .join("");
  }

  function renderSources() {
    const sources = state.data?.sources || [];
    els.sourceList.innerHTML = sources
      .map((s) => {
        const cls = s.ok ? "status-ok" : "status-fail";
        const label = s.ok ? `OK (${s.count}건)` : "FAIL";
        return `
          <div class="source-item">
            <span>${escapeHtml(s.name)}</span>
            <span class="${cls}" title="${escapeHtml(s.error || "")}">${label}</span>
          </div>
        `;
      })
      .join("");
  }

  function renderFeed() {
    const items = state.data?.items || [];
    const q = state.query.trim().toLowerCase();
    const topic = state.activeTopic.toLowerCase();

    const filtered = items.filter((item) => {
      if (state.category !== "all" && item.category !== state.category) return false;
      const hay = `${item.title} ${item.summary} ${item.source_name}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (topic && !hay.includes(topic)) return false;
      return true;
    });

    els.clearFilters.hidden = !(state.category !== "all" || q || topic);

    if (!filtered.length) {
      els.feedGrid.innerHTML = `<div class="empty-state">조건에 맞는 브리핑 항목이 없습니다. 필터를 초기화해 보세요.</div>`;
      return;
    }

    els.feedGrid.innerHTML = filtered
      .map((item) => {
        const catClass = `cat-${item.category}`;
        const catLabel = CATEGORY_LABELS[item.category] || item.category;
        return `
          <a class="card" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
            <div class="card-meta">
              <span class="source-tag ${catClass}">${escapeHtml(item.source_name)}</span>
              <span class="card-date">${escapeHtml(item.published_kst)}</span>
            </div>
            <h2 class="card-title">${escapeHtml(item.title)}</h2>
            <p class="card-summary">${escapeHtml(item.summary)}</p>
            <div class="card-footer">
              <span>${escapeHtml(catLabel)}</span>
              <span>원문 보기 ↗</span>
            </div>
          </a>
        `;
      })
      .join("");
  }

  function bindEvents() {
    els.categoryTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab");
      if (!btn) return;
      state.category = btn.dataset.category;
      els.categoryTabs.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      btn.classList.add("active");
      renderFeed();
    });

    els.searchInput.addEventListener("input", (e) => {
      state.query = e.target.value;
      renderFeed();
    });

    els.topicPills.addEventListener("click", (e) => {
      const pill = e.target.closest(".topic-pill");
      if (!pill) return;
      const topic = pill.dataset.topic;
      state.activeTopic = state.activeTopic === topic ? "" : topic;
      renderTopics();
      renderFeed();
    });

    els.clearFilters.addEventListener("click", () => {
      state.category = "all";
      state.query = "";
      state.activeTopic = "";
      els.searchInput.value = "";
      els.categoryTabs.querySelectorAll(".tab").forEach((t) => {
        t.classList.toggle("active", t.dataset.category === "all");
      });
      renderTopics();
      renderFeed();
    });

    els.archiveSelect.addEventListener("change", (e) => {
      loadBriefing(e.target.value);
    });
  }

  initTheme();
  bindEvents();
  loadArchiveIndex();
  loadBriefing("latest");
})();
