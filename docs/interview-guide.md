# EntityLens | Learn the project before the interview

These are study notes and exercises. Explain the project in your own words during the video and live interview.

## 1. The problem

FileSure's company search is useful to professionals who need reliable company identity. People may know an old name, a misspelled name or an incomplete CIN. Several companies can have exactly the same name. The supplied 600 records are fictional, which makes a small local demonstration possible.

The goal of EntityLens is to help a user find plausible records and distinguish them. Think of search as finding candidates, and identification as comparing evidence before choosing one.

## 2. Why the tools are appropriate

| Tool | Job | Reason |
|---|---|---|
| HTML | Page structure and controls | Standard accessible forms, tables and dialogs |
| CSS | Design and responsive layouts | No heavy UI library needed for the existing design |
| JavaScript ES modules | Search and interactions | Runs directly in the browser, functions can also be tested in Node |
| CSV | Source data | Exactly what FileSure supplied, small and public |
| Node.js | Development server, build and tests | Same language across browser and development |
| Node test runner | Regression tests | Included in Node; no separate testing framework |
| Playwright / Edge Chromium | Browser automation | Exercises real DOM, keyboard and simulated touch interactions |
| Git and GitHub Pages | History and proposed deployment | Reviewable code and a static site that can be opened anonymously |

There is no database server or runtime AI service. A relational database or dedicated search index would have more value with a large changing registry, private data or a backend API.

## 3. Know the skeleton

```
EntityLens/
  index.html              page structure
  styles.css              layout, palette, animations, breakpoints
  data/
    companies.csv         original seven-column registry
    evaluation.json      measured quality report
  src/
    registry.mjs          validates the CSV
    similarity.mjs        spelling edit distance
    search.mjs            candidate retrieval, relevance and guidance
    directory.mjs         category, initial, filter counts, sort, groups
    identity.mjs          comparison and export
    quality.mjs           repeatable evaluation
    web/app.mjs           state, events and DOM rendering
  demo.mjs                command-line prototype
  tests/                  pure logic and regression tests
  scripts/                server, build, offline, evaluations, browser tests
  docs/                   decisions, release report and these notes
  .github/workflows/      Pages deployment workflow
  ai-chats/               original Markdown conversation exports
  dist/                   generated public browser assets
```

Remember that the project folder is D:\EntityLens. F:\CareerIQ is a separate project and must not be touched.

## 4. Trace a real example

Enter Manthan Logistics Private Limited. The browser reads the query, checks for separate state/status/year clues, and uses the search engine to find five matching names. It keeps the CIN of each company. The guided panel asks for the state.

Choose Telangana. The same five original candidates are filtered to two companies. The remaining two share a name, state and status. The app asks for the year and provides distinguishing details such as former name and CIN ending. Compare the two and select the year if known. If the user chooses 1994 alongside Telangana, there are no results. The app works out which filters could be removed to recover.

This journey illustrates both relevance and safe identity selection. At any stage, the user may skip a question and compare records.

## 5. Algorithm concepts

**Normalization.** The input and stored names are normalized for searching. Case, punctuation, extra spacing and common legal suffix variations become comparable. The stored name displayed to the user stays as supplied.

**Exact search.** The strongest evidence is a matching full CIN. Exact normalized current and former names rank ahead of fuzzy candidates. An exact company name can return several legal entities; a CIN is the unique identifier in this dataset.

**Fuzzy search.** The engine considers prefix matches and a bounded edit distance. An insertion, deletion, substitution or swap of adjacent characters counts as an edit. It matches each entered word to a separate word of one name. An exact word costs less than a prefix or typo. The lowest score wins, with remaining word count and current-name preference as secondary signals.

**Spacing and abbreviations.** Joined words are recognized by comparing contiguous letter sequences in a single name. Standard Pvt/Ltd expand for normalization. A three-letter term such as Ago may match a four-letter word such as Agro only if another distinctive exact word matches. Pkg is an explicitly supported abbreviation for Packaging under the same guard.

**Old names.** Each old name is indexed as an alias of the same CIN. A match on an alias displays the current registered name as the result and explains the former name that matched. The engine does not combine a current-name word and an unrelated former-name word into one false match.

**Duplicates and near-twins.** Results are deduplicated by CIN. A shared name is evidence of ambiguity, not of related ownership. The eight same-name/state/status pairs in this data require more details, including the incorporation year.

**Company numbers.** Full matching CINs are exact. A sufficiently long first/last fragment can be suggested. A full-sized typo with one edit can be suggested. Those suggestions are tentative; the user should check the full number.

**Filtering and counts.** All selected filters apply together. To count how many records an alternative state would return, temporarily ignore the state filter, keep every other filter, then count records by state. This works even when a current combination has no results.

**Category and alphabet.** Both derive from the current registered name. Twelve known business words are recognized as complete name tokens. No official sector classification is implied. A record with a matching old name may be excluded if its current name begins with another letter.

**Sort, paginate and group.** Filter first, then sort the full results, then take up to twelve per page. A chosen table view uses these exact records. Name groups partition those page records by meaningful current words. Group counts are page-specific.

**State.** app.mjs keeps the query, filters, their application order, skipped questions, sort mode, page, view and selected comparison CINs together. A renderer derives the UI from that state. Closing a profile does not reset it. Only card/table preference persists through a reload.

## 6. Evidence from the work

- The first review had 41 Node tests passing, but unfamiliar search cases were 18/19. Pkg was not supported.
- An expanded audit exposed nine missed Ago queries after deleting one letter in Agro.
- The correction was deliberately narrow. Another exact distinctive word is required before applying a short correction or Pkg expansion.
- After the correction, 48/48 unit tests passed, the older 19-case audit passed, the 2,626 positive probes retrieved their intended CINs, and all 72 negative cases returned zero matches.
- The top-result counts are lower for identical and ambiguous names. That is expected; do not describe retrieval as 100% real-world accuracy.
- Browser testing found a duplicate disclosure on a card and an animation that delayed the evidence panel. The final card uses a plain shared-name count and one Why this match? disclosure. The animation was narrowed and tests rerun.
- Earlier development caught separate-clue parsing treating a year inside a spaced CIN as a filter. It was corrected and all spaced CINs were regression-tested.

Use the original conversations and docs/decisions.md to verify which actual instructions and corrections you contributed. Don't invent an AI mistake or claim you manually performed a test that was automated. If asked about AI assistance, describe what you actually did, what the code demonstrated, and how you checked it.

## 7. What could fail in production?

Real names may contain formats and aliases missing from this dataset. Fuzzy queries may return extra candidates. The supplied CSV parser rejects unexpected quoted formats. A browser may have a slow/failed data request or storage restrictions. The page provides feedback/retry and guards storage access.

For millions of records, the current browser approach becomes inefficient. An indexed backend could use normalized names, exact CIN indexes, token matching, trigram candidates and measured fuzzy ranking, paginated responses and access controls. Update and provenance tracking would become essential. Validate against real query logs and labelled relevance judgments. These are future architecture considerations, outside this take-home.

## 8. Live change practice

Practice in a separate branch or copy. Verify behavior after each change.

| Change an interviewer might ask for | First file to inspect | What to check |
|---|---|---|
| Show 20 records per page | src/web/app.mjs (PAGE_SIZE) | Pagination and identity map; update tests with justified expectations |
| Add a new recognized category | src/directory.mjs | Complete-word inference, unknown categories, filter count tests |
| Change which guide question appears first | src/search.mjs or suggestion() in app.mjs | Ambiguous records and skip behavior |
| Change the mobile filter arrangement | styles.css | 320px and landscape layout, focus, touch targets |
| Add a field to the comparison table | app.mjs openCompare and identity.mjs | Only use an actual field in the data |
| Tighten fuzzy matching | similarity.mjs and search.mjs | Run the old and expanded evaluation, inspect regressions |
| Change the main green | CSS variables in styles.css | Contrast, buttons, hover and focus |
| Change page title or copy | index.html and navigate() in app.mjs | Correct titles after navigation and Back |

Try explaining the journey without looking at the implementation first. Then open the relevant module and locate the function. The interviewer is checking that you can make a reasoned change and use tests to check it.

## 9. Prepare the demonstration

Use a few short personal cue points, not written narration:
- Problem and audience.
- One unfamiliar example plus the Manthan narrowing journey.
- Where the CSV enters and how candidates flow into filters and sorting.
- Why the static architecture fits 600 records.
- An actual mistake, its evidence, the correction and the rerun.
- What the project cannot verify.

Practice once on a laptop and once on your actual phone after hosting it. Use the release report for accurate figures. FileSure requests camera on, screen share, about five minutes and a ten-minute maximum. Speak naturally.
