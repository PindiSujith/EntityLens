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
