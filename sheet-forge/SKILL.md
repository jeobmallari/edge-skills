---
name: sheet-forge
description: Use when the user asks to create or generate a spreadsheet, Excel file, table, or structured document — an event program, a run of show, a checklist, a schedule, a budget, a list — and wants it as a downloadable .xlsx file.
metadata:
  homepage: https://github.com/jeobmallari/edge-skills
---

## Instructions

Call the `run_js` tool with these exact parameters:
- script name: index.html
- data: a JSON string with ONE field:
  - content: String. The entire document, written as line-based text in the format below.

### Content format — follow it exactly

Only these four line types exist:

- `TITLE: ` — the document title. One line, put it first.
- `SHEET: ` — starts a new sheet tab named exactly after the colon. Use at most 3 tabs.
- `H: ` — a bold section header.
- `ROW: ` — one data row. Separate cells with ` | `.

Blank lines and lines starting with `#` are ignored.

### Rules

- Keep the whole document under 60 lines.
- Every cell is short: max 2 sentences.
- Match the user's language and tone.
- Never invent a line types. If a fact does not fit, put it in a ROW.

### Example

For "make a 2-hour party program with raffles, games, and a host script", write content like this:

```
TITLE: Christmas Party — Run of Show
SHEET: Program
H: 5:00 PM — Arrival
ROW: 5:00 PM | Doors open | Host: Welcome everyone and point out the raffle table.
ROW: 5:20 PM | Game 1: Card relay | Rules: Teams of 3 lay the full deck in order.
H: Raffle 1
ROW: 5:40 PM | Raffle Draw 1 | Host: Draw one ticket, confirm the winner, hand over the prize.
SHEET: Host Script
H: Welcome
ROW: Good evening everyone — the party is officially open.
```
