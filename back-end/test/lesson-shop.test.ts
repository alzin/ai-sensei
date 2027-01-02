import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type Stripe from "stripe";
import { LessonMeter } from "@/application/services/lesson-meter";
import { LessonShop } from "@/application/services/lesson-shop";
import { ConflictError, NotFoundError, ValidationError } from "@/domain/errors/app-error";
import { PostgresBillingAccountRepository } from "@/infrastructure/database/repositories/postgres-billing-account.repository";
import { PostgresLessonAllowanceRepository } from "@/infrastructure/database/repositories/postgres-lesson-allowance.repository";
import { StripeCatalogue } from "@/infrastructure/services/billing/stripe-catalogue";
import { StripePayments } from "@/infrastructure/services/billing/stripe-payments";
import { pgliteDatabase } from "./support/database";
import { FakeStripe } from "./support/fake-stripe";

const WEBHOOK_SECRET = "whsec_fake";
const DAY_MS = 86_400_000;
const database = pgliteDatabase();
const fake = new FakeStripe();
const logger = { scope: () => logger, info: () => undefined, warn: () => undefined, error: () => undefined } as never;
const allowances = new PostgresLessonAllowanceRepository(database);
const accounts = new PostgresBillingAccountRepository(database);
const meter = new LessonMeter({
  allowances,
  closer: { close: async () => undefined },
  rooms: { enabled: false } as never,
  watches: { enqueue: async () => undefined },
  logger,
  trialsPerMonth: 0,
  isFree: async () => false
});
let stripe: Stripe;
let shop: LessonShop;

before(async () => {
  stripe = await fake.open();
  await new StripeCatalogue(stripe).prepare();
  shop = shopWith({});
});
after(async () => {
  await fake.close();
  await database.close();
});

function shopWith(changes: { open?: boolean; key?: string }): LessonShop {
  const settings = { STRIPE_SECRET_KEY: changes.key ?? "sk_test_fake", STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET };
  return new LessonShop({
    open: changes.open ?? true,
    meter,
    allowances,
    accounts,
    payments: changes.key === "" ? new StripePayments(settings) : new StripePayments(settings, stripe),
    users: { findById: async (id: string) => (id === "ghost" ? null : { id, email: `${id}@example.com`, name: id }) } as never,
    plansPage: "http://app.test/plans",
    sellerPage: "http://app.test/tokushoho",
    logger
  });
}

async function buy(userId: string, offer: "pass" | "plus" | "pro", currency: "usd" | "jpy" = "usd") {
  const url = await shop.buy({ userId, offer, currency, language: "en" });
  return url.split("/").pop()!;
}

function message(type: string, object: unknown): { body: Buffer; signature: string } {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
  return {
    body: Buffer.from(payload),
    signature: stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET })
  };
}

const videoMinutes = async (userId: string) => (await shop.account(userId)).balance!.videoSeconds / 60;

test("setting Stripe up twice creates every product and the customer page once", async () => {
  const again = await new StripeCatalogue(stripe).prepare();
  assert.deepEqual(again, [
    "Study pass: already there",
    "Plus: already there",
    "Pro: already there",
    "customer page: already there"
  ]);
  assert.equal(fake.products.length, 3);
  assert.deepEqual(
    fake.prices.map(({ unit_amount, currency_options, recurring }) => [
      unit_amount,
      currency_options.jpy.unit_amount,
      recurring?.interval ?? "once"
    ]),
    [[999, 1480, "once"], [1999, 2980, "month"], [3999, 5980, "month"]]
  );
});

test("the plans on show carry the minutes for both kinds of teacher", async () => {
  const { offers, trialMinutes, canBuy, counted } = await shop.account("visitor");
  assert.deepEqual(
    offers.map(({ id, videoMinutes: video, drawnMinutes }) => [id, video, drawnMinutes]),
    [["pass", 45, 72], ["plus", 100, 160], ["pro", 220, 352]]
  );
  assert.deepEqual([trialMinutes, canBuy, counted], [5, true, true]);
});

test("a pass gives its minutes once, whichever of the page and Stripe's message comes first", async () => {
  const checkout = await buy("amy", "pass", "jpy");
  const session = fake.sessions.get(checkout)!;
  assert.equal(session.currency, "jpy");
  assert.equal(session.success_url, "http://app.test/plans?paid={CHECKOUT_SESSION_ID}");
  const unpaid = await shop.confirm("amy", checkout);
  assert.equal(unpaid.paidOffer, null);
  assert.equal(unpaid.balance!.videoSeconds, 0);

  fake.pay(checkout);
  const bought = await shop.confirm("amy", checkout);
  assert.equal(bought.paidOffer, "pass");
  assert.equal(bought.balance!.videoSeconds, 45 * 60);
  const { body, signature } = message("checkout.session.completed", session);
  await shop.receive(body, signature);
  await shop.confirm("amy", checkout);
  assert.equal(await videoMinutes("amy"), 45);

  const [grant] = (await allowances.read("amy")).grants;
  const days = (grant!.expiresAt!.getTime() - Date.now()) / DAY_MS;
  assert.ok(days > 149 && days <= 150);
});

test("the payment page links to this app's own seller page, in the learner's language", async () => {
  const noteFor = async (language: string) => {
    const url = await shop.buy({ userId: "nia", offer: "pass", currency: "jpy", language });
    return fake.sessions.get(url.split("/").pop()!)!.custom_text.submit.message as string;
  };
  assert.match(await noteFor("ja"), /\[AI Senseiの特定商取引法に基づく表記\]\(http:\/\/app\.test\/tokushoho\)$/);
  assert.match(await noteFor("ar"), /\[Seller and purchase details for AI Sensei\]\(http:\/\/app\.test\/tokushoho\)$/);
});

test("a second pass adds to the first", async () => {
  for (let bought = 0; bought < 2; bought += 1) {
    const checkout = await buy("ben", "pass");
    fake.pay(checkout);
    await shop.confirm("ben", checkout);
  }
  assert.equal(await videoMinutes("ben"), 90);
  assert.equal(fake.customers.filter(({ metadata }) => metadata.userId === "ben").length, 1);
});

test("nobody can collect somebody else's payment", async () => {
  const checkout = await buy("cara", "pass");
  fake.pay(checkout);
  assert.equal((await shop.confirm("dan", checkout)).balance!.videoSeconds, 0);
  assert.equal(await videoMinutes("cara"), 0);
  assert.equal((await shop.confirm("cara", checkout)).balance!.videoSeconds, 45 * 60);
});

test("a plan gives its minutes every month it is paid and shows when it renews", async () => {
  const checkout = await buy("eve", "plus");
  fake.pay(checkout);
  const { plan, balance } = await shop.confirm("eve", checkout);
  assert.equal(balance!.videoSeconds, 100 * 60);
  assert.deepEqual([plan!.plan, plan!.currency, plan!.ending], ["plus", "usd", false]);

  const subscription = fake.subscriptions.find(({ id }) => id === plan!.subscriptionId)!;
  const renewed = message("invoice.paid", fake.invoice(subscription, "subscription_cycle"));
  await shop.receive(renewed.body, renewed.signature);
  await shop.receive(renewed.body, renewed.signature);
  assert.equal(await videoMinutes("eve"), 200);

  const unpaid = message("invoice.paid", fake.invoice(subscription, "subscription_cycle", "open"));
  await shop.receive(unpaid.body, unpaid.signature);
  const correction = message("invoice.paid", fake.invoice(subscription, "subscription_update"));
  await shop.receive(correction.body, correction.signature);
  assert.equal(await videoMinutes("eve"), 200);
  await assert.rejects(buy("eve", "plus"), ConflictError);
});

test("moving from Plus to Pro ends Plus, keeps its minutes and the currency", async () => {
  const plus = await buy("finn", "plus", "jpy");
  fake.pay(plus);
  await shop.confirm("finn", plus);
  const pro = await buy("finn", "pro", "usd");
  assert.equal(fake.sessions.get(pro)!.currency, "jpy");
  fake.pay(pro);
  const { plan, balance } = await shop.confirm("finn", pro);
  assert.equal(plan!.plan, "pro");
  assert.equal(balance!.videoSeconds, 320 * 60);
  const customer = (await accounts.find("finn"))!.customerId;
  const states = fake.subscriptions.filter(({ customer: owner }) => owner === customer).map(({ status }) => status);
  assert.deepEqual(states, ["canceled", "active"]);

  const late = message("invoice.paid", fake.invoices.find(({ parent }) => parent.subscription_details.subscription === fake.subscriptions.find(({ customer: owner }) => owner === customer)!.id));
  await shop.receive(late.body, late.signature);
  assert.equal((await shop.account("finn")).plan!.plan, "pro");
});

test("a plan stopped on Stripe's page shows as ending, then as gone", async () => {
  const checkout = await buy("gina", "pro");
  fake.pay(checkout);
  const { plan } = await shop.confirm("gina", checkout);
  assert.match(await shop.manage("gina", "ja"), /\/manage\/cus_test_/);

  fake.stopAtPeriodEnd(plan!.subscriptionId, true);
  const subscription = fake.subscriptions.find(({ id }) => id === plan!.subscriptionId)!;
  const ending = message("customer.subscription.updated", subscription);
  await shop.receive(ending.body, ending.signature);
  assert.equal((await shop.account("gina")).plan!.ending, true);

  subscription.status = "canceled";
  const gone = message("customer.subscription.deleted", subscription);
  await shop.receive(gone.body, gone.signature);
  assert.equal((await shop.account("gina")).plan, null);
  assert.equal(await videoMinutes("gina"), 220);
});

test("a renewal that could not be paid is shown, gives no minutes, and clears once it is paid", async () => {
  const checkout = await buy("hana", "plus");
  fake.pay(checkout);
  const { plan } = await shop.confirm("hana", checkout);
  assert.equal(plan!.paymentFailed, false);

  const subscription = fake.failPayment(plan!.subscriptionId);
  const failed = message("customer.subscription.updated", subscription);
  await shop.receive(failed.body, failed.signature);
  assert.deepEqual([(await shop.account("hana")).plan!.plan, (await shop.account("hana")).plan!.paymentFailed], ["plus", true]);
  assert.equal(await videoMinutes("hana"), 100);

  subscription.status = "active";
  const paid = message("invoice.paid", fake.invoice(subscription, "subscription_cycle"));
  await shop.receive(paid.body, paid.signature);
  assert.equal((await shop.account("hana")).plan!.paymentFailed, false);
  assert.equal(await videoMinutes("hana"), 200);
});

test("messages about other products of the same Stripe account change nothing", async () => {
  const foreign = [
    message("checkout.session.completed", {
      id: "cs_other",
      mode: "payment",
      payment_status: "paid",
      created: 1,
      metadata: { userId: "hugo", offer: "pass" }
    }),
    message("invoice.paid", { id: "in_other", status: "paid", billing_reason: "subscription_cycle", parent: null }),
    message("customer.subscription.updated", { id: "sub_other", customer: "cus_other", metadata: {} }),
    message("charge.refunded", { id: "ch_other" })
  ];
  for (const { body, signature } of foreign) await shop.receive(body, signature);
  assert.equal(await videoMinutes("hugo"), 0);
});

test("a message that Stripe did not sign is refused", async () => {
  const { body } = message("checkout.session.completed", { id: "cs_forged" });
  await assert.rejects(shop.receive(body, "t=1,v1=00"), ValidationError);
  await assert.rejects(shop.receive(body, ""), ValidationError);
});

test("a price that differs from the page is never charged", async () => {
  const other = new FakeStripe();
  const client = await other.open();
  await new StripeCatalogue(client).prepare();
  other.prices[0]!.unit_amount = 1;
  await assert.rejects(new StripeCatalogue(client).priceOf("pass"), /differs from the app/);
  await new StripeCatalogue(client).prepare();
  assert.equal(await new StripeCatalogue(client).priceOf("pass"), other.prices.at(-1)!.id);
  assert.equal(other.products.length, 3);
  await other.close();
});

test("nothing is for sale without a Stripe key or with limits off", async () => {
  const keyless = shopWith({ key: "" });
  assert.equal((await keyless.account("ivy")).canBuy, false);
  await assert.rejects(keyless.buy({ userId: "ivy", offer: "pass", currency: "usd", language: "en" }), NotFoundError);
  const closed = shopWith({ open: false });
  const account = await closed.account("ivy");
  assert.deepEqual([account.counted, account.balance, account.canBuy], [false, null, false]);
  await assert.rejects(closed.buy({ userId: "ivy", offer: "pass", currency: "usd", language: "en" }), NotFoundError);
  await assert.rejects(shop.manage("ivy", "en"), NotFoundError);
});
