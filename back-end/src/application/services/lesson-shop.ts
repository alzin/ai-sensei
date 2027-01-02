import {
  OFFERS,
  PASS_VALID_DAYS,
  TRIAL_VIDEO_MINUTES,
  type Currency,
  type Offer,
  type OfferId
} from "@/config/lesson-offers.config";
import type { LessonBalance, LessonMeter } from "@/application/services/lesson-meter";
import { ConflictError, NotFoundError } from "@/domain/errors/app-error";
import { secondsWorth, unitsForVideoMinutes } from "@/domain/logic/lesson-allowance";
import type { BillingAccount, BillingAccountRepository } from "@/domain/repositories/billing-account-repository";
import type { LessonAllowanceRepository } from "@/domain/repositories/lesson-allowance-repository";
import type { UserRepository } from "@/domain/repositories/user-repository";
import type { Logger } from "@/domain/services/logger";
import type { PaidOffer, PaymentEvent, PaymentProvider, PlanState } from "@/domain/services/payment-provider";

export interface OfferOnShow extends Offer {
  readonly drawnMinutes: number;
}

export interface LessonAccount {
  readonly counted: boolean;
  readonly free: boolean;
  readonly balance: LessonBalance | null;
  readonly plan: PlanState | null;
  readonly offers: ReadonlyArray<OfferOnShow>;
  readonly canBuy: boolean;
  readonly trialMinutes: number;
  readonly passValidDays: number;
}

export interface ConfirmedPurchase extends LessonAccount {
  readonly paidOffer: OfferId | null;
}

export interface PurchaseRequest {
  readonly userId: string;
  readonly offer: OfferId;
  readonly currency: Currency;
  readonly language: string;
}

export interface LessonShopParts {
  readonly open: boolean;
  readonly meter: LessonMeter;
  readonly allowances: LessonAllowanceRepository;
  readonly accounts: BillingAccountRepository;
  readonly payments: PaymentProvider;
  readonly users: Pick<UserRepository, "findById">;
  readonly plansPage: string;
  readonly sellerPage: string;
  readonly logger: Logger;
}

const MINUTE = 60;

function onShow(offer: Offer): OfferOnShow {
  return { ...offer, drawnMinutes: secondsWorth(unitsForVideoMinutes(offer.videoMinutes), "drawn") / MINUTE };
}

export class LessonShop {
  constructor(private readonly parts: LessonShopParts) { }

  async account(userId: string): Promise<LessonAccount> {
    const { open, meter, payments, accounts } = this.parts;
    const shown = {
      offers: Object.values(OFFERS).map(onShow),
      trialMinutes: TRIAL_VIDEO_MINUTES,
      passValidDays: PASS_VALID_DAYS
    };
    if (!open) return { ...shown, counted: false, free: false, balance: null, plan: null, canBuy: false };
    const [free, balance, account] = await Promise.all([
      meter.isFree(userId),
      meter.balance(userId),
      accounts.find(userId)
    ]);
    return {
      ...shown,
      counted: true,
      free,
      balance,
      plan: account?.plan ?? null,
      canBuy: payments.enabled
    };
  }

  async buy(request: PurchaseRequest): Promise<string> {
    const account = await this.accountFor(request);
    if (account.plan && account.plan.plan === request.offer && !account.plan.ending) {
      throw new ConflictError("You already have this plan.", "PLAN_ACTIVE");
    }
    return this.parts.payments.checkoutUrl({
      userId: request.userId,
      customerId: account.customerId,
      offer: request.offer,
      currency: account.plan?.currency ?? request.currency,
      language: request.language,
      successUrl: `${this.parts.plansPage}?paid={CHECKOUT_SESSION_ID}`,
      cancelUrl: this.parts.plansPage,
      sellerUrl: this.parts.sellerPage
    });
  }

  async manage(userId: string, language: string): Promise<string> {
    const account = await this.parts.accounts.find(userId);
    if (!account) throw new NotFoundError("There is no purchase to manage yet.");
    return this.parts.payments.portalUrl(account.customerId, `${this.parts.plansPage}?managed=1`, language);
  }

  async confirm(userId: string, checkoutId: string): Promise<ConfirmedPurchase> {
    const purchase = await this.parts.payments.paidBy(checkoutId);
    const paid = purchase?.userId === userId ? purchase : null;
    if (paid) await this.deliver(paid);
    return { ...(await this.account(userId)), paidOffer: paid?.offer ?? null };
  }

  async refresh(userId: string): Promise<LessonAccount> {
    const account = await this.parts.accounts.find(userId);
    if (account) await this.syncPlan(account.customerId);
    return this.account(userId);
  }

  async receive(body: Buffer, signature: string): Promise<void> {
    const event = await this.parts.payments.eventFrom(body, signature);
    if (event) await this.apply(event);
  }

  private apply(event: PaymentEvent): Promise<void> {
    return event.kind === "paid" ? this.deliver(event.paid) : this.syncPlan(event.customerId);
  }

  private async deliver(paid: PaidOffer): Promise<void> {
    const offer = OFFERS[paid.offer];
    const isNew = await this.parts.allowances.give({
      userId: paid.userId,
      source: offer.id,
      units: unitsForVideoMinutes(offer.videoMinutes),
      expiresAt: paid.endsAt,
      reference: paid.reference
    });
    if (isNew) this.parts.logger.scope("billing").info(`${offer.id} delivered to user ${paid.userId}`);
    if (!paid.subscriptionId) return;
    await this.parts.payments.endOtherPlans(paid.customerId, paid.subscriptionId);
    await this.syncPlan(paid.customerId);
  }

  private async syncPlan(customerId: string): Promise<void> {
    await this.parts.accounts.savePlan(customerId, await this.parts.payments.planOf(customerId));
  }

  private async accountFor({ userId }: PurchaseRequest): Promise<BillingAccount> {
    const { open, accounts, payments, users } = this.parts;
    if (!open || !payments.enabled) throw new NotFoundError("Plans are not for sale here yet.");
    const existing = await accounts.find(userId);
    if (existing) return existing;
    const user = await users.findById(userId);
    if (!user) throw new NotFoundError("Your account was not found.");
    return accounts.open(userId, await payments.createCustomer(userId, user.email, user.name));
  }
}
