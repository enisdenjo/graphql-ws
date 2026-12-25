---
'graphql-ws': patch
---

fix(common): report a descriptive error for `error` messages whose payload contains non-object entries or a non-string `message`, instead of throwing a `TypeError` from the `in` operator or accepting the malformed payload
