const dataUrl = "./data/dashboard.json";

const byId = (id) => document.getElementById(id);
let activeCategory = "all";

function formatTimestamp(iso) {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeSearch(value = "") {
  return String(value).toLowerCase();
}

function compareLabel(item) {
  return item?.title || item?.pain || item?.summary || "Нет данных";
}

function renderMetrics(meta) {
  const container = byId("hero-metrics");
  const metrics = [
    ["Интервью 2026", String(meta.interviews_count)],
    ["Анализов", String(meta.analysis_count)],
    ["Артефактов", "3"],
    ["Обновлено", formatTimestamp(meta.generated_at_utc)],
  ];

  container.innerHTML = metrics
    .map(
      ([label, value]) => `
        <div class="metric-card">
          <span class="metric-label">${escapeHtml(label)}</span>
          <strong class="metric-value">${escapeHtml(value)}</strong>
        </div>
      `,
    )
    .join("");
}

function renderOverview(highlights) {
  const core = highlights.top_core_jobs?.[0];
  const pain = highlights.top_pains?.[0];
  const bottleneck = highlights.top_bottlenecks?.[0];
  const hypothesis = highlights.pmf_hypotheses?.[0];

  const items = [
    ["Top Core Job", core?.title || "Нет данных"],
    ["Top Pain", pain?.title || "Нет данных"],
    ["Top Bottleneck", bottleneck?.title || "Нет данных"],
    ["Top PMF Hypothesis", hypothesis?.pain || hypothesis?.title || "Нет данных"],
  ];

  byId("top-overview").innerHTML = items
    .map(
      ([label, value]) => `
        <div class="mini-item">
          <strong>${escapeHtml(label)}</strong>
          <span>${escapeHtml(value)}</span>
        </div>
      `,
    )
    .join("");
}

function renderArtifactList(meta) {
  const container = byId("artifact-list");
  container.innerHTML = Object.entries(meta.artifacts)
    .map(
      ([key, path]) => `
        <div class="source-item">
          <strong>${escapeHtml(key)}</strong>
          <span>${escapeHtml(path)}</span>
        </div>
      `,
    )
    .join("");
}

function renderExecutiveSummary(data) {
  const year2026Core = data.highlights.top_core_jobs?.[0];
  const year2026Pain = data.highlights.top_pains?.[0];
  const year2026Bottleneck = data.highlights.top_bottlenecks?.[0];
  const year2026Pmf = data.highlights.pmf_hypotheses?.[0];
  const year2025Core = data.comparison.summary.core_jobs?.left?.[0];
  const year2025Pain = data.comparison.summary.pains?.left?.[0];

  const cards = [
    {
      title: "2026 в одной строке",
      text: `Самый заметный recurring core job: ${compareLabel(year2026Core)}. Главная recurring pain: ${compareLabel(year2026Pain)}.`,
    },
    {
      title: "Что важно founders",
      text: `На уровне bottlenecks сильнее всего звучит: ${compareLabel(
        year2026Bottleneck,
      )}. Это влияет на скорость ответа, управляемость процесса и загрузку команды.`,
    },
    {
      title: "Что важно PMs",
      text: `Наиболее перспективный product wedge сейчас ближе всего к теме: ${compareLabel(
        year2026Pmf,
      )}. Это хорошая зона для пилота и product discovery.`,
    },
    {
      title: "Сдвиг 2025 -> 2026",
      text: `В 2025 чаще считывался контур вокруг: ${compareLabel(
        year2025Core,
      )}. В 2026 он сместился к: ${compareLabel(year2026Core)}.`,
    },
    {
      title: "Что осталось системным",
      text: `Recurring pain из 2025 не исчез: ${compareLabel(
        year2025Pain,
      )}. Это выглядит как устойчивая рыночная проблема, а не локальная аномалия.`,
    },
  ];

  byId("executive-summary").innerHTML = cards
    .map(
      (card) => `
        <article class="executive-card searchable" data-category="executive" data-search="${escapeHtml(
          normalizeSearch(`${card.title} ${card.text}`),
        )}">
          <h4>${escapeHtml(card.title)}</h4>
          <p>${escapeHtml(card.text)}</p>
        </article>
      `,
    )
    .join("");
}

function renderCards(containerId, items, options = {}) {
  const container = byId(containerId);
  const category = options.category || containerId;

  container.innerHTML = (items || [])
    .map((item) => {
      const badge = item.count?.label
        ? `<span class="count-badge">${escapeHtml(item.count.label)}</span>`
        : "";

      const summary =
        options.mode === "hypothesis"
          ? `
            <p><strong>User:</strong> ${escapeHtml(item.user || "")}</p>
            <p><strong>Job:</strong> ${escapeHtml(item.job || "")}</p>
            <p><strong>Pain:</strong> ${escapeHtml(item.pain || "")}</p>
            <p><strong>Outcome:</strong> ${escapeHtml(item.outcome || "")}</p>
            <p><strong>Value:</strong> ${escapeHtml(item.product_value || "")}</p>
          `
          : `<p>${escapeHtml(item.summary || item.title || "")}</p>`;

      const quotes = (item.quotes || []).length
        ? `<p class="artifact-quote">"${escapeHtml(item.quotes[0])}"</p>`
        : "";

      return `
        <article class="artifact-card searchable" data-category="${escapeHtml(category)}" data-search="${escapeHtml(
          normalizeSearch(`${item.title || ""} ${item.summary || ""} ${(item.quotes || []).join(" ")}`),
        )}">
          ${badge}
          <h4>${escapeHtml(item.title || "Без названия")}</h4>
          ${summary}
          ${quotes}
        </article>
      `;
    })
    .join("");
}

function renderPills(containerId, items) {
  byId(containerId).innerHTML = (items || [])
    .map(
      (item) => `
        <span class="pill searchable" data-category="${escapeHtml(containerId)}" data-search="${escapeHtml(
          normalizeSearch(`${item.title || ""} ${item.summary || ""}`),
        )}">${escapeHtml(item.title || item.summary || "")}</span>
      `,
    )
    .join("");
}

function renderArtifactSections(documents) {
  const tabsEl = byId("artifact-tabs");
  const sectionsEl = byId("artifact-sections");
  const entries = Object.entries(documents);
  let activeKey = entries[0]?.[0];

  function draw() {
    tabsEl.innerHTML = entries
      .map(
        ([key, doc]) => `
          <button class="tab-button ${key === activeKey ? "is-active" : ""}" data-key="${escapeHtml(key)}">
            ${escapeHtml(doc.title)}
          </button>
        `,
      )
      .join("");

    const activeDoc = documents[activeKey];
    sectionsEl.innerHTML = activeDoc.sections
      .map(
        (section) => `
          <details class="artifact-section searchable" data-category="documents" data-search="${escapeHtml(
            normalizeSearch(`${section.title} ${section.content || ""}`),
          )}">
            <summary>${escapeHtml(section.title)}</summary>
            <pre class="artifact-raw">${escapeHtml(section.content || "")}</pre>
          </details>
        `,
      )
      .join("");

    tabsEl.querySelectorAll("[data-key]").forEach((button) => {
      button.addEventListener("click", () => {
        activeKey = button.dataset.key;
        draw();
        applyFilters();
      });
    });
  }

  draw();
}

function renderComparisonSummary(comparison) {
  const container = byId("comparison-summary");
  container.innerHTML = Object.values(comparison.summary)
    .map(
      (group) => `
        <article class="comparison-card searchable" data-category="comparison" data-search="${escapeHtml(
          normalizeSearch(
            `${group.label} ${(group.left || []).map(compareLabel).join(" ")} ${(group.right || [])
              .map(compareLabel)
              .join(" ")}`,
          ),
        )}">
          <div class="comparison-card-head">
            <h4>${escapeHtml(group.label)}</h4>
          </div>
          <div class="comparison-columns">
            <div class="comparison-year">
              <span class="comparison-year-label">${escapeHtml(comparison.left_year)}</span>
              <ul>
                ${(group.left || []).map((item) => `<li>${escapeHtml(compareLabel(item))}</li>`).join("")}
              </ul>
            </div>
            <div class="comparison-year">
              <span class="comparison-year-label">${escapeHtml(comparison.right_year)}</span>
              <ul>
                ${(group.right || []).map((item) => `<li>${escapeHtml(compareLabel(item))}</li>`).join("")}
              </ul>
            </div>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderComparisonTables(comparison) {
  const tabsEl = byId("comparison-tabs");
  const tableEl = byId("comparison-table");
  const entries = Object.entries(comparison.documents);
  let activeKey = entries[0]?.[0];

  function draw() {
    tabsEl.innerHTML = entries
      .map(
        ([key, doc]) => `
          <button class="tab-button ${key === activeKey ? "is-active" : ""}" data-key="${escapeHtml(key)}">
            ${escapeHtml(doc.title)}
          </button>
        `,
      )
      .join("");

    const activeDoc = comparison.documents[activeKey];
    tableEl.innerHTML = `
      <div class="comparison-table">
        <div class="comparison-row comparison-head">
          <div>Раздел</div>
          <div>${escapeHtml(comparison.left_year)}</div>
          <div>${escapeHtml(comparison.right_year)}</div>
        </div>
        ${activeDoc.rows
          .map(
            (row) => `
              <div class="comparison-row searchable" data-category="comparison-table" data-search="${escapeHtml(
                normalizeSearch(`${row.section} ${row.left || ""} ${row.right || ""}`),
              )}">
                <div class="comparison-section-title">${escapeHtml(row.section)}</div>
                <div><pre>${escapeHtml(row.left || "Нет данных")}</pre></div>
                <div><pre>${escapeHtml(row.right || "Нет данных")}</pre></div>
              </div>
            `,
          )
          .join("")}
      </div>
    `;

    tabsEl.querySelectorAll("[data-key]").forEach((button) => {
      button.addEventListener("click", () => {
        activeKey = button.dataset.key;
        draw();
        applyFilters();
      });
    });
  }

  draw();
}

function renderCategoryFilters() {
  const filters = [
    ["all", "Все"],
    ["executive", "Exec"],
    ["comparison", "2025 vs 2026"],
    ["core-jobs", "Core Jobs"],
    ["success-criteria", "Success"],
    ["pains", "Pains"],
    ["current-solutions", "Solutions"],
    ["workarounds", "Workarounds"],
    ["top-bottlenecks", "Bottlenecks"],
    ["desired-outcomes", "Outcomes"],
    ["pmf", "PMF"],
    ["documents", "Raw Docs"],
    ["comparison-table", "Doc Compare"],
  ];

  const root = byId("category-filters");
  root.innerHTML = filters
    .map(
      ([value, label]) => `
        <button class="filter-pill ${value === activeCategory ? "is-active" : ""}" data-filter="${escapeHtml(value)}">
          ${escapeHtml(label)}
        </button>
      `,
    )
    .join("");

  root.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.filter;
      renderCategoryFilters();
      applyFilters();
    });
  });
}

function applyFilters() {
  const query = normalizeSearch(byId("dashboard-search")?.value || "");

  document.querySelectorAll(".searchable").forEach((element) => {
    const haystack = element.dataset.search || "";
    const category = element.dataset.category || "";
    const categoryOk = activeCategory === "all" || category === activeCategory;
    const textOk = !query || haystack.includes(query);
    element.classList.toggle("is-hidden", !(categoryOk && textOk));
  });

  document.querySelectorAll(".filter-section").forEach((section) => {
    const category = section.dataset.category || "";
    const categoryMatch =
      activeCategory === "all" ||
      category === activeCategory ||
      Boolean(section.querySelector(`[data-category="${activeCategory}"]`));
    const visibleChildren = section.querySelectorAll(".searchable:not(.is-hidden)").length;
    section.classList.toggle("is-hidden", !(categoryMatch && visibleChildren > 0));
  });
}

async function init() {
  const response = await fetch(dataUrl);
  if (!response.ok) {
    throw new Error(`Failed to load ${dataUrl}`);
  }

  const data = await response.json();
  renderMetrics(data.meta);
  renderOverview(data.highlights);
  renderArtifactList(data.meta);
  renderExecutiveSummary(data);
  renderComparisonSummary(data.comparison);
  renderCards("core-jobs", data.highlights.top_core_jobs, { category: "core-jobs" });
  renderCards("success-criteria", data.highlights.top_success_criteria, { category: "success-criteria" });
  renderCards("pains", data.highlights.top_pains, { category: "pains" });
  renderPills("current-solutions", data.highlights.top_current_solutions);
  renderCards("workarounds", data.highlights.top_workarounds, { category: "workarounds" });
  renderCards("bottlenecks", data.highlights.top_bottlenecks, { category: "top-bottlenecks" });
  renderCards("desired-outcomes", data.highlights.desired_outcomes, { category: "desired-outcomes" });
  renderCards("pmf-hypotheses", data.highlights.pmf_hypotheses, { mode: "hypothesis", category: "pmf" });
  renderArtifactSections(data.documents);
  renderComparisonTables(data.comparison);
  renderCategoryFilters();
  byId("dashboard-search")?.addEventListener("input", applyFilters);
  applyFilters();
}

init().catch((error) => {
  console.error(error);
  document.body.innerHTML = `
    <div style="padding: 32px; font-family: sans-serif;">
      <h1>Не удалось загрузить dashboard</h1>
      <p>${escapeHtml(String(error))}</p>
      <p>Сначала обнови данные командой <code>powershell -ExecutionPolicy Bypass -File .\\scripts\\refresh_dashboard.ps1</code>.</p>
    </div>
  `;
});
