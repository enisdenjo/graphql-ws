---
'graphql-ws': patch
---

The server sends no `error` (and does not call `onError`) for a subscription whose iterator rejects after the client completes it, including when the client re-uses the same id for a new operation
