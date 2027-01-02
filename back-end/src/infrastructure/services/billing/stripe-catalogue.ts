import type Stripe from "stripe";
import { OFFERS, type Offer, type OfferId } from "@/config/lesson-offers.config";

export const APP_TAG = "ai-sensei";

const LOOKUP_KEYS: Readonly<Record<OfferId, string>> = {
  pass: "ai_sensei_pass",
  plus: "ai_sensei_plus_monthly",
  pro: "ai_sensei_pro_monthly"
};

const PORTAL_FEATURES: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
  subscription_cancel: { enabled: true, mode: "at_period_end" },
  payment_method_update: { enabled: true },
  invoice_history: { enabled: true },
  subscription_update: { enabled: false }
};

export function belongsToThisApp(metadata: Stripe.Metadata | null | undefined): boolean {
  return metadata?.app === APP_TAG;
}

function costsWhatWeShow(price: Stripe.Price, offer: Offer): boolean {
  return (
    price.currency === "usd" &&
    price.unit_amount === offer.amounts.usd &&
    price.currency_options?.jpy?.unit_amount === offer.amounts.jpy &&
    (price.recurring !== null) === offer.monthly
  );
}

export class StripeCatalogue {
  private portal: Promise<string | undefined> | null = null;
  private readonly prices = new Map<OfferId, string>();

  constructor(private readonly stripe: Stripe) { }

  async priceOf(id: OfferId): Promise<string> {
    const known = this.prices.get(id);
    if (known) return known;
    const price = await this.findPrice(id);
    if (!price || !costsWhatWeShow(price, OFFERS[id])) {
      throw new Error(`The Stripe price for "${id}" is missing or differs from the app. Run npm run billing:setup.`);
    }
    this.prices.set(id, price.id);
    return price.id;
  }

  portalConfiguration(): Promise<string | undefined> {
    this.portal ??= this.findPortal().catch((error: unknown) => {
      this.portal = null;
      throw error;
    });
    return this.portal;
  }

  async prepare(): Promise<string[]> {
    const done: string[] = [];
    for (const offer of Object.values(OFFERS)) done.push(await this.prepareOffer(offer));
    if (await this.findPortal()) done.push("customer page: already there");
    else {
      await this.stripe.billingPortal.configurations.create({
        name: "AI Sensei",
        features: PORTAL_FEATURES,
        metadata: { app: APP_TAG }
      });
      done.push("customer page: created");
    }
    return done;
  }

  private async prepareOffer(offer: Offer): Promise<string> {
    const current = await this.findPrice(offer.id);
    if (current && costsWhatWeShow(current, offer)) return `${offer.name}: already there`;
    const product = current
      ? String(typeof current.product === "string" ? current.product : current.product.id)
      : (await this.stripe.products.create({
        name: `AI Sensei ${offer.name}`,
        metadata: { app: APP_TAG, offer: offer.id }
      })).id;
    await this.stripe.prices.create({
      product,
      currency: "usd",
      unit_amount: offer.amounts.usd,
      tax_behavior: "inclusive",
      currency_options: { jpy: { unit_amount: offer.amounts.jpy, tax_behavior: "inclusive" } },
      ...(offer.monthly ? { recurring: { interval: "month" } } : {}),
      lookup_key: LOOKUP_KEYS[offer.id],
      transfer_lookup_key: true,
      metadata: { app: APP_TAG, offer: offer.id }
    });
    return `${offer.name}: ${current ? "new price" : "created"}`;
  }

  private async findPrice(id: OfferId): Promise<Stripe.Price | undefined> {
    const found = await this.stripe.prices.list({
      lookup_keys: [LOOKUP_KEYS[id]],
      active: true,
      expand: ["data.currency_options"]
    });
    return found.data[0];
  }

  private async findPortal(): Promise<string | undefined> {
    const all = await this.stripe.billingPortal.configurations.list({ active: true, limit: 100 });
    return all.data.find((configuration) => belongsToThisApp(configuration.metadata))?.id;
  }
}
