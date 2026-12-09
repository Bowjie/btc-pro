import { createServer } from 'node:http';
import WebSocket, { WebSocketServer } from 'ws';

const SUBSCRIPTION = JSON.stringify({ event: 'bts:subscribe', data: { channel: 'live_trades_btcusd' } });
const HEARTBEAT = JSON.stringify({ event: 'bts:heartbeat' });
const MAX_BUFFERED_BYTES = 512 * 1024;

const server = createServer((_request, response) => {
  response.writeHead(426, { Upgrade: 'websocket' }).end();
});
const sockets = new WebSocketServer({
  server,
  maxPayload: 1024,
  verifyClient: (({ origin, req }) => origin === `https://${req.headers.host}`) satisfies WebSocket.VerifyClientCallbackSync,
});

sockets.on('connection', (client) => {
  const upstream = new WebSocket('wss://ws.bitstamp.net', {
    handshakeTimeout: 8000,
    maxPayload: 64 * 1024,
    perMessageDeflate: false,
  });
  const heartbeat = setInterval(() => {
    if (upstream.readyState === WebSocket.OPEN) upstream.send(HEARTBEAT);
  }, 30_000);

  const disconnectUpstream = () => {
    clearInterval(heartbeat);
    upstream.terminate();
  };
  const disconnectClient = () => {
    clearInterval(heartbeat);
    client.close(1011, 'Trade stream unavailable');
  };

  client.on('close', disconnectUpstream);
  client.on('error', disconnectUpstream);
  upstream.on('close', disconnectClient);
  upstream.on('error', disconnectClient);
  upstream.on('open', () => upstream.send(SUBSCRIPTION));
  upstream.on('message', (data, isBinary) => {
    if (isBinary || client.readyState !== WebSocket.OPEN) return;
    if (client.bufferedAmount > MAX_BUFFERED_BYTES) {
      client.terminate();
      return;
    }
    client.send(data, { binary: false });
  });
});

export default server;
