/**
 *
 * server
 *
 */

import {
  ExecutionArgs,
  FormattedExecutionResult,
  getOperationAST,
  GraphQLError,
  execute as graphqlExecute,
  GraphQLFormattedError,
  parse as graphqlParse,
  GraphQLSchema,
  subscribe as graphqlSubscribe,
  validate as graphqlValidate,
  OperationTypeNode,
  versionInfo,
} from 'graphql';
import {
  CloseCode,
  ConnectionInitMessage,
  ExecutionResult,
  GRAPHQL_TRANSPORT_WS_PROTOCOL,
  ID,
  JSONMessageReplacer,
  JSONMessageReviver,
  Message,
  MessageType,
  parseMessage,
  PingMessage,
  PongMessage,
  stringifyMessage,
  SubscribeMessage,
  SubscribePayload,
} from './common';
import { isAsyncGenerator, isAsyncIterable, isObject } from './utils';

/** @category Server */
export type OperationResult =
  | Promise<
      | AsyncGenerator<ExecutionResult>
      | AsyncIterable<ExecutionResult>
      | ExecutionResult
    >
  | AsyncGenerator<ExecutionResult>
  | AsyncIterable<ExecutionResult>
  | ExecutionResult;

/**
 * A concrete GraphQL execution context value type.
 *
 * Mainly used because TypeScript collapses unions
 * with `any` or `unknown` to `any` or `unknown`. So,
 * we use a custom type to allow definitions such as
 * the `context` server option.
 *
 * @category Server
 */
export type GraphQLExecutionContextValue =
  // eslint-disable-next-line @typescript-eslint/ban-types
  | object // you can literally pass "any" JS object as the context value
  | symbol
  | number
  | string
  | boolean
  | undefined
  | null;

/** @category Server */
export interface ServerOptions<
  P extends ConnectionInitMessage['payload'] = ConnectionInitMessage['payload'],
  E = unknown,
> {
  /**
   * The GraphQL schema on which the operations
   * will be executed and validated against.
   *
   * If a function is provided, it will be called on
   * every subscription request allowing you to manipulate
   * schema dynamically.
   *
   * If the schema is left undefined, you're trusted to
   * provide one in the returned `ExecutionArgs` from the
   * `onSubscribe` callback.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  schema?:
    | undefined
    | GraphQLSchema
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
        args: Omit<ExecutionArgs, 'schema'>,
      ) => Promise<GraphQLSchema> | GraphQLSchema);
  /**
   * A value which is provided to every resolver and holds
   * important contextual information like the currently
   * logged in user, or access to a database.
   *
   * If you return from `onSubscribe`, and the returned value is
   * missing the `contextValue` field, this context will be used
   * instead.
   *
   * If you use the function signature, the final execution arguments
   * will be passed in (also the returned value from `onSubscribe`).
   * Since the context is injected on every subscribe, the `SubscribeMessage`
   * with the regular `Context` will be passed in through the arguments too.
   *
   * Note that the context function is invoked on each operation only once.
   * Meaning, for subscriptions, only at the point of initialising the subscription;
   * not on every subscription event emission. Read more about the context lifecycle
   * in subscriptions here: https://github.com/graphql/graphql-js/issues/894.
   */
  context?:
    | undefined
    | GraphQLExecutionContextValue
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
        args: ExecutionArgs,
      ) =>
        | Promise<GraphQLExecutionContextValue>
        | GraphQLExecutionContextValue);
  /**
   * The GraphQL root fields or resolvers to go
   * alongside the schema. Learn more about them
   * here: https://graphql.org/learn/execution/#root-fields-resolvers.
   *
   * If you return from `onSubscribe`, and the returned value is
   * missing the `rootValue` field, the relevant operation root
   * will be used instead.
   */
  roots?:
    | undefined
    | {
        [operation in OperationTypeNode]?: Record<
          string,
          NonNullable<ExecutionArgs['rootValue']>
        >;
      };
  /**
   * A custom GraphQL parse function allowing you to apply your own
   * parsing logic.
   *
   * Will not be used when implementing a custom `onSubscribe`.
   *
   * Throwing an error from within this function will close the socket
   * with the `Error` message in the close event reason.
   */
  parse?: undefined | typeof graphqlParse;
  /**
   * A custom GraphQL validate function allowing you to apply your
   * own validation rules.
   *
   * Returned, non-empty, array of `GraphQLError`s will be communicated
   * to the client through the `ErrorMessage`. Use an empty array if the
   * document is valid and no errors have been encountered.
   *
   * Will not be used when implementing a custom `onSubscribe`.
   *
   * Throwing an error from within this function will close the socket
   * with the `Error` message in the close event reason.
   */
  validate?: undefined | typeof graphqlValidate;
  /**
   * Is the `execute` function from GraphQL which is
   * used to execute the query and mutation operations.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  execute?: undefined | ((args: ExecutionArgs) => OperationResult);
  /**
   * Is the `subscribe` function from GraphQL which is
   * used to execute the subscription operation.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  subscribe?: undefined | ((args: ExecutionArgs) => OperationResult);
  /**
   * The amount of time for which the server will wait
   * for `ConnectionInit` message.
   *
   * Set the value to `Infinity`, `''`, `0`, `null` or `undefined` to skip waiting.
   *
   * If the wait timeout has passed and the client
   * has not sent the `ConnectionInit` message,
   * the server will terminate the socket by
   * dispatching a close event `4408: Connection initialisation timeout`
   *
   * @default 3_000 // 3 seconds
   */
  connectionInitWaitTimeout?: undefined | number;
  /**
   * Is the connection callback called when the
   * client requests the connection initialisation
   * through the message `ConnectionInit`.
   *
   * The message payload (`connectionParams` from the
   * client) is present in the `Context.connectionParams`.
   *
   * - Returning `true` or nothing from the callback will
   * allow the client to connect.
   *
   * - Returning `false` from the callback will
   * terminate the socket by dispatching the
   * close event `4403: Forbidden`.
   *
   * - Returning a `Record` from the callback will
   * allow the client to connect and pass the returned
   * value to the client through the optional `payload`
   * field in the `ConnectionAck` message.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  onConnect?:
    | undefined
    | ((
        ctx: Context<P, E>,
      ) =>
        | Promise<Record<string, unknown> | boolean | void>
        | Record<string, unknown>
        | boolean
        | void);
  /**
   * Called when the client disconnects for whatever reason after
   * he successfully went through the connection initialisation phase.
   * Provides the close event too. Beware that this callback happens
   * AFTER all subscriptions have been gracefully completed and BEFORE
   * the `onClose` callback.
   *
   * If you are interested in tracking the subscriptions completions,
   * consider using the `onComplete` callback.
   *
   * This callback will be called EXCLUSIVELY if the client connection
   * is acknowledged. Meaning, `onConnect` will be called before the `onDisconnect`.
   *
   * For tracking socket closures at any point in time, regardless
   * of the connection state - consider using the `onClose` callback.
   */
  onDisconnect?:
    | undefined
    | ((
        ctx: Context<P, E>,
        code?: number,
        reason?: string,
      ) => Promise<void> | void);
  /**
   * Called when the client sends a {@link MessageType.Ping} message, at any
   * point after the connection is opened - before or after the connection
   * initialisation phase.
   *
   * If the client sent the ping with a payload, it will be passed through the
   * second argument. The first argument provides the {@link Context} of the
   * connection.
   *
   * If this callback is implemented, the server will still automatically reply
   * to the ping with a pong, right after the callback resolves. Use the
   * low-level `onPing` listener on the websocket itself for full control over
   * the response - implementing that listener disables the automatic pong.
   */
  onPing?:
    | undefined
    | ((
        ctx: Context<P, E>,
        payload: PingMessage['payload'],
      ) => Promise<void> | void);
  /**
   * Called when the client sends a {@link MessageType.Pong} message, at any
   * point after the connection is opened - before or after the connection
   * initialisation phase.
   *
   * If the client sent the pong with a payload, it will be passed through the
   * second argument. The first argument provides the {@link Context} of the
   * connection.
   */
  onPong?:
    | undefined
    | ((
        ctx: Context<P, E>,
        payload: PongMessage['payload'],
      ) => Promise<void> | void);
  /**
   * Called when the socket closes for whatever reason, at any
   * point in time. Provides the close event too. Beware
   * that this callback happens AFTER all subscriptions have
   * been gracefully completed and AFTER the `onDisconnect` callback.
   *
   * If you are interested in tracking the subscriptions completions,
   * consider using the `onComplete` callback.
   *
   * In comparison to `onDisconnect`, this callback will ALWAYS
   * be called, regardless if the user successfully went through
   * the connection initialisation or not. `onConnect` might not
   * called before the `onClose`.
   */
  onClose?:
    | undefined
    | ((
        ctx: Context<P, E>,
        code?: number,
        reason?: string,
      ) => Promise<void> | void);
  /**
   * The subscribe callback executed right after
   * acknowledging the request before any payload
   * processing has been performed.
   *
   * If you return `ExecutionArgs` from the callback,
   * it will be used instead of trying to build one
   * internally. In this case, you are responsible
   * for providing a ready set of arguments which will
   * be directly plugged in the operation execution.
   *
   * Omitting the fields `contextValue` or `rootValue`
   * from the returned value will have the provided server
   * options fill in the gaps.
   *
   * To report GraphQL errors simply return an array
   * of them from the callback, they will be reported
   * to the client through the error message.
   *
   * Useful for preparing the execution arguments
   * following a custom logic. A typical use case are
   * persisted queries, you can identify the query from
   * the subscribe message and create the GraphQL operation
   * execution args which are then returned by the function.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  onSubscribe?:
    | undefined
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
      ) =>
        | Promise<ExecutionArgs | readonly GraphQLError[] | void>
        | ExecutionArgs
        | readonly GraphQLError[]
        | void);
  /**
   * Executed after the operation call resolves. For streaming
   * operations, triggering this callback does not necessarily
   * mean that there is already a result available - it means
   * that the subscription process for the stream has resolved
   * and that the client is now subscribed.
   *
   * The `OperationResult` argument is the result of operation
   * execution. It can be an iterator or already a value.
   *
   * If you want the single result and the events from a streaming
   * operation, use the `onNext` callback.
   *
   * Use this callback to listen for subscribe operation and
   * execution result manipulation.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  onOperation?:
    | undefined
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
        args: ExecutionArgs,
        result: OperationResult,
      ) => Promise<OperationResult | void> | OperationResult | void);
  /**
   * Executed after an error occurred right before it
   * has been dispatched to the client.
   *
   * Use this callback to format the outgoing GraphQL
   * errors before they reach the client.
   *
   * Returned result will be injected in the error message payload.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  onError?:
    | undefined
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
        errors: readonly GraphQLError[],
      ) =>
        | Promise<readonly GraphQLFormattedError[] | void>
        | readonly GraphQLFormattedError[]
        | void);
  /**
   * Handles an error thrown or rejected by the operation iterator's
   * `return()` during client cancellation or socket shutdown. This also
   * applies when the operation returns its iterator after cancellation.
   *
   * No error message is sent for an operation that has been cancelled.
   * Return normally to handle the error, or throw a replacement error to
   * propagate it to the transport. Without this hook the error propagates.
   */
  onOperationCleanupError?:
    | undefined
    | ((
        ctx: Context<P, E>,
        id: string,
        error: unknown,
      ) => Promise<void> | void);
  /**
   * Executed after an operation has emitted a result right before
   * that result has been sent to the client. Results from both
   * single value and streaming operations will appear in this callback.
   *
   * Use this callback if you want to format the execution result
   * before it reaches the client.
   *
   * Returned result will be injected in the next message payload.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   */
  onNext?:
    | undefined
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
        args: ExecutionArgs,
        result: ExecutionResult,
      ) =>
        | Promise<FormattedExecutionResult | void>
        | FormattedExecutionResult
        | void);
  /**
   * The complete callback is executed after the
   * operation has completed right before sending
   * the complete message to the client.
   *
   * Throwing an error from within this function will
   * close the socket with the `Error` message
   * in the close event reason.
   *
   * Since the library makes sure to complete streaming
   * operations even after an abrupt closure, this callback
   * will still be called.
   */
  onComplete?:
    | undefined
    | ((
        ctx: Context<P, E>,
        id: string,
        payload: SubscribePayload,
      ) => Promise<void> | void);
  /**
   * An optional override for the JSON.parse function used to hydrate
   * incoming messages to this server. Useful for parsing custom datatypes
   * out of the incoming JSON.
   */
  jsonMessageReviver?: undefined | JSONMessageReviver;
  /**
   * An optional override for the JSON.stringify function used to serialize
   * outgoing messages to from server. Useful for serializing custom
   * datatypes out to the client.
   */
  jsonMessageReplacer?: undefined | JSONMessageReplacer;
}

/** @category Server */
export interface Server<E = undefined> {
  /**
   * New socket has been established. The lib will validate
   * the protocol and use the socket accordingly. Returned promise
   * will resolve after the socket closes.
   *
   * The second argument will be passed in the `extra` field
   * of the `Context`. You may pass the initial request or the
   * original WebSocket, if you need it down the road.
   *
   * Returns a function that should be called when the same socket
   * has been closed, for whatever reason. The close code and reason
   * must be passed for reporting to the `onDisconnect` callback. Returned
   * promise will resolve once the internal cleanup is complete.
   */
  opened(
    socket: WebSocket,
    ctxExtra: E,
  ): (code?: number, reason?: string) => Promise<void>; // closed
}

/** @category Server */
export interface WebSocket {
  /**
   * The subprotocol of the WebSocket. Will be used
   * to validate against the supported ones.
   */
  readonly protocol: string;
  /**
   * Sends a message through the socket. Will always
   * provide a `string` message.
   *
   * Please take care that the send is ready. Meaning,
   * only provide a truly OPEN socket through the `opened`
   * method of the `Server`.
   *
   * The returned promise is used to control the flow of data
   * (like handling backpressure).
   */
  send(data: string): Promise<void> | void;
  /**
   * Closes the socket gracefully. Will always provide
   * the appropriate code and close reason. `onDisconnect`
   * callback will be called.
   *
   * The returned promise is used to control the graceful
   * closure.
   */
  close(code?: number, reason?: string): Promise<void> | void;
  /**
   * Called when message is received. The library requires the data
   * to be a `string`.
   *
   * All operations requested from the client will block the promise until
   * completed, this means that the callback will not resolve until all
   * subscription events have been emitted (or until the client has completed
   * the stream), or until the query/mutation resolves.
   *
   * Exceptions raised during any phase of operation processing will
   * reject the callback's promise, catch them and communicate them
   * to your clients however you wish.
   */
  onMessage(cb: (data: string) => Promise<void>): void;
  /**
   * Implement a listener for the `PingMessage` sent from the client to the server.
   * If the client sent the ping with a payload, it will be passed through the
   * first argument.
   *
   * If this listener is implemented, the server will NOT automatically reply
   * to any pings from the client. Implementing it makes it your responsibility
   * to decide how and when to respond.
   */
  onPing?(payload: PingMessage['payload']): Promise<void> | void;
  /**
   * Implement a listener for the `PongMessage` sent from the client to the server.
   * If the client sent the pong with a payload, it will be passed through the
   * first argument.
   */
  onPong?(payload: PongMessage['payload']): Promise<void> | void;
}

/** @category Server */
export interface Context<
  P extends ConnectionInitMessage['payload'] = ConnectionInitMessage['payload'],
  E = unknown,
> {
  /**
   * Indicates that the `ConnectionInit` message
   * has been received by the server. If this is
   * `true`, the client wont be kicked off after
   * the wait timeout has passed.
   */
  readonly connectionInitReceived: boolean;
  /**
   * Indicates that the connection was acknowledged
   * by having dispatched the `ConnectionAck` message
   * to the related client.
   */
  readonly acknowledged: boolean;
  /** The parameters passed during the connection initialisation. */
  readonly connectionParams?: Readonly<P>;
  /**
   * Holds the active subscriptions for this context. **All operations**
   * that are taking place are aggregated here. The user is _subscribed_
   * to an operation when waiting for result(s).
   *
   * If the subscription behind an ID is an `AsyncIterator` - the operation
   * is streaming; on the contrary, if the subscription is `null` - it is simply
   * a reservation, meaning - the operation resolves to a single result or is still
   * pending/being prepared.
   */
  readonly subscriptions: Record<
    ID,
    AsyncGenerator<unknown> | AsyncIterable<unknown> | null
  >;
  /**
   * An extra field where you can store your own context values
   * to pass between callbacks.
   */
  extra: E;
}

/**
 * Makes a Protocol compliant WebSocket GraphQL server. The server
 * is actually an API which is to be used with your favourite WebSocket
 * server library!
 *
 * Read more about the [GraphQL over WebSocket Protocol](https://github.com/graphql/graphql-over-http/blob/main/rfcs/GraphQLOverWebSocket.md).
 *
 * @category Server
 */
export function makeServer<
  P extends ConnectionInitMessage['payload'] = ConnectionInitMessage['payload'],
  E = unknown,
>(options: ServerOptions<P, E>): Server<E> {
  const {
    schema,
    context,
    roots,
    parse,
    validate,
    execute,
    subscribe,
    connectionInitWaitTimeout = 3_000, // 3 seconds
    onConnect,
    onDisconnect,
    onPing,
    onPong,
    onClose,
    onSubscribe,
    onOperation,
    onNext,
    onError,
    onOperationCleanupError,
    onComplete,
    jsonMessageReviver: reviver,
    jsonMessageReplacer: replacer,
  } = options;

  async function closeOperation(
    ctx: Context<P, E>,
    id: string,
    iterator: AsyncGenerator<unknown>,
  ) {
    try {
      await iterator.return(undefined);
    } catch (err) {
      if (!onOperationCleanupError) throw err;
      await onOperationCleanupError(ctx, id, err);
    }
  }

  return {
    opened(socket, extra) {
      const ctx: Context<P, E> = {
        connectionInitReceived: false,
        acknowledged: false,
        subscriptions: Object.create(null),
        extra,
      };

      // a token for each reserved id: a client can re-use the id of a completed operation,
      // so an operation that ends late must not act on the reservation of a newer one
      const reservations = new Map<string, object>();

      if (socket.protocol !== GRAPHQL_TRANSPORT_WS_PROTOCOL) {
        socket.close(
          CloseCode.SubprotocolNotAcceptable,
          'Subprotocol not acceptable',
        );
        return async (code, reason) => {
          /* nothing was set up, just notify the closure */
          await onClose?.(ctx, code, reason);
        };
      }

      // kick the client off (close socket) if the connection has
      // not been initialised after the specified wait timeout
      const connectionInitWait =
        connectionInitWaitTimeout > 0 && isFinite(connectionInitWaitTimeout)
          ? setTimeout(() => {
              if (!ctx.connectionInitReceived)
                socket.close(
                  CloseCode.ConnectionInitialisationTimeout,
                  'Connection initialisation timeout',
                );
            }, connectionInitWaitTimeout)
          : null;

      socket.onMessage(async function onMessage(data) {
        let message: Message;
        try {
          message = parseMessage(data, reviver);
        } catch (err) {
          return socket.close(CloseCode.BadRequest, 'Invalid message received');
        }
        switch (message.type) {
          case MessageType.ConnectionInit: {
            if (ctx.connectionInitReceived)
              return socket.close(
                CloseCode.TooManyInitialisationRequests,
                'Too many initialisation requests',
              );

            // @ts-expect-error: I can write
            ctx.connectionInitReceived = true;

            if (isObject(message.payload))
              // @ts-expect-error: I can write
              ctx.connectionParams = message.payload;

            const permittedOrPayload = await onConnect?.(ctx);
            if (permittedOrPayload === false)
              return socket.close(CloseCode.Forbidden, 'Forbidden');

            // we should acknowledge before send to avoid race conditions (like those exampled in https://github.com/enisdenjo/graphql-ws/issues/501)
            // even if the send fails/throws, the connection should be closed because its malfunctioning
            // @ts-expect-error: I can write
            ctx.acknowledged = true;

            await socket.send(
              stringifyMessage<MessageType.ConnectionAck>(
                isObject(permittedOrPayload)
                  ? {
                      type: MessageType.ConnectionAck,
                      payload: permittedOrPayload,
                    }
                  : {
                      type: MessageType.ConnectionAck,
                      // payload is completely absent if not provided
                    },
                replacer,
              ),
            );
            return;
          }
          case MessageType.Ping: {
            await onPing?.(ctx, message.payload);

            if (socket.onPing) {
              // if the onPing listener is registered, automatic pong is disabled
              return await socket.onPing(message.payload);
            }

            await socket.send(
              stringifyMessage(
                message.payload
                  ? { type: MessageType.Pong, payload: message.payload }
                  : {
                      type: MessageType.Pong,
                      // payload is completely absent if not provided
                    },
                replacer,
              ),
            );
            return;
          }
          case MessageType.Pong:
            await onPong?.(ctx, message.payload);
            return await socket.onPong?.(message.payload);
          case MessageType.Subscribe: {
            if (!ctx.acknowledged)
              return socket.close(CloseCode.Unauthorized, 'Unauthorized');

            const { id, payload } = message;
            if (id in ctx.subscriptions)
              return socket.close(
                CloseCode.SubscriberAlreadyExists,
                `Subscriber for ${id} already exists`,
              );

            // if this turns out to be a streaming operation, the subscription value
            // will change to an `AsyncIterable`, otherwise it will stay as is
            ctx.subscriptions[id] = null;
            const reservation = {};
            reservations.set(id, reservation);
            /** Whether the client did not complete this operation yet. */
            const reserved = () =>
              id in ctx.subscriptions && reservations.get(id) === reservation;

            const emit = {
              next: async (
                result: ExecutionResult,
                { id, payload }: SubscribeMessage,
                args: ExecutionArgs,
              ) => {
                const { errors, ...resultWithoutErrors } = result;
                const maybeResult = await onNext?.(
                  ctx,
                  id,
                  payload,
                  args,
                  result,
                );
                await socket.send(
                  stringifyMessage<MessageType.Next>(
                    {
                      id,
                      type: MessageType.Next,
                      payload: maybeResult || {
                        ...resultWithoutErrors,
                        // omit errors completely if not defined
                        ...(errors
                          ? { errors: errors.map((e) => e.toJSON()) }
                          : {}),
                      },
                    },
                    replacer,
                  ),
                );
              },
              error: async (
                errors: readonly GraphQLError[],
                { id, payload }: SubscribeMessage,
              ) => {
                const maybeErrors = await onError?.(ctx, id, payload, errors);
                await socket.send(
                  stringifyMessage<MessageType.Error>(
                    {
                      id,
                      type: MessageType.Error,
                      payload: maybeErrors || errors.map((e) => e.toJSON()),
                    },
                    replacer,
                  ),
                );
              },
              complete: async (
                notifyClient: boolean,
                { id, payload }: SubscribeMessage,
              ) => {
                await onComplete?.(ctx, id, payload);
                if (notifyClient)
                  await socket.send(
                    stringifyMessage<MessageType.Complete>(
                      {
                        id,
                        type: MessageType.Complete,
                      },
                      replacer,
                    ),
                  );
              },
            };

            try {
              let execArgs: ExecutionArgs;
              const maybeExecArgsOrErrors = await onSubscribe?.(
                ctx,
                message.id,
                message.payload,
              );
              if (maybeExecArgsOrErrors) {
                if (areGraphQLErrors(maybeExecArgsOrErrors))
                  return reserved()
                    ? await emit.error(maybeExecArgsOrErrors, message)
                    : void 0;
                else if (Array.isArray(maybeExecArgsOrErrors))
                  throw new Error(
                    'Invalid return value from onSubscribe hook, expected an array of GraphQLError objects',
                  );
                // not errors, is exec args
                execArgs = maybeExecArgsOrErrors;
              } else {
                // you either provide a schema dynamically through
                // `onSubscribe` or you set one up during the server setup
                if (!schema)
                  throw new Error('The GraphQL schema is not provided');

                const args = {
                  operationName: payload.operationName,
                  document: (parse ?? graphqlParse)(payload.query),
                  variableValues: payload.variables,
                };
                execArgs = {
                  ...args,
                  schema:
                    typeof schema === 'function'
                      ? await schema(ctx, id, payload, args)
                      : schema,
                };
                const validationErrors = (validate ?? graphqlValidate)(
                  execArgs.schema,
                  execArgs.document,
                );
                if (validationErrors.length > 0)
                  return reserved()
                    ? await emit.error(validationErrors, message)
                    : void 0;
              }

              const operationAST = getOperationAST(
                execArgs.document,
                execArgs.operationName,
              );
              if (!operationAST)
                return reserved()
                  ? await emit.error(
                      [new GraphQLError('Unable to identify operation')],
                      message,
                    )
                  : void 0;

              // if `onSubscribe` didn't specify a rootValue, inject one
              if (!('rootValue' in execArgs))
                execArgs.rootValue = roots?.[operationAST.operation];

              // if `onSubscribe` didn't specify a context, inject one
              if (!('contextValue' in execArgs))
                execArgs.contextValue =
                  typeof context === 'function'
                    ? await context(ctx, id, payload, execArgs)
                    : context;

              // the execution arguments have been prepared
              // perform the operation and act accordingly
              let operationResult;
              if (operationAST.operation === 'subscription')
                operationResult = await (subscribe ?? graphqlSubscribe)(
                  execArgs,
                );
              // operation === 'query' || 'mutation'
              else
                operationResult = await (execute ?? graphqlExecute)(execArgs);

              const maybeResult = await onOperation?.(
                ctx,
                id,
                payload,
                execArgs,
                operationResult,
              );
              if (maybeResult) operationResult = maybeResult;

              if (isAsyncIterable(operationResult)) {
                /** multiple emitted results */
                if (!reserved()) {
                  // subscription was completed/canceled before the operation settled
                  if (isAsyncGenerator(operationResult))
                    await closeOperation(ctx, id, operationResult);
                } else {
                  ctx.subscriptions[id] = operationResult;
                  try {
                    for await (const result of operationResult) {
                      // a source that waits when the client completes yields once more
                      // before it handles the return, so emit only while it holds the id
                      if (ctx.subscriptions[id] === operationResult)
                        await emit.next(result, message, execArgs);
                    }
                  } catch (err) {
                    const originalError =
                      err instanceof Error ? err : new Error(String(err));
                    await emit.error(
                      [
                        versionInfo.major >= 17
                          ? new GraphQLError(
                              originalError.message,
                              // graphql@17 deprecated originalError in favor of cause
                              // @ts-ignore graphql@15 and less don't have the second arg as object (version is ensured by versionInfo.major check above)
                              { cause: originalError },
                            )
                          : versionInfo.major >= 16
                            ? new GraphQLError(
                                originalError.message,
                                // @ts-ignore graphql@15 and less don't have the second arg as object
                                { originalError },
                              )
                            : // versionInfo.major <= 15
                              new GraphQLError(
                                originalError.message,
                                null,
                                // @ts-ignore graphql@17 removed the positional-args constructor
                                null,
                                null,
                                null,
                                originalError,
                              ),
                      ],
                      message,
                    );
                    // error terminates the operation per spec — prevent
                    // emit.complete from notifying the client
                    if (reserved()) delete ctx.subscriptions[id];
                  }
                }
              } else {
                /** single emitted result */
                // if the client completed the subscription before the single result
                // became available, he effectively canceled it and no data should be sent
                if (reserved())
                  await emit.next(operationResult, message, execArgs);
              }

              // lack of subscription at this point indicates that the client
              // completed the subscription, he doesn't need to be reminded
              await emit.complete(reserved(), message);
            } finally {
              // whatever happens to the subscription, we finally want to get rid of the reservation,
              // but only of our own: the client may have re-used the id for a new operation
              if (reservations.get(id) === reservation) {
                delete ctx.subscriptions[id];
                reservations.delete(id);
              }
            }
            return;
          }
          case MessageType.Complete: {
            const subscription = ctx.subscriptions[message.id];
            delete ctx.subscriptions[message.id]; // deleting the subscription means no further activity should take place
            reservations.delete(message.id);
            if (isAsyncGenerator(subscription))
              await closeOperation(ctx, message.id, subscription);
            return;
          }
          default:
            throw new Error(
              `Unexpected message of type ${message.type} received`,
            );
        }
      });

      // wait for close, cleanup and the disconnect callback
      return async (code, reason) => {
        if (connectionInitWait) clearTimeout(connectionInitWait);

        const subs = { ...ctx.subscriptions };
        // @ts-expect-error: I can write
        ctx.subscriptions = Object.create(null); // deleting the subscription means no further activity should take place

        // we return all iterable subscriptions immediatelly, independant of the order
        await Promise.all(
          Object.entries(subs).map(([id, sub]) =>
            isAsyncGenerator(sub) ? closeOperation(ctx, id, sub) : undefined,
          ),
        );

        if (ctx.acknowledged) await onDisconnect?.(ctx, code, reason);
        await onClose?.(ctx, code, reason);
      };
    },
  };
}

/**
 * Helper utility for choosing the "graphql-transport-ws" subprotocol from
 * a set of WebSocket subprotocols.
 *
 * Accepts a set of already extracted WebSocket subprotocols or the raw
 * Sec-WebSocket-Protocol header value. In either case, if the right
 * protocol appears, it will be returned.
 *
 * By specification, the server should not provide a value with Sec-WebSocket-Protocol
 * if it does not agree with client's subprotocols. The client has a responsibility
 * to handle the connection afterwards.
 *
 * @category Server
 */
export function handleProtocols(
  protocols: Set<string> | string[] | string,
): typeof GRAPHQL_TRANSPORT_WS_PROTOCOL | false {
  switch (true) {
    case protocols instanceof Set &&
      protocols.has(GRAPHQL_TRANSPORT_WS_PROTOCOL):
    case Array.isArray(protocols) &&
      protocols.includes(GRAPHQL_TRANSPORT_WS_PROTOCOL):
    case typeof protocols === 'string' &&
      protocols
        .split(',')
        .map((p) => p.trim())
        .includes(GRAPHQL_TRANSPORT_WS_PROTOCOL):
      return GRAPHQL_TRANSPORT_WS_PROTOCOL;
    default:
      return false;
  }
}

/** @private */
export function areGraphQLErrors(obj: unknown): obj is readonly GraphQLError[] {
  return (
    Array.isArray(obj) &&
    // must be at least one error
    obj.length > 0 &&
    // error has at least a message
    obj.every((ob) => ob instanceof GraphQLError)
  );
}
