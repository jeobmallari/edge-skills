---
name: manga-pulse
description: Show a manga/manhwa status card — whether a series is still releasing, when it started, how many chapters are out, and when recent chapters were posted. Use when asked about the status or progress of a manga or manhwa, or when a new chapter drops (e.g. "is Solo Leveling Ragnarok still releasing?", "any new one piece chapters", "when did the latest chapter come out").
---

# Manga Pulse

## Instructions
Call the `run_js` tool with the following exact parameters:
- script name: pulse2.html
- data: A JSON string with the following field:
  - series: String. The manga/manhwa title to look up (e.g. "Solo Leveling", "One Piece", "Tower of God").

The card shows the AniList status plus per-chapter timing of the latest
chapters (MangaDex, fetched through the lab's mdx.hetsulab.tech proxy).
If the series is not found on MangaDex, the card simply shows no timing
lines — never invent chapter dates.
