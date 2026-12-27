# Company search · Step 1

A terminal demo of guided company identification using the 600 fictional companies from the FileSure assignment. Tested with Node.js 24 and 26.15.1. No package installation required.

Run these commands from the project directory in PowerShell.

```powershell
node demo.mjs
node demo.mjs "Manthan Logistics Pvt Ltd" Telangana
node demo.mjs "Manthan Logistics Pvt Ltd" Telangana 1994
node demo.mjs "Udayan Healthcare Limited"
node --test --test-isolation=none
```

The optional arguments are a name or company number, state, year and status, in that order. Use quotes around multiword values and leave a space between arguments.

When you see "Your choice", enter a listed number or the text of an option and press Enter. Try `delhi` after searching for Udayan Healthcare Limited. Type `skip` to leave a clue unanswered, or `q` to quit. If filters conflict, select which one to remove. When PowerShell shows its own prompt again, start a new search with `node demo.mjs`.

## How the example works

The name brings back five companies. Two are in Telangana. Both are active, so asking about status cannot separate them. Their incorporation years are 1997 and 2000. A user who remembers 1994 can keep the year and clear the state, or keep Telangana and clear the year. The search never changes a clue on its own.

## Where to make changes

- `data/companies.csv` contains the fictional records. The company number identifies each record, even when names repeat.
- `src/registry.mjs` checks the seven unquoted CSV fields and extracts the incorporation year. Quoted CSV inputs require a more general parser.
- `src/search.mjs` contains name normalization, exact lookup and the order of the optional questions. The guide keeps matching records visible and suggests only filter removals that restore results.
- `demo.mjs` prints the results without a browser.
- `tests/search.test.mjs` checks the supplied records and example journeys.
- `tests/demo.test.mjs` runs the terminal program with scripted answers to check the prompts and results.

Partial and misspelled queries, the browser interface and deployment are future steps. The demo currently takes exact names, including common Pvt Ltd abbreviations, and exact company numbers.
