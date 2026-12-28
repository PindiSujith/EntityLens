# EntityLens | Final release review

28 December 2026 — final development iteration

## Scope and baseline

FileSure asks for a small company-search application covering 600 fictional records. The evaluation prioritises correct identity retrieval, reliable filters and usable presentation. The final review keeps the original search workflow and the dependency-free browser runtime. The existing project was copied from D:\EntityLens into a writable review workspace. A timestamped backup was made before edits. The original repository and chat exports were untouched.

The CSV SHA-256 is FAD7D590EC092E0FD3C67A2CD499B39F7E7A84906CFC5357FDE6277B1A572E09, identical to the original local source.

## Dataset analysis

| Characteristic | Measured value |
|---|---:|
| Records and unique CINs | 600 |
| Distinct literal registered names | 424 |
| Repeated registered names | 132 |
| Records with repeated registered names | 308 |
| Records with former names | 90 |
| Former names matching a current name after normalization | 53 |
| Groups sharing name, state and status | 8 (16 records) |
| Distinct current-name initial letters | 25 (X unavailable) |
| Distinct recurring business words | 12 |
| States | 10 |

All eight same-name/state/status pairs are distinguished by incorporation year. Common prefixes and business words recur across the registry; they are not identifiers or evidence of corporate relationships.

| Name word | Count | Name word | Count |
|---|---:|---|---:|
| Agro | 54 | Chemicals | 65 |
| Electricals | 48 | Foods | 41 |
| Healthcare | 53 | Infra | 47 |
| Logistics | 37 | Packaging | 48 |
| Software | 38 | Steels | 61 |
| Textiles | 60 | Trading | 48 |

| State | Records | State | Records |
|---|---:|---|---:|
| Delhi | 70 | Gujarat | 67 |
| Karnataka | 62 | Kerala | 52 |
| Maharashtra | 60 | Rajasthan | 65 |
| Tamil Nadu | 52 | Telangana | 45 |
| Uttar Pradesh | 70 | West Bengal | 57 |

Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85. The current-name suffix patterns are Private Limited (331), India Private Limited (159), Limited (58), India Limited (32), (India) Private Limited (16) and (India) Limited (4).

## Before and after

| Check | Starting version | Final version |
|---|---:|---:|
| Node regression tests passed | 41/41 | 48/48 |
| Original unfamiliar-query evaluation | 18/19 | 19/19 |
| Old first-word synthetic typo cases retrieved anywhere | 1,349/1,349 | 1,349/1,349 |
| Old first-word synthetic typo top 3 | 1,313/1,349 | 1,313/1,349 |
| New mutation/evaluation positives retrieved anywhere | 2,617/2,626 | 2,626/2,626 |
| New negative queries with no result | 72/72 | 72/72 |
| Original browser smoke suite | Passed | Passed |
| Extended browser suite | Not present | Passed |

### Expanded evaluation

The script scripts/release-audit.mjs accepts an optional path to the original version. Identical probes were run against both versions. A deterministic 60-record sample uses mutations of business words, supplementing the older first-word tests. Every expected identity is checked by CIN.

| Positive case type | Cases | Rank 1 | Top 3 | Top 5 | Anywhere |
|---|---:|---:|---:|---:|---:|
| Exact CIN | 600 | 600 | 600 | 600 | 600 |
| Registered name | 600 | 417 | 588 | 600 | 600 |
| Former name | 90 | 35 | 84 | 90 | 90 |
| State + status with name | 600 | 592 | 600 | 600 | 600 |
| Near-identical twins + year | 16 | 16 | 16 | 16 | 16 |
| Business word character deletion | 60 | 45 | 58 | 60 | 60 |
| Insertion | 60 | 45 | 58 | 60 | 60 |
| Substitution | 60 | 45 | 58 | 60 | 60 |
| Adjacent swap | 60 | 45 | 58 | 60 | 60 |
| Missing first space | 60 | 45 | 58 | 60 | 60 |
| Extra spaces | 60 | 45 | 58 | 60 | 60 |
| Legal suffix abbreviations | 60 | 45 | 58 | 60 | 60 |
| Mixed casing | 60 | 45 | 58 | 60 | 60 |
| Punctuation variants | 60 | 45 | 58 | 60 | 60 |
| Reordered words | 60 | 45 | 58 | 60 | 60 |
| Partial name | 60 | 24 | 50 | 57 | 60 |
| One-edit CIN suggestion | 60 | 60 | 60 | 60 | 60 |

Negative checks: all 60 sampled two-edit CINs and 12 unrelated/symbol/overlong examples returned no results. Zero unexpected-only results in the expanded audit. Multiple-candidate cases remain: 352/600 registered-name inputs, 56/90 former-name inputs, 18/600 name + state + status inputs, and 54/60 partial-name probes. An intended record appearing below rank 1 can be legitimate ambiguity. The tests do not measure precision across all suggestions; extra candidates may exist. No claim of universal search accuracy is made.

The baseline missed nine deletion queries (Agro → Ago). The old independent review missed the sector shorthand Pkg. The final search permits a one-edit three-character term targeting a four-character word, and explicit Pkg → Packaging, only if a second distinctive word exactly matches the same alias. The new tests verify that Ago, Ago Private Limited and Pkg India do not create unguided hits. Earlier first-word evaluation scores are unchanged.

## Automated and browser verification

All 48 tests pass, including the seven final regression tests for category inference, alternate counts, stable sorting, grouping, short-word corrections and invalid data. The existing browser smoke suite passes its search, guidance, conflict, former-name, tentative CIN, comparison, profile, export, insights, reduced-motion and layout checks.

The extended browser suite separately passes:

- Source and production build at a nested test URL (1440px desktop).
- Standalone HTML opened directly via file URL.
- Touch-mode layouts at 320×640, 375×812, 390×844 and 768×1024, including rotation, filter selection, comparison, back navigation, and reduced-height search.
- Restricted and malformed localStorage, delayed CSV, malformed CSV, and evaluation-report outage.
- Card/table identity parity, sortable headings, pagination, group expansion and cross-group comparison.
- Keyboard navigation and visible focus, query highlight, and no unexpected page errors or horizontal page overflow in tested journeys.

Representative widths from the original smoke suite include 320, 375, 390, 768, 820, 1024, 1366 and 1440 CSS pixels. Screenshots of landing, search, table, grouping, mobile comparison, landscape and insights were inspected. The ten production assets and standalone preview were regenerated after the final UI change. Playwright used Chromium via locally installed Microsoft Edge. Real host latency, Safari/Firefox, actual OS keyboard and a physical handset are outside these simulated checks.

## Final feature checklist

| # | Improvement | Implementation / verification |
|---|---|---|
| 1 | Alphabetical browse | Browse starts A–Z, new search uses best match; unit and browser tests |
| 2 | A–Z index | Current names, counts, keyboard and scroll, X unavailable; tested |
| 3 | Name grouping | Existing page identities grouped by meaningful current words; tested |
| 4 | Name categories | Recognised current-name word field, explicit inference label; tested |
| 5 | Sort | Relevance, A–Z/Z–A, newest/oldest, capital high/low; tested |
| 6 | Card / compact table | Shared result pipeline and sortable columns; tested |
| 7 | Motion | Short transitions and reduced-motion support; tested/inspected |
| 8 | Dynamic counts | Each option ignores its own filter and uses other filters; unit tests |
| 9 | Guided suggestions | Relevant category or state/status/year choices, skip available; tested |
| 10 | Breadcrumb trail | Step counts, rollback and individual removal; tested |
| 11 | Match highlighting | Marked stored name, former name or exact/partial CIN evidence; tested |
| 12 | Collapsible groups | Native details; best group open, current-page counts; tested |
| 13 | Sticky result controls | Compact desktop/mobile toolbar, no sticky toolbar in short landscape; tested |
| 14 | Similar-name counts | Duplicate names and same state/status counts from complete registry; tested/inspected |
| 15 | Empty / mismatch states | Contextual recovery, excessive input, slow/data failure; tested |
| 16 | View preference | Cards/table local preference, invalid and blocked storage safe; tested |
| 17 | Keyboard and accessibility | Native controls, labels, focus restore, Escape, slash, reduced-motion, touch; automated/visual checks |

Also: mobile collapsible filters with active count, responsive search, mobile-friendly comparison, Reset all, retained search when closing details, browser Back closes an open modal, original favicon and per-view page titles. Shareable search URLs were considered and omitted to keep the release small and avoid leaking queries into URL histories/logs.

## Independent product review

**First-time customer.** Search and example chips are prominent. All 600 records can also be browsed without a query. Filters are collapsed on narrow screens. The page discloses fictional data, displays the legal name and CIN first, gives former-name evidence and helps avoid choosing the wrong company. Optional table, groups, identity map and analytics remain secondary. The comparison explanation was shortened so actual attributes appear earlier on mobile.

**Three-hour assignment interviewer.** The main story is identity resolution, not feature quantity. Use the search, near-twin guidance, a conflict/recovery example, and an unfamiliar former-name typo to demonstrate. The code keeps a single source of truth for results and pure search/filter helpers. No additional framework, API, account system, database, API keys or artificial progress graphs were added. The completed project is larger than the minimum brief, so the candidate should show only relevant optional functionality during the video.

## Decisions and limitations

- Client-side search is appropriate for a public sample of 600. With millions of companies, indexed server-side retrieval, cache/version tracking, access control and measured ranking/data quality would be required.
- Names are not unique. Current and former names can legitimately overlap. Fuzzy ranking is a deterministic heuristic, not a statistical confidence or verified identity. Partial number suggestions are explicitly tentative.
- The CSV has only seven columns. There are no official industries, directors, filings or financial time series. Group and category labels are inferred from names, capital is a supplied snapshot, and charts count registry records.
- Group counts cover only the current 12-record result page, and grouping may reorder items visually within that page while retaining the first-ranked group. Saved view preference is limited to Cards and Table.
- Page Back closes a profile/comparison and preserves current state in the open document. Reloading starts fresh except for the stored view. Full search history / forward reconstruction and shareable filtered links are intentionally outside scope.
- Browser checks exercise touch emulation, layout and keyboard focus. They are not comprehensive WCAG conformance or a physical-device certification.
- Fictional records and a static public registry do not require Cloudflare challenges or credentials. The host's HTTPS and anonymous access must be checked after deployment.

## Files and delivery

New source: src/directory.mjs, tests/directory.test.mjs, scripts/release-audit.mjs, scripts/browser-release.cjs. Updated source: index.html, styles.css, src/search.mjs, src/web/app.mjs, package.json, scripts/serve.mjs, scripts/build.mjs, scripts/offline.mjs, scripts/independent-evaluate.mjs. Updated documentation: README.md and docs/decisions.md. New documentation: this report; a separate interview guide was created for private preparation and later removed from the public repository. Original CSV, original evaluation JSON, CLI, earlier tests and GitHub Pages workflow remain intact. The release includes generated dist and standalone HTML (both ignored by Git), plus a safe local installation helper in the delivery archive.

## Submission checklist (separate phase)

1. Back up D:\EntityLens and install the reviewed source. Run the tests and browse it on the laptop.
2. Create a public GitHub repository dedicated to EntityLens. Push the source and real original Markdown AI chat exports under ai-chats. Keep the CareerIQ repository separate.
3. Enable GitHub Pages with the included Actions workflow, verify anonymous access and check the live URL on an actual phone in both orientations. Verify the site's base path, search, filters, comparison, navigation and files.
4. Open each chat export and verify the user's own messages in full. Share the real conversation links as instructed by FileSure. Do not reconstruct or edit chat transcripts.
5. Record a natural screen-sharing and camera video of approximately five minutes (maximum ten), explaining the actual work and a genuine AI error and correction in your own words. Use the interview notes to learn, not to read out a script.
6. Submit the live link, public code repository, chat exports/links and video through the FileSure submission page before 29 December 2026, 11:59 pm IST.

The public repository, deployment, actual phone check, original AI chat exports, video, and submission are pending and were not performed during development.
