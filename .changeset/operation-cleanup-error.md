---
'graphql-ws': minor
---

Add the server option `onOperationCleanupError` to handle iterator cleanup
failures during cancellation or disconnect. The server also awaits cleanup when
an operation returns its iterator after cancellation.
