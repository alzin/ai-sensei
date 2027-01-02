import type { PlanState } from "@/domain/services/payment-provider";

export interface BillingAccount {
  readonly userId: string;
  readonly customerId: string;
  readonly plan: PlanState | null;
}

export interface BillingAccountRepository {
  find(userId: string): Promise<BillingAccount | null>;
  open(userId: string, customerId: string): Promise<BillingAccount>;
  savePlan(customerId: string, plan: PlanState | null): Promise<void>;
}
