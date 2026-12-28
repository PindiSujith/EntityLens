# EntityLens | Company search

EntityLens helps a professional find the right company when they remember only part of its registered name, a previous name or a slightly mistyped company number. The project uses the 600 fictional records supplied in FileSure's take-home assignment.

## Run locally

Open the project folder in VS Code. With Node.js 24 or newer and PowerShell, run:

```powershell
npm.cmd start
```

Open **http://127.0.0.1:4173**. Stop the server with Ctrl+C. No runtime npm packages, credentials, API keys or database installation are required.

For a standalone preview, run `npm.cmd run offline` and open `EntityLens.html` directly in a modern browser. For a static host, run `npm.cmd run build` and publish `dist/`.

## Try it

| Search or action | What to look for |
|---|---|
| Manthan Logistics Private Limited | Five exact names. Choose Telangana (two records), then 1997 (one record). Compare the 1997 and 2000 twins before choosing. |
| Telangana + 1994 with the same query | Conflicting selections. Remove only the conflicting clue or clear filters. |
| manthna logistics | Seven candidates with spelling evidence. |
| manthanlogistics | Spacing recovery. |
| Udayan Health Care | Split-word recovery. |
| Udayan Healthcare Limited | Two current names and one former-name hit. |
| Harbourly Electrcials Pvt Ltd | Expand Why this match? to inspect the actual matched alias. |
| Manthan Log1stics Telangana 1997 | A digit inside a word can be a typo. State and year become removable filters. |
| Indrayani Pkg India | Guarded abbreviation matching. |
| U16488TG1997PTC100685 | Exact CIN. |
| U16488TG1997PTC100686 | Tentative one-edit CIN suggestion. |
| 100685 | Partial CIN, also tentative. |
| Blank query | Browse all 600 companies alphabetically. |
| Unrelated text, symbols or a very long search | Relevant empty-state message and recovery actions. |
| Select an A–Z letter and category | Narrow the current registered names. Counts reflect the other active filters. |
| Choose Table or Name groups | Same sorted and paginated records. Group counts cover the current page. |
| Open Identity map | See search matches linked to the query. It does not depict ownership. |
| Compare two records | Compare differences in CIN, state, status, date, capital and former name. |
| Open a profile | Copy CIN or download the identity card. Back or Escape closes details without resetting the search. |
| Registry insights | Select a state, status or incorporation-year chart bar to browse its records. |

A result identifies a record in the fictional dataset. Verify the full CIN before relying on a candidate. No actual MCA verification is performed.

## Browsing and accessibility

- Browse defaults to A–Z. A new query uses Best match. Changing filters preserves the selected sort. Pagination follows sorting.
- State, status, year, category and letter are combined with AND. Each choice count excludes just its own field from the filter conditions. Zero-result choices remain useful for conflict recovery. Unavailable letters are disabled.
- Category means a recognised word in the current registered name. It is inferred from the name, not an official industry classification. Former-name search still uses former names, while initial and category filters refer to current names.
- The filter trail shows progressive counts. Select an earlier stage to undo later filters or remove an individual clue with its × button. Clear filters retains the query. Reset all clears the query, filters, comparison and sort, while keeping the display preference.
- Cards and Table share the same result page of up to 12 unique CINs. Optional Name groups use the first two meaningful current-name words, with common legal suffixes and India omitted. The strongest result's group opens first. Groups do not imply company relationships.
- On phones, Filters expands a compact panel and shows the active count. The letter strip scrolls horizontally. Cards are the default and a deliberately selected table scrolls within its own region. Browser storage remembers Cards/Table only and has a safe fallback.
- Use Tab to reach controls, Left/Right or Home/End on the alphabet, Enter to search, / to focus search when outside inputs, and Escape to close details. Motion respects reduced-motion preferences.

## Architecture

```text
FileSure CSV (600 records)
       ↓
registry.mjs     Validate and preserve identity fields
       ↓
directory.mjs    Derive initial, category and name group
       ↓
search.mjs       Normalize → retrieve candidates → rank/evidence
similarity.mjs   Bounded edit distance (adjacent swaps supported)
       ↓
guide() + directory.mjs
       Combine filters → alternative counts → guidance/recovery
       ↓
Sort → paginate → optional grouping
       ↓
web/app.mjs      Cards/table, charts, profiles, comparison
identity.mjs     Shared/different attributes and text export
       ↓
index.html + styles.css (responsive UI)
```

The browser loads the CSV, validates it and builds searchable current/former name entries once. Exact normalized names and CINs take priority. Other queries use contiguous spacing adjustments, prefixes and bounded spelling comparisons. Each query term must match a distinct word in the same alias. Legal suffixes are expanded for search. Short-word corrections and Pkg for Packaging require another distinctive exact word in the alias. Candidate evidence explains the matched current or former name. Unique CINs prevent duplicate company results.

Guidance derives useful choices from remaining records. State, status and year can distinguish near-twins. A short one-word query may first suggest name categories. Filters never automatically select a company.

| File | Responsibility |
|---|---|
| data/companies.csv | Original fictional source, unchanged |
| data/evaluation.json | Measured search report consumed by insights |
| src/registry.mjs | CSV validation, unique CINs and typed record fields |
| src/search.mjs | Exact/fuzzy search, ranking, match evidence, inline clues and guidance |
| src/similarity.mjs | Bounded edit distance and option suggestions |
| src/directory.mjs | Category, alphabet, groups, combined filters, counts and sort |
| src/identity.mjs | Identity comparison and export |
| src/quality.mjs | Deterministic evaluation of the search engine |
| src/web/app.mjs | Application state, rendering, events, navigation and insights |
| index.html / styles.css | Semantic markup, original visual design and responsive styles |
| demo.mjs | Interactive command-line prototype |
| scripts/serve.mjs | Loopback-only development server |
| scripts/build.mjs / offline.mjs | Allowlisted public build and self-contained HTML preview |
| scripts/evaluate.mjs | Synthetic first-word typo evaluation |
| scripts/independent-evaluate.mjs | Nineteen separate unfamiliar cases |
| scripts/release-audit.mjs | Dataset profile and expanded retrieval evaluation |
| scripts/browser-smoke.cjs / browser-release.cjs | Existing and final browser tests |
| tests/ | Automated regression tests |
| docs/decisions.md | Development decisions and real mistakes/corrections |
| docs/release-report.md | Final verification, trade-offs, limitations and feature checklist |
| docs/EntityLens_Feature_and_Architecture_Reference.pdf | Complete feature and architecture reference |
| docs/EntityLens_Mobile_Access_and_Testing.pdf | Mobile access and verification guide |

## Verification

```powershell
npm.cmd test
npm.cmd run evaluate
npm.cmd run audit:search
npm.cmd run audit:release
npm.cmd run build
npm.cmd run offline
```

The original evaluation is unchanged at 600/600 exact CINs, 1,313/1,349 first-three synthetic typo hits and 1,349/1,349 anywhere. The expanded evaluation checks all exact names, all former names, combined filters, near-twins, additional mutations and negative inputs. See the release report for full results. The cases are AI-assisted and synthetic, not a third-party blinded evaluation or estimate of real-world accuracy.

Optional browser checks need Playwright only as a development tool. Install it with `npm.cmd install --no-save --package-lock=false playwright`, install Chromium with `npx.cmd playwright install chromium`, and run:

```powershell
npm.cmd run test:browser
npm.cmd run test:release
```

Build and generate the standalone preview first. The browser scripts also accept PLAYWRIGHT_MODULE and BROWSER_EXECUTABLE environment variables for a preinstalled Playwright module and browser. Tests intercept requests at a test origin to serve the real files, including a nested base path. The standalone test opens the actual HTML file. These are desktop and emulated touch tests. A physical phone, other browser engines, real screen readers and a public host still require checks.

## Deployment and scope

The included GitHub Pages workflow runs the tests, builds the site and deploys only the browser assets from dist when Pages is configured to use GitHub Actions. Keep the source repository public for review. Place authentic unedited AI chat exports in the repository's ai-chats folder, outside dist. Verify the live URL signed out.

Source data — https://careers.filesure.in/public/data/companies.csv

The supplied records are fictional. The browser runs searches locally, without external APIs, telemetry, login or payments. The CSV parser is intentionally designed for the supplied unquoted format. A real, larger or private registry would need a server-side indexed retrieval service, authenticated access when necessary, reliable data updates and richer validation. Category and identity maps represent name/search evidence only. Paid-up capital does not represent financial growth. The project has no artificial compliance scores or financial forecasts.
