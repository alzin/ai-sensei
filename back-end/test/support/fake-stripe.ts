import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import qs from "qs";
import Stripe from "stripe";

type Thing = Record<string, any>;

const MONTH_SECONDS = 30 * 24 * 3600;
const nowSeconds = () => Math.floor(Date.now() / 1000);

export class FakeStripe {
  readonly prices: Thing[] = [];
  readonly products: Thing[] = [];
  readonly configurations: Thing[] = [];
  readonly customers: Thing[] = [];
  readonly sessions = new Map<string, Thing>();
  readonly subscriptions: Thing[] = [];
  readonly invoices: Thing[] = [];
  readonly asked: string[] = [];
  onEvent: ((type: string, object: Thing) => void) | null = null;
  private made = 0;
  private server: Server | null = null;
  private port = 0;

  async open(port = 0): Promise<Stripe> {
    this.server = createServer((req, res) => void this.answer(req, res));
    await new Promise<void>((resolve) => this.server!.listen(port, "127.0.0.1", resolve));
    this.port = (this.server.address() as AddressInfo).port;
    return new Stripe("sk_test_fake", { host: "127.0.0.1", port: this.port, protocol: "http", maxNetworkRetries: 0 });
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      this.server?.closeAllConnections();
      this.server?.close(() => resolve());
    });
  }

  pay(sessionId: string): Thing {
    const session = this.sessions.get(sessionId)!;
    session.status = "complete";
    session.payment_status = "paid";
    if (session.mode === "subscription") {
      const subscription = this.subscribe(session);
      session.subscription = subscription.id;
      session.invoice = this.invoice(subscription, "subscription_create").id;
    }
    this.onEvent?.("checkout.session.completed", session);
    return session;
  }

  invoice(subscription: Thing, reason: string, status = "paid"): Thing {
    const invoice = {
      id: this.id("in"),
      object: "invoice",
      customer: subscription.customer,
      billing_reason: reason,
      status,
      parent: {
        type: "subscription_details",
        subscription_details: { metadata: subscription.metadata, subscription: subscription.id }
      },
      lines: { object: "list", data: [{ period: { start: nowSeconds(), end: nowSeconds() + MONTH_SECONDS } }] }
    };
    this.invoices.push(invoice);
    this.onEvent?.("invoice.paid", invoice);
    return invoice;
  }

  stopAtPeriodEnd(subscriptionId: string, ending: boolean): void {
    const subscription = this.subscriptions.find(({ id }) => id === subscriptionId)!;
    subscription.cancel_at_period_end = ending;
    this.onEvent?.("customer.subscription.updated", subscription);
  }

  failPayment(subscriptionId: string): Thing {
    const subscription = this.subscriptions.find(({ id }) => id === subscriptionId)!;
    subscription.status = "past_due";
    this.onEvent?.("customer.subscription.updated", subscription);
    return subscription;
  }

  private subscribe(session: Thing): Thing {
    const subscription = {
      id: this.id("sub"),
      object: "subscription",
      status: "active",
      customer: session.customer,
      currency: session.currency,
      created: nowSeconds() + this.made,
      metadata: session.subscriptionMetadata,
      cancel_at: null,
      cancel_at_period_end: false,
      items: { object: "list", data: [{ current_period_end: nowSeconds() + MONTH_SECONDS }] }
    };
    this.subscriptions.push(subscription);
    return subscription;
  }

  private id(kind: string): string {
    this.made += 1;
    return `${kind}_test_${this.made}`;
  }

  private async answer(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${this.port}`);
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const given = qs.parse(Buffer.concat(chunks).toString() || url.search.slice(1)) as Thing;
    const call = `${req.method} ${url.pathname}`;
    this.asked.push(call);
    const reply = this.reply(call, given);
    res.writeHead(reply ? 200 : 404, { "Content-Type": "application/json" });
    res.end(JSON.stringify(reply ?? { error: { type: "invalid_request_error", message: `No such thing: ${call}` } }));
  }

  private reply(call: string, given: Thing): Thing | null {
    const list = (data: Thing[]) => ({ object: "list", data, has_more: false });
    const keep = (things: Thing[], thing: Thing) => {
      things.push(thing);
      return thing;
    };
    const [, lastPart] = /\/([^/]+)$/.exec(call) ?? [];
    if (call === "GET /v1/prices") {
      return list(this.prices.filter((price) => given.lookup_keys.includes(price.lookup_key)));
    }
    if (call === "POST /v1/prices") return keep(this.prices, this.price(given));
    if (call === "POST /v1/products") return keep(this.products, { ...given, id: this.id("prod") });
    if (call === "GET /v1/billing_portal/configurations") return list(this.configurations);
    if (call === "POST /v1/billing_portal/configurations") {
      return keep(this.configurations, { ...given, id: this.id("bpc") });
    }
    if (call === "POST /v1/customers") return keep(this.customers, { ...given, id: this.id("cus") });
    if (call === "POST /v1/checkout/sessions") return this.checkout(given);
    if (call.startsWith("GET /v1/checkout/sessions/")) return this.sessionWithInvoice(lastPart!);
    if (call === "GET /v1/subscriptions") {
      return list(this.subscriptions.filter(({ customer, status }) => customer === given.customer && status !== "canceled"));
    }
    if (call.startsWith("DELETE /v1/subscriptions/")) return this.cancel(lastPart!);
    if (call === "POST /v1/billing_portal/sessions") {
      return { ...given, id: this.id("bps"), url: `http://127.0.0.1:${this.port}/manage/${given.customer}` };
    }
    return null;
  }

  private price(given: Thing): Thing {
    for (const old of this.prices) if (old.lookup_key === given.lookup_key) old.lookup_key = null;
    return {
      ...given,
      id: this.id("price"),
      object: "price",
      unit_amount: Number(given.unit_amount),
      recurring: given.recurring ?? null,
      currency_options: { jpy: { unit_amount: Number(given.currency_options.jpy.unit_amount) } }
    };
  }

  private checkout(given: Thing): Thing {
    const id = this.id("cs");
    const session = {
      ...given,
      id,
      object: "checkout.session",
      created: nowSeconds(),
      status: "open",
      payment_status: "unpaid",
      invoice: null,
      subscription: null,
      subscriptionMetadata: given.subscription_data?.metadata,
      url: `http://127.0.0.1:${this.port}/pay/${id}`
    };
    this.sessions.set(id, session);
    return session;
  }

  private sessionWithInvoice(id: string): Thing | null {
    const session = this.sessions.get(id);
    return session ? { ...session, invoice: this.invoices.find((invoice) => invoice.id === session.invoice) ?? null } : null;
  }

  private cancel(id: string): Thing {
    const subscription = this.subscriptions.find((candidate) => candidate.id === id)!;
    subscription.status = "canceled";
    this.onEvent?.("customer.subscription.deleted", subscription);
    return subscription;
  }
}
