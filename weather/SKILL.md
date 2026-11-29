---
name: weather
description: Show the current weather and a 5-day forecast for a city as a live card. Use when the user asks about weather, temperature, rain, wind, or what to wear. Defaults to Manila.
---

# Weather Card

## Instructions
Call the `run_js` tool with the following exact parameters:
- script name: index.html
- data: A JSON string with the following field:
  - city: String. The city to look up (e.g. "Manila", "Tokyo"). If the user does not name a city, use "Manila".
