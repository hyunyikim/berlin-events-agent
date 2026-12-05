---
name: run-to-sheet
description: Copy one Berlin events agent run (a apps/agent/runs/*.json file) into the "berlin-events-agent-eval" Google Sheet as a new review tab, laid out like the existing run tabs (y/n dropdown, failure-category checkboxes, filter). Use this whenever the user wants to add, export, push, upload or copy a run, its events, or "this data" into the eval sheet / Google Sheet / spreadsheet for review, even if they don't say "tab" or name the file.
---

# Run → eval sheet

Each agent run is saved as `apps/agent/runs/<runName>.json`. The user reviews each run by hand in the eval sheet: one tab per run, one row per event. They mark each row y/n and tick failure categories, and the **Summary** tab compares the rounds. This skill adds a new run as a tab the user can review straight away.

- Spreadsheet: `berlin-events-agent-eval`, id `1yF1AGV2JnN2EXDrcthBz-uV0kgPvFCxmwHihrKMe2y8`
- Link to a tab: `https://docs.google.com/spreadsheets/d/1yF1AGV2JnN2EXDrcthBz-uV0kgPvFCxmwHihrKMe2y8/edit#gid=<sheetId>`
- Non-run tabs: `How to use`, `Summary` (and `Data Sources`, if it exists). Every other tab is a run tab.

## Before you start

Load the `anthropic-skills:google-workspace` skill and the Sheets tools (`get_spreadsheet`, `get_values`, `update_values`, `update_spreadsheet`). Both write tools parse input the way the Sheets UI does, which is why the script below prefixes dates with `'`.

## Steps

### 1. Pick the run file

Use the file the user names or has open. If they don't name one, use the newest file in `apps/agent/runs/`: the names are timestamps, so the last one in alphabetical order is the newest. Say which file you picked.

### 2. Read the sheet

- `get_spreadsheet` with `fields: ["sheets.properties", "sheets.basicFilter.range"]`.
- The **template** is the run tab with the highest `index`, i.e. the most recent one. Copying it carries forward any formatting or columns the user has added since.
- Read the template's header with `get_values` on `'<template>'!1:1`, and its column A (`'<template>'!A:A`) to count its data rows.
- **Check for duplicates:** read `A2` of every run tab. If one already holds this `runName`, stop and ask the user whether they still want another tab.

Expected header for columns A–M: `run, week (from → to), event title, start date, end date, start time, venue, category, link, source, description, good? (y/n), what's wrong`. Every column after M is a failure-category checkbox. If A–M look different, stop and show the user the difference, because the script writes values in a fixed order.

### 3. Build the rows

```bash
python3 .claude/skills/run-to-sheet/scripts/build_rows.py apps/agent/runs/<file>.json \
  --checkbox-cols <number of header columns after M> --out <scratchpad>/rows.json
```

The output gives you `count`, `tabDate` and `rows`. The description column uses `summaryEn`, because some sources are German and the reviewer reads English.

### 4. Create the tab (one `update_spreadsheet` batch)

Let `n` = `count`, `T` = the template's data-row count (rows in column A minus the header), `new` = a fresh `sheetId` (for example, a 6-digit number not already in use). Send these requests, in this order:

1. `duplicateSheet`: `sourceSheetId` = template, `newSheetId` = new, `insertSheetIndex` = template index + 1, `newSheetName` = `<tabDate> v<k>`, where `k` = number of run tabs + 1 (e.g. `2026-11-29 v2`).
2. If `T > 1`: `deleteDimension` ROWS `startIndex: 2, endIndex: T + 1`. This keeps only row 2, which serves as the format row.
3. If `n > 1`: `copyPaste` from row 2 (`startRowIndex 1, endRowIndex 2`, all header columns) to `startRowIndex 2, endRowIndex n + 1`, with `pasteType: "PASTE_NORMAL"`. This copies the dropdown, checkboxes and formatting down to every row.
4. `setBasicFilter` on the new tab, using rows `0` to `n + 1` and the same columns as the template's filter.

Building the tab from one format row works for any number of events, larger or smaller than the template. That's why we don't keep the template's rows.

### 5. Write the values

Send `update_values` with range `'<new tab>'!A2:<last header column><n + 1>` and `values` = `rows`. Send the rows exactly as the script printed them. The `""` cells clear the review columns copied from the template.

### 6. Verify

Call `get_spreadsheet` with `includeGridData: true` and these ranges: `'<new tab>'!D2:F3` and `'<new tab>'!A<n + 1>:<last col><n + 2>`. Check:

- The dates are `stringValue`, not numbers.
- Row `n + 1` is the last event, and row `n + 2` is empty.
- The checkbox cells have `BOOLEAN` validation.

### 7. Report

Link the new tab, and give the number of events and the tab name. Say that you didn't change **Summary** or **How to use**, and offer to add the new round to Summary once the review is done.
