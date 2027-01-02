import Stripe from "stripe";
import type { EnvConfig } from "@/config/env.config";
import {
  OFFER_IDS,
  OFFERS,
  PASS_VALID_DAYS,
  PLAN_RENEWAL_GRACE_HOURS,
  type OfferId,
  type PlanId
} from "@/config/lesson-offers.config";
import { ValidationError } from "@/domain/errors/app-error";
import type {
  CheckoutRequest,
  PaidOffer,
  PaymentEvent,
  PaymentProvider,
  PlanState
} from "@/domain/services/payment-provider";
import { APP_TAG, belongsToThisApp, StripeCatalogue } from "./stripe-catalogue";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const RUNNING = new Set(["active", "trialing", "past_due"]);
const GRANTS_MINUTES = new Set(["subscription_create", "subscription_cycle"]);
const PAGE_LANGUAGES: Readonly<Record<string, "en" | "ja" | "de">> = { en: "en", ja: "ja", de: "de" };

function idOf(value: string | { id: string } | null | undefined): string {
  return typeof value === "string" ? value : (value?.id ?? "");
}

function offerOf(metadata: Stripe.Metadata | null | undefined): OfferId | null {
  return OFFER_IDS.find((id) => id === metadata?.offer) ?? null;
}

function buyingNote(offer: OfferId, language: string): string {
  const { videoMinutes, monthly } = OFFERS[offer];
  if (language === "ja") {
    return monthly
      ? `ビデオ先生のレッスン${videoMinutes}分を毎月ご利用いただけます。毎月自動で更新され、いつでも解約できます。解約後も期間の終わりまで使えます。`
      : `ビデオ先生のレッスン${videoMinutes}分。有効期間は購入日から${PASS_VALID_DAYS}日です。お支払いは1回のみで、自動更新はありません。`;
  }
  return monthly
    ? `${videoMinutes} lesson minutes with a video teacher every month. Renews monthly until you cancel; after you cancel you keep it until the end of the month you paid for.`
    : `${videoMinutes} lesson minutes with a video teacher, valid for ${PASS_VALID_DAYS} days. One payment; it does not renew.`;
}

function sellerLink(url: string, language: string): string {
  return language === "ja"
    ? `[AI Senseiの特定商取引法に基づく表記](${url})`
    : `[Seller and purchase details for AI Sensei](${url})`;
}

export class StripePayments implements PaymentProvider {
  private readonly catalogue: StripeCatalogue | null;

  constructor(
    private readonly config: Pick<EnvConfig, "STRIPE_SECRET_KEY" | "STRIPE_WEBHOOK_SECRET">,
    private readonly stripe = config.STRIPE_SECRET_KEY ? new Stripe(config.STRIPE_SECRET_KEY) : null
  ) {
    this.catalogue = stripe ? new StripeCatalogue(stripe) : null;
  }

  get enabled(): boolean {
    return this.stripe !== null;
  }

  async createCustomer(userId: string, email: string, name: string): Promise<string> {
    const customer = await this.api().customers.create(
      { email, name, metadata: { app: APP_TAG, userId } },
      { idempotencyKey: `${APP_TAG}-customer-${userId}` }
    );
    return customer.id;
  }

  async checkoutUrl(request: CheckoutRequest): Promise<string> {
    const { monthly } = OFFERS[request.offer];
    const metadata = { app: APP_TAG, userId: request.userId, offer: request.offer };
    const note = `${buyingNote(request.offer, request.language)} ${sellerLink(request.sellerUrl, request.language)}`;
    const session = await this.api().checkout.sessions.create({
      mode: monthly ? "subscription" : "payment",
      customer: request.customerId,
      client_reference_id: request.userId,
      currency: request.currency,
      line_items: [{ price: await this.catalogue!.priceOf(request.offer), quantity: 1 }],
      locale: PAGE_LANGUAGES[request.language] ?? "auto",
      custom_text: { submit: { message: note } },
      metadata,
      ...(monthly ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
      success_url: request.successUrl,
      cancel_url: request.cancelUrl
    });
    if (!session.url) throw new Error("Stripe did not return a payment page.");
    return session.url;
  }

  async portalUrl(customerId: string, returnUrl: string, language: string): Promise<string> {
    const session = await this.api().billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
      locale: PAGE_LANGUAGES[language] ?? "auto",
      configuration: await this.catalogue!.portalConfiguration()
    });
    return session.url;
  }

  async paidBy(checkoutId: string): Promise<PaidOffer | null> {
    const session = await this.api().checkout.sessions.retrieve(checkoutId, { expand: ["invoice"] });
    if (session.mode === "payment") return this.paidPass(session);
    const invoice = session.invoice;
    return invoice && typeof invoice === "object" ? this.paidPlan(invoice) : null;
  }

  async planOf(customerId: string): Promise<PlanState | null> {
    const running = (await this.subscriptionsOf(customerId)).sort((a, b) => b.created - a.created)[0];
    const plan = offerOf(running?.metadata);
    const item = running?.items.data[0];
    if (!running || !item || !plan || !OFFERS[plan].monthly) return null;
    return {
      plan: plan as PlanId,
      currency: running.currency === "jpy" ? "jpy" : "usd",
      subscriptionId: running.id,
      renewsAt: new Date(item.current_period_end * 1000),
      ending: running.cancel_at_period_end || running.cancel_at !== null,
      paymentFailed: running.status === "past_due"
    };
  }

  async endOtherPlans(customerId: string, keepSubscriptionId: string): Promise<void> {
    const subscriptions = await this.subscriptionsOf(customerId);
    const kept = subscriptions.find(({ id }) => id === keepSubscriptionId);
    if (!kept) return;
    const older = subscriptions.filter(({ id, created }) => id !== kept.id && created <= kept.created);
    await Promise.all(older.map(({ id }) => this.api().subscriptions.cancel(id, { prorate: false })));
  }

  async eventFrom(body: Buffer, signature: string): Promise<PaymentEvent | null> {
    const event = this.verified(body, signature);
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        return asPaid(this.paidPass(event.data.object));
      case "invoice.paid":
        return asPaid(this.paidPlan(event.data.object));
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        if (!belongsToThisApp(subscription.metadata)) return null;
        return { kind: "plan-changed", customerId: idOf(subscription.customer) };
      }
      default:
        return null;
    }
  }

  private paidPass(session: Stripe.Checkout.Session): PaidOffer | null {
    const offer = offerOf(session.metadata);
    if (!belongsToThisApp(session.metadata) || session.mode !== "payment" || !offer) return null;
    if (session.payment_status === "unpaid") return null;
    return {
      userId: session.metadata!.userId ?? "",
      customerId: idOf(session.customer),
      offer,
      reference: `checkout:${session.id}`,
      endsAt: new Date(session.created * 1000 + PASS_VALID_DAYS * DAY_MS),
      subscriptionId: null
    };
  }

  private paidPlan(invoice: Stripe.Invoice): PaidOffer | null {
    const details = invoice.parent?.subscription_details;
    const offer = offerOf(details?.metadata);
    if (!details || !belongsToThisApp(details.metadata) || !offer) return null;
    if (invoice.status !== "paid" || !GRANTS_MINUTES.has(invoice.billing_reason ?? "")) return null;
    const periodEnds = Math.max(...invoice.lines.data.map((line) => line.period.end));
    return {
      userId: details.metadata!.userId ?? "",
      customerId: idOf(invoice.customer),
      offer,
      reference: `invoice:${invoice.id}`,
      endsAt: new Date(periodEnds * 1000 + PLAN_RENEWAL_GRACE_HOURS * HOUR_MS),
      subscriptionId: idOf(details.subscription)
    };
  }

  private async subscriptionsOf(customerId: string): Promise<Stripe.Subscription[]> {
    const all = await this.api().subscriptions.list({ customer: customerId, limit: 100 });
    return all.data.filter(({ status, metadata }) => RUNNING.has(status) && belongsToThisApp(metadata));
  }

  private verified(body: Buffer, signature: string): Stripe.Event {
    try {
      return this.api().webhooks.constructEvent(body, signature, this.config.STRIPE_WEBHOOK_SECRET);
    } catch {
      throw new ValidationError("This message is not from Stripe.");
    }
  }

  private api(): Stripe {
    if (!this.stripe) throw new Error("Stripe is not set up.");
    return this.stripe;
  }
}

function asPaid(paid: PaidOffer | null): PaymentEvent | null {
  return paid ? { kind: "paid", paid } : null;
}
