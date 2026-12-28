# EntityLens development decisions

## Step 1 | Guided search

**Question.** If the user remembers a state and a year from different companies, how do we help without choosing the wrong company?

**Evidence.** Five records share the name Manthan Logistics Private Limited. Two active records are in Telangana, incorporated in 1997 and 2000. The 1994 record is in Karnataka.

**Decision.** Identify records by company number. Keep all name matches available. Ask only about fields that differ between remaining candidates. When filters conflict, show how many records would return if the user removed each filter. Let the user decide.

**Implementation.** The first version uses dependency-free JavaScript. The registry reader validates the supplied CSV. The search module returns data, and the terminal demo chooses how to display it. A browser interface can reuse the same search logic.

**Checks.** Run `node --test --test-isolation=none`. The tests cover all 600 identifiers, current and former names, and the eight pairs that share a current name, state and status. The demo currently accepts complete names and numbers. Partial and typo-tolerant search still need to be added.

## Step 2 | Development tools · 27 December 2026

| Tool | Why we chose it |
| --- | --- |
| VS Code | Edit the project and run commands in the same window. |
| Node.js 26.15.1 LTS | Run JavaScript and tests using a supported release with a built-in test runner. |
| npm 11.21.3 | It comes with Node.js and can lock package versions for repeatable installs. |
| Git 2.56.1.windows.2 | Track changes and restore earlier versions as the project grows. |

**Setup issue.** The prototype originally ran on a bundled Node 24 runtime. VS Code could find Git but could not find Node or npm. After installing Node 26 LTS, all three version checks worked in PowerShell. All eight prototype tests passed again on Node 26.15.1.

## Step 3 | Interactive answers and case handling

**What went wrong.** All eight search tests passed, but the demo printed a question and exited. When Sujith typed `delhi`, PowerShell treated it as a command. The filter also compared state names with exact casing.

**Fix.** The terminal now waits for a number or text. The search code ignores case and extra spaces while keeping original names for display. People can skip a clue or choose which conflicting filter to remove.

**Verification.** Eight new tests run the terminal demo itself. All 16 passed on Node 26.15.1. Entering `delhi` at the live prompt returned the Delhi company with number U42279DL2015PLC104384.

## Step 4 | Search beyond exact names

**Observation.** Sujith typed `maharaastra`, `rajistan` and `2002`. The same generic error appeared for all three, even though spelling mistakes and conflicting dates need different responses.

**Decision.** Keep exact matches first. If none exist, compare the words separately, allowing prefixes and reordering. Optimal string alignment distance counts a swapped adjacent pair as one edit. Short terms under four characters allow prefixes only. This makes our rules easy to test and explain. We did not benchmark Fuse.js.

**Recovery.** Ask before applying suggested state or status corrections. Show available years for an unknown year. A year found in another state can trigger conflict recovery. Approximate company numbers allow one edit and are explicitly labelled as suggestions.

**Measurement.** Run `node scripts/evaluate.mjs`. Across 1,349 synthetic cases (one deletion or adjacent swap in the first word of current and former names), the intended company appeared in the top three 1,313 times and somewhere in the results in all cases. The exact-only baseline retrieved none. Repeated names count once per company, and unchanged swaps are excluded. These results do not predict accuracy on real traffic.

## Step 5 | Browser product

**Decision.** Reuse the tested search modules directly in native browser JavaScript. For this public 600-record CSV, a database server, React build, and external API are unnecessary. This is a deliberate portability choice, not a claim that the architecture scales to the real FileSure registry. Node is used for local serving and tests, not for the hosted site's runtime.

**Interface.** A responsive search page pairs matching records with optional guided clues, filter conflict recovery, understandable labels and a two-record comparison. Company profiles display only fields present in the supplied CSV. Registry insights are calculated from those same records. The visual design is independent of FileSure's existing interface.

**Reliability and scope.** The static host needs no credentials. Record and search strings are rendered as DOM text rather than interpolated HTML. The local server binds only to loopback and serves an allowlist of files. Close CIN results remain tentative. An open static dataset is not confidential; this demo does not claim official record verification.

**Verification.** 26 automated engine/CLI regression tests passed. Browser smoke checks in Edge at 1440, 390 and 320 CSS pixels exercised guided search, filter recovery, old-name matching, misspelled CIN, compare, profiles, invalid/long/empty queries, help/insights navigation, and narrow-screen overflow. The files were served by browser request interception in the restricted test environment; actual localhost and public HTTPS deployment still require a user-side check.

## Step 6 | Review and release polish

**Observed in Sujith's local screenshots.** A filtered browse showed "All records" even when only one record was visible. The welcome banner also remained large after typing a search, pushing the results down. Guided state choices were in source-record order rather than an easy-to-scan order.

**Fix.** Display "Filtered results" and the count before filters when relevant, compact the search banner after submission, sort guided states/statuses by count then name and years chronologically, make CIN text more readable, add a separate Clear search control, and add Copy CIN in profiles. Clearing search keeps filters; clearing filters keeps the query. Close-match profiles repeat the verification warning and the copy button reports failure if browser clipboard access is denied.

**Verification.** 28 automated tests passed, including all state/status combinations and all 600 records under their own state/status/year filters. The Edge browser smoke run passed original journeys plus compact/clear-search behavior, filtered-result labels and actual clipboard copying on an intercepted HTTPS test origin. No horizontal overflow at 390/320 CSS pixels. Sujith confirmed localhost worked before these final refinements; the revised files still need a local refresh and public deployment check.

## Step 7 | Final differentiators

**Decision.** Add useful evidence and outputs rather than payment, login or chatbot features. Each search result retains the exact evidence used by the matcher: source name, actual prefix or spelling substitutions, and exact/one-edit CIN state. An expandable explanation derives from those fields; it never invents a certainty percentage.

**Identity workflow.** The comparison summary identifies equal and unequal supplied attributes and asks the user to verify the full CIN. A downloadable UTF-8 plain-text identity card includes every source attribute and an explicit fictional-data disclaimer. Choosing a downloadable text file avoids PDF dependencies and works with ordinary text editors.

**Evaluation.** The generated report is kept in data/evaluation.json, not hard-coded into the UI. The offline evaluation measures 600/600 exact CIN lookups, 1,313/1,349 synthetic typo cases within the top three and 1,349/1,349 anywhere. A regression test recomputes it and detects a stale report. These are synthetic retrieval measurements, not real-world accuracy or verification. No external services are used.

**Checks.** 33 automated tests passed. The new tests cover actual evidence, exact versus prefix/typo classification, near-twin explanations, all 600 downloadable identity card contents, and reproducibility of the report. The optional Playwright script tests the UI with locally intercepted assets, including the actual downloaded file, clipboard, report, match evidence, comparison and responsive layouts. Physical phone and public-host checks remain separate release tasks.

## Step 8 | Visual identity map and motion polish

**Decision.** Keep the primary results list and guided questions as the default. Add an optional, collapsed visual map only when a query returns multiple matches. It shows the current results page, not invented corporate relationships. Former-name matches have a separate labelled treatment and each node opens its supplied company profile.

**Accessibility-oriented design.** Added native CSS micro-interactions (170–270 ms), focus feedback, selected-card feedback, loading placeholders, and wider mobile touch controls. Motion is only enabled when the user has not requested reduced motion; there is no artificial delay, looping animation or extra runtime library. The mobile search input is at least 16px to avoid automatic zoom in browsers that use that threshold.

**Verification.** All 33 regression tests passed again. The browser smoke test was expanded to open historical-name profiles from the map, check map layout at 390px and 320px, and verify animations are disabled with a reduced-motion preference. Desktop and 390px screenshots were inspected. The actual phone and public URL remain to be checked.

## Step 9 | Search-first redesign and interactive graphs

**User feedback.** The initial interface felt clumsy and needed a stronger first impression, better typography, clearer buttons and more useful graphs. The goal remains company search rather than a full company intelligence platform.

**Design.** Kept the landing experience and search on the same page so nobody must pass a splash screen. Introduced a lighter green palette, clearer example searches, a compact horizontal filter toolbar, more prominent company profile actions, and a two-column result layout on wider screens that stacks on narrow screens. Existing animations remain brief and respect reduced-motion preferences.

**Charts.** Status and state distributions now act as filters. An incorporation-year chart uses actual registration dates, with a decade selector. Selecting a bar starts a new browse using only that category; the previous query and filters are cleared deliberately. No historical financial growth or affiliation claims are made.

**Verification.** The 33 engine/product tests continued to pass. Browser smoke checks include chart-to-search navigation (Active, Delhi and 2024), decade selection, and responsive layouts, in addition to the prior search, map and accessibility-related checks. Desktop and simulated mobile redesign screenshots were inspected. Physical phone testing and the public deployment still need confirmation.

## Step 10 | Spacing failures, comparison and progress

**Failure.** The original test set looked strong on first-word typos but missed a different error. Joining the first two words hid the intended record for all 600 registered names and all 90 former names. An input containing any digit was also routed to CIN matching.

**Change.** Check a contiguous prefix with spaces removed against one stored name at a time. Preserve the matching name as evidence. Only route inputs with at least four digits into number lookup. Keep incomplete or one-edit CIN matches visibly tentative. Independent filters can be extracted from an input such as “Manthan Logistics Telangana 1997” and removed later.

**Regression.** An early change discarded longer alternatives after detecting a corrected legal name. The existing browser test for “Harbourly Electrcials Pvt Ltd” found only three candidates instead of four. Removing that extra filter preserved the alternatives. The case is now covered by a separate regression test.

**Interface.** The opening animation illustrates one reproducible search. The progress strip recomputes counts from candidates and selected filters, in selection order. The 1997 and 2000 Telangana records share a name, state and status. Displaying former names, CIN endings and capital next to the years lets a user distinguish them before scrolling. Users can compare both without reselecting them. Motion respects reduced-motion preferences.

**Checks.** All 40 Node tests passed. Browser coverage includes the five-to-two-to-one path, conflicts, exports, disabled motion, loading failures, inline filters, and viewport widths from 320 to 1440 CSS pixels. These are simulated browser checks. The test suite does not validate a public host or a physical handset.

## Step 11 | Release review and unfamiliar queries

**Baseline.** Copied the actual updated D:\EntityLens project into a separate review workspace, preserving the user's Git repository and prior project. The later build already contained the animated architecture illustration and narrowing progress strip.

**Fresh-query review.** Used 19 new hand-selected inputs with expected CINs from the CSV, including reordered terms, second-word spelling errors, prior names, concatenated names, typed state/status/year, partial/full CIN, and two negative queries. 17 passed initially. A spaced CIN had its embedded year incorrectly interpreted as a filter in the browser input pipeline. The engine itself could match the spaced CIN, so testing only the search function had missed the integration flaw.

**Correction.** Preserve identifier-shaped inputs before extracting separate inline clues; repair a malformed regular-expression escape in the clue parser. Added a regression covering spaced full CINs for every one of the 600 records and a partial example. Fresh review now passes 18/19. The remaining miss, informal sector shorthand "Pkg", is outside the supported legal suffix abbreviations; typing "Packaging" or the CIN is the recovery. The evaluation is AI-assisted and not a blinded third-party assessment.

**Visual refinement.** The initial animation made the real example counts temporarily invisible. Reduce the animation duration and keep counts legible throughout, retain reduced-motion handling, define CIN in the opening description, and keep a fictional-data label visible on narrow screens.

**Final verification.** 41/41 Node tests passed; the browser smoke suite passed after resetting to the opening state between the new spaced-CIN check and the example-search journey. Rechecked desktop and simulated 390px screenshots; the animated example counts were visible immediately. The static build produced the nine allowlisted browser assets. Real HTTPS deployment and a physical mobile test are still outstanding.

## Step 12 | Final user-directed refinement

The final brief asked for a focused, maintainable, mobile-friendly release. The current D:\EntityLens tree was copied and backed up before edits. Baseline verification returned 41/41 tests and 18/19 unfamiliar-query cases.

**Architecture.** Keep the original browser-only search core and add one pure directory module for derived name attributes, filter counts, grouping and sorting. Sort before pagination. Group only when useful and keep the strongest result visible. Inferred categories use the complete current-name words found in the supplied fictional records. No ownership or official industry inferences are made.

**Interface.** Merge filter chips and the existing progress strip. Place layout and sort in the results toolbar. Collapse filters on phone screens. Keep comparison and identity map optional, name/CIN prominent, and maintain a reduced-motion fallback. The first browser pass found that the extra shared-name disclosure competed with match evidence; replacing it with a plain count removed the unnecessary interaction. The browser also exposed an animation affecting evidence access, corrected by limiting the disclosure animation. Shorten the mobile comparison explanation and retain a reachable close action. Back closes an open dialog while leaving the current search intact.

**Search correction.** The expanded audit uncovered nine Agro deletion misses. A short-term edit is permitted only when another distinctive word exactly matches in that same alias. Support Pkg as an explicit Packaging abbreviation using the same guard. The old independent miss is now resolved and negative weak queries remain empty. The original quality report still agrees with the recomputed evaluation.

**Verification.** 48/48 Node tests, 19/19 original unfamiliar-query checks, and 2,626/2,626 positive and 72/72 negative expanded probes passed. Both browser suites passed, including independently emulated touch-device journeys, layout rotation, delayed/invalid data, restricted storage, production assets served at a test base path, and a standalone file preview. See release-report.md for detailed measurements and known limitations. A public URL and physical phone are still pending. Development concludes with the verified release package; deployment and authentic chat exports are separate steps.

