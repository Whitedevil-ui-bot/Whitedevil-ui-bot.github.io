const STORAGE_KEYS = {
  savedProjects: "lakshmi-portfolio:saved-projects",
  theme: "lakshmi-portfolio:theme",
};

const CATEGORIES = new Set(["all", "embedded", "electronics", "software"]);

export function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();
}

export function filterProjects(
  projects,
  { query = "", category = "all", savedOnly = false, savedIds = new Set() } = {},
) {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);

  return projects.filter((project) => {
    if (category !== "all" && project.category !== category) return false;
    if (savedOnly && !savedIds.has(project.id)) return false;

    const searchableText = normalizeSearchText([
      project.title,
      project.description,
      ...(project.technologies ?? []),
    ].join(" "));

    return terms.every((term) => searchableText.includes(term));
  });
}

function readPreference(key, fallback, showStorageNotice) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    showStorageNotice();
    return fallback;
  }
}

function writePreference(key, value, showStorageNotice) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    showStorageNotice();
  }
}

function initializePortfolioExplorer() {
  const grid = document.querySelector("#project-grid");
  const searchInput = document.querySelector("#project-search");
  const resultStatus = document.querySelector("#project-results");
  const emptyState = document.querySelector("#empty-projects");
  const savedToggle = document.querySelector("#saved-toggle");
  const savedCount = document.querySelector("#saved-count");
  const storageNotice = document.querySelector("#storage-notice");
  const themeToggle = document.querySelector("#theme-toggle");
  const dialog = document.querySelector("#project-dialog");

  if (!grid || !searchInput || !resultStatus || !emptyState || !savedToggle ||
      !savedCount || !storageNotice || !themeToggle || !dialog) return;

  let storageUnavailable = false;
  const showStorageNotice = () => {
    storageUnavailable = true;
    storageNotice.textContent =
      "Browser storage is unavailable. Saved projects and theme preferences will last only for this visit.";
    storageNotice.hidden = false;
  };

  const cards = [...grid.querySelectorAll(".project[data-project-id]")];
  const projects = cards.map((card) => ({
    id: card.dataset.projectId,
    category: card.dataset.category,
    title: card.querySelector("h3")?.textContent.trim() ?? "",
    description: card.querySelector("p")?.textContent.trim() ?? "",
    categoryLabel: card.querySelector(".project-type")?.textContent.trim() ?? "",
    technologies: [...card.querySelectorAll(".tag")].map((tag) => tag.textContent.trim()),
  }));
  const projectById = new Map(projects.map((project) => [project.id, project]));

  const storedIds = readPreference(STORAGE_KEYS.savedProjects, [], showStorageNotice);
  const savedIds = new Set(
    Array.isArray(storedIds) ? storedIds.filter((id) => projectById.has(id)) : [],
  );
  const storedTheme = readPreference(STORAGE_KEYS.theme, "light", showStorageNotice);
  let state = {
    query: "",
    category: "all",
    savedOnly: false,
    theme: storedTheme === "dark" ? "dark" : "light",
  };

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    themeToggle.setAttribute("aria-label", `Switch to ${state.theme === "dark" ? "light" : "dark"} theme`);
    themeToggle.setAttribute("aria-pressed", String(state.theme === "dark"));
    themeToggle.textContent = state.theme === "dark" ? "☼" : "◐";
  }

  function syncUrl(method = "replaceState") {
    const url = new URL(window.location.href);
    if (state.query) url.searchParams.set("q", state.query);
    else url.searchParams.delete("q");
    if (state.category !== "all") url.searchParams.set("category", state.category);
    else url.searchParams.delete("category");

    window.history[method]({}, "", url);
  }

  function render() {
    const visibleProjects = filterProjects(projects, {
      ...state,
      savedIds,
    });
    const visibleIds = new Set(visibleProjects.map((project) => project.id));

    for (const card of cards) {
      const visible = visibleIds.has(card.dataset.projectId);
      card.hidden = !visible;
      const saveButton = card.querySelector("[data-project-save]");
      if (saveButton) {
        const isSaved = savedIds.has(card.dataset.projectId);
        saveButton.setAttribute("aria-pressed", String(isSaved));
        saveButton.textContent = isSaved ? "Saved" : "Save project";
      }
    }

    savedCount.textContent = String(savedIds.size);
    savedToggle.setAttribute("aria-pressed", String(state.savedOnly));
    resultStatus.textContent =
      `${visibleProjects.length} ${visibleProjects.length === 1 ? "project" : "projects"} shown`;
    emptyState.hidden = visibleProjects.length !== 0;
  }

  function loadUrlState() {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    state.query = params.get("q") ?? "";
    state.category = CATEGORIES.has(category) ? category : "all";
    searchInput.value = state.query;
    for (const button of grid.parentElement.querySelectorAll("[data-category-filter]")) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.categoryFilter === state.category),
      );
    }
    render();
  }

  searchInput.addEventListener("input", () => {
    state.query = searchInput.value;
    syncUrl();
    render();
  });

  for (const button of grid.parentElement.querySelectorAll("[data-category-filter]")) {
    button.addEventListener("click", () => {
      if (!CATEGORIES.has(button.dataset.categoryFilter) ||
          state.category === button.dataset.categoryFilter) return;
      state.category = button.dataset.categoryFilter;
      for (const filterButton of grid.parentElement.querySelectorAll("[data-category-filter]")) {
        filterButton.setAttribute(
          "aria-pressed",
          String(filterButton === button),
        );
      }
      syncUrl("pushState");
      render();
    });
  }

  savedToggle.addEventListener("click", () => {
    state.savedOnly = !state.savedOnly;
    render();
  });

  grid.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest(".project[data-project-id]");
    if (!card) return;

    if (target.closest("[data-project-save]")) {
      const id = card.dataset.projectId;
      if (savedIds.has(id)) savedIds.delete(id);
      else savedIds.add(id);
      writePreference(STORAGE_KEYS.savedProjects, [...savedIds], showStorageNotice);
      render();
      return;
    }

    if (target.closest("[data-project-details]")) {
      const project = projectById.get(card.dataset.projectId);
      if (!project) return;
      dialog.querySelector("#dialog-category").textContent = project.categoryLabel;
      dialog.querySelector("#dialog-title").textContent = project.title;
      dialog.querySelector("#dialog-description").textContent = project.description;
      const tags = dialog.querySelector("#dialog-tags");
      tags.replaceChildren(...project.technologies.map((technology) => {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = technology;
        return tag;
      }));
      dialog.showModal();
    }
  });

  dialog.querySelector("[data-dialog-close]")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  themeToggle.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    writePreference(STORAGE_KEYS.theme, state.theme, showStorageNotice);
  });

  window.addEventListener("popstate", loadUrlState);
  applyTheme();
  loadUrlState();

  if (storageUnavailable) showStorageNotice();
}

if (typeof document !== "undefined") initializePortfolioExplorer();
