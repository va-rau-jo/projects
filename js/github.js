const CACHE_PREFIX = "projects_github_cache_v1:";

export function isSafeUrl(url) {
  if (typeof url !== "string" || !url.trim()) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("/")
  );
}

export function normalizeUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (isSafeUrl(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

export function formatRepoTitle(name) {
  if (!name) return "";
  return name
    .replace(/[-_]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word.toUpperCase() === word && word.length <= 4) return word;
      if (word.toLowerCase() === "cs") return "CS";
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function formatRelativeDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "Updated today";
  if (diffDays === 1) return "Updated yesterday";
  if (diffDays < 30) return `Updated ${diffDays}d ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `Updated ${diffMonths}mo ago`;

  const month = date.toLocaleString("en-US", { month: "short" });
  return `Updated ${month} ${date.getFullYear()}`;
}

export function formatExactDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function readCache(username) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + username);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.repos)) return parsed;
  } catch {
    // Ignore storage errors (private mode, quota, etc.)
  }
  return null;
}

function writeCache(username, repos) {
  try {
    localStorage.setItem(
      CACHE_PREFIX + username,
      JSON.stringify({ fetchedAt: Date.now(), repos })
    );
  } catch {
    // Ignore storage errors
  }
}

export async function fetchGitHubRepos(username) {
  const endpoint = `https://api.github.com/users/${encodeURIComponent(
    username
  )}/repos?per_page=100&type=owner`;

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json" },
    });

    if (!response.ok) {
      throw new Error(`GitHub API returned ${response.status}`);
    }

    const repos = await response.json();
    if (!Array.isArray(repos)) {
      throw new Error("Unexpected GitHub API payload");
    }

    writeCache(username, repos);
    return { repos, source: "live", fetchedAt: Date.now() };
  } catch (err) {
    const cached = readCache(username);
    if (cached) {
      return {
        repos: cached.repos,
        source: "cache",
        fetchedAt: cached.fetchedAt,
        error: err.message,
      };
    }

    try {
      const snapRes = await fetch("./data/fallback-repos.json");
      if (snapRes.ok) {
        const snapshot = await snapRes.json();
        return {
          repos: Array.isArray(snapshot.repos) ? snapshot.repos : [],
          source: "snapshot",
          fetchedAt: Date.parse(snapshot.generatedAt) || Date.now(),
          error: err.message,
        };
      }
    } catch {
      // Fall through to empty
    }

    return { repos: [], source: "error", fetchedAt: null, error: err.message };
  }
}

function normalizeSources(primaryUrl, extraSources = [], primaryLabel = null) {
  const extras = [];
  for (const item of extraSources) {
    if (typeof item === "string" && isSafeUrl(item)) {
      extras.push({ label: "Repo", url: item });
    } else if (item && typeof item === "object" && isSafeUrl(item.url)) {
      extras.push({ label: item.label || "GitHub", url: item.url });
    }
  }

  let resolvedPrimaryLabel = primaryLabel || "GitHub";
  if (!primaryLabel) {
    const extraLabels = new Set(extras.map((s) => s.label.trim().toLowerCase()));
    if (extraLabels.has("server") && !extraLabels.has("client")) {
      resolvedPrimaryLabel = "Client";
    } else if (extraLabels.has("client") && !extraLabels.has("server")) {
      resolvedPrimaryLabel = "Server";
    }
  }

  const sources = [];
  if (primaryUrl && isSafeUrl(primaryUrl)) {
    sources.push({ label: resolvedPrimaryLabel, url: primaryUrl });
  }
  sources.push(...extras);

  const clientIdx = sources.findIndex(
    (s) => s.label.trim().toLowerCase() === "client"
  );
  const serverIdx = sources.findIndex(
    (s) => s.label.trim().toLowerCase() === "server"
  );
  if (clientIdx !== -1 && serverIdx !== -1 && clientIdx > serverIdx) {
    const [clientSource] = sources.splice(clientIdx, 1);
    sources.splice(serverIdx, 0, clientSource);
  }

  return sources;
}

function normalizeTechnologies(overrideTechs, language, topics = []) {
  if (Array.isArray(overrideTechs) && overrideTechs.length > 0) {
    return overrideTechs.map((t) =>
      typeof t === "string" ? { name: t } : { name: t.name, icon: t.icon }
    );
  }
  const seen = new Set();
  const list = [];
  if (language) {
    seen.add(language.toLowerCase());
    list.push({ name: language });
  }
  for (const topic of topics || []) {
    const key = String(topic).toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push({ name: topic });
    }
  }
  return list;
}

export function mergeProjects(repos, config) {
  const username = config.githubUsername;
  const excludedSet = new Set(
    (config.excludedRepos || []).map((name) => name.toLowerCase())
  );

  const overridesMap = new Map();
  for (const [key, value] of Object.entries(config.overrides || {})) {
    overridesMap.set(key.toLowerCase(), value);
  }

  const merged = [];

  for (const repo of repos) {
    if (!repo || !repo.name) continue;
    const key = repo.name.toLowerCase();
    const override = overridesMap.get(key) || null;

    if (repo.fork || repo.archived) continue;
    if (excludedSet.has(key) || override?.hidden === true) continue;

    let liveUrl = null;
    if (override && Object.prototype.hasOwnProperty.call(override, "liveUrl")) {
      liveUrl = normalizeUrl(override.liveUrl);
    } else if (repo.homepage) {
      liveUrl = normalizeUrl(repo.homepage);
    } else if (repo.has_pages) {
      liveUrl = `https://${username}.github.io/${repo.name}/`;
    }

    const lastUpdated =
      override?.lastUpdated || repo.pushed_at || repo.updated_at || repo.created_at;

    merged.push({
      id: `gh:${repo.name}`,
      repoName: repo.name,
      title: override?.title || formatRepoTitle(repo.name),
      description: override?.description || repo.description || "",
      image: override?.image || null,
      imagePosition: override?.imagePosition || null,
      liveUrl,
      liveLabel: override?.liveLabel || "Try it",
      sources: normalizeSources(
        repo.html_url,
        override?.extraSources,
        override?.sourceLabel
      ),
      isPrivate: Boolean(override?.isPrivate),
      contribution: override?.contribution || null,
      features: Array.isArray(override?.features) ? override.features : [],
      language: override?.language || repo.language || null,
      technologies: normalizeTechnologies(
        override?.technologies,
        repo.language,
        repo.topics
      ),
      stars: repo.stargazers_count || 0,
      hasPages: Boolean(repo.has_pages),
      lastUpdated,
      isExternal: false,
    });
  }

  for (const ext of config.externalProjects || []) {
    if (!ext || ext.hidden) continue;
    const sources = (ext.sources || [])
      .map((s) =>
        typeof s === "string"
          ? { label: "GitHub", url: s }
          : { label: s.label || "GitHub", url: s.url }
      )
      .filter((s) => isSafeUrl(s.url));

    merged.push({
      id: `ext:${ext.id || ext.title}`,
      repoName: ext.id || ext.title,
      title: ext.title,
      description: ext.description || "",
      image: ext.image || null,
      imagePosition: ext.imagePosition || null,
      liveUrl: normalizeUrl(ext.liveUrl),
      liveLabel: ext.liveLabel || "Visit Site",
      sources,
      isPrivate:
        typeof ext.isPrivate === "boolean" ? ext.isPrivate : sources.length === 0,
      contribution: ext.contribution || null,
      features: Array.isArray(ext.features) ? ext.features : [],
      language: ext.language || null,
      technologies: normalizeTechnologies(ext.technologies, ext.language),
      stars: 0,
      hasPages: false,
      lastUpdated: ext.lastUpdated || null,
      isExternal: true,
    });
  }

  merged.sort((a, b) => {
    const timeA = a.lastUpdated ? Date.parse(a.lastUpdated) : 0;
    const timeB = b.lastUpdated ? Date.parse(b.lastUpdated) : 0;
    return timeB - timeA;
  });

  return merged;
}
