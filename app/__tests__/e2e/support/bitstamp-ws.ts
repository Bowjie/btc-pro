import type { BrowserContext, Page, WebSocketRoute } from '@playwright/test';

export const BITSTAMP_WS_URL = /^wss:\/\/ws\.bitstamp\.net(\/.*)?$/;
export const TRADE_CHANNEL = 'live_trades_btcusd';

export type RefuseMode = 'close' | 'ignore';

export interface PushedTrade {
  price: number;
  amount: number;
  time: number;
  sentAt: number;
  sockets: number;
}

export interface SocketMessage {
  at: number;
  socket: number;
  direction: 'in' | 'out';
  data: string;
}

interface Connection {
  id: number;
  route: WebSocketRoute;
  open: boolean;
  subscribed: boolean;
  refused: boolean;
}

export class BitstampSocket {
  private readonly connectionsList: Connection[] = [];
  private readonly messages: SocketMessage[] = [];
  private refuse: RefuseMode | null = null;
  private answerHeartbeat = true;
  private answerSubscribe = true;
  private tradeId = 400_000_000;
  private installed = false;
  private page: Page | null = null;

  constructor(private readonly context: BrowserContext) {}

  async install(): Promise<this> {
    if (this.installed) return this;
    this.installed = true;
    await this.context.routeWebSocket(BITSTAMP_WS_URL, (route) => this.accept(route));
    return this;
  }

  bindPage(page: Page): void {
    this.page = page;
  }

  connections(): number {
    return this.connectionsList.length;
  }

  openConnections(): number {
    return this.connectionsList.filter((connection) => connection.open).length;
  }

  subscriptions(): number {
    return this.connectionsList.filter((connection) => connection.subscribed).length;
  }

  isSubscribed(): boolean {
    return this.connectionsList.some((connection) => connection.open && connection.subscribed);
  }

  log(): SocketMessage[] {
    return [...this.messages];
  }

  async waitForSubscription(options: { count?: number; timeout?: number } = {}): Promise<void> {
    const count = options.count ?? 1;
    const timeout = options.timeout ?? 15_000;
    const deadline = Date.now() + timeout;
    while (!(this.subscriptions() >= count && this.isSubscribed())) {
      if (Date.now() > deadline) {
        throw new Error(
          `Bitstamp socket: expected ${count} subscription(s) within ${timeout} ms, got ${this.subscriptions()} (connections ${this.connections()}, open ${this.openConnections()})`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  async pushTrade(price: number, amount = 0.01): Promise<PushedTrade> {
    const time = Math.floor((await this.pageNow()) / 1000);
    return this.pushTradeAt(price, time, amount);
  }

  pushTradeAt(price: number, timeSeconds: number, amount = 0.01): PushedTrade {
    const targets = this.connectionsList.filter((connection) => connection.open && connection.subscribed);
    if (targets.length === 0) throw new Error('Bitstamp socket: no open subscribed connection to push a trade to');
    this.tradeId += 1;
    const message = JSON.stringify({
      data: {
        id: this.tradeId,
        timestamp: String(timeSeconds),
        amount,
        amount_str: amount.toFixed(8),
        price,
        price_str: String(price),
        type: 0,
        microtimestamp: `${timeSeconds}000000`,
        buy_order_id: this.tradeId * 2,
        sell_order_id: this.tradeId * 2 + 1,
      },
      channel: TRADE_CHANNEL,
      event: 'trade',
    });
    const sentAt = Date.now();
    for (const connection of targets) this.send(connection, message);
    return { price, amount, time: timeSeconds, sentAt, sockets: targets.length };
  }

  sendRaw(message: string | object): number {
    const text = typeof message === 'string' ? message : JSON.stringify(message);
    const targets = this.connectionsList.filter((connection) => connection.open);
    for (const connection of targets) this.send(connection, text);
    return targets.length;
  }

  requestReconnect(): number {
    return this.sendRaw({ event: 'bts:request_reconnect', channel: '', data: '' });
  }

  async drop(): Promise<number> {
    const targets = this.connectionsList.filter((connection) => connection.open);
    for (const connection of targets) connection.open = false;
    await Promise.all(targets.map((connection) => connection.route.close().catch(() => undefined)));
    return targets.length;
  }

  refuseReconnects(on: boolean, mode: RefuseMode = 'close'): void {
    this.refuse = on ? mode : null;
  }

  setAnswerHeartbeats(on: boolean): void {
    this.answerHeartbeat = on;
  }

  setAnswerSubscribe(on: boolean): void {
    this.answerSubscribe = on;
  }

  private async pageNow(): Promise<number> {
    if (!this.page || this.page.isClosed()) return Date.now();
    return this.page.evaluate(() => Date.now());
  }

  private send(connection: Connection, text: string): void {
    this.messages.push({ at: Date.now(), socket: connection.id, direction: 'out', data: text });
    connection.route.send(text);
  }

  private accept(route: WebSocketRoute): void {
    const connection: Connection = {
      id: this.connectionsList.length + 1,
      route,
      open: true,
      subscribed: false,
      refused: this.refuse !== null,
    };
    this.connectionsList.push(connection);
    route.onClose(() => {
      connection.open = false;
    });
    if (this.refuse === 'close') {
      connection.open = false;
      void route.close().catch(() => undefined);
      return;
    }
    route.onMessage((raw) => {
      const text = typeof raw === 'string' ? raw : raw.toString('utf8');
      this.messages.push({ at: Date.now(), socket: connection.id, direction: 'in', data: text });
      if (connection.refused || !connection.open) return;
      const message = parseMessage(text);
      if (message === null) return;
      if (message.event === 'bts:subscribe' && this.answerSubscribe) {
        const channel = typeof message.data?.channel === 'string' ? message.data.channel : TRADE_CHANNEL;
        if (channel === TRADE_CHANNEL) connection.subscribed = true;
        this.send(connection, JSON.stringify({ event: 'bts:subscription_succeeded', channel, data: {} }));
      } else if (message.event === 'bts:unsubscribe') {
        connection.subscribed = false;
      } else if (message.event === 'bts:heartbeat' && this.answerHeartbeat) {
        this.send(connection, JSON.stringify({ event: 'bts:heartbeat', channel: '', data: { status: 'success' } }));
      }
    });
  }
}

interface ClientMessage {
  event?: unknown;
  data?: { channel?: unknown };
}

function parseMessage(text: string): ClientMessage | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null ? (parsed as ClientMessage) : null;
  } catch {
    return null;
  }
}

export async function installBitstampSocket(context: BrowserContext, page?: Page): Promise<BitstampSocket> {
  const socket = await new BitstampSocket(context).install();
  if (page) socket.bindPage(page);
  return socket;
}
