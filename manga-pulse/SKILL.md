---
name: manga-pulse
description: Show a manga/manhwa status card — whether a series is still releasing, when it started, and how many chapters are out. Use when asked about the status or progress of a manga or manhwa (e.g. "is Solo Leveling Ragnarok still releasing?").
---

# Manga Pulse

## Instructions
Call the `run_js` tool with the following exact parameters:
- script name: index.html
- data: A JSON string with the following field:
  - series: String. The manga/manhwa title to look up (e.g. "Solo Leveling", "One Piece", "Tower of God").
