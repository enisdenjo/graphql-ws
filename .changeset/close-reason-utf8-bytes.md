---
"graphql-ws": patch
---

Limit WebSocket close reasons by their UTF-8 byte length (123 bytes) instead of character count, so non-ASCII error messages and long subscriber IDs no longer overflow the close frame.
