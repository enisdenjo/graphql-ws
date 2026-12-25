// @vitest-environment jsdom

import { EventEmitter } from 'events';
import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll, beforeAll, beforeEach, describe, it, vitest } from 'vitest';
import WebSocket from 'ws';
import {
  Client,
  createClient,
  EventListener,
  TerminatedCloseEvent,
} from '../src/client';
import {
  CloseCode,
  FormattedExecutionResult,
  MessageType,
  parseMessage,
  stringifyMessage,
  SubscribePayload,
} from '../src/common';
import { pong } from './fixtures/simple';
import { startRawServer, startWSTServer as startTServer } from './utils';
import { createDeferred } from './utils/deferred';

// silence console.error calls for nicer tests overview
const consoleError = console.error;
beforeAll(() => {
  console.error = () => {
    // silence
  };
});
afterAll(() => {
  console.error = consoleError;
});

// simulate browser environment for easier client testing
beforeEach(() => {
  Object.assign(global, {
    WebSocket: WebSocket,
  });
});

// Just does nothing
function noop(): void {
  /**/
}

interface TSubscribe<T> {
  waitForNext: (
    test?: (value: FormattedExecutionResult<T, unknown>) => void,
    expire?: number,
  ) => Promise<void>;
  waitForError: (
    test?: (error: unknown) => void,
    expire?: number,
  ) => Promise<void>;
  waitForComplete: (test?: () => void, expire?: number) => Promise<void>;
  dispose: () => void;
}

function tsubscribe<T = unknown>(
  client: Client,
  payload: SubscribePayload,
): TSubscribe<T> {
  const emitter = new EventEmitter();
  const results: FormattedExecutionResult<T, unknown>[] = [];
  let error: unknown,
    completed = false;
  const dispose = client.subscribe<T>(payload, {
    next: (value) => {
      results.push(value);
      emitter.emit('next');
    },
    error: (err) => {
      error = err;
      emitter.emit('err');
      emitter.removeAllListeners();
    },
    complete: () => {
      completed = true;
      emitter.emit('complete');
      emitter.removeAllListeners();
    },
  });

  return {
    waitForNext: (test, expire) => {
      return new Promise((resolve) => {
        function done() {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          const result = results.shift()!;
          test?.(result);
          resolve();
        }
        if (results.length > 0) return done();
        emitter.once('next', done);
        if (expire)
          setTimeout(() => {
            emitter.off('next', done); // expired
            resolve();
          }, expire);
      });
    },
    waitForError: (test, expire) => {
      return new Promise((resolve) => {
        function done() {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          test?.(error);
          resolve();
        }
        if (error) return done();
        emitter.once('err', done);
        if (expire)
          setTimeout(() => {
            emitter.off('err', done); // expired
            resolve();
          }, expire);
      });
    },
    waitForComplete: (test, expire) => {
      return new Promise((resolve) => {
        function done() {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          test?.();
          resolve();
        }
        if (completed) return done();
        emitter.once('complete', done);
        if (expire)
          setTimeout(() => {
            emitter.off('complete', done); // expired
            resolve();
          }, expire);
      });
    },
    dispose,
  };
}

/**
 * Tests
 */

it('should use the provided WebSocket implementation', async () => {
  const { url } = await startTServer();

  Object.assign(global, {
    WebSocket: null,
  });

  const { resolve: connected, promise: waitForConnect } = createDeferred();
  createClient({
    url,
    retryAttempts: 0,
    onNonLazyError: noop,
    lazy: false,
    webSocketImpl: WebSocket,
    on: {
      connected: () => connected(),
    },
  });
  await waitForConnect;
});

it('should accept a function for the url', async () => {
  const { url, ...server } = await startTServer();

  createClient({
    url: () => Promise.resolve(url),
    retryAttempts: 0,
    onNonLazyError: noop,
    lazy: false,
  });

  await server.waitForClient();
});

it('should not accept invalid WebSocket implementations', async ({
  expect,
}) => {
  const { url } = await startTServer();

  Object.assign(global, {
    WebSocket: null,
  });

  expect(() =>
    createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
      lazy: false,
      webSocketImpl: {},
    }),
  ).toThrow();
});

it('should recieve optional connection ack payload in event handler', async ({
  expect,
}) => {
  const { url } = await startTServer({
    onConnect: () => ({ itsa: 'me' }),
  });

  const { resolve: connected, promise: waitForConnect } = createDeferred();
  createClient({
    url,
    retryAttempts: 0,
    onNonLazyError: noop,
    lazy: false,
    on: {
      connected: (_socket, payload) => {
        expect(payload).toEqual({ itsa: 'me' });
        connected();
      },
    },
  });
  await waitForConnect;
});

it('should close with error message during connecting issues', async ({
  expect,
}) => {
  expect.assertions(4);

  const { url } = await startTServer();

  const { resolve: closed, promise: waitForClose } = createDeferred();
  const someErr = new Error('Welcome');
  const client = createClient({
    url,
    retryAttempts: 0,
    onNonLazyError: noop,
    on: {
      closed: (event) => {
        expect((event as CloseEvent).code).toBe(CloseCode.BadResponse);
        expect((event as CloseEvent).reason).toBe('Welcome');
        expect((event as CloseEvent).wasClean).toBeTruthy();

        closed();
      },
      connected: () => {
        // the `connected` listener is called right before successful connection
        throw someErr;
      },
    },
  });

  const sub = tsubscribe(client, {
    query: 'query { getValue }',
  });

  await sub.waitForError((err) => {
    expect(err).toBe(someErr);
  });

  await waitForClose;
});

it('should pass the `connectionParams` through', async ({ expect }) => {
  const server = await startTServer();

  let client = createClient({
    url: server.url,
    retryAttempts: 0,
    onNonLazyError: noop,
    lazy: false,
    connectionParams: { auth: 'token' },
  });
  await server.waitForConnect((ctx) => {
    expect(ctx.connectionParams).toEqual({ auth: 'token' });
  });
  await client.dispose();

  client = createClient({
    url: server.url,
    retryAttempts: 0,
    onNonLazyError: noop,
    lazy: false,
    connectionParams: () => ({ from: 'func' }),
  });
  await server.waitForConnect((ctx) => {
    expect(ctx.connectionParams).toEqual({ from: 'func' });
  });
  await client.dispose();

  client = createClient({
    url: server.url,
    retryAttempts: 0,
    onNonLazyError: noop,
    lazy: false,
    connectionParams: () => Promise.resolve({ from: 'promise' }),
  });
  await server.waitForConnect((ctx) => {
    expect(ctx.connectionParams).toEqual({ from: 'promise' });
  });
});

it('should close the socket if the `connectionParams` rejects or throws', async ({
  expect,
}) => {
  expect.assertions(8);

  const server = await startTServer();

  const someErr = new Error('No auth?');

  let client = createClient({
    url: server.url,
    retryAttempts: 0,
    onNonLazyError: noop,
    on: {
      closed: (event) => {
        expect((event as CloseEvent).code).toBe(CloseCode.InternalClientError);
        expect((event as CloseEvent).reason).toBe('No auth?');
        expect((event as CloseEvent).wasClean).toBeTruthy();
      },
    },
    connectionParams: () => {
      throw someErr;
    },
  });

  let sub = tsubscribe(client, { query: '{ getValue }' });
  await sub.waitForError((err) => {
    expect(err).toBe(someErr);
  });

  const { resolve: closed, promise: waitForClosed } = createDeferred();

  client = createClient({
    url: server.url,
    retryAttempts: 0,
    onNonLazyError: noop,
    on: {
      closed: (event) => {
        expect((event as CloseEvent).code).toBe(CloseCode.InternalClientError);
        expect((event as CloseEvent).reason).toBe('No auth?');
        expect((event as CloseEvent).wasClean).toBeTruthy();

        closed();
      },
    },
    connectionParams: () => Promise.reject(someErr),
  });

  sub = tsubscribe(client, { query: '{ getValue }' });
  await sub.waitForError((err) => {
    expect(err).toBe(someErr);
  });

  await waitForClosed;
});

it('should report close events when `connectionParams` takes too long', async ({
  expect,
}) => {
  const server = await startTServer({
    connectionInitWaitTimeout: 10,
  });

  // lazy
  const client = createClient({
    url: server.url,
    retryAttempts: 0,
    connectionParams: () =>
      // takes longer than the connectionInitWaitTimeout
      new Promise<undefined>((resolve) => setTimeout(resolve, 20)),
  });

  const sub = tsubscribe(client, { query: '{ getValue }' });

  await sub.waitForError((event) => {
    expect((event as CloseEvent).code).toBe(
      CloseCode.ConnectionInitialisationTimeout,
    );
  });

  const { resolve: nonLazyError, promise: waitForNonLazyError } =
    createDeferred();

  // non-lazy
  createClient({
    url: server.url,
    retryAttempts: 0,
    lazy: false,
    onNonLazyError: (event) => {
      expect((event as CloseEvent).code).toBe(
        CloseCode.ConnectionInitialisationTimeout,
      );
      nonLazyError();
    },
    connectionParams: () =>
      // takes longer than the connectionInitWaitTimeout
      new Promise<undefined>((resolve) => setTimeout(resolve, 20)),
  });

  await waitForNonLazyError;
});

it('should not send the complete message if the socket is not open', async ({
  task,
}) => {
  const { url, waitForOperation } = await startTServer();

  let close = () => {
    // see below
  };
  class MockWebSocket extends WebSocket {
    constructor(...args: unknown[]) {
      // @ts-expect-error Args will fit
      super(...args);
      close = () => this.close();
    }

    public override send(data: string) {
      if (this.readyState !== WebSocket.OPEN)
        throw new Error("Shouldn't send anything through a non-OPEN socket");
      super.send(data);
    }
  }

  const client = createClient({
    webSocketImpl: MockWebSocket,
    url,
    retryAttempts: 0,
    onNonLazyError: noop,
  });
  const sub = tsubscribe(client, {
    query: `subscription { ping(key: "${task.id}") }`,
  });
  await waitForOperation();

  // client leaves
  close();

  // dispose of the subscription which should complete the connection
  sub.dispose();
  await sub.waitForComplete();
});

it('should not reject unhandled when a subscription is disposed before connecting and the client is disposed', async ({
  expect,
}) => {
  // acknowledges the connection and delivers the close event on a microtask,
  // like some WebSocket implementations (e.g. @mswjs/interceptors) do
  class MicrotaskCloseWebSocket extends EventTarget {
    public static CONNECTING = 0;
    public static OPEN = 1;
    public static CLOSING = 2;
    public static CLOSED = 3;
    public readyState = MicrotaskCloseWebSocket.CONNECTING;
    public protocol = 'graphql-transport-ws';
    public onopen: ((event: Event) => void) | null = null;
    public onmessage: ((event: MessageEvent) => void) | null = null;
    public onclose: ((event: CloseEvent) => void) | null = null;
    public onerror: ((event: Event) => void) | null = null;

    constructor() {
      super();
      setTimeout(() => {
        this.readyState = MicrotaskCloseWebSocket.OPEN;
        this.onopen?.(new Event('open'));
      });
    }

    public send(data: string) {
      if (parseMessage(data).type === MessageType.ConnectionInit) {
        setTimeout(() =>
          this.onmessage?.(
            new MessageEvent('message', {
              data: stringifyMessage({ type: MessageType.ConnectionAck }),
            }),
          ),
        );
      }
    }

    public close(code = 1000, reason = '') {
      if (this.readyState >= MicrotaskCloseWebSocket.CLOSING) return;
      this.readyState = MicrotaskCloseWebSocket.CLOSING;
      queueMicrotask(() => {
        this.readyState = MicrotaskCloseWebSocket.CLOSED;
        this.onclose?.(
          new CloseEvent('close', { code, reason, wasClean: true }),
        );
      });
    }
  }

  const unhandledRejections: unknown[] = [];
  const onUnhandledRejection = (reason: unknown) => {
    unhandledRejections.push(reason);
  };
  process.on('unhandledRejection', onUnhandledRejection);

  try {
    const client = createClient({
      url: 'ws://localhost',
      webSocketImpl: MicrotaskCloseWebSocket,
    });

    const dispose = client.subscribe(
      { query: '{ getValue }' },
      { next: noop, error: noop, complete: noop },
    );
    dispose();
    await client.dispose();

    // let the close event and any rejections settle
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(unhandledRejections).toEqual([]);
  } finally {
    process.off('unhandledRejection', onUnhandledRejection);
  }
});

it('should not call complete after subscription error', async () => {
  const { url } = await startTServer();

  const client = createClient({
    url,
    lazy: true,
    retryAttempts: 0,
  });

  // invalid subscription
  const sub = tsubscribe(client, {
    query: '{ iDontExist }',
  });

  // report error
  await sub.waitForError();

  // but not complete
  await sub.waitForComplete(() => {
    throw new Error("shouldn't have completed");
  }, 20);
});

it('should not call next after the server completes in the same read', async ({
  expect,
}) => {
  const { url, server } = await startRawServer();

  // an unmasked text frame of the server with a payload of less than 126 bytes
  const frame = (text: string) =>
    Buffer.concat([
      Buffer.from([0x81, Buffer.byteLength(text)]),
      Buffer.from(text),
    ]);

  server.on('connection', (socket) => {
    socket.on('message', (data) => {
      const msg = parseMessage(String(data));

      if (msg.type === MessageType.ConnectionInit)
        socket.send(stringifyMessage({ type: MessageType.ConnectionAck }));

      // next, complete and a next after the complete, in one write so that the client reads them together
      if (msg.type === MessageType.Subscribe) {
        const next = (value: string) =>
          stringifyMessage({
            id: msg.id,
            type: MessageType.Next,
            payload: { data: { value } },
          });
        (
          socket as unknown as { _socket: { write(data: Buffer): void } }
        )._socket.write(
          Buffer.concat([
            frame(next('first')),
            frame(stringifyMessage({ id: msg.id, type: MessageType.Complete })),
            frame(next('late')),
          ]),
        );
      }
    });
  });

  const client = createClient({
    url,
    lazy: true,
    retryAttempts: 0,
  });

  const events: string[] = [];
  const { resolve: completed, promise: waitForComplete } = createDeferred();
  client.subscribe<{ value: string }>(
    { query: 'subscription { value }' },
    {
      next: (result) => events.push(`next ${result.data?.value}`),
      error: () => events.push('error'),
      complete: () => {
        events.push('complete');
        completed();
      },
    },
  );

  await waitForComplete;
  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(events).toEqual(['next first', 'complete']);

  await client.dispose();
});

it('should not call complete after connection error', async () => {
  const { url, waitForClient } = await startTServer();

  const client = createClient({
    url,
    lazy: false,
    retryAttempts: 0,
  });

  const sub = tsubscribe(client, {
    query: '{ getValue }',
  });

  // kick off immediately
  await waitForClient((client) => {
    client.close();
  });

  // report error
  await sub.waitForError();

  // but not complete
  await sub.waitForComplete(() => {
    throw new Error("shouldn't have completed");
  }, 20);
});

it('should use a custom JSON message reviver function', async ({ expect }) => {
  const { url } = await startTServer();

  const client = createClient({
    url,
    lazy: false,
    retryAttempts: 0,
    onNonLazyError: noop,
    jsonMessageReviver: (key, value) => {
      if (key === 'getValue') {
        return 'VALUE';
      }
      return value;
    },
  });

  await tsubscribe(client, {
    query: '{ getValue }',
  }).waitForNext((data) => {
    expect(data).toEqual({ data: { getValue: 'VALUE' } });
  });
});

it('should use a custom JSON message replacer function', async ({ expect }) => {
  const { url, waitForClient } = await startTServer();

  createClient({
    url,
    lazy: false,
    retryAttempts: 0,
    onNonLazyError: noop,
    jsonMessageReplacer: (key, value) => {
      if (key === 'type') {
        return 'CONNECTION_INIT';
      }
      return value;
    },
  });

  const { resolve: messaged, promise: waitForMessage } = createDeferred();
  await waitForClient((client) => {
    client.onMessage((data) => {
      expect(data).toBe('{"type":"CONNECTION_INIT"}');
      messaged();
    });
  });
  await waitForMessage;
});

it('should close socket if connection not acknowledged', async ({ expect }) => {
  const { url, ...server } = await startTServer({
    onConnect: () =>
      new Promise(() => {
        // never acknowledge
      }),
  });

  const client = createClient({
    url,
    lazy: false,
    retryAttempts: 0,
    onNonLazyError: noop,
    connectionAckWaitTimeout: 10,
  });

  const { resolve: closed, promise: waitForClosed } = createDeferred();
  client.on('closed', async (err) => {
    expect((err as CloseEvent).code).toBe(
      CloseCode.ConnectionAcknowledgementTimeout,
    );
    await server.dispose();
    closed();
  });
  await waitForClosed;
});

it('should close socket with error on malformed request', async ({
  expect,
}) => {
  expect.assertions(4);

  const { url } = await startTServer();

  const client = createClient({
    url,
    lazy: false,
    retryAttempts: 0,
    onNonLazyError: noop,
    on: {
      closed: (err) => {
        expect((err as CloseEvent).code).toBe(CloseCode.InternalServerError);
        expect((err as CloseEvent).reason).toBe(
          'Syntax Error: Unexpected Name "notaquery".',
        );
      },
    },
  });

  const { resolve: errored, promise: waitForError } = createDeferred();
  client.subscribe(
    {
      query: 'notaquery',
    },
    {
      next: noop,
      error: (err) => {
        expect((err as CloseEvent).code).toBe(CloseCode.InternalServerError);
        expect((err as CloseEvent).reason).toBe(
          'Syntax Error: Unexpected Name "notaquery".',
        );
        client.dispose();
        errored();
      },
      complete: noop,
    },
  );
  await waitForError;
});

it('should report close error even if complete message followed', async ({
  expect,
}) => {
  expect.assertions(3);

  const { url, server } = await startRawServer();

  server.on('connection', (socket) => {
    socket.on('message', (data) => {
      const msg = parseMessage(String(data));

      // acknowledge conneciton
      if (msg.type === MessageType.ConnectionInit)
        socket.send(stringifyMessage({ type: MessageType.ConnectionAck }));

      // respond with a malformed error message and a complete
      if (msg.type === MessageType.Subscribe) {
        socket.send(
          JSON.stringify({
            id: msg.id,
            type: MessageType.Error,
            payload: 'malformed',
          }),
        );
        socket.send(
          stringifyMessage({ id: msg.id, type: MessageType.Complete }),
        );
      }
    });
  });

  const { resolve: closed, promise: waitForClosed } = createDeferred();
  const client = createClient({
    url,
    lazy: false,
    retryAttempts: 0,
    onNonLazyError: noop,
    on: {
      closed: (err) => {
        expect((err as CloseEvent).code).toBe(CloseCode.BadResponse);
        expect((err as CloseEvent).reason).toMatchSnapshot();

        closed();
      },
    },
  });

  client.subscribe(
    {
      query: 'notaquery',
    },
    {
      next: noop,
      error: (err) => {
        expect((err as Error).message).toMatchSnapshot();
        client.dispose();
      },
      complete: noop,
    },
  );

  await waitForClosed;
});

it('should report close causing internal client errors to listeners', async ({
  expect,
}) => {
  expect.assertions(4);

  const { url } = await startTServer();

  const someError = new Error('Something went wrong!');

  // internal client error
  await new Promise<void>((resolve) =>
    createClient({
      url,
      // retryAttempts: 0, should fail immediately because error is thrown
      lazy: false,
      onNonLazyError: (err) => {
        expect(err).toBe(someError);
        resolve();
      },
      on: {
        error: (err) => {
          expect(err).toBe(someError);
        },
      },
      connectionParams: () => {
        throw someError;
      },
    }),
  );

  // simulate bad response
  await new Promise<void>((resolve) =>
    createClient({
      url,
      // retryAttempts: 0, should fail immediately because error is thrown
      lazy: false,
      onNonLazyError: (err) => {
        expect(err).toBe(someError);
        resolve();
      },
      on: {
        error: (err) => {
          expect(err).toBe(someError);
        },
        message: () => {
          throw someError;
        },
      },
    }),
  );
});

it('should report close causing internal client errors to subscription sinks', async ({
  expect,
}) => {
  const { url } = await startTServer();

  const someError = new Error('Something went wrong!');

  // internal client error
  await new Promise<void>((resolve) => {
    const client = createClient({
      url,
      // retryAttempts: 0, should fail immediately because error is thrown
      connectionParams: () => {
        throw someError;
      },
    });

    client.subscribe(
      { query: '{ getValue }' },
      {
        next: noop,
        complete: noop,
        error: (err) => {
          expect(err).toBe(someError);
          resolve();
        },
      },
    );
  });

  // simulate bad response
  await new Promise<void>((resolve) => {
    let i = 0;
    const client = createClient({
      url,
      // retryAttempts: 0, should fail immediately because error is thrown
      on: {
        message: () => {
          i++;
          if (i === 2) {
            // throw on second message to simulate bad responses while connected
            throw someError;
          }
        },
      },
    });

    client.subscribe(
      { query: '{ getValue }' },
      {
        next: noop,
        complete: noop,
        error: (err) => {
          expect(err).toBe(someError);
          resolve();
        },
      },
    );
  });
});

it('should limit the internal client error message size', async ({
  expect,
}) => {
  const { url } = await startTServer();

  const longError = new Error(
    'i am exactly 124 characters long i am exactly 124 characters long i am exactly 124 characters long i am exactly 124 characte',
  );

  const { resolve: closed, promise: waitForClosed } = createDeferred();
  createClient({
    url,
    retryAttempts: 0,
    lazy: false,
    onNonLazyError: noop,
    on: {
      closed: (event) => {
        expect((event as CloseEvent).code).toBe(CloseCode.InternalClientError);
        expect((event as CloseEvent).reason).toBe('Internal client error');
        expect((event as CloseEvent).wasClean).toBeTruthy(); // because the client reported the error

        closed();
      },
    },
    connectionParams: () => {
      throw longError;
    },
  });

  await waitForClosed;
});

it('should limit the internal client bad response error message size', async ({
  expect,
}) => {
  const { url } = await startTServer();

  const longError = new Error(
    'i am exactly 124 characters long i am exactly 124 characters long i am exactly 124 characters long i am exactly 124 characte',
  );

  const { resolve: closed, promise: waitForClosed } = createDeferred();
  createClient({
    url,
    retryAttempts: 0,
    lazy: false,
    onNonLazyError: noop,
    on: {
      message: () => {
        // message listener is called inside the WebSocket.onmessage,
        // perfect place to throw a long error
        throw longError;
      },
      closed: (event) => {
        expect((event as CloseEvent).code).toBe(CloseCode.BadResponse);
        expect((event as CloseEvent).reason).toBe('Bad response');
        expect((event as CloseEvent).wasClean).toBeTruthy(); // because the client reported the error

        closed();
      },
    },
  });
  await waitForClosed;
});

it('should limit the internal client error message size in UTF-8 bytes', async ({
  expect,
}) => {
  const { url } = await startTServer();

  // 62 characters, but 124 bytes when encoded as UTF-8, which does
  // not fit the 123 byte close reason limit
  const longError = new Error('é'.repeat(62));

  const { resolve: closed, promise: waitForClosed } = createDeferred();
  createClient({
    url,
    retryAttempts: 0,
    lazy: false,
    onNonLazyError: noop,
    on: {
      closed: (event) => {
        expect((event as CloseEvent).code).toBe(CloseCode.InternalClientError);
        expect((event as CloseEvent).reason).toBe('Internal client error');
        expect((event as CloseEvent).wasClean).toBeTruthy(); // because the client reported the error

        closed();
      },
    },
    connectionParams: () => {
      throw longError;
    },
  });

  await waitForClosed;
});

it('should terminate socket immediately on terminate', async ({ expect }) => {
  const { url, waitForConnect } = await startTServer();

  class CannotCloseWebSocket extends WebSocket {
    constructor(...args: unknown[]) {
      // @ts-expect-error Args will fit
      super(...args);
    }

    public override close() {
      // unresponsive
    }
  }

  const { resolve: closed, promise: waitForClosed } = createDeferred();
  const client = createClient({
    url,
    retryAttempts: 0,
    lazy: false,
    onNonLazyError: noop,
    webSocketImpl: CannotCloseWebSocket,
    on: {
      closed: (event) => {
        expect(event).not.toBeInstanceOf(CloseEvent); // because its an artificial close-event-like object
        expect(event).toBeInstanceOf(TerminatedCloseEvent);
        expect((event as TerminatedCloseEvent).name).toBe(
          'TerminatedCloseEvent',
        );
        expect((event as TerminatedCloseEvent).message).toBe(
          '4499: Terminated',
        );
        expect((event as TerminatedCloseEvent).code).toBe(4499);
        expect((event as TerminatedCloseEvent).reason).toBe('Terminated');
        expect((event as TerminatedCloseEvent).wasClean).toBeFalsy();
        closed();
      },
    },
  });

  await waitForConnect();

  client.terminate();

  await waitForClosed;
});

describe.concurrent('ping/pong', () => {
  it('should respond with a pong to a ping', async ({ expect }) => {
    expect.assertions(1);

    const { url, waitForConnect, waitForClient, waitForClientClose } =
      await startTServer();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    await waitForConnect();

    await waitForClient((client) => {
      client.send(stringifyMessage({ type: MessageType.Ping }));
      client.onMessage((data) => {
        expect(data).toBe('{"type":"pong"}');
      });
    });

    await waitForClientClose(() => {
      throw new Error("Shouldn't have closed");
    }, 20);
  });

  it("should return ping's payload through the pong", async ({ expect }) => {
    expect.assertions(1);

    const { url, waitForConnect, waitForClient, waitForClientClose } =
      await startTServer();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    await waitForConnect();

    await waitForClient((client) => {
      client.send(
        stringifyMessage({
          type: MessageType.Ping,
          payload: { iCome: 'back' },
        }),
      );
      client.onMessage((data) => {
        expect(parseMessage(data)).toEqual({
          type: MessageType.Pong,
          payload: { iCome: 'back' },
        });
      });
    });

    await waitForClientClose(() => {
      throw new Error("Shouldn't have closed");
    }, 20);
  });

  it('should use the custom JSON message replacer for the pong', async ({
    expect,
  }) => {
    expect.assertions(1);

    const { url, waitForConnect, waitForClient, waitForClientClose } =
      await startTServer();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
      jsonMessageReplacer: (_key, value) =>
        typeof value === 'bigint' ? value.toString() : value,
      jsonMessageReviver: (key, value) =>
        key === 'big' ? BigInt(value) : value,
    });

    await waitForConnect();

    await waitForClient((client) => {
      client.send(
        stringifyMessage({
          type: MessageType.Ping,
          payload: { big: '9007199254740993' },
        }),
      );
      client.onMessage((data) => {
        expect(parseMessage(data)).toEqual({
          type: MessageType.Pong,
          payload: { big: '9007199254740993' },
        });
      });
    });

    await waitForClientClose(() => {
      throw new Error("Shouldn't have closed");
    }, 20);
  });

  it('should not respond with a pong to a ping when disabled', async () => {
    const { url, waitForConnect, waitForClient, waitForClientClose } =
      await startTServer();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
      disablePong: true,
    });

    await waitForConnect();

    await waitForClient((client) => {
      client.send(stringifyMessage({ type: MessageType.Ping }));
      client.onMessage(() => {
        throw new Error("Shouldn't have received a message");
      });
    });

    await waitForClientClose(() => {
      throw new Error("Shouldn't have closed");
    }, 20);
  });

  it('should not react to a pong', async () => {
    const { url, waitForConnect, waitForClient, waitForClientClose } =
      await startTServer();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    await waitForConnect();

    await waitForClient((client) => {
      client.send(stringifyMessage({ type: MessageType.Pong }));
      client.onMessage(() => {
        throw new Error("Shouldn't have received a message");
      });
    });

    await waitForClientClose(() => {
      throw new Error("Shouldn't have closed");
    }, 20);
  });

  it('should ping the server after the keepAlive timeout', async ({
    expect,
  }) => {
    const { url, waitForConnect, waitForClient } = await startTServer();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
      keepAlive: 20,
    });

    await waitForConnect();

    const { resolve: messaged, promise: waitForMessage } = createDeferred();
    await waitForClient((client) => {
      client.onMessage((data) => {
        expect(data).toBe('{"type":"ping"}');
        messaged();
      });
    });
    await waitForMessage;
  });
});

describe.concurrent('query operation', () => {
  it('should execute the query, "next" the result and then complete', async ({
    expect,
  }) => {
    const { url } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub = tsubscribe(client, {
      query: 'query { getValue }',
    });

    await sub.waitForNext((result) => {
      expect(result).toEqual({ data: { getValue: 'value' } });
    });

    await sub.waitForComplete();
  });

  it('should accept nullish value for `operationName`, `variables` and `extensions`', async () => {
    const { url } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    // nothing
    await tsubscribe(client, {
      query: 'query { getValue }',
    }).waitForComplete();

    // undefined
    await tsubscribe(client, {
      operationName: undefined,
      query: 'query { getValue }',
      variables: undefined,
      extensions: undefined,
    }).waitForComplete();

    // null
    await tsubscribe(client, {
      operationName: null,
      query: 'query { getValue }',
      variables: null,
      extensions: null,
    }).waitForComplete();
  });
});

describe.concurrent('subscription operation', () => {
  it('should execute and "next" the emitted results until disposed', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });
    await server.waitForOperation();

    server.pong(task.id);
    server.pong(task.id);

    await sub.waitForNext((result) => {
      expect(result).toEqual({ data: { ping: 'pong' } });
    });
    await sub.waitForNext((result) => {
      expect(result).toEqual({ data: { ping: 'pong' } });
    });

    sub.dispose();

    server.pong(task.id);
    server.pong(task.id);

    await sub.waitForNext(() => {
      throw new Error('Next shouldnt have been called');
    }, 10);
    await sub.waitForComplete();
  });

  it('should emit results to correct distinct sinks', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub1Key = task.id + '1';
    const sub1 = tsubscribe(client, {
      query: `subscription Ping($key: String!) {
        ping(key: $key)
      }`,
      variables: { key: sub1Key },
    });
    await server.waitForOperation();

    const sub2Key = task.id + '2';
    const sub2 = tsubscribe(client, {
      query: `subscription Ping($key: String!) {
        ping(key: $key)
      }`,
      variables: { key: sub2Key },
    });
    await server.waitForOperation();

    server.pong(sub1Key);
    await sub2.waitForNext(() => {
      throw new Error('Shouldnt have nexted');
    }, 10);
    await sub1.waitForNext((result) => {
      expect(result).toEqual({
        data: { ping: 'pong' },
      });
    });

    server.pong(sub2Key);
    await sub1.waitForNext(() => {
      throw new Error('Shouldnt have nexted');
    }, 10);
    await sub2.waitForNext((result) => {
      expect(result).toEqual({
        data: { ping: 'pong' },
      });
    });

    const sub3 = tsubscribe(client, {
      query: 'query { getValue }',
    });
    await server.waitForOperation();
    await sub1.waitForNext(() => {
      throw new Error('Shouldnt have nexted');
    }, 10);
    await sub2.waitForNext(() => {
      throw new Error('Shouldnt have nexted');
    }, 10);
    await sub3.waitForNext((result) => {
      expect(result).toEqual({ data: { getValue: 'value' } });
    });
    await sub3.waitForComplete();
  });

  it('should use the provided `generateID` for subscription IDs', async ({
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const generateIDFn = vitest.fn(() => 'not unique');

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
      generateID: generateIDFn,
    });

    tsubscribe(client, {
      query: '{ getValue }',
    });
    await server.waitForOperation();

    expect(generateIDFn).toBeCalled();
  });

  it('should provide subscription payload in `generateID`', async ({
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const generateIDFn = vitest.fn(() => '1');

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
      generateID: generateIDFn,
    });

    const payload = {
      query: '{ getValue }',
    };
    tsubscribe(client, payload);
    await server.waitForOperation();

    expect(generateIDFn).toBeCalledWith(payload);
  });

  it('should dispose of the subscription on complete', async ({ expect }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub = tsubscribe(client, {
      query: '{ getValue }',
    });

    await sub.waitForComplete();

    await server.waitForClientClose();

    expect(server.getClients().length).toBe(0);
  });

  it('should dispose of the subscription on error', async ({ expect }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub = tsubscribe(client, {
      query: '{ iDontExist }',
    });

    await sub.waitForError();

    await server.waitForClientClose();

    expect(server.getClients().length).toBe(0);
  });

  it('should stop dispatching messages after completing a subscription', async () => {
    const { url, getClients, waitForOperation, waitForComplete } =
      await startTServer();

    const sub = tsubscribe(
      createClient({ url, retryAttempts: 0, onNonLazyError: noop }),
      {
        query: 'subscription { greetings }',
      },
    );
    await waitForOperation();

    for (const client of getClients()) {
      client.onMessage(() => {
        // no more messages from the client
        throw new Error("Shouldn't have dispatched a message");
      });
    }

    await waitForComplete();
    await sub.waitForComplete();
  });

  it('should not send a complete message after receiving complete', async () => {
    const { url, waitForClient, waitForClientClose } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      lazy: false,
      onNonLazyError: noop,
    });

    await waitForClient((client) => {
      client.onMessage((msg) => {
        if (parseMessage(msg).type === MessageType.Complete)
          throw new Error("Shouldn't have sent a complete message");
      });
    });

    const sub = tsubscribe(client, {
      query: '{ getValue }',
    });
    await sub.waitForComplete();

    client.dispose();
    await waitForClientClose();
  });
});

describe.concurrent('"concurrency"', () => {
  it('should dispatch and receive messages even if one subscriber disposes while another one subscribes', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub1 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}_1") }`,
    });
    await server.waitForOperation();

    sub1.dispose();
    const sub2 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}_2") }`,
    });
    await server.waitForOperation();

    server.pong(task.id + '_2');

    await sub2.waitForNext((result) => {
      expect(result).toEqual({ data: { ping: 'pong' } });
    });

    await sub1.waitForNext(() => {
      throw new Error('Shouldnt have nexted');
    }, 10);
    await sub1.waitForComplete();

    expect(server.getClients().length).toBe(1);
  });
});

describe.concurrent('lazy', () => {
  it('should connect immediately when mode is disabled', async () => {
    const { url, ...server } = await startTServer();

    createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
      lazy: false,
    });

    await server.waitForClient();
  });

  it('should close socket when disposing while mode is disabled', async () => {
    const { url, ...server } = await startTServer();

    // wait for connected
    const client = await new Promise<Client>((resolve) => {
      const client = createClient({
        url,
        lazy: false,
        retryAttempts: 0,
        onNonLazyError: noop,
      });
      client.on('connected', () => resolve(client));
    });

    client.dispose();

    await server.waitForClientClose();
  });

  it('should connect on first subscribe when mode is enabled', async () => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // default
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    await server.waitForClient(() => {
      throw new Error('Client shouldnt have appeared');
    }, 10);

    client.subscribe(
      {
        query: '{ getValue }',
      },
      {
        next: noop,
        error: noop,
        complete: noop,
      },
    );

    await server.waitForClient();
  });

  it('should disconnect on last unsubscribe when mode is enabled', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // default
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    await server.waitForClient(() => {
      throw new Error('Client shouldnt have appeared');
    }, 10);

    const sub1 = tsubscribe(client, {
      operationName: 'PingPlease',
      query: `subscription PingPlease { ping(key: "${task.id}_please") }`,
    });
    await server.waitForOperation();

    const sub2 = tsubscribe(client, {
      operationName: 'Pong',
      query: 'subscription Pong($key: String!) { ping(key: $key) }',
      variables: { key: task.id },
    });
    await server.waitForOperation();

    sub1.dispose();
    await sub1.waitForComplete();

    // still is connected
    await server.waitForClientClose(() => {
      throw new Error('Client should have closed');
    }, 10);

    // everyone unsubscribed
    sub2.dispose();
    await server.waitForClientClose();
  });

  it('should disconnect after the lazyCloseTimeout has passed after last unsubscribe', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // default
      lazyCloseTimeout: 20,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });
    await server.waitForOperation();

    // still is connected
    await server.waitForClientClose(() => {
      throw new Error("Client shouldn't have closed");
    }, 10);

    // everyone unsubscribed
    sub.dispose();

    // still connected because of the lazyCloseTimeout
    await server.waitForClientClose(() => {
      throw new Error("Client shouldn't have closed");
    }, 10);

    // but will close eventually
    await server.waitForClientClose();
  });

  it('should debounce close by lazyCloseTimeout', async () => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // default
      lazyCloseTimeout: 10,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    // loop subscriptions and delay them by 5ms (while lazy close is 10ms)
    for (let i = 0; i < 5; i++) {
      await new Promise((resolve) => setTimeout(resolve, 5));

      await new Promise<void>((resolve, reject) => {
        client.subscribe(
          { query: '{ getValue }' },
          {
            next: () => {
              // noop
            },
            error: reject,
            complete: resolve,
          },
        );
      });
    }

    // if the debounce is set up incorrectly, a leftover timeout might close the connection earlier
    await server.waitForClientClose(() => {
      throw new Error("Client shouldn't have closed");
    }, 5);
  });

  it('should not close by lazyCloseTimeout when many subscriptions complete at once and a new one subscribes', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // default
      lazyCloseTimeout: 10,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const sub1 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}-1") }`,
    });
    await server.waitForOperation();
    const sub2 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}-2") }`,
    });
    await server.waitForOperation();

    // everyone unsubscribes at the same time
    sub1.dispose();
    sub2.dispose();
    await sub1.waitForComplete();
    await sub2.waitForComplete();

    // a new subscription comes in before the lazyCloseTimeout passes
    tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}-3") }`,
    });
    await server.waitForOperation();

    // the socket is still in use, no leftover timeout should close it
    await server.waitForClientClose(() => {
      throw new Error("Client shouldn't have closed");
    }, 20);
  });

  it('should clear the pending lazyCloseTimeout on dispose', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    // unique delay so we can pick out the lazy close timer
    const lazyCloseTimeout = 1234;
    const setTimeoutSpy = vitest.spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = vitest.spyOn(globalThis, 'clearTimeout');
    try {
      const client = createClient({
        url,
        lazy: true, // default
        lazyCloseTimeout,
        retryAttempts: 0,
        onNonLazyError: noop,
      });

      const sub = tsubscribe(client, {
        query: `subscription { ping(key: "${task.id}") }`,
      });
      await server.waitForOperation();

      // last unsubscribe schedules the lazy close
      sub.dispose();
      await sub.waitForComplete();
      const lazyCloseTimer = setTimeoutSpy.mock.results.find(
        (_, i) => setTimeoutSpy.mock.calls[i]![1] === lazyCloseTimeout,
      )?.value;
      expect(lazyCloseTimer).toBeDefined();

      await client.dispose();

      expect(clearTimeoutSpy).toHaveBeenCalledWith(lazyCloseTimer);
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    }
  });

  it('should report errors to the `onNonLazyError` callback', async ({
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const { resolve: nonLazyError, promise: waitForNonLazyError } =
      createDeferred();

    createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: (err) => {
        expect((err as CloseEvent).code).toBe(1005);
        nonLazyError();
      },
    });

    await server.waitForClient((client) => {
      client.close();
    });

    await waitForNonLazyError;
  });

  it('should not close connection if a subscription is disposed multiple times', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true,
      retryAttempts: 0,
    });

    // create 2 subscriptions
    const sub0 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}_0") }`,
    });
    await server.waitForOperation();

    const sub1 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}_1") }`,
    });
    await server.waitForOperation();

    // dispose of the 2nd subscription 2 times (try decrementing locks twice)
    sub1.dispose();
    sub1.dispose();

    // first subscription shouldnt complete and the client shouldnt disconnect
    await sub0.waitForComplete(() => {
      throw new Error("subscription shouldn't have completed");
    }, 20);

    await server.waitForClientClose(() => {
      throw new Error("client shouldn't have closed");
    }, 20);
  });
});

describe.concurrent('reconnecting', () => {
  it('should not reconnect if retry attempts is zero', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const sub = tsubscribe(
      createClient({
        url,
        retryAttempts: 0,
        onNonLazyError: noop,
      }),
      {
        query: `subscription { ping(key: "${task.id}") }`,
      },
    );

    await server.waitForClient((client) => {
      client.close();
    });

    // client reported the error immediately, meaning it wont retry
    await sub.waitForError((err) => {
      expect((err as CloseEvent).code).toBe(1005);
    });
  });

  it('should reconnect silently after socket closes', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 3,
      retryWait: () => Promise.resolve(),
    });
    const sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });

    await server.waitForClient((client) => {
      client.close();
    });

    // retried
    await server.waitForClient((client) => {
      client.close();
    });

    // once more
    await server.waitForClient((client) => {
      client.close();
    });

    // and once more
    await server.waitForClient((client) => {
      client.close();
    });

    // client reported the error, meaning it wont retry anymore
    await sub.waitForError((err) => {
      expect((err as CloseEvent).code).toBe(1005);
    });
  });

  it('should resubscribe all subscribers on silent reconnects', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 1,
      retryWait: () => Promise.resolve(),
    });

    // add subscribers
    const subs: TSubscribe<unknown>[] = [];
    for (let i = 0; i < 50; i++) {
      subs.push(
        tsubscribe(client, {
          query: `subscription Sub${i} { ping(key: "${task.id + i}") }`,
        }),
      );
      await server.waitForOperation();
    }

    // retried
    await server.waitForClient((client) => {
      client.close();
    });
    // wait for all active subscribers to reconnect
    for (const _ of subs) {
      await server.waitForOperation();
    }

    // once more
    await server.waitForClient((client) => {
      client.close();
    });
    // wait for all active subscribers to reconnect
    for (const _ of subs) {
      await server.waitForOperation();
    }

    // and finally
    await server.waitForClient((client) => {
      client.close();
    });
    // wait for all active subscribers to reconnect
    for (const _ of subs) {
      await server.waitForOperation();
    }

    client.dispose();
  });

  it('should resubscribe all subscribers on silent reconnect when using retry wait delay', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 3,
      retryWait: () => new Promise((resolve) => setTimeout(resolve, 50)),
    });

    // add subscribers
    const subs: TSubscribe<unknown>[] = [];
    for (let i = 0; i < 50; i++) {
      subs.push(
        tsubscribe(client, {
          query: `subscription Sub${i} { ping(key: "${task.id + i}") }`,
        }),
      );
      await server.waitForOperation();
    }

    // connected
    await server.waitForClient((client) => {
      client.close();
    });

    // reconnected
    await server.waitForClient((client) => {
      client.close();
    });
    // once more
    await server.waitForClient((client) => {
      client.close();
    });

    await server.waitForClient();

    // wait for all active subscribers to reconnect
    for (const _ of subs) {
      await server.waitForOperation();
    }

    client.dispose();
  });

  it('should report some close events immediately and not reconnect', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    async function testCloseCode(code: number) {
      const sub = tsubscribe(
        createClient({
          url,
          retryAttempts: Infinity, // keep retrying forever
          // even if all connection problems are fatal
          shouldRetry: () => false,
        }),
        {
          query: `subscription { ping(key: "${task.id}") }`,
        },
      );

      await server.waitForClient((client) => {
        client.close(code);
      });

      // client reported the error immediately, meaning it wont retry
      await sub.waitForError((err) => {
        expect((err as CloseEvent).code).toBe(code);
      });
    }

    const warn = console.warn;
    console.warn = () => {
      /* hide warnings for test */
    };
    await testCloseCode(CloseCode.SubprotocolNotAcceptable);
    console.warn = warn;
    await testCloseCode(CloseCode.InternalServerError);
    await testCloseCode(CloseCode.InternalClientError);
    await testCloseCode(CloseCode.BadRequest);
    await testCloseCode(CloseCode.BadResponse);
    await testCloseCode(CloseCode.Unauthorized);
    await testCloseCode(CloseCode.SubscriberAlreadyExists);
    await testCloseCode(CloseCode.TooManyInitialisationRequests);
  });

  it('should report fatal connection problems immediately', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const sub = tsubscribe(
      createClient({
        url,
        retryAttempts: Infinity, // keep retrying forever
        shouldRetry: (err) => {
          expect((err as CloseEvent).code).toBe(4444);
          expect((err as CloseEvent).reason).toBe('Is fatal?');
          return false;
        },
      }),
      {
        query: `subscription { ping(key: "${task.id}") }`,
      },
    );

    await server.waitForClient((client) => {
      client.close(4444, 'Is fatal?');
    });

    await sub.waitForError((err) => {
      expect((err as CloseEvent).code).toBe(4444);
    }, 20);
  });

  it('should allow retrying non-CloseEvent connection problems', async () => {
    let count = 0;
    const { resolve: connecting, promise: waitForConnecting } =
      createDeferred();
    createClient({
      url: 'ws://idontexitst.no',
      lazy: false,
      retryAttempts: 1,
      retryWait: () => Promise.resolve(),
      onNonLazyError: noop,
      shouldRetry: () => true,
      on: {
        connecting: () => {
          count++;
          if (count === 2) {
            connecting();
          }
        },
      },
    });
    await waitForConnecting;
  });

  it.todo(
    'should attempt reconnecting silently a few times before closing for good',
  );

  it('should lazy disconnect after retries when all subscriptions are completed', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // behavior on lazy only
      retryAttempts: Infinity, // keep retrying forever
      retryWait: () => Promise.resolve(),
    });

    const sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });

    await server.waitForClient((client) => client.close());
    await server.waitForClientClose();

    await server.waitForClient((client) => client.close());
    await server.waitForClientClose();

    await server.waitForClient((client) => client.close());
    await server.waitForClientClose();

    // allow sub on the 3rd retry
    await server.waitForOperation();

    // dispose of the last and only subscription
    sub.dispose();
    await sub.waitForComplete();

    // client should now leave
    await server.waitForClientClose();

    // and no clients should be left
    expect(server.getClients().length).toBe(0);
  });

  it('should lazy disconnect even if subscription is created during retries after all get completed', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true, // behavior on lazy only
      retryAttempts: Infinity, // keep retrying forever
      retryWait: () => Promise.resolve(),
    });

    const sub1 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}_1") }`,
    });

    await server.waitForClient((client) => client.close());
    await server.waitForClientClose();

    await server.waitForClient((client) => client.close());
    await server.waitForClientClose();

    const sub2 = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}_2") }`,
    });

    await server.waitForClient((client) => client.close());
    await server.waitForClientClose();

    // allow both subs on the 3rd retry
    await server.waitForOperation();
    await server.waitForOperation();

    // dispose of the first subscription
    sub1.dispose();
    await sub1.waitForComplete();

    // client should NOT leave yet
    await server.waitForClientClose(() => {
      throw new Error("Client should've stayed connected");
    }, 10);

    // and client should still be connected
    expect(server.getClients().length).toBe(1);

    // dispose of the last subscription
    sub2.dispose();
    await sub2.waitForComplete();

    // client should leave now
    await server.waitForClientClose();

    // and all connections are gone
    expect(server.getClients().length).toBe(0);
  });

  it('should not reconnect if the subscription completes while waiting for a retry', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    let retryAttempt = () => {
      /**/
    };
    const waitForRetryAttempt = () =>
      new Promise<void>((resolve) => (retryAttempt = resolve));
    let retry = () => {
      /**/
    };
    const client = createClient({
      url,
      retryAttempts: 2,
      retryWait: () => {
        retryAttempt();
        return new Promise((resolve) => (retry = resolve));
      },
    });

    // case 1

    // subscribe and wait for operation
    let sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });
    await server.waitForOperation();

    // close client then wait for retry attempt
    await server.waitForClient((client) => {
      client.close();
    });
    await waitForRetryAttempt();

    // complete subscription while waiting
    sub.dispose();

    retry();

    await server.waitForClient(() => {
      throw new Error("Client shouldn't have reconnected");
    }, 20);

    // case 2

    // subscribe but close connection immediately (dont wait for operation)
    sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });
    retry(); // this still counts as a retry, so retry

    // close client then wait for retry attempt
    await server.waitForClient((client) => {
      client.close();
    });
    await waitForRetryAttempt();

    // complete subscription while waiting
    sub.dispose();

    retry();

    await server.waitForClient(() => {
      throw new Error("Client shouldn't have reconnected");
    }, 20);
  });

  it('should not count lazy connect after succesful reconnect as another retry', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const retry = vitest.fn();
    const client = createClient({
      url,
      retryAttempts: 1,
      retryWait: () => {
        retry();
        return Promise.resolve();
      },
    });

    let sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });

    // closed connection, retried and successfully subscribed
    await server.waitForClient((client) => {
      client.close();
    });
    await server.waitForClientClose();
    await server.waitForClient();

    // complete subscription and close connection (because lazy)
    sub.dispose();
    await server.waitForClientClose();

    // new subscription, connect again
    sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });
    await server.waitForClient();

    // complete subscription and close connection (because lazy)
    sub.dispose();
    await server.waitForClientClose();

    // only one retry had happened (for first subscription)
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('should subscribe even if socket is in CLOSING state due to all subscriptions being completed', async ({
    task,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: true,
      retryAttempts: 0,
    });

    // subscribe and wait for operation
    let sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });
    await server.waitForOperation();

    // complete the subscription
    sub.dispose();

    // give room for the socket close in the stack
    await new Promise((resolve) => setTimeout(resolve, 0));

    // immediately subscribe again
    sub = tsubscribe(client, {
      query: `subscription { ping(key: "${task.id}") }`,
    });

    // the new subscription should go through
    await server.waitForOperation();
  });
});

describe.concurrent('events', () => {
  it('should emit to relevant listeners with expected arguments', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const connectingFn = vitest.fn(noop as EventListener<'connecting'>);
    const openedFn = vitest.fn(noop as EventListener<'opened'>);
    const connectedFn = vitest.fn(noop as EventListener<'connected'>);
    const messageFn = vitest.fn(noop as EventListener<'message'>);
    const closedFn = vitest.fn(noop as EventListener<'closed'>);

    // wait for connected
    const [client, sub] = await new Promise<[Client, TSubscribe<unknown>]>(
      (resolve) => {
        const client = createClient({
          url,
          retryAttempts: 0,
          onNonLazyError: noop,
          on: {
            connecting: connectingFn,
            opened: openedFn,
            connected: connectedFn,
            message: messageFn,
            closed: closedFn,
          },
        });
        client.on('connecting', connectingFn);
        client.on('opened', openedFn);
        client.on('connected', connectedFn);
        client.on('message', messageFn);
        client.on('closed', closedFn);

        // trigger connecting
        const sub = tsubscribe(client, {
          query: `subscription { ping(key: "${task.id}") }`,
        });

        // resolve once subscribed
        server.waitForOperation().then(() => resolve([client, sub]));
      },
    );

    expect(connectingFn).toHaveBeenCalledTimes(2);
    expect(connectingFn.mock.calls[0]?.length).toBe(1);

    expect(openedFn).toHaveBeenCalledTimes(2); // initial and registered listener
    openedFn.mock.calls.forEach((cal) => {
      expect(cal[0]).toBeInstanceOf(WebSocket);
    });

    expect(connectedFn).toHaveBeenCalledTimes(2); // initial and registered listener
    connectedFn.mock.calls.forEach((cal) => {
      expect(cal[0]).toBeInstanceOf(WebSocket);
    });

    // (connection ack + pong) * 2
    server.pong(task.id);
    await sub.waitForNext();
    expect(messageFn).toHaveBeenCalledTimes(4);

    expect(closedFn).not.toBeCalled();

    server.getClients().forEach((client) => {
      client.close();
    });

    if (closedFn.mock.calls.length > 0) {
      // already closed
    } else {
      // wait for close
      await new Promise<void>((resolve) => {
        client.on('closed', () => resolve());
      });
    }

    // retrying is disabled
    expect(connectingFn).toHaveBeenCalledTimes(2);
    expect(openedFn).toHaveBeenCalledTimes(2);
    expect(connectedFn).toHaveBeenCalledTimes(2);

    expect(closedFn).toHaveBeenCalledTimes(2); // initial and registered listener
    closedFn.mock.calls.forEach((cal) => {
      // CloseEvent
      expect(cal[0]).toHaveProperty('code');
      expect(cal[0]).toHaveProperty('reason');
      expect(cal[0]).toHaveProperty('wasClean');
    });
  });

  it('should emit closed event when disposing', async () => {
    const { url, waitForClient } = await startTServer();

    const { resolve: closed, promise: waitForClosed } = createDeferred();

    const client = createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
      on: {
        closed: () => closed(),
      },
    });

    await waitForClient();

    client.dispose();

    await waitForClosed;
  });

  it('should emit the websocket connection error', async ({ expect }) => {
    const gotErr = vitest.fn();
    const { resolve: nonLazyError, promise: waitForNonLazyError } =
      createDeferred();
    createClient({
      url: 'ws://localhost/i/dont/exist',
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: (err) => {
        // connection error
        expect((err as ErrorEvent).error.code).toBe('ECONNREFUSED');
        expect(gotErr).toHaveBeenCalledTimes(2);
        nonLazyError();
      },
      on: {
        closed: (err) => {
          // websocket closed
          expect((err as CloseEvent).code).toBe(1006);
          gotErr();
        },
        error: (err) => {
          // connection error
          expect((err as ErrorEvent).error.code).toBe('ECONNREFUSED');
          gotErr();
        },
      },
    });
    await waitForNonLazyError;
  });

  it('should emit the websocket connection error on first subscribe in lazy mode', async ({
    expect,
  }) => {
    // dont use expect.assertions(3) because https://github.com/facebook/jest/issues/8297
    const expected = vitest.fn();

    const client = createClient({
      url: 'ws://localhost/i/dont/exist',
      retryAttempts: 0,
    });

    client.on('closed', (err) => {
      // websocket closed
      expect((err as CloseEvent).code).toBe(1006);
      expected();
    });

    client.on('error', (err) => {
      // connection error
      expect((err as ErrorEvent).error.code).toBe('ECONNREFUSED');
      expected();
    });

    const { resolve: errored, promise: waitForError } = createDeferred();
    client.subscribe(
      { query: '' },
      {
        next: noop,
        complete: noop,
        error: (err) => {
          // connection error
          expect((err as ErrorEvent).error.code).toBe('ECONNREFUSED');
          expect(expected).toHaveBeenCalledTimes(2);
          errored();
        },
      },
    );
    await waitForError;
  });

  it('should emit ping and pong events when pinging server', async ({
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const pingFn = vitest.fn(noop as EventListener<'ping'>);
    const pongFn = vitest.fn(noop as EventListener<'pong'>);

    const client = createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
      keepAlive: 20,
      on: {
        ping: pingFn,
        pong: pongFn,
      },
    });
    client.on('ping', pingFn);
    client.on('pong', pongFn);

    await server.waitForConnect();

    await new Promise<void>((resolve, reject) => {
      server.waitForClient((client) => {
        client.onMessage((data) => {
          if (data === stringifyMessage({ type: MessageType.Ping })) resolve();
          else reject('Unexpected message');
        });
      });
    });

    await new Promise<void>((resolve) => {
      client.on('pong', () => resolve());
    });

    expect(pingFn).toHaveBeenCalledTimes(2);
    expect(pingFn.mock.calls[0]?.[0]).toBeFalsy();
    expect(pingFn.mock.calls[0]?.[1]).toBeUndefined();
    expect(pingFn.mock.calls[1]?.[0]).toBeFalsy();
    expect(pingFn.mock.calls[1]?.[1]).toBeUndefined();

    expect(pongFn).toHaveBeenCalledTimes(2);
    expect(pongFn.mock.calls[0]?.[0]).toBeTruthy();
    expect(pongFn.mock.calls[0]?.[1]).toBeUndefined();
    expect(pongFn.mock.calls[1]?.[0]).toBeTruthy();
    expect(pongFn.mock.calls[1]?.[1]).toBeUndefined();
  });

  it('should emit ping and pong events when receiving server pings', async ({
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const pingFn = vitest.fn(noop as EventListener<'ping'>);
    const pongFn = vitest.fn(noop as EventListener<'pong'>);

    const client = createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
      on: {
        ping: pingFn,
        pong: pongFn,
      },
    });
    client.on('ping', pingFn);
    client.on('pong', pongFn);

    await server.waitForClient((client) => {
      client.send(
        stringifyMessage({ type: MessageType.Ping, payload: { some: 'data' } }),
      );
    });

    await new Promise<void>((resolve) => {
      client.on('pong', () => resolve());
    });

    expect(pingFn).toHaveBeenCalledTimes(2);
    expect(pingFn.mock.calls[0]?.[0]).toBeTruthy();
    expect(pingFn.mock.calls[0]?.[1]).toEqual({ some: 'data' });
    expect(pingFn.mock.calls[1]?.[0]).toBeTruthy();
    expect(pingFn.mock.calls[1]?.[1]).toEqual({ some: 'data' });

    expect(pongFn).toHaveBeenCalledTimes(2);
    expect(pongFn.mock.calls[0]?.[0]).toBeFalsy();
    expect(pongFn.mock.calls[0]?.[1]).toEqual({ some: 'data' });
    expect(pongFn.mock.calls[1]?.[0]).toBeFalsy();
    expect(pongFn.mock.calls[1]?.[1]).toEqual({ some: 'data' });
  });

  it('should provide the latest socket reference to event listeners', async ({
    expect,
  }) => {
    // dont use expect.assertions(6) because https://github.com/facebook/jest/issues/8297
    const expected = vitest.fn();

    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      lazy: false,
      retryAttempts: 1,
      retryWait: () => Promise.resolve(),
      onNonLazyError: noop,
      on: {
        opened: (socket) => {
          // only latest socket can be open
          const sock = socket as WebSocket;
          expect(sock.readyState).toBe(sock.OPEN);
          expected();
        },
        connected: (socket) => {
          // only latest socket can be open
          const sock = socket as WebSocket;
          expect(sock.readyState).toBe(sock.OPEN);
          expected();
        },
      },
    });

    await tsubscribe(client, { query: '{ getValue }' }).waitForComplete();

    server.getClients().forEach((client) => {
      client.close(4321);
    });
    await new Promise<void>((resolve) => {
      const dispose = client.on('closed', () => {
        dispose();
        resolve();
      });
    });

    await tsubscribe(client, { query: '{ getValue }' }).waitForComplete();

    server.getClients().forEach((client) => {
      client.close(4321);
    });
    await new Promise<void>((resolve) => {
      const dispose = client.on('closed', () => {
        dispose();
        resolve();
      });
    });

    await tsubscribe(client, { query: '{ getValue }' }).waitForComplete();

    // opened and connected should be called 6 times (3 times connected, 2 times disconnected)
    expect(expected).toHaveBeenCalledTimes(6);
  });

  it('should not remove other listeners when disposing of the same listener twice', async ({
    expect,
  }) => {
    const { url, waitForConnect, getClients } = await startTServer();

    const client = createClient({
      url,
      lazy: false,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const disposedListener = vitest.fn();
    const dispose = client.on('closed', disposedListener);
    const survivingListener = vitest.fn();
    client.on('closed', survivingListener);

    // disposing of the same listener twice must not affect other listeners
    dispose();
    dispose();

    await waitForConnect();

    const { resolve: closed, promise: waitForClosed } = createDeferred();
    client.on('closed', () => closed());
    for (const client of getClients()) {
      client.close(4321);
    }
    await waitForClosed;

    expect(disposedListener).not.toBeCalled();
    expect(survivingListener).toBeCalled();

    await client.dispose();
  });

  it('should not lose listeners when a closed listener terminates the client', async ({
    expect,
  }) => {
    const { url, waitForConnect, getClients } = await startTServer();

    const client = createClient({
      // a url function suspends the connect routine, deferring the internal
      // listener registration behind the user listeners registered right
      // after `createClient` (like clients resolving the url asynchronously)
      url: () => url,
      lazy: false,
      retryAttempts: 5,
      retryWait: async () => {
        // retry immediately
      },
      onNonLazyError: noop,
    });

    client.on('closed', (event) => {
      // terminating from within a listener nests another `closed` emit
      // inside the running one (guarding against the artificial
      // TerminatedCloseEvent to avoid recursing forever)
      if (!(event instanceof TerminatedCloseEvent)) {
        client.terminate();
      }
    });
    const observer = vitest.fn();
    client.on('closed', observer);

    await waitForConnect();
    for (const client of getClients()) {
      client.close(4321);
    }

    // the terminated client reconnects (4499 is retryable)
    await waitForConnect();
    const callsAfterFirstClose = observer.mock.calls.length;
    expect(callsAfterFirstClose).toBeGreaterThan(0);

    const { resolve: closedAgain, promise: waitForClosedAgain } =
      createDeferred();
    client.on('closed', () => closedAgain());
    for (const client of getClients()) {
      client.close(4321);
    }
    await waitForClosedAgain;

    // the observer must still be registered and receive the second round of closed events
    expect(observer.mock.calls.length).toBeGreaterThan(callsAfterFirstClose);

    await client.dispose();
  });
});

describe.concurrent('iterate', () => {
  it('should iterate a single result query', async ({ expect }) => {
    const { url } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: '{ getValue }',
    });

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": false,
        "value": {
          "data": {
            "getValue": "value",
          },
        },
      }
    `);

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": true,
        "value": undefined,
      }
    `);
  });

  it('should iterate over subscription events', async ({ expect }) => {
    const { url } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: 'subscription { greetings }',
    });

    // Hi
    await expect(iterator.next()).resolves.toBeDefined();
    // Bonjour
    await expect(iterator.next()).resolves.toBeDefined();
    // Hola
    await expect(iterator.next()).resolves.toBeDefined();
    // Ciao
    await expect(iterator.next()).resolves.toBeDefined();
    // Zdravo
    await expect(iterator.next()).resolves.toBeDefined();

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": true,
        "value": undefined,
      }
    `);
  });

  it('should report errors thrown from query execution through execution result', async ({
    expect,
  }) => {
    const { url } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: '{ throwing }',
    });

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": false,
        "value": {
          "data": null,
          "errors": [
            {
              "locations": [
                {
                  "column": 3,
                  "line": 1,
                },
              ],
              "message": "Query Kaboom!",
              "path": [
                "throwing",
              ],
            },
          ],
        },
      }
    `);

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": true,
        "value": undefined,
      }
    `);
  });

  it('should report errors thrown from subscription iterable by throwing', async ({
    expect,
  }) => {
    const { url } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: 'subscription { throwing }',
    });

    await expect(iterator.next()).rejects.toMatchInlineSnapshot(`
      [
        {
          "message": "Subscribe Kaboom!",
        },
      ]
    `);

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": true,
        "value": undefined,
      }
    `);
  });

  it('should throw in iterator connection errors', async ({ task, expect }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: `subscription { ping(key: "${task.id}") }`,
    });

    pong(task.id);
    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": false,
        "value": {
          "data": {
            "ping": "pong",
          },
        },
      }
    `);

    await server.dispose(false);

    await expect(iterator.next()).rejects.toEqual(
      // forceful close
      expect.objectContaining({
        code: 1006,
        reason: '',
      }),
    );
  });

  it('should complete subscription when iterator loop breaks', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: `subscription { ping(key: "${task.id}") }`,
    });
    iterator.return = vitest.fn(iterator.return);

    setTimeout(() => pong(task.id), 0);

    for await (const val of iterator) {
      expect(val).toMatchInlineSnapshot(`
        {
          "data": {
            "ping": "pong",
          },
        }
      `);
      break;
    }

    expect(iterator.return).toHaveBeenCalled();

    await server.waitForClientClose();
  });

  it('should complete subscription when iterator loop throws', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: `subscription { ping(key: "${task.id}") }`,
    });
    iterator.return = vitest.fn(iterator.return);

    setTimeout(() => pong(task.id), 0);

    await expect(async () => {
      for await (const val of iterator) {
        expect(val).toMatchInlineSnapshot(`
          {
            "data": {
              "ping": "pong",
            },
          }
        `);
        throw new Error(':)');
      }
    }).rejects.toBeDefined();

    expect(iterator.return).toHaveBeenCalled();

    await server.waitForClientClose();
  });

  it('should complete subscription when calling return directly on iterator', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: `subscription { ping(key: "${task.id}") }`,
    });

    pong(task.id);

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": false,
        "value": {
          "data": {
            "ping": "pong",
          },
        },
      }
    `);

    await expect(iterator.return?.()).resolves.toMatchInlineSnapshot(`
      {
        "done": true,
        "value": undefined,
      }
    `);

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": true,
        "value": undefined,
      }
    `);

    await server.waitForClientClose();
  });

  it('should complete subscription when calling throw directly on iterator', async ({
    task,
    expect,
  }) => {
    const { url, ...server } = await startTServer();

    const client = createClient({
      url,
      retryAttempts: 0,
      onNonLazyError: noop,
    });

    const iterator = client.iterate({
      query: `subscription { ping(key: "${task.id}") }`,
    });

    pong(task.id);

    await expect(iterator.next()).resolves.toMatchInlineSnapshot(`
      {
        "done": false,
        "value": {
          "data": {
            "ping": "pong",
          },
        },
      }
    `);

    await expect(iterator.throw?.(new Error(':)'))).resolves.toEqual({
      done: true,
      value: undefined,
    });

    // the subscription must complete and release the lazy connection, as with return
    await server.waitForComplete();
    await server.waitForClientClose();
  });
});

describe('memory', () => {
  const gc = (globalThis as { gc?: () => void }).gc;

  it.skipIf(!gc)(
    'should not retain the async context of completed subscriptions',
    async ({ expect }) => {
      const { url } = await startTServer();

      const client = createClient({
        url,
        retryAttempts: 0,
        onNonLazyError: noop,
        lazy: false,
      });

      // subscribe from within an async context holding a marker
      const als = new AsyncLocalStorage<object>();
      const markers: WeakRef<object>[] = [];

      for (let i = 0; i < 100; i++) {
        const marker = { payload: new Array(1024).fill(i) };
        markers.push(new WeakRef(marker));

        await als.run(
          marker,
          () =>
            new Promise<void>((resolve, reject) =>
              client.subscribe(
                { query: '{ getValue }' },
                { next: noop, error: reject, complete: resolve },
              ),
            ),
        );
      }

      // markers must be collectable once the subscriptions completed
      for (let i = 0; i < 3; i++) {
        gc!();
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      const retained = markers.filter((ref) => ref.deref() !== undefined);
      expect(retained.length).toBeLessThan(10);

      client.dispose();
    },
  );
});
