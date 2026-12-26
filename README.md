# Victor Araujo — Portfolio & Projects

Personal landing page and live-updated GitHub projects showcase designed for GitHub Pages at `https://va-rau-jo.github.io/projects/`.

## Features

- **Zero-build static site** (HTML, CSS, vanilla ES Modules) — serves directly on GitHub Pages with no build step.
- **Live GitHub polling on load** — fetches public non-fork, non-archived repos from `https://api.github.com/users/va-rau-jo/repos`, sorts by most recently pushed (`pushed_at`), and auto-links GitHub Pages demos (`https://va-rau-jo.github.io/<repo>/`).
- **Rate-limit & offline resilient** — caches fresh responses in `localStorage` and falls back to `data/fallback-repos.json` if offline or rate-limited.
- **Easy custom descriptions & overrides** — edit `data/projects.json` to add rich descriptions, screenshots, features, roles, tech badges, or hide repos.

## Preview Locally

Because the site uses ES Modules and `fetch()`, serve it with any local static server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Customizing Content

### Add or edit a project description (`data/projects.json`)

Add an entry under `"overrides"` keyed by the exact GitHub repository name (case-insensitive):

```json
"chelseadle": {
  "title": "Chelseadle",
  "description": "Daily Chelsea FC guessing game.",
  "image": "./assets/images/chelseadle.png",
  "features": [
    "Daily puzzle with shareable results",
    "Autocomplete player search"
  ],
  "contribution": "Sole developer.",
  "technologies": [
    { "name": "JavaScript", "icon": "./assets/icons/tech/javascript.png" }
  ]
}
```

- **Hide a repo**: add its name to `"excludedRepos"` or set `"hidden": true` inside its override.
- **Override or suppress live link**: set `"liveUrl": "https://..."` (or `null` to hide an auto-detected link).
- **Add an external, team, or private project**: add an entry to `"externalProjects"` with a `"lastUpdated"` ISO date so it sorts alongside GitHub repos. Set `"isPrivate": true` (and omit `"sources"`) to display a **Private repo** badge while still linking a live deployment via `"liveUrl"`.

### Update profile photo, overview, experience, or resume (`data/profile.json`)

- **Profile photo**: place your photo in `assets/images/` (for example `assets/images/profile.jpg`) and set `"avatar": "./assets/images/profile.jpg"` in `data/profile.json`. Leave `"avatar": ""` to show the monogram placeholder.
- **Brief overview & bio**: edit `"tagline"`, `"overview"`, `"contacts"`, or `"experiences"` in `data/profile.json`.
- **Resume**: replace `assets/resume.pdf` with an updated resume anytime.

## Publishing to GitHub Pages

1. Create the `va-rau-jo/projects` repository and push your chosen branch as `main`.
2. In **Settings → Pages**, set **Source** to **Deploy from a branch** → `main` / `/ (root)`.
3. Your site will be live at `https://va-rau-jo.github.io/projects/`.
