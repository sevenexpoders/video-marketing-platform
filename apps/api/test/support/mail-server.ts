import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface ReceivedEmail {
  headers: IncomingHttpHeaders;
  from: string;
  to: string[];
  subject: string;
  text: string;
}

/**
 * Local stand-in for Resend. Keeps what it receives and, like the real service,
 * accepts an email with a known idempotency key without sending it twice.
 */
export class MailServer {
  /** Every request, repeats included. */
  readonly requests: ReceivedEmail[] = [];
  /** What would have reached a mailbox. */
  readonly delivered: ReceivedEmail[] = [];
  /** Status codes for the next requests. `lost` delivers, then drops the connection. */
  readonly failures: (number | 'lost')[] = [];
  private readonly keys = new Set<string>();
  private server: Server | undefined;

  async start(): Promise<string> {
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString()) as Omit<ReceivedEmail, 'headers'>;
        const email = { ...body, headers: req.headers };
        this.requests.push(email);
        const failure = this.failures.shift();
        if (typeof failure === 'number') {
          res.writeHead(failure).end(JSON.stringify({ message: `bad address ${body.to[0]}` }));
          return;
        }
        const key = String(req.headers['idempotency-key']);
        if (!this.keys.has(key)) this.delivered.push(email);
        this.keys.add(key);
        if (failure === 'lost') res.destroy();
        else res.end(JSON.stringify({ id: 'stand-in-id' }));
      });
    });
    this.server = server;
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  async stop(): Promise<void> {
    const { server } = this;
    if (!server) return;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }

  to(address: string): ReceivedEmail[] {
    return this.delivered.filter(({ to }) => to.includes(address));
  }

  /** The token in the newest link of this kind sent to an address. */
  tokenFor(address: string, page: 'verify-email' | 'reset-password'): string {
    const pattern = new RegExp(`/${page}#token=([0-9a-f]{64})\\n`);
    const tokens = this.to(address).flatMap(({ text }) => pattern.exec(text)?.[1] ?? []);
    const token = tokens.at(-1);
    if (!token) throw new Error(`No ${page} link was sent`);
    return token;
  }
}
