import { createIcon } from "./icons.js";
import {
  fetchGitHubRepos,
  formatExactDate,
  formatRelativeDate,
  isSafeUrl,
  mergeProjects,
} from "./github.js";

const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572a5",
  GDScript: "#478cbf",
  Java: "#b07219",
  "C#": "#178600",
  CSS: "#563d7c",
  R: "#198ce7",
  HTML: "#e34c26",
  Go: "#00add8",
  Rust: "#dea584",
};

const PLACEHOLDER_PALETTES = [
  ["#0f2942", "#1e5b8a"],
  ["#1b2a4a", "#3a5a8c"],
  ["#17353d", "#246a73"],
  ["#232946", "#4b558a"],
  ["#1e293b", "#3b4f6e"],
  ["#26243d", "#514a82"],
];

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getInitials(title) {
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return title.slice(0, 2).toUpperCase();
}

function renderAvatarFallback(avatarEl, name) {
  avatarEl.textContent = "";
  avatarEl.classList.add("is-placeholder");
  const initials = document.createElement("span");
  initials.className = "avatar-initials";
  initials.textContent = getInitials(name || "VA");
  avatarEl.appendChild(initials);
}

function renderHero(profile) {
  document.title = profile.name || "Portfolio";

  const heroEl = document.getElementById("hero");
  if (heroEl && profile.heroImage && isSafeUrl(profile.heroImage)) {
    const resolvedHeroUrl = new URL(profile.heroImage, document.baseURI).href;
    heroEl.style.setProperty("--hero-bg", `url("${resolvedHeroUrl}")`);
  }

  const avatarEl = document.getElementById("profile-avatar");
  if (avatarEl) {
    if (profile.avatar && isSafeUrl(profile.avatar)) {
      avatarEl.textContent = "";
      avatarEl.classList.remove("is-placeholder");
      const img = document.createElement("img");
      img.className = "avatar-img";
      img.src = profile.avatar;
      img.alt = profile.name || "Profile photo";
      img.addEventListener("error", () =>
        renderAvatarFallback(avatarEl, profile.name)
      );
      avatarEl.appendChild(img);
    } else {
      renderAvatarFallback(avatarEl, profile.name);
    }
  }

  const nameEl = document.getElementById("profile-name");
  if (nameEl) nameEl.textContent = profile.name;

  const taglineEl = document.getElementById("profile-tagline");
  if (taglineEl) taglineEl.textContent = profile.tagline || "";

  const overviewEl = document.getElementById("profile-overview");
  if (overviewEl) {
    overviewEl.textContent = profile.overview || "";
    overviewEl.hidden = !profile.overview;
  }

  const contactsEl = document.getElementById("contact-list");
  if (contactsEl) {
    contactsEl.textContent = "";
    for (const contact of profile.contacts || []) {
      if (!isSafeUrl(contact.href)) continue;
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "contact-link";
      a.href = contact.href;
      if (!contact.href.startsWith("mailto:")) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      a.appendChild(createIcon(contact.icon, "contact-icon"));
      const span = document.createElement("span");
      span.className = "contact-label";
      span.textContent = contact.label;
      a.appendChild(span);
      li.appendChild(a);
      contactsEl.appendChild(li);
    }
  }
}

function renderExperienceTimeline(listEl, experiences, logos) {
  if (!listEl) return;
  listEl.textContent = "";

  (experiences || []).forEach((exp, idx) => {
    const item = document.createElement("article");
    item.className = `timeline-item ${idx % 2 === 0 ? "is-left" : "is-right"}`;

    const marker = document.createElement("div");
    marker.className = "timeline-marker";
    const logoSrc = logos[(exp.company || "").toLowerCase()];
    if (logoSrc) {
      const img = document.createElement("img");
      img.src = logoSrc;
      img.alt = `${exp.company} logo`;
      img.loading = "lazy";
      marker.appendChild(img);
    } else {
      const fallback = document.createElement("span");
      fallback.className = "timeline-marker-fallback";
      fallback.textContent = (exp.company || "?").charAt(0).toUpperCase();
      marker.appendChild(fallback);
    }
    item.appendChild(marker);

    const card = document.createElement("div");
    card.className = "exp-card";

    const header = document.createElement("header");
    header.className = "exp-header";

    const company = document.createElement("h3");
    company.className = "exp-company";
    company.textContent = exp.company;

    const role = document.createElement("p");
    role.className = "exp-role";
    role.textContent = exp.role;

    header.append(company, role);
    card.appendChild(header);

    const meta = document.createElement("div");
    meta.className = "exp-meta";

    const dateBadge = document.createElement("span");
    dateBadge.className = "exp-meta-item";
    dateBadge.append(
      createIcon("calendar", "meta-icon"),
      document.createTextNode(`${exp.startDate} – ${exp.endDate}`)
    );
    meta.appendChild(dateBadge);

    if (exp.location) {
      const locBadge = document.createElement("span");
      locBadge.className = "exp-meta-item";
      locBadge.append(
        createIcon("location", "meta-icon"),
        document.createTextNode(
          exp.remote ? `${exp.location} (Remote)` : exp.location
        )
      );
      meta.appendChild(locBadge);
    }

    if (exp.team) {
      const teamBadge = document.createElement("span");
      teamBadge.className = "exp-meta-item";
      teamBadge.append(
        createIcon("team", "meta-icon"),
        document.createTextNode(exp.team)
      );
      meta.appendChild(teamBadge);
    }

    card.appendChild(meta);

    if (exp.summary) {
      const summary = document.createElement("p");
      summary.className = "exp-summary";
      summary.textContent = exp.summary;
      card.appendChild(summary);
    }

    if (Array.isArray(exp.accomplishments) && exp.accomplishments.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "exp-bullets";
      for (const bullet of exp.accomplishments) {
        const li = document.createElement("li");
        if (bullet && typeof bullet === "object" && bullet.title) {
          const lead = document.createElement("strong");
          lead.className = "exp-bullet-lead";
          lead.textContent = `${bullet.title}: `;
          li.append(lead, document.createTextNode(bullet.text || ""));
        } else {
          li.textContent = String(bullet);
        }
        ul.appendChild(li);
      }
      card.appendChild(ul);
    }

    if (Array.isArray(exp.technologies) && exp.technologies.length > 0) {
      const techList = document.createElement("ul");
      techList.className = "tech-pills";
      techList.setAttribute("aria-label", "Technologies used");
      for (const tech of exp.technologies) {
        const li = document.createElement("li");
        li.className = "tech-pill";
        if (tech.icon) {
          const icon = document.createElement("img");
          icon.src = tech.icon;
          icon.alt = "";
          icon.className = "tech-pill-icon";
          icon.loading = "lazy";
          li.appendChild(icon);
        }
        const label = document.createElement("span");
        label.textContent = tech.name;
        li.appendChild(label);
        techList.appendChild(li);
      }
      card.appendChild(techList);
    }

    item.appendChild(card);
    listEl.appendChild(item);
  });
}

function renderExperiences(profile) {
  const logos = profile.companyLogos || {};
  renderExperienceTimeline(
    document.getElementById("job-experience-timeline"),
    profile.jobExperiences || [],
    logos
  );
  renderExperienceTimeline(
    document.getElementById("intern-experience-timeline"),
    profile.internExperiences || profile.experiences || [],
    logos
  );
}

function buildProjectCard(project) {
  const card = document.createElement("article");
  card.className = "project-card";

  const hasRichDetails =
    project.features.length > 0 || Boolean(project.contribution);

  // Media / Preview container
  const media = document.createElement("div");
  media.className = "project-media";

  if (project.image) {
    const img = document.createElement("img");
    img.className = "project-img";
    img.src = project.image;
    img.alt = `${project.title} preview`;
    img.loading = "lazy";
    if (project.imagePosition) {
      img.style.objectPosition = project.imagePosition;
    }
    media.appendChild(img);
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "project-placeholder";
    const [c1, c2] =
      PLACEHOLDER_PALETTES[hashString(project.title) % PLACEHOLDER_PALETTES.length];
    placeholder.style.setProperty("--ph-start", c1);
    placeholder.style.setProperty("--ph-end", c2);

    const monogram = document.createElement("span");
    monogram.className = "project-monogram";
    monogram.textContent = getInitials(project.title);

    const repoSlug = document.createElement("span");
    repoSlug.className = "project-placeholder-slug";
    repoSlug.textContent = project.repoName;

    placeholder.append(monogram, repoSlug);
    media.appendChild(placeholder);
  }

  // Top badges over media
  const topBadges = document.createElement("div");
  topBadges.className = "project-media-badges";

  if (project.language) {
    const langChip = document.createElement("span");
    langChip.className = "lang-chip";
    const dot = document.createElement("span");
    dot.className = "lang-dot";
    dot.style.backgroundColor = LANGUAGE_COLORS[project.language] || "#94a3b8";
    langChip.append(dot, document.createTextNode(project.language));
    topBadges.appendChild(langChip);
  }

  if (project.liveUrl) {
    const liveBadge = document.createElement("span");
    liveBadge.className = "live-badge";
    liveBadge.textContent = "Live";
    topBadges.appendChild(liveBadge);
  }

  media.appendChild(topBadges);

  // Detail overlay (shown on hover on desktop or toggle button click/tap)
  if (hasRichDetails) {
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "details-toggle";
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.setAttribute("aria-label", `Toggle details for ${project.title}`);
    toggleBtn.append(createIcon("info", "btn-icon"), document.createTextNode("Details"));

    const overlay = document.createElement("div");
    overlay.className = "project-overlay";

    if (project.features.length > 0) {
      const featSection = document.createElement("div");
      featSection.className = "overlay-section";
      const h4 = document.createElement("h4");
      h4.textContent = "Features";
      const ul = document.createElement("ul");
      ul.className = "overlay-features";
      for (const f of project.features) {
        const li = document.createElement("li");
        li.textContent = f;
        ul.appendChild(li);
      }
      featSection.append(h4, ul);
      overlay.appendChild(featSection);
    }

    if (project.contribution) {
      const roleSection = document.createElement("div");
      roleSection.className = "overlay-section";
      const h4 = document.createElement("h4");
      h4.textContent = "My Role";
      const p = document.createElement("p");
      p.textContent = project.contribution;
      roleSection.append(h4, p);
      overlay.appendChild(roleSection);
    }

    toggleBtn.addEventListener("click", () => {
      const isOpen = card.classList.toggle("is-details-open");
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
      toggleBtn.textContent = "";
      toggleBtn.append(
        createIcon(isOpen ? "close" : "info", "btn-icon"),
        document.createTextNode(isOpen ? "Close" : "Details")
      );
    });

    media.append(overlay, toggleBtn);
  }

  card.appendChild(media);

  // Card body
  const body = document.createElement("div");
  body.className = "project-body";

  const titleRow = document.createElement("div");
  titleRow.className = "project-title-row";

  const title = document.createElement("h3");
  title.className = "project-title";
  if (project.liveUrl || project.sources[0]?.url) {
    const titleLink = document.createElement("a");
    titleLink.href = project.liveUrl || project.sources[0].url;
    titleLink.target = "_blank";
    titleLink.rel = "noopener noreferrer";
    titleLink.textContent = project.title;
    title.appendChild(titleLink);
  } else {
    title.textContent = project.title;
  }

  const updated = document.createElement("time");
  updated.className = "project-updated";
  if (project.lastUpdated) {
    updated.dateTime = project.lastUpdated;
    updated.title = `Last pushed ${formatExactDate(project.lastUpdated)}`;
    updated.textContent = formatRelativeDate(project.lastUpdated);
  }

  titleRow.append(title, updated);
  body.appendChild(titleRow);

  const desc = document.createElement("p");
  desc.className = project.description
    ? "project-desc"
    : "project-desc is-empty";
  desc.textContent =
    project.description ||
    (project.isPrivate
      ? "Private repository."
      : "Explore the source code and README on GitHub.");
  body.appendChild(desc);

  // Technologies strip
  if (project.technologies.length > 0) {
    const techList = document.createElement("ul");
    techList.className = "project-tech-list";
    for (const tech of project.technologies.slice(0, 6)) {
      const li = document.createElement("li");
      li.className = "project-tech-pill";
      if (tech.icon) {
        const icon = document.createElement("img");
        icon.src = tech.icon;
        icon.alt = "";
        icon.className = "tech-pill-icon";
        icon.loading = "lazy";
        li.appendChild(icon);
      }
      li.appendChild(document.createTextNode(tech.name));
      techList.appendChild(li);
    }
    body.appendChild(techList);
  }

  // Footer actions
  const actions = document.createElement("div");
  actions.className = "project-actions";

  if (project.liveUrl) {
    const liveBtn = document.createElement("a");
    liveBtn.className = "action-btn is-primary";
    liveBtn.href = project.liveUrl;
    liveBtn.target = "_blank";
    liveBtn.rel = "noopener noreferrer";
    liveBtn.append(
      createIcon("external", "btn-icon"),
      document.createTextNode(project.liveLabel || "Try it")
    );
    actions.appendChild(liveBtn);
  }

  for (const src of project.sources) {
    const srcBtn = document.createElement("a");
    srcBtn.className = "action-btn";
    srcBtn.href = src.url;
    srcBtn.target = "_blank";
    srcBtn.rel = "noopener noreferrer";
    srcBtn.append(
      createIcon("github", "btn-icon"),
      document.createTextNode(src.label || "GitHub")
    );
    actions.appendChild(srcBtn);
  }

  if (project.isPrivate) {
    const privateBadge = document.createElement("span");
    privateBadge.className = "private-repo-badge";
    privateBadge.title = "Source repository is private";
    privateBadge.append(
      createIcon("lock", "btn-icon"),
      document.createTextNode("Private repo")
    );
    actions.appendChild(privateBadge);
  }

  if (project.stars > 0) {
    const starsEl = document.createElement("span");
    starsEl.className = "project-stars";
    starsEl.title = `${project.stars} GitHub star${project.stars === 1 ? "" : "s"}`;
    starsEl.append(
      createIcon("star", "btn-icon"),
      document.createTextNode(String(project.stars))
    );
    actions.appendChild(starsEl);
  }

  body.appendChild(actions);
  card.appendChild(body);
  return card;
}

class ProjectsController {
  constructor(config) {
    this.config = config;
    this.projects = [];
    this.activeFilter = "all";
    this.searchQuery = "";
    this.gridEl = document.getElementById("projects-grid");
    this.filtersEl = document.getElementById("projects-filters");
    this.statusEl = document.getElementById("projects-status");
    this.refreshBtn = document.getElementById("projects-refresh");
    this.searchInput = document.getElementById("projects-search");
    this.searchClearBtn = document.getElementById("projects-search-clear");

    const searchIconWrap = document.getElementById("projects-search-icon");
    if (searchIconWrap) {
      searchIconWrap.textContent = "";
      searchIconWrap.appendChild(createIcon("search", "search-icon"));
    }

    if (this.searchClearBtn) {
      this.searchClearBtn.textContent = "";
      this.searchClearBtn.appendChild(createIcon("close", "btn-icon"));
      this.searchClearBtn.addEventListener("click", () => {
        this.setSearchQuery("");
        this.searchInput?.focus();
      });
    }

    if (this.searchInput) {
      this.searchInput.addEventListener("input", (event) => {
        this.setSearchQuery(event.target.value);
      });
      this.searchInput.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && this.searchQuery) {
          event.preventDefault();
          this.setSearchQuery("");
        }
      });
    }

    if (this.refreshBtn) {
      this.refreshBtn.addEventListener("click", () => this.load());
    }
  }

  setSearchQuery(value) {
    this.searchQuery = value;
    if (this.searchInput && this.searchInput.value !== value) {
      this.searchInput.value = value;
    }
    if (this.searchClearBtn) {
      this.searchClearBtn.hidden = value.trim().length === 0;
    }
    this.renderGrid();
  }

  matchesSearch(project) {
    const trimmed = this.searchQuery.trim().toLowerCase();
    if (!trimmed) return true;

    const tokens = trimmed.split(/\s+/);
    const haystack = [
      project.title,
      project.repoName,
      project.description,
      project.language,
      project.contribution,
      ...(project.features || []),
      ...(project.technologies || []).map((t) => t.name),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  }

  setLoading(isLoading) {
    if (this.refreshBtn) {
      this.refreshBtn.disabled = isLoading;
      this.refreshBtn.classList.toggle("is-spinning", isLoading);
    }
    if (isLoading && this.projects.length === 0 && this.gridEl) {
      this.gridEl.textContent = "";
      for (let i = 0; i < 4; i += 1) {
        const skel = document.createElement("div");
        skel.className = "project-skeleton";
        this.gridEl.appendChild(skel);
      }
    }
  }

  renderStatus(source, count) {
    if (!this.statusEl) return;
    this.statusEl.textContent = "";

    const dot = document.createElement("span");
    dot.className = `status-dot is-${source}`;

    const label = document.createElement("span");
    if (source === "live") {
      label.textContent = `Live from GitHub · ${count} projects · Sorted by last updated`;
    } else if (source === "cache") {
      label.textContent = `Showing cached GitHub data · ${count} projects · Sorted by last updated`;
    } else if (source === "snapshot") {
      label.textContent = `Showing saved snapshot · ${count} projects · Sorted by last updated`;
    } else {
      label.textContent = `Offline mode · ${count} projects`;
    }

    this.statusEl.append(dot, label);
  }

  renderFilters() {
    if (!this.filtersEl) return;
    this.filtersEl.textContent = "";

    const liveCount = this.projects.filter((p) => Boolean(p.liveUrl)).length;
    const langCounts = new Map();
    for (const p of this.projects) {
      if (p.language) {
        langCounts.set(p.language, (langCounts.get(p.language) || 0) + 1);
      }
    }

    const topLanguages = [...langCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6);

    const options = [
      { key: "all", label: `All (${this.projects.length})` },
      { key: "live", label: `Live Demos (${liveCount})` },
      ...topLanguages.map(([lang, count]) => ({
        key: `lang:${lang}`,
        label: `${lang} (${count})`,
      })),
    ];

    for (const opt of options) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-pill${
        this.activeFilter === opt.key ? " is-active" : ""
      }`;
      btn.textContent = opt.label;
      btn.setAttribute("aria-pressed", String(this.activeFilter === opt.key));
      btn.addEventListener("click", () => {
        this.activeFilter = opt.key;
        this.renderFilters();
        this.renderGrid();
      });
      this.filtersEl.appendChild(btn);
    }
  }

  renderGrid() {
    if (!this.gridEl) return;
    this.gridEl.textContent = "";

    const filtered = this.projects.filter((p) => {
      if (this.activeFilter === "live" && !p.liveUrl) return false;
      if (
        this.activeFilter.startsWith("lang:") &&
        p.language !== this.activeFilter.slice(5)
      ) {
        return false;
      }
      return this.matchesSearch(p);
    });

    if (filtered.length === 0) {
      const emptyWrap = document.createElement("div");
      emptyWrap.className = "projects-empty";

      const msg = document.createElement("p");
      const trimmed = this.searchQuery.trim();
      msg.textContent = trimmed
        ? `No projects match "${trimmed}".`
        : "No projects match this filter.";
      emptyWrap.appendChild(msg);

      if (trimmed || this.activeFilter !== "all") {
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "reset-filters-btn";
        resetBtn.textContent = "Reset search & filters";
        resetBtn.addEventListener("click", () => {
          this.activeFilter = "all";
          this.setSearchQuery("");
          this.renderFilters();
        });
        emptyWrap.appendChild(resetBtn);
      }

      this.gridEl.appendChild(emptyWrap);
      return;
    }

    for (const project of filtered) {
      this.gridEl.appendChild(buildProjectCard(project));
    }
  }

  async load() {
    this.setLoading(true);
    const result = await fetchGitHubRepos(this.config.githubUsername);
    this.projects = mergeProjects(result.repos, this.config);
    this.setLoading(false);
    this.renderStatus(result.source, this.projects.length);
    this.renderFilters();
    this.renderGrid();
  }
}

function setupSectionScrollSpy() {
  const navLinks = [...document.querySelectorAll(".sidebar-nav a[data-section]")];
  if (navLinks.length === 0) return;

  const sections = navLinks
    .map((link) => ({
      id: link.dataset.section,
      link,
      el: document.getElementById(link.dataset.section),
    }))
    .filter((entry) => Boolean(entry.el));

  if (sections.length === 0) return;

  const setActive = (id) => {
    for (const entry of sections) {
      const isCurrent = entry.id === id;
      entry.link.classList.toggle("is-active", isCurrent);
      if (isCurrent) {
        entry.link.setAttribute("aria-current", "true");
      } else {
        entry.link.removeAttribute("aria-current");
      }
    }
  };

  for (const entry of sections) {
    entry.link.addEventListener("click", () => setActive(entry.id));
  }

  const updateFromScroll = () => {
    const threshold = window.innerHeight * 0.35;
    let activeId = sections[0].id;
    for (const entry of sections) {
      const rect = entry.el.getBoundingClientRect();
      if (rect.top <= threshold) {
        activeId = entry.id;
      }
    }
    setActive(activeId);
  };

  window.addEventListener("scroll", updateFromScroll, { passive: true });
  window.addEventListener("resize", updateFromScroll, { passive: true });
  updateFromScroll();
  return updateFromScroll;
}

function setupBackToTop() {
  const btn = document.getElementById("back-to-top");
  if (!btn) return;
  btn.textContent = "";
  btn.appendChild(createIcon("arrowUp", "btt-icon"));

  const onScroll = () => {
    const visible = window.scrollY > 360;
    btn.classList.toggle("is-visible", visible);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

async function init() {
  setupBackToTop();
  const updateScrollSpy = setupSectionScrollSpy();

  const refreshBtn = document.getElementById("projects-refresh");
  if (refreshBtn) {
    refreshBtn.prepend(createIcon("refresh", "btn-icon"));
  }

  const [profileRes, projectsRes] = await Promise.all([
    fetch("./data/profile.json"),
    fetch("./data/projects.json"),
  ]);

  const profile = await profileRes.json();
  const projectsConfig = await projectsRes.json();

  renderHero(profile);
  renderExperiences(profile);
  updateScrollSpy?.();

  const controller = new ProjectsController(projectsConfig);
  await controller.load();
  updateScrollSpy?.();
}

init().catch((err) => {
  console.error("Failed to initialize portfolio:", err);
  const statusEl = document.getElementById("projects-status");
  if (statusEl) {
    statusEl.textContent = "Unable to load portfolio data.";
  }
});
