import type { Currency, PlanId } from "@/config/lesson-offers.config";
import type { BillingAccount, BillingAccountRepository } from "@/domain/repositories/billing-account-repository";
import type { PlanState } from "@/domain/services/payment-provider";
import { dateOf, rowsOf, TablesOnce, type Row, type SqlRunner } from "@/infrastructure/database/sql";

const TABLES = [
  `CREATE TABLE IF NOT EXISTS billing_accounts (
     user_id text PRIMARY KEY,
     customer_id text NOT NULL UNIQUE,
     plan text,
     currency text,
     subscription_id text,
     renews_at timestamptz,
     ending boolean NOT NULL DEFAULT false,
     payment_failed boolean NOT NULL DEFAULT false,
     updated_at timestamptz NOT NULL DEFAULT now()
   )`
];
const COLUMNS = "user_id, customer_id, plan, currency, subscription_id, renews_at, ending, payment_failed";

function planOf(row: Row): PlanState | null {
  if (!row.plan) return null;
  return {
    plan: row.plan as PlanId,
    currency: row.currency as Currency,
    subscriptionId: String(row.subscription_id),
    renewsAt: dateOf(row.renews_at),
    ending: row.ending === true,
    paymentFailed: row.payment_failed === true
  };
}

function accountOf(row: Row | undefined): BillingAccount | null {
  if (!row) return null;
  return {
    userId: String(row.user_id),
    customerId: String(row.customer_id),
    plan: planOf(row)
  };
}

export class PostgresBillingAccountRepository implements BillingAccountRepository {
  private readonly tables: TablesOnce;

  constructor(private readonly sql: SqlRunner) {
    this.tables = new TablesOnce(sql, TABLES);
  }

  async find(userId: string): Promise<BillingAccount | null> {
    await this.tables.exist();
    const rows = rowsOf(await this.sql.query(`SELECT ${COLUMNS} FROM billing_accounts WHERE user_id = $1`, [userId]));
    return accountOf(rows[0]);
  }

  async open(userId: string, customerId: string): Promise<BillingAccount> {
    await this.tables.exist();
    await this.sql.query(
      "INSERT INTO billing_accounts (user_id, customer_id) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING",
      [userId, customerId]
    );
    return (await this.find(userId))!;
  }

  async savePlan(customerId: string, plan: PlanState | null): Promise<void> {
    await this.tables.exist();
    await this.sql.query(
      `UPDATE billing_accounts
          SET plan = $2, currency = $3, subscription_id = $4, renews_at = $5, ending = $6,
              payment_failed = $7, updated_at = now()
        WHERE customer_id = $1`,
      [
        customerId,
        plan?.plan ?? null,
        plan?.currency ?? null,
        plan?.subscriptionId ?? null,
        plan?.renewsAt.toISOString() ?? null,
        plan?.ending ?? false,
        plan?.paymentFailed ?? false
      ]
    );
  }
}
