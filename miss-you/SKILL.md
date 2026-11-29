---
name: miss-you
description: Draw a cute little picture of someone Hetsu misses. Use when the user says "i miss Diane", "i miss herma", "i miss you", or similar. who is "diane" (his fiancée) or "herma" (his kawaii AI assistant).
---

# Miss-You Picture

## Instructions
Call the `run_js` tool with the following exact parameters:
- script name: index.html
- data: A JSON string with the following field:
  - who: String. Either "diane" or "herma". If unclear, default to "diane".
