import type { Currency, OfferId, PlanId } from "@/config/lesson-offers.config";

export interface PaidOffer {
  readonly userId: string;
  readonly customerId: string;
  readonly offer: OfferId;
  readonly reference: string;
  readonly endsAt: Date;
  readonly subscriptionId: string | null;
}

export interface PlanState {
  readonly plan: PlanId;
  readonly currency: Currency;
  readonly subscriptionId: string;
  readonly renewsAt: Date;
  readonly ending: boolean;
  readonly paymentFailed: boolean;
}

export type PaymentEvent =
  | { readonly kind: "paid"; readonly paid: PaidOffer }
  | { readonly kind: "plan-changed"; readonly customerId: string };

export interface CheckoutRequest {
  readonly userId: string;
  readonly customerId: string;
  readonly offer: OfferId;
  readonly currency: Currency;
  readonly language: string;
  readonly successUrl: string;
  readonly cancelUrl: string;
  readonly sellerUrl: string;
}

export interface PaymentProvider {
  readonly enabled: boolean;
  createCustomer(userId: string, email: string, name: string): Promise<string>;
  checkoutUrl(request: CheckoutRequest): Promise<string>;
  portalUrl(customerId: string, returnUrl: string, language: string): Promise<string>;
  paidBy(checkoutId: string): Promise<PaidOffer | null>;
  planOf(customerId: string): Promise<PlanState | null>;
  endOtherPlans(customerId: string, keepSubscriptionId: string): Promise<void>;
  eventFrom(body: Buffer, signature: string): Promise<PaymentEvent | null>;
}
