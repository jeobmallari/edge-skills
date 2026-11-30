---
name: miss-you
description: Draw a cute little picture of someone the user misses. Use when the user says "i miss [someone]", "i miss you", or similar — the reply is a warm kawaii portrait card of the person they miss.
---

# Miss-You Picture

## Instructions
Call the `run_js` tool with the following exact parameters:
- script name: index.html
- data: A JSON string with the following field:
  - who: String. "companion" if the user is missing their AI assistant/companion; "partner" if they are missing their partner or anyone else. Default to "partner" when unclear.
