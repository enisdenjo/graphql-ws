# graphql-ws

## 6.5.0

### Minor Changes

- [#712](https://github.com/enisdenjo/graphql-ws/pull/712) [`ffcdce8`](https://github.com/enisdenjo/graphql-ws/commit/ffcdce8b5db2401545c01c15d0e3f60745bd7247) Thanks [@CloudCorpRecords](https://github.com/CloudCorpRecords)! - The `uWebSockets.js` use-server behaviour's `upgrade` callback may now return an object, which is merged into the upgrade data and made available on the socket and in the context extra (typed by `makeBehavior`'s `E` generic). Data acquired during the upgrade, like the client's address, can thereby reach the connection - previously the callback's return value was discarded.

### Patch Changes

- [#716](https://github.com/enisdenjo/graphql-ws/pull/716) [`affe423`](https://github.com/enisdenjo/graphql-ws/commit/affe423cc0c1d3f50b7ec3796e9197f40f57e54a) Thanks [@mark1russell7](https://github.com/mark1russell7)! - The client gives the sink no `next` after the operation is done, also when the `next` comes in the same read as the `complete` of the server

- [#710](https://github.com/enisdenjo/graphql-ws/pull/710) [`3c88b73`](https://github.com/enisdenjo/graphql-ws/commit/3c88b731aa2bdd9eb9c82dd382f324d53350e1a4) Thanks [@mark1russell7](https://github.com/mark1russell7)! - Complete the subscription when calling `throw` on the iterator from `client.iterate`

  Calling `throw` ended the iterator but kept the subscription active, so the server kept sending values and the lazy connection stayed open. It now disposes the subscription, as `return` does.

- [#715](https://github.com/enisdenjo/graphql-ws/pull/715) [`f176e05`](https://github.com/enisdenjo/graphql-ws/commit/f176e0590311d0bb4b6fcb1824f9ac124c00af75) Thanks [@mark1russell7](https://github.com/mark1russell7)! - The server sends no more `next` of a subscription after the client completes it, also when the source yields once more before it handles the return

- [#711](https://github.com/enisdenjo/graphql-ws/pull/711) [`febe7b6`](https://github.com/enisdenjo/graphql-ws/commit/febe7b658e17d6d97ffc0210b720249bb702af9e) Thanks [@mark1russell7](https://github.com/mark1russell7)! - An operation that ends after the client completed it does not act on a new operation that re-uses its id

  The client is free to re-use the id of a completed operation. The completed operation kept running, and when it ended it sent its own result and `complete` with the id, then removed the reservation of the new operation, whose result was never sent. Each operation now checks and removes only its own reservation.

## 6.4.3

### Patch Changes

- [`957121b`](https://github.com/enisdenjo/graphql-ws/commit/957121b7e137750c9b8ff1f797ddcc59decae258) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Clear the pending `lazyCloseTimeout` when disposing the client

  Disposing the client closes the socket but kept the lazy close timeout scheduled, holding on to the disposed client until the timeout fired.

## 6.4.2

### Patch Changes

- [#705](https://github.com/enisdenjo/graphql-ws/pull/705) [`f86ce7e`](https://github.com/enisdenjo/graphql-ws/commit/f86ce7e64edd0de3bc0fb81121c2ab687d467a69) Thanks [@mattkrick](https://github.com/mattkrick)! - Wait for each uWebSockets.js socket's own backpressure to drain, and complete the operations of a socket that closes while backpressured. Sockets used to share one drain callback, so an operation on a backpressured socket could stall until that socket closed

## 6.4.1

### Patch Changes

- [#703](https://github.com/enisdenjo/graphql-ws/pull/703) [`707c38c`](https://github.com/enisdenjo/graphql-ws/commit/707c38cbf7bad4fefd21d276cbabcce079606522) Thanks [@lprnmns](https://github.com/lprnmns)! - Use the `jsonMessageReplacer` when automatically responding to a ping with a pong, on both the client and the server

## 6.4.0

### Minor Changes

- [#696](https://github.com/enisdenjo/graphql-ws/pull/696) [`83be052`](https://github.com/enisdenjo/graphql-ws/commit/83be0521d510e3d53ee61288fda0f57dcfee78af) Thanks [@niukanen1](https://github.com/niukanen1)! - Add an `isProd` option to the `ws`, `uWebSockets.js` and `@fastify/websocket` use-server helpers, matching the existing `crossws` option. It controls whether internal error messages are masked with `Internal server error` before reaching the client, defaulting to the `NODE_ENV === 'production'` check as before. This lets apps running in production keep reporting `onConnect` error messages to the client by opting out, or mask eagerly in non-production environments.

### Patch Changes

- [#700](https://github.com/enisdenjo/graphql-ws/pull/700) [`d8aeda6`](https://github.com/enisdenjo/graphql-ws/commit/d8aeda6504268e8b6a74e49c128393b9617a0ed5) Thanks [@kratam](https://github.com/kratam)! - Fix the client closing an in-use socket when many subscriptions complete at once and a new one subscribes within the `lazyCloseTimeout`

  Every completing subscription scheduled its own lazy close timeout, but only the last one got cleared on the next connect. The client now keeps a single lazy close timeout and checks for active subscriptions before closing.

- [#702](https://github.com/enisdenjo/graphql-ws/pull/702) [`1e05c8c`](https://github.com/enisdenjo/graphql-ws/commit/1e05c8c2e6701d006b0e09c849dfadc234a79f4c) Thanks [@Meemaw](https://github.com/Meemaw)! - Avoid an unhandled rejection when a subscription is disposed before the connection is acknowledged and the socket closes before the subscription releases its connection lock (for example, when the client is disposed while connecting and the WebSocket implementation delivers the close event on a microtask).

## 6.3.0

### Minor Changes

- [#691](https://github.com/enisdenjo/graphql-ws/pull/691) [`b5f53cd`](https://github.com/enisdenjo/graphql-ws/commit/b5f53cd4c051130b43fdb8df936d0cfdb489f084) Thanks [@niukanen1](https://github.com/niukanen1)! - Add `onPing` and `onPong` server callbacks to `ServerOptions`, similar to `onConnect` and `onDisconnect`. The callbacks receive the connection `Context` as the first argument and the ping/pong `payload` as the second, allowing apps to log or react to subprotocol-level pings with access to connection state. The automatic pong reply is preserved when using the server-level `onPing` callback; the low-level websocket `onPing` listener still disables the automatic reply for full manual control.

### Patch Changes

- [#693](https://github.com/enisdenjo/graphql-ws/pull/693) [`c41433e`](https://github.com/enisdenjo/graphql-ws/commit/c41433e8ae07cdab30978d9cfce4e5f86f9b7dc5) Thanks [@smnbbrv](https://github.com/smnbbrv)! - fix the client leaking memory per operation on long-living connections

- [#695](https://github.com/enisdenjo/graphql-ws/pull/695) [`93c8ebf`](https://github.com/enisdenjo/graphql-ws/commit/93c8ebf2096e31b5b6b06037d288732c00aa69a6) Thanks [@zerolxy612](https://github.com/zerolxy612)! - Allow operation IDs that match properties inherited from `Object.prototype`.

## 6.2.2

### Patch Changes

- [#690](https://github.com/enisdenjo/graphql-ws/pull/690) [`1029314`](https://github.com/enisdenjo/graphql-ws/commit/10293141727978d03f24e6b97844df47ce8376c4) Thanks [@Haasini-kudala](https://github.com/Haasini-kudala)! - Support crossws 0.4 by selecting the GraphQL WebSocket subprotocol during the upgrade handshake. Preserve automatic protocol negotiation in the legacy crossws 0.3 Node and uWebSockets adapters.

- [#686](https://github.com/enisdenjo/graphql-ws/pull/686) [`536960e`](https://github.com/enisdenjo/graphql-ws/commit/536960e68c1c042db27d0f26e35f621dabf2f85f) Thanks [@cpruijsen](https://github.com/cpruijsen)! - Fix the CrossWS adapter ignoring socket closes issued from `server.opened`

  `makeHooks` only registered the peer in the clients map after `server.opened` returned, while `send`/`close` no-op'd unless the peer was already in that map. A protocol-mismatch close (and any other close from inside `opened`) was therefore dropped, the WebSocket stayed open, and no `ConnectionAck` was ever sent because the message handler was never installed.

## 6.2.1

### Patch Changes

- [#660](https://github.com/enisdenjo/graphql-ws/pull/660) [`61731f0`](https://github.com/enisdenjo/graphql-ws/commit/61731f0ebe3eea7ffe878c3f57f6281bda5f4e09) Thanks [@fkaempfer](https://github.com/fkaempfer)! - Fix typings for WebSocketServer

## 6.2.0

### Minor Changes

- [#682](https://github.com/enisdenjo/graphql-ws/pull/682) [`1e70c1a`](https://github.com/enisdenjo/graphql-ws/commit/1e70c1a986265ecc446cfd6c0e590000525080d7) Thanks [@jwatzman](https://github.com/jwatzman)! - Add `parse` option for custom GraphQL parsing

## 6.1.1

### Patch Changes

- [#680](https://github.com/enisdenjo/graphql-ws/pull/680) [`3fdd82f`](https://github.com/enisdenjo/graphql-ws/commit/3fdd82fbe064e94ff87eabd3ef8c56ff4901d2f1) Thanks [@kkhys](https://github.com/kkhys)! - Disposing of a client event listener twice no longer removes an unrelated listener

  The unsubscribe function returned by `client.on` spliced at `indexOf(listener)` without checking for `-1`, so removing an already-removed listener would `splice(-1, 1)` and silently drop the most recently registered listener of the same event. This happens in practice without any double-dispose by the user: emits iterate over a copy of the listeners, so a one-shot internal listener that already unlistened itself during a nested emit (e.g. when `client.terminate()` is called from within a `closed`/`error` listener) is re-invoked from the copy and unlistens again, knocking out registered `closed`/`error` listeners.

## 6.1.0

### Minor Changes

- [#672](https://github.com/enisdenjo/graphql-ws/pull/672) [`afb7a8a`](https://github.com/enisdenjo/graphql-ws/commit/afb7a8a4d1c2c6dc7e16d1889575912bb414db8f) Thanks [@andreisergiu98](https://github.com/andreisergiu98)! - Add support for `graphql@17`

## 6.0.8

### Patch Changes

- [#667](https://github.com/enisdenjo/graphql-ws/pull/667) [`fc03004`](https://github.com/enisdenjo/graphql-ws/commit/fc0300468644ea117142bc94adbda5d79181828b) Thanks [@endigma](https://github.com/endigma)! - Fix the server sending a `Complete` message after an `Error` message for subscriptions.

  Previously, when a subscription's async iterable threw an error, the server would send:

  ```
  {"id":"1","type":"error","payload":[{"message":"..."}]}
  {"id":"1","type":"complete"}
  ```

  Per the protocol spec:

  > **Error:** This message terminates the operation and no further messages will be sent.

  > **Complete (Server → Client):** If the server dispatched the `Error` message relative to the original `Subscribe` message, no `Complete` message will be emitted.

  The server now correctly sends only the `Error` message:

  ```
  {"id":"1","type":"error","payload":[{"message":"..."}]}
  ```

  Clients that correctly follow the spec should be unaffected, as they are expected to ignore messages for operations they consider already completed.

## 6.0.7

### Patch Changes

- [#665](https://github.com/enisdenjo/graphql-ws/pull/665) [`5536292`](https://github.com/enisdenjo/graphql-ws/commit/5536292ab26638b63b83a8e5472f12d8d4f19e02) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Remove uWebSockets.js from peer dependencies in package.json

  It does not exist on NPM anymore and could lead to weird behavior when installing dependencies with `npm`. Nothing else changes, using `graphql-ws` with uWebSockets.js still works.

## 6.0.6

### Patch Changes

- [#648](https://github.com/enisdenjo/graphql-ws/pull/648) [`1f53bb4`](https://github.com/enisdenjo/graphql-ws/commit/1f53bb48b141440518cfc4716561e1f4b936268c) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Fix building issues causing CJS type definitions referencing ESM modules

## 6.0.5

### Patch Changes

- [#630](https://github.com/enisdenjo/graphql-ws/pull/630) [`fce94fa`](https://github.com/enisdenjo/graphql-ws/commit/fce94fa849015fb9da3f46a120f45f2732387639) Thanks [@m1212e](https://github.com/m1212e)! - [crossws](https://crossws.h3.dev/) adapter for compatibility with all supported environments

## 6.0.4

### Patch Changes

- [#625](https://github.com/enisdenjo/graphql-ws/pull/625) [`b4a656d`](https://github.com/enisdenjo/graphql-ws/commit/b4a656d585827f4e6888eadac1e824c7dcb4ffd0) Thanks [@HermanBilous](https://github.com/HermanBilous)! - Use Math.pow for retry delay calculation

## 6.0.3

### Patch Changes

- [`747c01c`](https://github.com/enisdenjo/graphql-ws/commit/747c01c73e9ca547edcbd17c8df2df3a98e8dbea) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Drop `ExecutionPatchResult` and `FormattedExecutionPatchResult` types

  Neither of the types are officially supported (yet) and the future versions of graphql-js adding support for stream/defer will a different signature for the incremental execution result.

## 6.0.2

### Patch Changes

- [#621](https://github.com/enisdenjo/graphql-ws/pull/621) [`6b180e8`](https://github.com/enisdenjo/graphql-ws/commit/6b180e8fc291aaada4df8906ba90ed333709513a) Thanks [@pleunv](https://github.com/pleunv)! - FormattedExecutionResult errors field returns GraphQLFormattedError

## 6.0.1

### Patch Changes

- [#618](https://github.com/enisdenjo/graphql-ws/pull/618) [`6be34c7`](https://github.com/enisdenjo/graphql-ws/commit/6be34c7969d1dbf262f589c8812ff31bd8571c8f) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Remove exports for CommonJS for Deno exports in package.json

  [Deno supports ECMAScript modules exclusively.](https://docs.deno.com/runtime/fundamentals/modules/)

- [#618](https://github.com/enisdenjo/graphql-ws/pull/618) [`6be34c7`](https://github.com/enisdenjo/graphql-ws/commit/6be34c7969d1dbf262f589c8812ff31bd8571c8f) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Define exports for CommonJS TypeScript definitions in package.json

## 6.0.0

### Major Changes

- [`b668b30`](https://github.com/enisdenjo/graphql-ws/commit/b668b304a8a49833c33470ae2ecaaec0e1fea466) Thanks [@enisdenjo](https://github.com/enisdenjo)! - @fastify/websocket WebSocket in the context extra has been renamed from `connection` to `socket`

  ### Migrating from v5 to v6

  ```diff
  import { makeHandler } from 'graphql-ws/use/@fastify/websocket';

  makeHandler({
    schema(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    context(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onConnect(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onDisconnect(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onClose(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onSubscribe(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onOperation(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onError(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onNext(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
    onComplete(ctx) {
  -   const websocket = ctx.extra.connection;
  +   const websocket = ctx.extra.socket;
    },
  });
  ```

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Drop support for `ws` v7

  `ws` v7 has been deprecated. Please upgrade and use v8.

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Drop support for deprecated `fastify-websocket`

  [`fastify-websocket` has been deprecated since v4.3.0.](https://www.npmjs.com/package/fastify-websocket). Please upgrade and use [`@fastify/websocket`](https://github.com/fastify/fastify-websocket).

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - The `/lib/` part from imports has been removed, for example `graphql-ws/lib/use/ws` becomes `graphql-ws/use/ws`

  ### Migrating from v5 to v6

  Simply remove the `/lib/` part from your graphql-ws imports that use a handler.

  #### ws

  ```diff
  - import { useServer } from 'graphql-ws/lib/use/ws';
  + import { useServer } from 'graphql-ws/use/ws';
  ```

  #### uWebSockets.js

  ```diff
  - import { makeBehavior } from 'graphql-ws/lib/use/uWebSockets';
  + import { makeBehavior } from 'graphql-ws/use/uWebSockets';
  ```

  #### @fastify/websocket

  ```diff
  - import { makeHandler } from 'graphql-ws/lib/use/@fastify/websocket';
  + import { makeHandler } from 'graphql-ws/use/@fastify/websocket';
  ```

  #### Bun

  ```diff
  - import { handleProtocols, makeHandler } from 'graphql-ws/lib/use/bun';
  + import { handleProtocols, makeHandler } from 'graphql-ws/use/bun';
  ```

  #### Deno

  ```diff
  - import { makeHandler } from 'https://esm.sh/graphql-ws/lib/use/deno';
  + import { makeHandler } from 'https://esm.sh/graphql-ws/use/deno';
  ```

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - `ErrorMessage` uses and `onError` returns `GraphQLFormattedError` (instead of `GraphQLError`)

  Thanks @benjie for working on this in #599

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Least supported Node version is v20

  Node v10 has been deprecated for years now. There is no reason to support it. Bumping the engine to the current LTS (v20) also allows the code to be leaner and use less polyfills.

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Least supported `graphql` peer dependency is ^15.10.1 and ^16

  Users are advised to use the latest of `graphql` because of various improvements in performance and security.

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - `NextMessage` uses and `onNext` returns `FormattedExecutionResult` (instead of `ExecutionResult`)

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - `schema`, `context`, `onSubscribe`, `onOperation`, `onError`, `onNext` and `onComplete` hooks don't have the full accompanying message anymore, only the ID and the relevant part from the message

  There is really no need to pass the full `SubscribeMessage` to the `onSubscribe` hook. The only relevant parts from the message are the `id` and the `payload`, the `type` is useless since the hook inherently has it (`onNext` is `next` type, `onError` is `error` type, etc).

  The actual techincal reason for not having the full message is to avoid serialising results and errors twice. Both `onNext` and `onError` allow the user to augment the result and return it to be used instead. `onNext` originally had the `NextMessage` argument which already has the `FormattedExecutionResult`, and `onError` originally had the `ErrorMessage` argument which already has the `GraphQLFormattedError`, and they both also returned `FormattedExecutionResult` and `GraphQLFormattedError` respectivelly - meaning, if the user serialised the results - the serialisation would happen **twice**.

  Additionally, the `onOperation`, `onError`, `onNext` and `onComplete` now have the `payload` which is the `SubscribeMessage.payload` (`SubscribePayload`) for easier access to the original query as well as execution params extensions.

  ### Migrating from v5 to v6

  #### `schema`

  ```diff
  import { ExecutionArgs } from 'graphql';
  import { ServerOptions, SubscribePayload } from 'graphql-ws';

  const opts: ServerOptions = {
  - schema(ctx, message, argsWithoutSchema: Omit<ExecutionArgs, 'schema'>) {
  -   const messageId = message.id;
  -   const messagePayload: SubscribePayload = message.payload;
  - },
  + schema(ctx, id, payload) {
  +   const messageId = id;
  +   const messagePayload: SubscribePayload = payload;
  + },
  };
  ```

  #### `context`

  ```diff
  import { ExecutionArgs } from 'graphql';
  import { ServerOptions, SubscribePayload } from 'graphql-ws';

  const opts: ServerOptions = {
  - context(ctx, message, args: ExecutionArgs) {
  -   const messageId = message.id;
  -   const messagePayload: SubscribePayload = message.payload;
  - },
  + context(ctx, id, payload, args: ExecutionArgs) {
  +   const messageId = id;
  +   const messagePayload: SubscribePayload = payload;
  + },
  };
  ```

  #### `onSubscribe`

  ```diff
  import { ServerOptions, SubscribePayload } from 'graphql-ws';

  const opts: ServerOptions = {
  - onSubscribe(ctx, message) {
  -   const messageId = message.id;
  -   const messagePayload: SubscribePayload = message.payload;
  - },
  + onSubscribe(ctx, id, payload) {
  +   const messageId = id;
  +   const messagePayload: SubscribePayload = payload;
  + },
  };
  ```

  #### `onOperation`

  The `SubscribeMessage.payload` is not useful here at all, the `payload` has been parsed to ready-to-use graphql execution args and should be used instead.

  ```diff
  import { ExecutionArgs } from 'graphql';
  import { ServerOptions, SubscribePayload, OperationResult } from 'graphql-ws';

  const opts: ServerOptions = {
  - onOperation(ctx, message, args: ExecutionArgs, result: OperationResult) {
  -   const messageId = message.id;
  -   const messagePayload: SubscribePayload = message.payload;
  - },
  + onOperation(ctx, id, payload, args: ExecutionArgs, result: OperationResult) {
  +   const messageId = id;
  +   const messagePayload: SubscribePayload = payload;
  + },
  };
  ```

  #### `onError`

  The `ErrorMessage.payload` (`GraphQLFormattedError[]`) is not useful here at all, the user has access to `GraphQLError[]` that are true instances of the error containing object references to `originalError`s and other properties. The user can always convert and return `GraphQLFormattedError[]` by using the `.toJSON()` method.

  ```diff
  import { GraphQLError, GraphQLFormattedError } from 'graphql';
  import { ServerOptions, SubscribePayload } from 'graphql-ws';

  const opts: ServerOptions = {
  - onError(ctx, message, errors) {
  -   const messageId = message.id;
  -   const graphqlErrors: readonly GraphQLError[] = errors;
  -   const errorMessagePayload: readonly GraphQLFormattedError[] = message.payload;
  - },
  + onError(ctx, id, payload, errors) {
  +   const messageId = id;
  +   const graphqlErrors: readonly GraphQLError[] = errors;
  +   const subscribeMessagePayload: SubscribePayload = payload;
  +   const errorMessagePayload: readonly GraphQLFormattedError[] = errors.map((e) => e.toJSON());
  + },
  };
  ```

  #### `onNext`

  The `NextMessage.payload` (`FormattedExecutionResult`) is not useful here at all, the user has access to `ExecutionResult` that contains actual object references to error instances. The user can always convert and return `FormattedExecutionResult` by serialising the errors with `GraphQLError.toJSON()` method.

  ```diff
  import { ExecutionArgs, ExecutionResult, FormattedExecutionResult } from 'graphql';
  import { ServerOptions, SubscribePayload } from 'graphql-ws';

  const opts: ServerOptions = {
  - onNext(ctx, message, args: ExecutionArgs, result: ExecutionResult) {
  -   const messageId = message.id;
  -   const nextMessagePayload: FormattedExecutionResult = message.payload;
  - },
  + onNext(ctx, id, payload, args: ExecutionArgs, result: ExecutionResult) {
  +   const messageId = id;
  +   const subscribeMessagePayload: SubscribePayload = payload;
  +   const nextMessagePayload: FormattedExecutionResult = { ...result, errors: result.errors?.map((e) => e.toJSON()) };
  + },
  };
  ```

  #### `onComplete`

  ```diff
  import { ServerOptions, SubscribePayload } from 'graphql-ws';

  const opts: ServerOptions = {
  - onComplete(ctx, message) {
  -   const messageId = message.id;
  - },
  + onComplete(ctx, id, payload) {
  +   const messageId = id;
  +   const subscribeMessagePayload: SubscribePayload = payload;
  + },
  };
  ```

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Errors thrown from subscription iterables will be caught and reported through the `ErrorMessage`

  Compared to the behaviour before, which terminated the whole WebSocket connection - those errors are now gracefully reported and terminate only the specific subscription that threw the error.

  There's been [an editorial change in the GraphQL Spec suggesting this being the correct approach](https://github.com/graphql/graphql-spec/pull/1099).

  Also, if you'd like to get involved and ideally drop your opinion about whether iterable errors should be reported as errors or `ExecutionResult`s with `errors` field set, [please read more here](https://github.com/graphql/graphql-spec/pull/1127).

  ### Migrating from v5 to v6

  If you had used the suggested "ws server usage with custom subscribe method that gracefully handles thrown errors" recipe, you can simply remove it since this behaviour is now baked in.

  ```diff
  import { subscribe } from 'graphql';
  import { useServer } from 'graphql-ws/use/ws';
  import { WebSocketServer } from 'ws'; // yarn add ws

  const wsServer = new WebSocketServer({
    port: 4000,
    path: '/graphql',
  });

  useServer(
    {
      schema,
  -   async subscribe(...args) {
  -     const result = await subscribe(...args);
  -     if ('next' in result) {
  -       // is an async iterable, augment the next method to handle thrown errors
  -       const originalNext = result.next;
  -       result.next = async () => {
  -         try {
  -           return await originalNext();
  -         } catch (err) {
  -           // gracefully handle the error thrown from the next method
  -           return { value: { errors: [err] } };
  -         }
  -       };
  -     }
  -     return result;
  -   },
    },
    wsServer,
  );
  ```

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Remove deprecated `isMessage`, use `validateMessage` instead

  ### Migrating from v5 to v6

  Replace all ocurrances of `isMessage` with `validateMessage`. Note that `validateMessage` throws if the message is not valid, compared with `isMessage` that simply returned true/false.

  ```diff
  - import { isMessage } from 'graphql-ws';
  + import { validateMessage } from 'graphql-ws';

  function isGraphQLWSMessage(val) {
  - return isMessage(val);
  + try {
  +   validateMessage(val);
  +   return true;
  + } catch {
  +   return false;
  + }
  }
  ```

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Removed deprecated `isFatalConnectionProblem`, use `shouldRetry` instead

  ### Migrating from v5 to v6

  Replace all ocurrances of `isFatalConnectionProblem` with `shouldRetry`. Note that the result is inverted, where you returned `false` in `isFatalConnectionProblem` you should return `true` in `shouldRetry`.

  ```diff
  import { createClient } from 'graphql-ws';

  const client = createClient({
    url: 'ws://localhost:4000/graphql',
  - isFatalConnectionProblem: () => false,
  + shouldRetry: () => true,
  });
  ```

### Minor Changes

- [#613](https://github.com/enisdenjo/graphql-ws/pull/613) [`3f11aba`](https://github.com/enisdenjo/graphql-ws/commit/3f11aba49582e18e6c0608d75fd4b784fde11422) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Client is truly zero-dependency, not even a peer dependency on `graphql`

  In non-browser environments, you can use only the client and not even depend on `graphql` by importing from `graphql-ws/client`.

  ```ts
  import { createClient } from 'graphql-ws/client';

  const client = createClient({
    url: 'ws://localhost:4000/graphql',
  });
  ```

  Note that, in browser envirments (and of course having your bundler use the [`browser` package.json field](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#browser)), you don't have to import from `graphql-ws/client` - simply importing from `graphql-ws` will only have the `createClient` available.

- [#615](https://github.com/enisdenjo/graphql-ws/pull/615) [`29dd26a`](https://github.com/enisdenjo/graphql-ws/commit/29dd26a5099be26ef6e851c2a047b0c85dd5bfe6) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Define optional peer dependencies and least supported versions

  Using the [`peerDependencies`](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#peerdependencies) in combination with [`peerDependenciesMeta`](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#peerdependenciesmeta) configuration in `package.json`.

## 5.16.2

### Patch Changes

- [#611](https://github.com/enisdenjo/graphql-ws/pull/611) [`6a5fde1`](https://github.com/enisdenjo/graphql-ws/commit/6a5fde1c1a623ab5ac87450ef51584881ddf104c) Thanks [@enisdenjo](https://github.com/enisdenjo)! - No more workspaces

  This version does not contain any code changes.

## 5.16.1

### Patch Changes

- [#607](https://github.com/enisdenjo/graphql-ws/pull/607) [`a629ec7`](https://github.com/enisdenjo/graphql-ws/commit/a629ec74ad9ab58ded4487c9f93609fe49d56632) Thanks [@enisdenjo](https://github.com/enisdenjo)! - Release with [changesets](https://github.com/changesets/changesets)

  This version does not contain any code changes.

## [5.16.0](https://github.com/enisdenjo/graphql-ws/compare/v5.15.0...v5.16.0) (2024-03-27)

### Bug Fixes

- **server:** Return all subscriptions regardless of the return invocation order ([f442288](https://github.com/enisdenjo/graphql-ws/commit/f442288ad59be451bc0f23e615079ef57b8fc5d7))
- **server:** should not send error messages if socket closes before onSubscribe hooks resolves ([db47a66](https://github.com/enisdenjo/graphql-ws/commit/db47a6665a376afd1b9872daf0f47509225dd288)), closes [#539](https://github.com/enisdenjo/graphql-ws/issues/539)

### Features

- **server:** Close code and reason are optional ([6ae6e6f](https://github.com/enisdenjo/graphql-ws/commit/6ae6e6f4e392975ad786cf61e4947fd57f5cf56c)), closes [#547](https://github.com/enisdenjo/graphql-ws/issues/547)

## [5.15.0](https://github.com/enisdenjo/graphql-ws/compare/v5.14.3...v5.15.0) (2024-02-12)

### Bug Fixes

- **client:** Use `TerminatedCloseEvent` class extending an `Error` for rejecting promises when terminating ([74b4ceb](https://github.com/enisdenjo/graphql-ws/commit/74b4ceb944de1ab368dec9b742eb6c0107e35854)), closes [#531](https://github.com/enisdenjo/graphql-ws/issues/531)
- **server:** Dispose of subscriptions on close even if added late to the subscriptions list ([#534](https://github.com/enisdenjo/graphql-ws/issues/534)) ([e45d6b1](https://github.com/enisdenjo/graphql-ws/commit/e45d6b1eb916ee8a8bece4f8648e181de9a54a32)), closes [#532](https://github.com/enisdenjo/graphql-ws/issues/532)

### Features

- **server:** Add is retry flag to connect events ([#507](https://github.com/enisdenjo/graphql-ws/issues/507)) ([9ad853f](https://github.com/enisdenjo/graphql-ws/commit/9ad853f70bd0fe2e20f89ec7b52927d9ed3c73ef))

## [5.14.3](https://github.com/enisdenjo/graphql-ws/compare/v5.14.2...v5.14.3) (2023-12-20)

### Bug Fixes

- **client:** Use closures instead of bindings (with `this`) ([812129d](https://github.com/enisdenjo/graphql-ws/commit/812129dcd6454ac7850a14b300162977d82e9bf9))
- remove package.json workspaces entry in release ([63a831e](https://github.com/enisdenjo/graphql-ws/commit/63a831ef11ae85d93547e7eefe8e0b3113814782)), closes [#524](https://github.com/enisdenjo/graphql-ws/issues/524)

## [5.14.2](https://github.com/enisdenjo/graphql-ws/compare/v5.14.1...v5.14.2) (2023-10-23)

### Bug Fixes

- **client:** correct close code for Bad Gateway reason ([#512](https://github.com/enisdenjo/graphql-ws/issues/512)) ([0438650](https://github.com/enisdenjo/graphql-ws/commit/0438650b4953cda40edabdce2c4e85373c7b2f24))

## [5.14.1](https://github.com/enisdenjo/graphql-ws/compare/v5.14.0...v5.14.1) (2023-09-28)

### Bug Fixes

- **server:** Acknowledge connection before notifying the client to avoid race conditions with slow sends ([#506](https://github.com/enisdenjo/graphql-ws/issues/506)) ([8cb82bd](https://github.com/enisdenjo/graphql-ws/commit/8cb82bdba59e5da0b09d03b55e84f8e14973efad)), closes [#501](https://github.com/enisdenjo/graphql-ws/issues/501)

## [5.14.0](https://github.com/enisdenjo/graphql-ws/compare/v5.13.1...v5.14.0) (2023-06-22)

### Features

- **client:** Async iterator for subscriptions ([#486](https://github.com/enisdenjo/graphql-ws/issues/486)) ([fb4b967](https://github.com/enisdenjo/graphql-ws/commit/fb4b9673ed6689dda230c9f9141750b2cb538cb8))

## [5.13.1](https://github.com/enisdenjo/graphql-ws/compare/v5.13.0...v5.13.1) (2023-05-15)

### Bug Fixes

- Remove unnecessary bun-types directives ([e9a56f7](https://github.com/enisdenjo/graphql-ws/commit/e9a56f788177dde19ebf9d44d2fc8bbe20d2f6ac)), closes [#478](https://github.com/enisdenjo/graphql-ws/issues/478)

## [5.13.0](https://github.com/enisdenjo/graphql-ws/compare/v5.12.1...v5.13.0) (2023-05-12)

### Features

- **server:** Use Bun ([#476](https://github.com/enisdenjo/graphql-ws/issues/476)) ([09c7893](https://github.com/enisdenjo/graphql-ws/commit/09c78936f956d7cc9476220fbf421e259e4e6f8e))
- **server:** Use Deno ([#477](https://github.com/enisdenjo/graphql-ws/issues/477)) ([0ffd03b](https://github.com/enisdenjo/graphql-ws/commit/0ffd03bc0c0a3801d5f755df289b62fa3d616ea9))

## [5.12.1](https://github.com/enisdenjo/graphql-ws/compare/v5.12.0...v5.12.1) (2023-03-31)

### Bug Fixes

- Add file extensions to imports/exports in ESM type definitions ([48775be](https://github.com/enisdenjo/graphql-ws/commit/48775be92ceffd7c106b98bbd5e05e249a20c237))

## [5.12.0](https://github.com/enisdenjo/graphql-ws/compare/v5.11.3...v5.12.0) (2023-03-06)

### Features

- Allow null payloads in messages ([#456](https://github.com/enisdenjo/graphql-ws/issues/456)) ([eeb0265](https://github.com/enisdenjo/graphql-ws/commit/eeb02656505e0d56aafc1eb7c39efcdc41748873)), closes [#455](https://github.com/enisdenjo/graphql-ws/issues/455)

## [5.11.3](https://github.com/enisdenjo/graphql-ws/compare/v5.11.2...v5.11.3) (2023-02-01)

### Bug Fixes

- **ws,uWebSockets,@fastify/websocket:** Handle internal errors that are not instances of `Error` ([#442](https://github.com/enisdenjo/graphql-ws/issues/442)) ([9884889](https://github.com/enisdenjo/graphql-ws/commit/9884889540d47a29891bd5c2ceb220cfbfd184af)), closes [#441](https://github.com/enisdenjo/graphql-ws/issues/441)

## [5.11.2](https://github.com/enisdenjo/graphql-ws/compare/v5.11.1...v5.11.2) (2022-09-21)

### Bug Fixes

- Reorder types paths in package.json for better import resolution ([#406](https://github.com/enisdenjo/graphql-ws/issues/406)) ([37263c5](https://github.com/enisdenjo/graphql-ws/commit/37263c51f4c6e92e4955df5058b76f452b2d0399))

## [5.11.1](https://github.com/enisdenjo/graphql-ws/compare/v5.11.0...v5.11.1) (2022-09-16)

### Bug Fixes

- **server:** Shouldn't send a complete message if client sent it ([331fe47](https://github.com/enisdenjo/graphql-ws/commit/331fe4749227393297da4d97a4370ab6f76cc73a)), closes [#403](https://github.com/enisdenjo/graphql-ws/issues/403)

## [5.11.0](https://github.com/enisdenjo/graphql-ws/compare/v5.10.2...v5.11.0) (2022-09-16)

### Features

- **client:** Provide subscribe payload in `generateID` ([d0bc6e1](https://github.com/enisdenjo/graphql-ws/commit/d0bc6e15169285421fc7961c712d1d07c884a14e)), closes [#398](https://github.com/enisdenjo/graphql-ws/issues/398)

## [5.10.2](https://github.com/enisdenjo/graphql-ws/compare/v5.10.1...v5.10.2) (2022-09-12)

### Performance Improvements

- Easier message parser ([d44c6f1](https://github.com/enisdenjo/graphql-ws/commit/d44c6f18ccd2bc539bb541e6bfd1bf0c769c7856))

## [5.10.1](https://github.com/enisdenjo/graphql-ws/compare/v5.10.0...v5.10.1) (2022-08-19)

### Bug Fixes

- **client:** Debounce close by `lazyCloseTimeout` ([c332837](https://github.com/enisdenjo/graphql-ws/commit/c332837c50da09174a9741a1903a5471f8a1c42d)), closes [#388](https://github.com/enisdenjo/graphql-ws/issues/388)

## [5.10.0](https://github.com/enisdenjo/graphql-ws/compare/v5.9.1...v5.10.0) (2022-08-09)

### Features

- **server:** Use `@fastify/websocket` ([#382](https://github.com/enisdenjo/graphql-ws/issues/382)) ([dd755b0](https://github.com/enisdenjo/graphql-ws/commit/dd755b0bb872b0daf79f53e484a16e868315a655)), closes [#381](https://github.com/enisdenjo/graphql-ws/issues/381)

## [5.9.1](https://github.com/enisdenjo/graphql-ws/compare/v5.9.0...v5.9.1) (2022-07-01)

### Bug Fixes

- Add types path to package.json `exports` ([#375](https://github.com/enisdenjo/graphql-ws/issues/375)) ([9f394d7](https://github.com/enisdenjo/graphql-ws/commit/9f394d7a8b70c1d6b2cfe6d30ba7e0777d578181))

## [5.9.0](https://github.com/enisdenjo/graphql-ws/compare/v5.8.2...v5.9.0) (2022-06-09)

### Features

- Descriptive invalid message errors ([b46379e](https://github.com/enisdenjo/graphql-ws/commit/b46379e5946b8ce10e907588399350b8ba256c4c)), closes [#366](https://github.com/enisdenjo/graphql-ws/issues/366)

## [5.8.2](https://github.com/enisdenjo/graphql-ws/compare/v5.8.1...v5.8.2) (2022-05-12)

### Bug Fixes

- **server:** Should clean up subscription reservations on abrupt errors without relying on connection close ([611c223](https://github.com/enisdenjo/graphql-ws/commit/611c223471ed3aeee55a80e12d4cdc1a86176b15))

## [5.8.1](https://github.com/enisdenjo/graphql-ws/compare/v5.8.0...v5.8.1) (2022-04-25)

### Bug Fixes

- **client:** `isFatalConnectionProblem` defaults to undefined for using `shouldRetry` ([9d5c573](https://github.com/enisdenjo/graphql-ws/commit/9d5c5733ba8bb181ef4f2051da958d80786c9ee6))

## [5.8.0](https://github.com/enisdenjo/graphql-ws/compare/v5.7.0...v5.8.0) (2022-04-25)

### Features

- **client:** Deprecate `isFatalConnectionProblem` option in favour of `shouldRetry` ([d8dcf21](https://github.com/enisdenjo/graphql-ws/commit/d8dcf219ecb55241d4a99d500eae69de564651f4))

## [5.7.0](https://github.com/enisdenjo/graphql-ws/compare/v5.6.4...v5.7.0) (2022-04-07)

### Features

- **client:** Terminate the WebSocket abruptly and immediately ([53ad515](https://github.com/enisdenjo/graphql-ws/commit/53ad5156e85f358bfa1baa81f9787b6a8479527d)), closes [#290](https://github.com/enisdenjo/graphql-ws/issues/290)

## [5.6.4](https://github.com/enisdenjo/graphql-ws/compare/v5.6.3...v5.6.4) (2022-03-24)

### Bug Fixes

- Warn about subscriptions-transport-ws clients and provide migration link ([e080739](https://github.com/enisdenjo/graphql-ws/commit/e08073956621b52d858b617eff5cf993ccedea16)), closes [#339](https://github.com/enisdenjo/graphql-ws/issues/339) [#325](https://github.com/enisdenjo/graphql-ws/issues/325)

## [5.6.3](https://github.com/enisdenjo/graphql-ws/compare/v5.6.2...v5.6.3) (2022-03-13)

### Bug Fixes

- **client:** Stop execution if `connectionParams` took too long and the server kicked the client off ([1e94e45](https://github.com/enisdenjo/graphql-ws/commit/1e94e45d51b13bd870273a63e33819055209f607)), closes [#331](https://github.com/enisdenjo/graphql-ws/issues/331)

## [5.6.2](https://github.com/enisdenjo/graphql-ws/compare/v5.6.1...v5.6.2) (2022-02-23)

### Bug Fixes

- **server:** `handleProtocols` accepts arrays too and gracefully rejects other types ([98dec1a](https://github.com/enisdenjo/graphql-ws/commit/98dec1addb59c2a215cb4425a4927c5f33a78b4c)), closes [#318](https://github.com/enisdenjo/graphql-ws/issues/318)

## [5.6.1](https://github.com/enisdenjo/graphql-ws/compare/v5.6.0...v5.6.1) (2022-02-21)

### Bug Fixes

- **server:** Handle upgrade requests with multiple subprotocols and omit `Sec-WebSocket-Protocol` header if none supported ([9bae064](https://github.com/enisdenjo/graphql-ws/commit/9bae06437d6dc37c6dbafa18f905e27659a12da2))

## [5.6.0](https://github.com/enisdenjo/graphql-ws/compare/v5.5.5...v5.6.0) (2022-02-19)

### Features

- TypeScript generic for connection init payload (`connectionParams`) ([#311](https://github.com/enisdenjo/graphql-ws/issues/311)) ([e67cf80](https://github.com/enisdenjo/graphql-ws/commit/e67cf807396ca45b1198ff4bb64e44b55778e1f8))

## [5.5.5](https://github.com/enisdenjo/graphql-ws/compare/v5.5.4...v5.5.5) (2021-10-29)

### Bug Fixes

- **client:** Limit client emitted error close message size ([2d959f6](https://github.com/enisdenjo/graphql-ws/commit/2d959f61c9cf0119cd4b20f843dd82fe584141a6))
- **client:** Report close causing internal errors to error listeners ([4e7e389](https://github.com/enisdenjo/graphql-ws/commit/4e7e3896e62c934ac9301518fb410d23ae9a8bb8))

## [5.5.4](https://github.com/enisdenjo/graphql-ws/compare/v5.5.3...v5.5.4) (2021-10-27)

### Bug Fixes

- **fastify-websocket:** Handle connection and socket emitted errors ([71e9586](https://github.com/enisdenjo/graphql-ws/commit/71e9586247e91a307b1b401667c8e9f2bb42d932))
- **fastify-websocket:** Handle server emitted errors ([3fa17a7](https://github.com/enisdenjo/graphql-ws/commit/3fa17a704689da41d66a1934d1aa09a305e01d9f))
- **ws:** Handle socket emitted errors ([a22c00f](https://github.com/enisdenjo/graphql-ws/commit/a22c00ff406f19ca706afdf6fdd7de98571bce78))
- **ws:** Limit server emitted error close message size ([50620df](https://github.com/enisdenjo/graphql-ws/commit/50620dfbe2320cf35724ffc79fda80c836042f25))
- **ws:** Log server emitted errors to the console ([0826b0a](https://github.com/enisdenjo/graphql-ws/commit/0826b0a994ca79b4589b5feed53d5bc98c88714f))

## [5.5.3](https://github.com/enisdenjo/graphql-ws/compare/v5.5.2...v5.5.3) (2021-10-20)

### Bug Fixes

- **client:** Distinguish client connection closes ([ed4d9db](https://github.com/enisdenjo/graphql-ws/commit/ed4d9db0fdf722a98ed8e95d9f5af6ae952acd20))

## [5.5.2](https://github.com/enisdenjo/graphql-ws/compare/v5.5.1...v5.5.2) (2021-10-20)

### Bug Fixes

- **client:** Don't complete after connection error ([5f829c3](https://github.com/enisdenjo/graphql-ws/commit/5f829c36a73e6e8566247d62e2ea395e6d18d8eb))
- **client:** Report close error even if `Complete` message followed ([27754b2](https://github.com/enisdenjo/graphql-ws/commit/27754b213fe4be3f7a918a0881700cf91825048e)), closes [#245](https://github.com/enisdenjo/graphql-ws/issues/245)

## [5.5.1](https://github.com/enisdenjo/graphql-ws/compare/v5.5.0...v5.5.1) (2021-10-19)

### Bug Fixes

- **server:** Limit internal server error close message size ([8479f76](https://github.com/enisdenjo/graphql-ws/commit/8479f7676b6fd182d9ade6358dc926026ddab5b7))
- **server:** Log internal errors to the console ([6ddf0d1](https://github.com/enisdenjo/graphql-ws/commit/6ddf0d1ab394e7c7530fafe28d9e6260b1e1287b))
- **ws,fastify-websocket:** Send only on ready socket ([8d13c9e](https://github.com/enisdenjo/graphql-ws/commit/8d13c9ee7bc96ac819d44fdd2b2ffe61b4690684))

## [5.5.0](https://github.com/enisdenjo/graphql-ws/compare/v5.4.1...v5.5.0) (2021-09-08)

### Bug Fixes

- Define graphql execution results ([a64c91b](https://github.com/enisdenjo/graphql-ws/commit/a64c91bbfab8433e8fec2a32a64ee4d402f182c6))
- **server:** Operation result can be async generator or iterable ([b1fb883](https://github.com/enisdenjo/graphql-ws/commit/b1fb88304a8c5e560620154524ed2218be2e4c99))

### Features

- **client:** Add `connectionAckWaitTimeout` option ([#228](https://github.com/enisdenjo/graphql-ws/issues/228)) ([35ce054](https://github.com/enisdenjo/graphql-ws/commit/35ce05460767a60d8763e6123a6da051ba970029))

## [5.4.1](https://github.com/enisdenjo/graphql-ws/compare/v5.4.0...v5.4.1) (2021-08-26)

### Bug Fixes

- Add support for `graphql@v16` ([ad5aea2](https://github.com/enisdenjo/graphql-ws/commit/ad5aea2703d8612a8f5b16814864268fd7f3feb6))
- Sink's next callback always receives an `ExecutionResult` ([045b402](https://github.com/enisdenjo/graphql-ws/commit/045b402987b749790424ca1b89c2d5aa93d8565a))

## [5.4.0](https://github.com/enisdenjo/graphql-ws/compare/v5.3.0...v5.4.0) (2021-08-21)

### Bug Fixes

- **client:** Specify and fail on fatal internal WebSocket close codes ([a720125](https://github.com/enisdenjo/graphql-ws/commit/a7201251ee4d090e2bd3e55e8e50dbc1501231a0))
- Use `4406` close code for unsupported subprotocol (`1002` is an internal WebSocket close code) ([df85281](https://github.com/enisdenjo/graphql-ws/commit/df85281eceab1b6b53747efc83db90602051b8f8))
- Use `4500` close code for internal server errors (`1011` is an internal WebSocket close code) ([3c0316d](https://github.com/enisdenjo/graphql-ws/commit/3c0316df3b785900b67aaf85435f5fb23ff673c3))

### Features

- Centralise expected close codes in `CloseCode` enum ([d10a75c](https://github.com/enisdenjo/graphql-ws/commit/d10a75c3a9fde41ad7944aeff40ffe4df9946bcd))
- **server:** Add support for `ws@v8` ([9119153](https://github.com/enisdenjo/graphql-ws/commit/911915351ea58816db94c8eccfd4226462e2c8b7))

## [5.3.0](https://github.com/enisdenjo/graphql-ws/compare/v5.2.0...v5.3.0) (2021-06-23)

### Bug Fixes

- **client:** `ConnectionInit` payload is absent if `connectionParams` returns nothing ([98f8265](https://github.com/enisdenjo/graphql-ws/commit/98f8265967aba43d206b3fffe2405f121d9c49b3))

### Features

- **client:** `connectionParams` can return `undefined` ([a543187](https://github.com/enisdenjo/graphql-ws/commit/a543187614dfb90cbc1959c5f2b9669add3823bb))
- **client:** Add `opened` event for when a WebSocket opens ([9053224](https://github.com/enisdenjo/graphql-ws/commit/9053224863ac3ca07dbe990f1332e3f7f79da01d))

## [5.2.0](https://github.com/enisdenjo/graphql-ws/compare/v5.1.2...v5.2.0) (2021-06-21)

### Features

- **server:** Optional `onPing` and `onPong` message type listeners ([f36066f](https://github.com/enisdenjo/graphql-ws/commit/f36066f820ba2b2fabb728c77ca17b5ea5b8e6da))

## [5.1.2](https://github.com/enisdenjo/graphql-ws/compare/v5.1.1...v5.1.2) (2021-06-09)

### Bug Fixes

- **client:** Return ping's payload through the response pong ([ee6193a](https://github.com/enisdenjo/graphql-ws/commit/ee6193a6b789124f903b4688df8a6c680bbadc81))

## [5.1.1](https://github.com/enisdenjo/graphql-ws/compare/v5.1.0...v5.1.1) (2021-06-09)

### Bug Fixes

- **server:** Return ping's payload through the response pong ([47730a9](https://github.com/enisdenjo/graphql-ws/commit/47730a9cc735b8e309656a3fb8b9e5b0e05a304a)), closes [#117](https://github.com/enisdenjo/graphql-ws/issues/117)

## [5.1.0](https://github.com/enisdenjo/graphql-ws/compare/v5.0.0...v5.1.0) (2021-06-09)

### Features

- **client:** `disablePong` option for when implementing a custom pinger ([6510360](https://github.com/enisdenjo/graphql-ws/commit/651036002c3c26dca8495def7ac271e021fcb420)), closes [#117](https://github.com/enisdenjo/graphql-ws/issues/117)
- Optional `payload` for ping/pong message types ([2fe0345](https://github.com/enisdenjo/graphql-ws/commit/2fe03453e32112598af0faeecf054c899e658c1d)), closes [#117](https://github.com/enisdenjo/graphql-ws/issues/117)

## [5.0.0](https://github.com/enisdenjo/graphql-ws/compare/v4.9.0...v5.0.0) (2021-06-08)

### Features

- Bidirectional ping/pong message types ([#201](https://github.com/enisdenjo/graphql-ws/issues/201)) ([1efaf83](https://github.com/enisdenjo/graphql-ws/commit/1efaf8347dd199687393e8074ab70362727591f2))
- **client:** Rename `keepAlive` option to `lazyCloseTimeout` ([3c1f13c](https://github.com/enisdenjo/graphql-ws/commit/3c1f13cd49ee00d7da80f3950eef8f414d909d58))
- **uWebSockets:** Drop deprecated `request` context extra ([02ea5ee](https://github.com/enisdenjo/graphql-ws/commit/02ea5ee8cfe918d547608c69482911e3d6091290))

### BREAKING CHANGES

- Because of the Protocol's strictness, an instant connection termination will happen whenever an invalid message is identified; meaning, all previous implementations will fail when receiving the new subprotocol ping/pong messages.

**Beware,** the client will NOT ping the server by default. Please make sure to upgrade your stack in order to support the new ping/pong message types.

A simple recipe showcasing a client that times out if no pong is received and measures latency, looks like this:

```js
import { createClient } from 'graphql-ws';

let activeSocket,
  timedOut,
  pingSentAt = 0,
  latency = 0;
createClient({
  url: 'ws://i.time.out:4000/and-measure/latency',
  keepAlive: 10_000, // ping server every 10 seconds
  on: {
    connected: (socket) => (activeSocket = socket),
    ping: (received) => {
      if (!received /* sent */) {
        pingSentAt = Date.now();
        timedOut = setTimeout(() => {
          if (activeSocket.readyState === WebSocket.OPEN)
            activeSocket.close(4408, 'Request Timeout');
        }, 5_000); // wait 5 seconds for the pong and then close the connection
      }
    },
    pong: (received) => {
      if (received) {
        latency = Date.now() - pingSentAt;
        clearTimeout(timedOut); // pong is received, clear connection close timeout
      }
    },
  },
});
```

- **uWebSockets:** The deprecated uWebSockets `request` context extra field has been dropped because it is stack allocated and cannot be used ouside the internal `upgrade` callback.
- **client:** Client `keepAlive` option has been renamed to `lazyCloseTimeout` in order to eliminate ambiguity with the client to server pings keep-alive option.

## [4.9.0](https://github.com/enisdenjo/graphql-ws/compare/v4.8.0...v4.9.0) (2021-06-06)

### Features

- **server:** Use `fastify-websocket` ([#200](https://github.com/enisdenjo/graphql-ws/issues/200)) ([b62fc95](https://github.com/enisdenjo/graphql-ws/commit/b62fc958bb0b67224d3c1b684d441bd8349c4b8a))

## [4.8.0](https://github.com/enisdenjo/graphql-ws/compare/v4.7.0...v4.8.0) (2021-06-03)

### Features

- **uWebSockets:** Add `persistedRequest` to context extra and deprecate uWS's stack allocated `request` ([#196](https://github.com/enisdenjo/graphql-ws/issues/196)) ([736e6ed](https://github.com/enisdenjo/graphql-ws/commit/736e6eda45d392292f315b9465b104dce4f2545f))

## [4.7.0](https://github.com/enisdenjo/graphql-ws/compare/v4.6.0...v4.7.0) (2021-05-31)

### Features

- Add `extensions` field to the subscribe message payload ([d86a8e4](https://github.com/enisdenjo/graphql-ws/commit/d86a8e472a32aa4a12f6794f90ca2419f9f87fdb))

## [4.6.0](https://github.com/enisdenjo/graphql-ws/compare/v4.5.2...v4.6.0) (2021-05-30)

### Features

- **use:** Generic for extending the context extras ([401cd4c](https://github.com/enisdenjo/graphql-ws/commit/401cd4ce335e11dcf139502da3aa7dc1f23651c5)), closes [#189](https://github.com/enisdenjo/graphql-ws/issues/189)

## [4.5.2](https://github.com/enisdenjo/graphql-ws/compare/v4.5.1...v4.5.2) (2021-05-28)

### Bug Fixes

- **uWebSockets:** Handle premature and abrupt socket closes ([9d3ff52](https://github.com/enisdenjo/graphql-ws/commit/9d3ff52e05420847eda9d0cf8d4730cafb9bcd36)), closes [#186](https://github.com/enisdenjo/graphql-ws/issues/186)

## [4.5.1](https://github.com/enisdenjo/graphql-ws/compare/v4.5.0...v4.5.1) (2021-05-18)

### Bug Fixes

- **server:** Init context first on connection open ([a80e753](https://github.com/enisdenjo/graphql-ws/commit/a80e7534cc0570fa111e15f196ba53fdb5ced667)), closes [#181](https://github.com/enisdenjo/graphql-ws/issues/181)

## [4.5.0](https://github.com/enisdenjo/graphql-ws/compare/v4.4.4...v4.5.0) (2021-04-29)

### Features

- Support custom JSON message `reviver` and `replacer` ([#172](https://github.com/enisdenjo/graphql-ws/issues/172)) ([0a9894e](https://github.com/enisdenjo/graphql-ws/commit/0a9894e21c42e70158ad65f045c8467c7177d4fa))

## [4.4.4](https://github.com/enisdenjo/graphql-ws/compare/v4.4.3...v4.4.4) (2021-04-28)

### Bug Fixes

- **client:** `complete` should not be called after subscription `error` ([1fba419](https://github.com/enisdenjo/graphql-ws/commit/1fba4196306991eab1ca74d710adb66e894692a0))
- **client:** Subscription can be disposed only once ([abd9c28](https://github.com/enisdenjo/graphql-ws/commit/abd9c28a9d2c43de9babb3488d7cb9eb7f3d3e15)), closes [#170](https://github.com/enisdenjo/graphql-ws/issues/170)

## [4.4.3](https://github.com/enisdenjo/graphql-ws/compare/v4.4.2...v4.4.3) (2021-04-27)

### Bug Fixes

- **client:** Subscribes even if socket is in CLOSING state due to all subscriptions being completed ([3e3b8b7](https://github.com/enisdenjo/graphql-ws/commit/3e3b8b771d571f9beaee72d22481aac976af663e)), closes [#173](https://github.com/enisdenjo/graphql-ws/issues/173) [#170](https://github.com/enisdenjo/graphql-ws/issues/170)

## [4.4.2](https://github.com/enisdenjo/graphql-ws/compare/v4.4.1...v4.4.2) (2021-04-22)

### Bug Fixes

- **client:** Lazy connects after successful reconnects are not retries ([99b85a3](https://github.com/enisdenjo/graphql-ws/commit/99b85a3bebfdc4fada03e6c71c2703807ac6d3cd))
- **client:** Shouldn't reconnect if all subscriptions complete while waiting for retry ([2826c10](https://github.com/enisdenjo/graphql-ws/commit/2826c103a2f5786575157c6aa9cbd270746b57ca)), closes [#163](https://github.com/enisdenjo/graphql-ws/issues/163)

## [4.4.1](https://github.com/enisdenjo/graphql-ws/compare/v4.4.0...v4.4.1) (2021-04-14)

### Bug Fixes

- Add `uWebSockets` exports path ([36247cb](https://github.com/enisdenjo/graphql-ws/commit/36247cbce31b6d049a58622df58a9b5fb3dafbd6)), closes [#155](https://github.com/enisdenjo/graphql-ws/issues/155)

## [4.4.0](https://github.com/enisdenjo/graphql-ws/compare/v4.3.4...v4.4.0) (2021-04-11)

### Features

- **server:** Use uWebSockets ([#89](https://github.com/enisdenjo/graphql-ws/issues/89)) ([45d08fc](https://github.com/enisdenjo/graphql-ws/commit/45d08fcb9fde4159dea3f131f865f5d5bf5041d2)), closes [#61](https://github.com/enisdenjo/graphql-ws/issues/61)

## [4.3.4](https://github.com/enisdenjo/graphql-ws/compare/v4.3.3...v4.3.4) (2021-04-11)

### Bug Fixes

- **client:** Subscriptions acquire locks ([eb6cb2a](https://github.com/enisdenjo/graphql-ws/commit/eb6cb2a0654489e1210a8db93f90bfc3ebfe94e4))

## [4.3.3](https://github.com/enisdenjo/graphql-ws/compare/v4.3.2...v4.3.3) (2021-04-11)

### Bug Fixes

- **client:** Connection locks dont increment on retries ([1e7bd97](https://github.com/enisdenjo/graphql-ws/commit/1e7bd97d47525040dd88803039b17f77db1c6c2a)), closes [#153](https://github.com/enisdenjo/graphql-ws/issues/153)

## [4.3.2](https://github.com/enisdenjo/graphql-ws/compare/v4.3.1...v4.3.2) (2021-03-29)

### Bug Fixes

- **server:** Async iterator must implement `return` ([d99982b](https://github.com/enisdenjo/graphql-ws/commit/d99982b1fc887d913cb1b3a031b1c5c3706b4a35)), closes [#149](https://github.com/enisdenjo/graphql-ws/issues/149)

### Performance Improvements

- **client:** Focus subscription message listeners on `id` ([#150](https://github.com/enisdenjo/graphql-ws/issues/150)) ([32c2268](https://github.com/enisdenjo/graphql-ws/commit/32c22686984e6f3c98388b31a08471c3e4ee96a6))

## [4.3.1](https://github.com/enisdenjo/graphql-ws/compare/v4.3.0...v4.3.1) (2021-03-25)

### Bug Fixes

- Close the details tag in the README ([84144c4](https://github.com/enisdenjo/graphql-ws/commit/84144c4c958674c4549cc48e84563bcb9f7c5e9d))

## [4.3.0](https://github.com/enisdenjo/graphql-ws/compare/v4.2.3...v4.3.0) (2021-03-25)

### Bug Fixes

- **server:** Respect completed subscriptions even if `subscribe` or `onOperation` didnt resolve yet ([4700154](https://github.com/enisdenjo/graphql-ws/commit/4700154566deb6b7d58a15a78ca57f830af40fe6))

### Features

- **client:** `url` option accepts a function or a Promise ([#143](https://github.com/enisdenjo/graphql-ws/issues/143)) ([76f522f](https://github.com/enisdenjo/graphql-ws/commit/76f522fc60e130f83032a1a0a61b741eb5b2f76f)), closes [#145](https://github.com/enisdenjo/graphql-ws/issues/145) [#146](https://github.com/enisdenjo/graphql-ws/issues/146)
- **server:** `execute` and `subscribe` are optional ([#148](https://github.com/enisdenjo/graphql-ws/issues/148)) ([af748b0](https://github.com/enisdenjo/graphql-ws/commit/af748b0fd34da44950bd7fbbaeeebf743ff6973e))
- **server:** Dynamic `schema` support by accepting a function or a Promise ([#147](https://github.com/enisdenjo/graphql-ws/issues/147)) ([6a0bf94](https://github.com/enisdenjo/graphql-ws/commit/6a0bf9473e6bc77afdaf81d16eeeeddcbe97276f)), closes [#127](https://github.com/enisdenjo/graphql-ws/issues/127)
- **server:** Use `validate` option for custom GraphQL validation ([b68d56c](https://github.com/enisdenjo/graphql-ws/commit/b68d56ca1ffb8c7375d4292f716a63326d9d712f))

## [4.2.3](https://github.com/enisdenjo/graphql-ws/compare/v4.2.2...v4.2.3) (2021-03-23)

### Bug Fixes

- **client:** Reduce WebSocket event listeners and add new client `message` event ([#104](https://github.com/enisdenjo/graphql-ws/issues/104)) ([68d0e20](https://github.com/enisdenjo/graphql-ws/commit/68d0e20674488e8792a61d07f068233d78acaa3a)), closes [#102](https://github.com/enisdenjo/graphql-ws/issues/102)

## [4.2.2](https://github.com/enisdenjo/graphql-ws/compare/v4.2.1...v4.2.2) (2021-03-17)

### Bug Fixes

- **server:** `return` instead of `break` at switch case ends ([e9447e4](https://github.com/enisdenjo/graphql-ws/commit/e9447e45cfa572982e7fe0ffa32a113feac06b94)), closes [#140](https://github.com/enisdenjo/graphql-ws/issues/140)

## [4.2.1](https://github.com/enisdenjo/graphql-ws/compare/v4.2.0...v4.2.1) (2021-03-11)

### Bug Fixes

- **client:** New `error` event listener for handling connection errors ([#136](https://github.com/enisdenjo/graphql-ws/issues/136)) ([127b69f](https://github.com/enisdenjo/graphql-ws/commit/127b69fa5df8765a4a17a928191baa6c85985409)), closes [#135](https://github.com/enisdenjo/graphql-ws/issues/135)

## [4.2.0](https://github.com/enisdenjo/graphql-ws/compare/v4.1.6...v4.2.0) (2021-02-25)

### Bug Fixes

- Only UMD build has side effects ([66ed43f](https://github.com/enisdenjo/graphql-ws/commit/66ed43fe60b57fa268490aec07c3254b06ab3473))

### Features

- **client:** `isFatalConnectionProblem` option for deciding if the connect error should be immediately reported or the connection retried ([#126](https://github.com/enisdenjo/graphql-ws/issues/126)) ([8115871](https://github.com/enisdenjo/graphql-ws/commit/81158711f9dba05588c656ed32c07331c9a5786d)), closes [#122](https://github.com/enisdenjo/graphql-ws/issues/122)

## [4.1.6](https://github.com/enisdenjo/graphql-ws/compare/v4.1.5...v4.1.6) (2021-02-18)

### Bug Fixes

- Add `browser` export map ([ea306db](https://github.com/enisdenjo/graphql-ws/commit/ea306db45a05ab712782b17c5a3a1ec60537eaa4))
- Add `package.json` to exports map ([#119](https://github.com/enisdenjo/graphql-ws/issues/119)) ([1f09863](https://github.com/enisdenjo/graphql-ws/commit/1f09863de6b8731980dfc513708cd144a0d5bfbe)), closes [#118](https://github.com/enisdenjo/graphql-ws/issues/118)

## [4.1.5](https://github.com/enisdenjo/graphql-ws/compare/v4.1.4...v4.1.5) (2021-02-12)

### Bug Fixes

- Main entrypoint in `exports` is just `"."` ([8f70b02](https://github.com/enisdenjo/graphql-ws/commit/8f70b02ec1ed1b88fd80e7e04eecf4552b382bbc))

## [4.1.4](https://github.com/enisdenjo/graphql-ws/compare/v4.1.3...v4.1.4) (2021-02-12)

### Bug Fixes

- Define entry points through the `exports` field and use `.mjs` suffixed ESM imports ([#110](https://github.com/enisdenjo/graphql-ws/issues/110)) ([4196238](https://github.com/enisdenjo/graphql-ws/commit/4196238888bffe4fb958bc665512b79eb384a28e))

## [4.1.3](https://github.com/enisdenjo/graphql-ws/compare/v4.1.2...v4.1.3) (2021-02-08)

### Bug Fixes

- **client:** Should emit `closed` event when disposing ([5800de8](https://github.com/enisdenjo/graphql-ws/commit/5800de8d343649bb4c93ca31c61911879123c736)), closes [#108](https://github.com/enisdenjo/graphql-ws/issues/108)
- **client:** Shouldn’t send the `Complete` message if socket is not open ([cd12024](https://github.com/enisdenjo/graphql-ws/commit/cd12024c19bdcf859c5a9a6b7a072ea252401524))

## [4.1.2](https://github.com/enisdenjo/graphql-ws/compare/v4.1.1...v4.1.2) (2021-01-24)

### Bug Fixes

- **client:** Stabilize and simplify internals ([#100](https://github.com/enisdenjo/graphql-ws/issues/100)) ([5ff8f1d](https://github.com/enisdenjo/graphql-ws/commit/5ff8f1dfb34d1a063fdfff8893c789c8b2c60d6e)), closes [#99](https://github.com/enisdenjo/graphql-ws/issues/99) [#85](https://github.com/enisdenjo/graphql-ws/issues/85)

## [4.1.1](https://github.com/enisdenjo/graphql-ws/compare/v4.1.0...v4.1.1) (2021-01-19)

### Bug Fixes

- **client:** Export relevant elements from the browser bundle ([b106dbe](https://github.com/enisdenjo/graphql-ws/commit/b106dbed1440488692a5588dcfd73f2f5a855a74)), closes [#97](https://github.com/enisdenjo/graphql-ws/issues/97)
- **client:** Wait for server acknowledgement indefinitely ([a4bd602](https://github.com/enisdenjo/graphql-ws/commit/a4bd6029916e26a48b3f1acbbf9d741775e34baa)), closes [#98](https://github.com/enisdenjo/graphql-ws/issues/98)

## [4.1.0](https://github.com/enisdenjo/graphql-ws/compare/v4.0.0...v4.1.0) (2021-01-13)

### Bug Fixes

- **server:** `onDisconnect` is called exclusively if the connection is acknowledged ([33ed5f2](https://github.com/enisdenjo/graphql-ws/commit/33ed5f227a787773a6661d4e5efce1be5e500525))

### Features

- **server:** Add `onClose` callback for closures at _any_ point in time ([dd0d4fa](https://github.com/enisdenjo/graphql-ws/commit/dd0d4fa7828974b27876e138c0d09f78b2721d2d))

## [4.0.0](https://github.com/enisdenjo/graphql-ws/compare/v3.2.0...v4.0.0) (2021-01-13)

### Bug Fixes

- **server:** Client can complete/cancel any operation ([0ad1c4c](https://github.com/enisdenjo/graphql-ws/commit/0ad1c4c174d13effc185de49b42c64cdfd54a7ec))
- **server:** Enforce ID uniqueness across all operations and during the whole subscription life ([#96](https://github.com/enisdenjo/graphql-ws/issues/96)) ([65d1bfa](https://github.com/enisdenjo/graphql-ws/commit/65d1bfa876fa5ff724c736b7ce958a1b1c9b0dc3))

### Features

- **server:** Add `onDisconnect` callback ([#94](https://github.com/enisdenjo/graphql-ws/issues/94)) ([2a61268](https://github.com/enisdenjo/graphql-ws/commit/2a612687d2b3fe7dc9a62dca5a171a52c28b99ab))
- **server:** Log a warning for unsupported subprotocols ([88a12ef](https://github.com/enisdenjo/graphql-ws/commit/88a12ef3d9261e787a150d226210856688bf97da)), closes [#92](https://github.com/enisdenjo/graphql-ws/issues/92)

### BREAKING CHANGES

- **server:** The return function of `server.opened` (`closed`) now requires the close event code and reason for reporting to the `onDisconnect` callback.
- **server:** The `Context.subscriptions` record value can be either an `AsyncIterator` or a `Promise`.

## [3.2.0](https://github.com/enisdenjo/graphql-ws/compare/v3.1.0...v3.2.0) (2020-12-17)

### Features

- Package ECMAScript Modules too ([#87](https://github.com/enisdenjo/graphql-ws/issues/87)) ([2108174](https://github.com/enisdenjo/graphql-ws/commit/2108174eb5e1f48656287a2e55adc67112a05314))

## [3.1.0](https://github.com/enisdenjo/graphql-ws/compare/v3.0.2...v3.1.0) (2020-12-11)

### Bug Fixes

- **client:** Time retries and socket change waits ([7c707db](https://github.com/enisdenjo/graphql-ws/commit/7c707db3c8c3b1991a7e1b95a225efd8d58d5615)), closes [#85](https://github.com/enisdenjo/graphql-ws/issues/85)

### Features

- **client:** `onNonLazyError` allows you to catch errors reported in non-lazy mode ([cd1e7df](https://github.com/enisdenjo/graphql-ws/commit/cd1e7df70ab63b59bbfac1354b8779173fb1f333))

## [3.0.2](https://github.com/enisdenjo/graphql-ws/compare/v3.0.1...v3.0.2) (2020-12-10)

### Bug Fixes

- **client:** No retries when disposed ([0d5e6c2](https://github.com/enisdenjo/graphql-ws/commit/0d5e6c259eee5e331c5cef92246888745edda5a4))

## [3.0.1](https://github.com/enisdenjo/graphql-ws/compare/v3.0.0...v3.0.1) (2020-12-10)

### Performance Improvements

- **client:** Await timeouts only in recursive connects ([55c8fc8](https://github.com/enisdenjo/graphql-ws/commit/55c8fc8aba5dfb5ff3c66a11946f85ec631b1d41))

## [3.0.0](https://github.com/enisdenjo/graphql-ws/compare/v2.0.1...v3.0.0) (2020-12-09)

### Features

- **client:** Retry with randomised exponential backoff or provide your own strategy ([#84](https://github.com/enisdenjo/graphql-ws/issues/84)) ([d3e7a17](https://github.com/enisdenjo/graphql-ws/commit/d3e7a171603a3ef181c5af533768dcda416a1731))

### BREAKING CHANGES

- **client:** Client `retryTimeout` option has been replaced with the new `retryWait`.

`retryWait` allows you to control the retry timeout strategy by resolving the returned promise when ready. The default implements the randomised exponential backoff like so:

```ts
// this is the default
const retryWait = async function randomisedExponentialBackoff(retries: number) {
  let retryDelay = 1000; // start with 1s delay
  for (let i = 0; i < retries; i++) {
    retryDelay *= 2; // square `retries` times
  }
  await new Promise((resolve) =>
    setTimeout(
      // resolve pending promise with added random timeout from 300ms to 3s
      resolve,
      retryDelay + Math.floor(Math.random() * (3000 - 300) + 300),
    ),
  );
};
```

## [2.0.1](https://github.com/enisdenjo/graphql-ws/compare/v2.0.0...v2.0.1) (2020-12-03)

### Bug Fixes

- **client:** Close event's `wasClean` is not necessary ([2c65f0e](https://github.com/enisdenjo/graphql-ws/commit/2c65f0ee91a6372a9c2935183d9be0be50f40663)), closes [#81](https://github.com/enisdenjo/graphql-ws/issues/81)

## [2.0.0](https://github.com/enisdenjo/graphql-ws/compare/v1.14.0...v2.0.0) (2020-11-20)

### Features

- **server:** Make and use with your own flavour ([#64](https://github.com/enisdenjo/graphql-ws/issues/64)) ([38bde87](https://github.com/enisdenjo/graphql-ws/commit/38bde87122f4c39b0357c636fd98bfee886dd6e5)), closes [#61](https://github.com/enisdenjo/graphql-ws/issues/61) [#73](https://github.com/enisdenjo/graphql-ws/issues/73) [#75](https://github.com/enisdenjo/graphql-ws/issues/75)

### BREAKING CHANGES

- **server:** You now "make" a ready-to-use server that can be used with _any_ WebSocket implementation!

Summary of breaking changes:

- No more `keepAlive`. The user should provide its own keep-alive implementation. _(I highly recommend [WebSocket Ping and Pongs](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_servers#Pings_and_Pongs_The_Heartbeat_of_WebSockets))_
- No more HTTP `request` in the server context.
- No more WebSocket in the server context (you're the one that creates it).
- You use your own WebSocket server
- Server exports only `makeServer` _(no more `createServer`)_

### Benefits

- You're responsible for the server (_any_ optimisation or adjustment can be applied)
- Any WebSocket server can be used (or even mocked if necessary)
- You control the disposal of the server (close or transfer clients however you wish)
- New `extra` field in the `Context` for storing custom values useful for callbacks
- Full control of authentication flow
- Full control over error handling
- True zero-dependency

### Migrating from v1

**Only the server has to be migrated.** Since this release allows you to use your favourite WebSocket library (or your own implementation), using [ws](https://github.com/websockets/ws) is just one way of using `graphql-ws`. This is how to use the implementation shipped with the lib:

```ts
/**
 * ❌ instead of the lib creating a WebSocket server internally with the provided arguments
 */
import https from 'https';
import { createServer } from 'graphql-ws';

const server = https.createServer(...);

createServer(
  {
    onConnect(ctx) {
      // were previously directly on the context
      ctx.request as IncomingRequest
      ctx.socket as WebSocket
    },
    ...rest,
  },
  {
    server,
    path: '/graphql',
  },
);

/**
 * ✅ you have to supply the server yourself
 */
import https from 'https';
import ws from 'ws'; // yarn add ws
import { useServer } from 'graphql-ws/lib/use/ws'; // notice the import path

const server = https.createServer(...);
const wsServer = new ws.Server({
  server,
  path: '/graphql',
});

useServer(
  {
    onConnect(ctx) {
      // are now in the `extra` field
      ctx.extra.request as IncomingRequest
      ctx.extra.socket as WebSocket
    },
    ...rest,
  },
  wsServer,
  // optional keepAlive with ping pongs (defaults to 12 seconds)
);
```

## [1.14.0](https://github.com/enisdenjo/graphql-ws/compare/v1.13.1...v1.14.0) (2020-11-15)

### Features

- **server:** `context` may return a promise ([cd5c2f8](https://github.com/enisdenjo/graphql-ws/commit/cd5c2f8d0f9d11889052601c0fabdb8c6ed607fa)), closes [#74](https://github.com/enisdenjo/graphql-ws/issues/74)

## [1.13.1](https://github.com/enisdenjo/graphql-ws/compare/v1.13.0...v1.13.1) (2020-11-14)

### Bug Fixes

- **client:** Some close events are not worth retrying ([4d9134b](https://github.com/enisdenjo/graphql-ws/commit/4d9134b8704446f0b2674c71e25d7c6c44000c9a))
- **message:** Allow `data` field to be of any type ([533248e](https://github.com/enisdenjo/graphql-ws/commit/533248e0bcfd857c7960c9e8671cbd300788ad7d)), closes [#72](https://github.com/enisdenjo/graphql-ws/issues/72)
- **message:** Allow `payload` field to be of any type for `NextMessage` ([7cebbfe](https://github.com/enisdenjo/graphql-ws/commit/7cebbfe00dc3c360e80e8962f345a28743b49c1f)), closes [#72](https://github.com/enisdenjo/graphql-ws/issues/72)
- Use `ID` type for message id field ([87ebd35](https://github.com/enisdenjo/graphql-ws/commit/87ebd357da73ec83d72583f1c82fc14dfe2ffe5a))

## [1.13.0](https://github.com/enisdenjo/graphql-ws/compare/v1.12.0...v1.13.0) (2020-11-12)

### Bug Fixes

- **client:** One cleanup per subscription ([#67](https://github.com/enisdenjo/graphql-ws/issues/67)) ([5a5ae4d](https://github.com/enisdenjo/graphql-ws/commit/5a5ae4d01afd0c9aa51090342d7f699daf4fbafc))
- Stop sending messages after receiving complete ([#65](https://github.com/enisdenjo/graphql-ws/issues/65)) ([3f4f836](https://github.com/enisdenjo/graphql-ws/commit/3f4f836c395139617a268082131084c4f992ba5f))

### Features

- **client:** `connectionParams` may return a promise ([#71](https://github.com/enisdenjo/graphql-ws/issues/71)) ([33f210c](https://github.com/enisdenjo/graphql-ws/commit/33f210ce3796f3b961fa5ca03af938cfd899c9b9))
- **client:** Allow keeping the connection alive for some time before lazy closing ([#69](https://github.com/enisdenjo/graphql-ws/issues/69)) ([555c2c3](https://github.com/enisdenjo/graphql-ws/commit/555c2c35b84a864ac5732976e704eed9fcacd08c))

## [1.12.0](https://github.com/enisdenjo/graphql-ws/compare/v1.11.0...v1.12.0) (2020-11-07)

### Bug Fixes

- **client:** Close with error message during connecting issues ([f8ecdd7](https://github.com/enisdenjo/graphql-ws/commit/f8ecdd78e200a6a752ec1e72fb14d83e6103dd02))

### Features

- Send optional payload with the `ConnectionAck` message ([#60](https://github.com/enisdenjo/graphql-ws/issues/60)) ([1327e77](https://github.com/enisdenjo/graphql-ws/commit/1327e7735fc52f8318644b0f4cec86d3288a0e68))

## [1.11.0](https://github.com/enisdenjo/graphql-ws/compare/v1.10.0...v1.11.0) (2020-11-04)

### Bug Fixes

- Node 10 is the min supported version ([19844d7](https://github.com/enisdenjo/graphql-ws/commit/19844d72f4638f9f7126870f9d9a744cdb4814c4))
- Support more `graphql` versions ([de69b4e](https://github.com/enisdenjo/graphql-ws/commit/de69b4ea39905f9b3343711e9defe68c6746b842))
- **server:** Close socket if `onSubscribe` returns invalid array ([#53](https://github.com/enisdenjo/graphql-ws/issues/53)) ([0464a54](https://github.com/enisdenjo/graphql-ws/commit/0464a54eee09dfdf66d65bf539a4d8f596be2697))
- **server:** Consistently set `rootValue` and `contextValue`, if not overridden ([#49](https://github.com/enisdenjo/graphql-ws/issues/49)) ([7aa3bcd](https://github.com/enisdenjo/graphql-ws/commit/7aa3bcdd38d40e83306f867a5b6b1bd612ec5fe3))
- **server:** Distribute server error to all clients even if one error listener throws ([#56](https://github.com/enisdenjo/graphql-ws/issues/56)) ([b96dbb9](https://github.com/enisdenjo/graphql-ws/commit/b96dbb98bb6f71956321ce1202af0af50df4e40e))
- **server:** Don't surface bad request error details in production ([#55](https://github.com/enisdenjo/graphql-ws/issues/55)) ([70317b2](https://github.com/enisdenjo/graphql-ws/commit/70317b2619b7729e5d5556b4e5388f142414b082))

### Features

- `cjs`, `esm` and `umd` builds with minification and compression for the browser ([#58](https://github.com/enisdenjo/graphql-ws/issues/58)) ([ebb8dfe](https://github.com/enisdenjo/graphql-ws/commit/ebb8dfe8a1e50507bcc2b0929600d755ddd98b1d))

### Performance Improvements

- Reduce runtime prototype traversal for hasOwnProperty ([#52](https://github.com/enisdenjo/graphql-ws/issues/52)) ([1bb9218](https://github.com/enisdenjo/graphql-ws/commit/1bb9218ad3ee9442442122c1d10910d51951b763))

## [1.10.0](https://github.com/enisdenjo/graphql-ws/compare/v1.9.3...v1.10.0) (2020-11-03)

### Features

- Subscribe message `query` must be a string ([#45](https://github.com/enisdenjo/graphql-ws/issues/45)) ([60d9cd5](https://github.com/enisdenjo/graphql-ws/commit/60d9cd5509d1b989f3ca6a9370850ce0aae41522))
- **server:** For dynamic usage, `context` option can be a function too ([#46](https://github.com/enisdenjo/graphql-ws/issues/46)) ([149b582](https://github.com/enisdenjo/graphql-ws/commit/149b58266859d6f275c186581f71c3aff52cb4a3))

## [1.9.3](https://github.com/enisdenjo/graphql-ws/compare/v1.9.2...v1.9.3) (2020-10-31)

### Bug Fixes

- Drop TypeScript DOM lib dependency ([a81e8c1](https://github.com/enisdenjo/graphql-ws/commit/a81e8c1ea080984ddd6d5e58c154b866ee44c14c))
- Support more Node versions by not using `globalThis` ([79c2ed2](https://github.com/enisdenjo/graphql-ws/commit/79c2ed2056b69bd9b56984947d78897e36594b80))

## [1.9.2](https://github.com/enisdenjo/graphql-ws/compare/v1.9.1...v1.9.2) (2020-10-31)

### Bug Fixes

- **server:** Make sure to use `onSubscribe` result exclusively ([51fdb7c](https://github.com/enisdenjo/graphql-ws/commit/51fdb7c75487c399267f04a4ea2146f2e964d4cf))
- Export useful types ([e4cc4d4](https://github.com/enisdenjo/graphql-ws/commit/e4cc4d4df8efb77aed14053a32af3464dc2a95db))
- **client:** Accept nullish values for `operationName` and `variables` ([2d60dda](https://github.com/enisdenjo/graphql-ws/commit/2d60dda93c09b0c8d7b69241833174f991d7b450))

## [1.9.1](https://github.com/enisdenjo/graphql-ws/compare/v1.8.2...v1.9.0) (2020-10-25)

### Features

- Package rename `graphql-transport-ws` 👉 `graphql-ws`. ([#43](https://github.com/enisdenjo/graphql-ws/pull/43))

## [1.9.0](https://github.com/enisdenjo/graphql-ws/compare/v1.8.2...v1.9.0) (2020-10-24)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Features

- **server:** More callbacks, clearer differences and higher extensibility ([#40](https://github.com/enisdenjo/graphql-ws/issues/40)) ([507a222](https://github.com/enisdenjo/graphql-ws/commit/507a2226719efacf6180705beb8bb9d88f80d7f3))

### BREAKING CHANGES

_Should've been a major release but `semantic-release` didn't detect the breaking changes of the [507a222](https://github.com/enisdenjo/graphql-ws/commit/507a2226719efacf6180705beb8bb9d88f80d7f3) commit, so here we are..._

This time we come with a few breaking changes that will open doors for all sorts of enhancements. Check the linked PR for more details.

#### Server option `onSubscribe`

- Now executes _before_ any other subscribe message processing
- Now takes 2 arguments, the `Context` and the `SubscribeMessage`
- Now returns nothing,`ExecutionArgs` or an array of `GraphQLError`s
  - Returning `void` (or nothing) will leave the execution args preparation and validation to the library
  - Returned `ExecutionArgs` will be used **directly** for the GraphQL operation execution (preparations and validation should be done by you in this case)
  - Returned array of `GraphQLError`s will be reported to the client through the `ErrorMessage`

#### Server option `validationRules`

Dropped in favour of applying custom validation rules in the `onSubscribe` callback. Find the recipe in the readme!

#### Server option `formatExecutionResult`

Dropped in favour of using the return value of `onNext` callback.

## [1.8.2](https://github.com/enisdenjo/graphql-ws/compare/v1.8.1...v1.8.2) (2020-10-22)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- **server:** No need to bind `this` scope ([f76ac73](https://github.com/enisdenjo/graphql-ws/commit/f76ac73e9d21c80abe0118007e168e4f5d525036))

## [1.8.1](https://github.com/enisdenjo/graphql-ws/compare/v1.8.0...v1.8.1) (2020-10-22)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- yarn engine is not required ([#34](https://github.com/enisdenjo/graphql-ws/issues/34)) ([89484b8](https://github.com/enisdenjo/graphql-ws/commit/89484b89d6f561d0eb43d64e8c1ee568bcfebcd6))
- **server:** Hide internal server error messages from the client in production ([36fe405](https://github.com/enisdenjo/graphql-ws/commit/36fe405e0e7d5942f858073797cc85bb41739a1d)), closes [#31](https://github.com/enisdenjo/graphql-ws/issues/31)

## [1.8.0](https://github.com/enisdenjo/graphql-ws/compare/v1.7.0...v1.8.0) (2020-10-19)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Features

- **server:** Support returning multiple results from `execute` ([#28](https://github.com/enisdenjo/graphql-ws/issues/28)) ([dbbd88b](https://github.com/enisdenjo/graphql-ws/commit/dbbd88bb26843da55d9558e7a44bff3108f095ab))

## [1.7.0](https://github.com/enisdenjo/graphql-ws/compare/v1.6.0...v1.7.0) (2020-10-01)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- **client:** Dispose of subscription on complete or error messages ([#23](https://github.com/enisdenjo/graphql-ws/issues/23)) ([fb4d8e9](https://github.com/enisdenjo/graphql-ws/commit/fb4d8e9efdfdd0cbe3b7cc34ddadbad3a795ae35))
- **server:** `subscription` operations are distinct on the message ID ([#24](https://github.com/enisdenjo/graphql-ws/issues/24)) ([dfffb05](https://github.com/enisdenjo/graphql-ws/commit/dfffb0502be5dd9ab5598e785b9988b1f4000227))

### Features

- **client:** Optional `generateID` to provide subscription IDs ([#22](https://github.com/enisdenjo/graphql-ws/issues/22)) ([9a3f54a](https://github.com/enisdenjo/graphql-ws/commit/9a3f54a8198379b402a8abe414ab5727ccec45cf)), closes [#21](https://github.com/enisdenjo/graphql-ws/issues/21)

## [1.6.0](https://github.com/enisdenjo/graphql-ws/compare/v1.5.0...v1.6.0) (2020-09-28)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Features

- **client:** Support providing custom WebSocket implementations ([#18](https://github.com/enisdenjo/graphql-ws/issues/18)) ([1515fe2](https://github.com/enisdenjo/graphql-ws/commit/1515fe2adcc0bb2b18a1309550f4e41528985f54))

## [1.5.0](https://github.com/enisdenjo/graphql-ws/compare/v1.4.2...v1.5.0) (2020-09-18)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- **server:** Use `subscribe` from the config ([6fbd47c](https://github.com/enisdenjo/graphql-ws/commit/6fbd47c2ef14a6ae4297ffe0aaa689eeb3741ed0))

### Features

- **server:** Define execution/subscription `context` in creation options ([5b3d253](https://github.com/enisdenjo/graphql-ws/commit/5b3d25351cdd2714a1edb9833ab2c2c7a9316944)), closes [#13](https://github.com/enisdenjo/graphql-ws/issues/13)

## [1.4.2](https://github.com/enisdenjo/graphql-ws/compare/v1.4.1...v1.4.2) (2020-09-16)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- **server:** Receiving more than one `ConnectionInit` message closes the socket immediately ([757c6e9](https://github.com/enisdenjo/graphql-ws/commit/757c6e966ffa1756cca2687b0275d7d7eff2ce87))

## [1.4.1](https://github.com/enisdenjo/graphql-ws/compare/v1.4.0...v1.4.1) (2020-09-11)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Performance Improvements

- **client:** Memoize message parsing for each subscriber ([2a7ba46](https://github.com/enisdenjo/graphql-ws/commit/2a7ba4642c0ea1a3294b8b3ea3440957ec7fcb7b))

## [1.4.0](https://github.com/enisdenjo/graphql-ws/compare/v1.3.0...v1.4.0) (2020-09-10)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- **client:** Only `query` is required in the subscribe payload ([e892530](https://github.com/enisdenjo/graphql-ws/commit/e892530b37108a210976e416b2f5eb3004be7ad3))

### Features

- **server:** Pass roots for operation fields as an option ([dcb5ed4](https://github.com/enisdenjo/graphql-ws/commit/dcb5ed4dcc3c4569b104b2cbe9979161fad2ff0a))

## [1.3.0](https://github.com/enisdenjo/graphql-ws/compare/v1.2.0...v1.3.0) (2020-09-10)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Features

- WebSocket Ping and Pong as keep-alive ([#11](https://github.com/enisdenjo/graphql-ws/issues/11)) ([16ae316](https://github.com/enisdenjo/graphql-ws/commit/16ae316b35a90d45f379336ec3ed5bedf3f2e28e))
- **client:** Emit events for `connecting`, `connected` and `closed` ([627775b](https://github.com/enisdenjo/graphql-ws/commit/627775b8e1aca8f359607020ff2c3bcc37b50787))
- **client:** Implement silent-reconnects ([c6f7872](https://github.com/enisdenjo/graphql-ws/commit/c6f7872126300befcc47e8e46e82342c2924f453)), closes [#7](https://github.com/enisdenjo/graphql-ws/issues/7)
- **client:** Lazy option can be changed ([fb0ec14](https://github.com/enisdenjo/graphql-ws/commit/fb0ec1478e5219eb75e6bf2a1c2fd2a3a9cbb90d))

## [1.2.0](https://github.com/enisdenjo/graphql-ws/compare/v1.1.1...v1.2.0) (2020-09-04)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Features

- Package rename `@enisdenjo/graphql-transport-ws` 👉 `graphql-transport-ws`. ([494f676](https://github.com/enisdenjo/graphql-ws/commit/494f6766279325769e81f52ce7b4b442c85f9476))

## [1.1.1](https://github.com/enisdenjo/graphql-ws/compare/v1.1.0...v1.1.1) (2020-08-28)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- add the sink to the subscribed map AFTER emitting a subscribe message ([814f46c](https://github.com/enisdenjo/graphql-ws/commit/814f46c119792aaa240d0fcdb318dccdd1cc0e87))
- notify only relevant sinks about errors or completions ([62155ba](https://github.com/enisdenjo/graphql-ws/commit/62155ba0b79516141633b86765921b2401fcc2ed))

## [1.1.0](https://github.com/enisdenjo/graphql-ws/compare/v1.0.2...v1.1.0) (2020-08-28)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- **server:** allow skipping init message wait with zero values ([a7419df](https://github.com/enisdenjo/graphql-ws/commit/a7419df077acb018418016c7a06716fb3c054ddb))
- **server:** use subscription specific formatter for queries and mutations too ([5672a04](https://github.com/enisdenjo/graphql-ws/commit/5672a045332ea835e6ff7ce862c7c2a46729363b))

### Features

- **client:** introduce Socky 🧦 - the nifty internal socket state manager ([#8](https://github.com/enisdenjo/graphql-ws/issues/8)) ([a4bee6f](https://github.com/enisdenjo/graphql-ws/commit/a4bee6fb8c1bd56637363a76f6ab0c3b64f55931))

## [1.0.2](https://github.com/enisdenjo/graphql-ws/compare/v1.0.1...v1.0.2) (2020-08-26)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- correctly detect WebSocket server ([eab29dc](https://github.com/enisdenjo/graphql-ws/commit/eab29dcae3d031a117de37dee09770833e9573cf))

## [1.0.1](https://github.com/enisdenjo/graphql-ws/compare/v1.0.0...v1.0.1) (2020-08-26)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Bug Fixes

- reset connected/connecting state when disconnecting and disposing ([2eb3cd5](https://github.com/enisdenjo/graphql-ws/commit/2eb3cd5965cf34f6d6b21748daea520163b9c789))
- **client:** cant read the `CloseEvent.reason` after bundling so just pass the whole event to the sink error and let the user handle it ([9ccb46b](https://github.com/enisdenjo/graphql-ws/commit/9ccb46bc80024cb2de823702d2bd308052c6c516))
- **client:** send complete message and close only if socket is still open ([49b75ce](https://github.com/enisdenjo/graphql-ws/commit/49b75cec60fec9c8a42119b124a9c54d29d30308))
- http and ws have no default exports ([5c01ed9](https://github.com/enisdenjo/graphql-ws/commit/5c01ed924793ce17f036d26d9d5d63cd5cecc6aa))
- include `types` file holding important types ([f3e4edf](https://github.com/enisdenjo/graphql-ws/commit/f3e4edf96e5c6cecf025811e2beb7ecc324ea962))
- **server:** scoped execution result formatter from `onConnect` ([f91fadb](https://github.com/enisdenjo/graphql-ws/commit/f91fadb6464a6e74f9a11555026dd5f9279df563))
- export both the client and the server from index ([29923b1](https://github.com/enisdenjo/graphql-ws/commit/29923b1e35a462c5b5a19d64603d59f25c1c5987))
- **server:** store the intial request in the context ([6927ee0](https://github.com/enisdenjo/graphql-ws/commit/6927ee01c0b8224f8290322a964e70382614d0e8))

## [1.0.0](https://github.com/enisdenjo/graphql-ws/compare/v0.0.2...v1.0.0) (2020-08-17)

### ⚠️ Deprecated

Package has been renamed from [`graphql-transport-ws`](https://www.npmjs.com/package/graphql-transport-ws) to [`graphql-ws`](https://www.npmjs.com/package/graphql-ws).

### Features

- **client:** Re-implement following the new transport protocol ([#6](https://github.com/enisdenjo/graphql-ws/issues/6)) ([5191a35](https://github.com/enisdenjo/graphql-ws/commit/5191a358098c6f9a661ae90e0420fa430db9152c))
- **server:** Implement following the new transport protocol ([#1](https://github.com/enisdenjo/graphql-ws/issues/1)) ([a412d25](https://github.com/enisdenjo/graphql-ws/commit/a412d2570e484046a058c11f39813c7794ec9147))
- Rewrite GraphQL over WebSocket Protocol ([#2](https://github.com/enisdenjo/graphql-ws/issues/2)) ([42045c5](https://github.com/enisdenjo/graphql-ws/commit/42045c577de9d95a81a37d850b38f4482914cebd))

### BREAKING CHANGES

- This lib is no longer compatible with [`subscriptions-transport-ws`](https://github.com/apollographql/subscriptions-transport-ws). It follows a [redesigned transport protocol](https://github.com/enisdenjo/graphql-ws/blob/2b8c3f095d382d299e9e1670eb907b37591626ca/PROTOCOL.md) aiming to improve security, stability and reduce ambiguity.
