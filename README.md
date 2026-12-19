# Zhaolin Wang — Academic Homepage

Source repository for [zhaolin820.github.io](https://zhaolin820.github.io), built with [Eleventy (11ty) v3](https://www.11ty.dev/) and deployed automatically via GitHub Pages.

## Local Development

Requires **Node.js 22+** (Node.js 24 is used in CI).

```bash
npm install
npm run dev
```

Eleventy serves the site locally at `http://localhost:8080/` with live reload. Production build output is written to `_site/` (ignored by Git).

## Common Commands

```bash
npm run build          # Generate the production site into _site/
npm run normalize:data # Auto-populate publication IDs, ISO dates, and first-author flags
npm run test:data      # Validate JSON schemas, publication references, and URLs
npm run test:html      # Validate generated HTML markup
npm run test:links     # Check internal links and static asset references
npm run test:e2e       # Run Playwright responsive, theme, SEO, and accessibility tests
npm test               # Run the complete validation and test suite
```

Install Chromium once before running Playwright browser tests locally:

```bash
npx playwright install chromium
```

## Project Structure & Updating Content

All site content is data-driven and separated from page templates:

```text
├── assets/
│   ├── css/site.css                  # Monochrome academic theme, Pantone 485 hover, & dark mode
│   ├── images/                       # Portrait (me.jpg), HKU/ECE SVG logos, & research figures
│   ├── js/site.js                    # Theme, scroll effects, GIF playback and paper lists
│   └── pdfs/                         # Award certificates & documents
├── data/
│   ├── publications.json             # Canonical public publications catalog
│   └── publications.schema.json      # JSON Schema for publication entries
├── src/
│   ├── _data/
│   │   ├── site.json                 # Site metadata, email, navigation, & social/academic links
│   │   ├── news.json                 # Homepage news items (recent items + collapsible archive)
│   │   ├── cv.json                   # CV sections (Positions, Education, Awards, Talks, Service, Teaching)
│   │   ├── research.json             # Research overview directions & grouped paper IDs
│   │   ├── researchExtras.json       # Additional citations referenced only on the Research page
│   │   └── software.json             # Open-source software projects (OpenAirTwin)
│   ├── _includes/
│   │   ├── components/publication.njk # Shared publication item template
│   │   └── layouts/base.njk          # Global header (HKU + ECE logos, nav, theme toggle) & footer
│   ├── index.njk                     # Home / About & News page
│   ├── cv.njk                        # Curriculum Vitae page
│   ├── research.njk                  # Research overview page
│   ├── publications.njk              # Full publications list (grouped by category & authorship)
│   └── software.njk                  # Software page
└── scripts/                          # Data normalization, schema validation, & link checking scripts
```

### 1. Adding or Updating Publications (`data/publications.json`)

Publications are organized under `categories` (`Preprints`, `Journal Articles`, `Conference Papers`). Each item supports:

```json
{
  "id": "unique-paper-slug",
  "title": "Paper Title",
  "url": "https://ieeexplore.ieee.org/document/...",
  "authors": "<b>Z. Wang</b>, Coauthor Name, and Senior Author",
  "venue": "IEEE Journal on Selected Areas in Communications",
  "details": "vol. 44, pp. 1-15",
  "date": "2026",
  "date_iso": "2026-06",
  "is_first_author": true,
  "arxiv": "https://arxiv.org/pdf/2601.00000",
  "code": "https://github.com/...",
  "note": "ESI Highly Cited Paper",
  "award": "ESI Hot Paper"
}
```

- Always wrap `Z. Wang` in `<b>Z. Wang</b>` exactly once.
- Optional badges (`arxiv`, `code`, `note`, `award`) are rendered on a dedicated badge row below the venue line (`note` renders in bright blue; `award` renders in coral red).
- You can run `npm run normalize:data && npm run test:data` after adding new entries to auto-fill missing `id`, `date_iso`, or `is_first_author` fields and verify schema compliance.

### 2. Updating Homepage News (`src/_data/news.json`)

News items are sorted newest-first (`YYYY-MM`). Each item uses `segments` composed of plain text (`{ "text": "..." }`), links (`{ "label": "...", "url": "..." }`), or italicized titles (`{ "text": "...", "italic": true }`).
- News items from `2025` onward are displayed by default on the homepage; earlier items (`2020–2024`) are placed inside the collapsible archive (`src/index.njk`).

### 3. Updating CV (`src/_data/cv.json`)

Contains structured arrays for:
- `appointments`: Academic positions (`period`, `role`, `institution`, `institution_url`, `location`)
- `education`: Degrees (`period`, `degree`, `honor`, `institution`/`institutions`, `location`)
- `awards`: Honors & awards (`year`, `title`, optional `title_url`, `issuer`)
- `talks`: Talks & tutorials (`year`, `title`, `venue`)
- `service_groups`: Professional service grouped into `Editorial Positions`, `Conference Organizing Committees`, `Technical Program Committees`, and `Standardization`
- `teaching`: Courses (`year`, `course`, `institution`)

### 4. Updating research directions (`src/_data/research.json`)

The homepage cards and Research page use the same ordered list of directions. Keep each `id` stable for links to `/research.html#<id>`. Set `title` and `summary` for each direction. Use `short_title` only if a homepage card needs a shorter name. Directions without papers can omit `groups` and `selected_publications`.

- Omit image fields for a text-only card. Set `image` and `image_alt` to display one main image on both pages. Keep the subject visible when cropped to fit the card. The homepage card links to the matching Research section.
- For animations, set `image` to the animated resource and `poster` to a static frame. Both pages show the poster when JavaScript is disabled or the visitor prefers reduced motion.
- The first four illustrations use self-contained SVGs. The `#flow` fragment enables animation, and the plain URL displays the still. Set `light_figure` to `true` for dark numbering on white backgrounds.
- `site-specific-models.svg` switches between two Hong Kong neighborhoods. Samples reveal the local radio pattern in green. Burgundy hatching marks areas prioritized by each network. The samples, patterns and priorities are illustrative.
- `wireless-twin.svg` compares a projected aerial photograph and a matching OpenAirTwin model. The direct and reflected paths are schematic.
- The first two figures use map data © HKSAR Government, Lands Department via [Open3Dhk](https://3d.map.gov.hk/mapviewer/app/download-api?l=en-US) (3D scene tiles 11-SW-7A to 7D) and the [CSDI Portal](https://portal.csdi.gov.hk/geoportal/?datasetId=landsd_rcd_1701762716904_4826&lang=en) (2025 true digital orthophoto T11-SW-A). Keep the source credit in the footer on pages using these figures.
- `agentic-ai-for-wireless-networks.svg` animates the evaluation, optimization and feedback cycle.
- `wireless-edge-physical-ai.svg` overlays the 3D scene with wireless links and three edge models. The animation follows observations from devices, coordination between base stations, inference and decisions sent back to devices.
- `electromagnetic-field.webp` and its JPEG poster show the signed transverse electric field on a three-dimensional grid. The end faces are observation planes. The color scale compresses the amplitude range to show weak fields.
- List each paper once per direction in `groups[].publication_ids`. For a single list without topic headings, use one group and omit its `title`. To feature a paper, add its `id`, compact `label` and abbreviated `venue` to `selected_publications`. The site reads the title, year and link from the catalog and removes featured papers from the expandable lists.
- To link a project, include its exact name in `summary` and list its ID from `software.json` in `software_ids`. The first mention links to the project on the Software page. Run `npm run test:data` to check the references.

## Deployment

The GitHub Actions workflow in `.github/workflows/pages.yml` runs `npm test` on pushes and pull requests, and automatically deploys `_site/` to GitHub Pages when changes are pushed to `main`.
