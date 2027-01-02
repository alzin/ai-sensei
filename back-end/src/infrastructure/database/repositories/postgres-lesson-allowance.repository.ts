import { randomUUID } from "node:crypto";
import type {
  GrantSource,
  LessonAllowance,
  LessonClock,
  LessonGrant,
  LessonLine,
  NewLessonGrant
} from "@/domain/entities/lesson-allowance";
import type {
  AllowanceChange,
  LessonAllowanceRepository,
  TrialRecord
} from "@/domain/repositories/lesson-allowance-repository";
import { dateOf, rowsOf, TablesOnce, type Row, type SqlDatabase, type SqlRunner } from "@/infrastructure/database/sql";

const TABLES = [
  `CREATE TABLE IF NOT EXISTS lesson_grants (
     id text PRIMARY KEY,
     user_id text NOT NULL,
     source text NOT NULL,
     units_given integer NOT NULL,
     units_left integer NOT NULL CHECK (units_left >= 0),
     expires_at timestamptz,
     reference text NOT NULL UNIQUE,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS lesson_grants_by_user ON lesson_grants (user_id)`,
  `CREATE INDEX IF NOT EXISTS lesson_grants_by_source ON lesson_grants (source, created_at)`,
  `CREATE TABLE IF NOT EXISTS lesson_clocks (
     user_id text PRIMARY KEY,
     lesson_id text,
     line text,
     session_id text,
     charged_until timestamptz,
     seen_at timestamptz,
     video_room text,
     updated_at timestamptz NOT NULL DEFAULT now()
   )`
];

function grantOf(row: Row): LessonGrant {
  return {
    id: String(row.id),
    source: row.source as GrantSource,
    unitsGiven: Number(row.units_given),
    unitsLeft: Number(row.units_left),
    expiresAt: row.expires_at ? dateOf(row.expires_at) : null,
    createdAt: dateOf(row.created_at)
  };
}

function clockOf(row: Row | undefined): LessonClock | null {
  if (!row?.lesson_id) return null;
  return {
    lessonId: String(row.lesson_id),
    line: row.line as LessonLine,
    sessionId: String(row.session_id ?? ""),
    chargedUntil: dateOf(row.charged_until),
    seenAt: dateOf(row.seen_at)
  };
}

export class PostgresLessonAllowanceRepository implements LessonAllowanceRepository {
  private readonly tables: TablesOnce;

  constructor(private readonly database: SqlDatabase) {
    this.tables = new TablesOnce(database, TABLES);
  }

  async read(userId: string): Promise<LessonAllowance> {
    await this.tables.exist();
    return this.load(this.database, userId);
  }

  async change<T>(userId: string, work: (allowance: LessonAllowance) => AllowanceChange<T>): Promise<T> {
    await this.tables.exist();
    return this.database.transaction(async (sql) => {
      await sql.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`lesson-allowance:${userId}`]);
      const before = await this.load(sql, userId);
      const { allowance, result } = work(before);
      await this.save(sql, userId, before, allowance);
      return result;
    });
  }

  async give(grant: NewLessonGrant): Promise<boolean> {
    await this.tables.exist();
    const rows = rowsOf(
      await this.database.query(
        `INSERT INTO lesson_grants (id, user_id, source, units_given, units_left, expires_at, reference)
           VALUES ($1, $2, $3, $4, $4, $5, $6)
           ON CONFLICT (reference) DO NOTHING RETURNING id`,
        [randomUUID(), grant.userId, grant.source, grant.units, grant.expiresAt?.toISOString() ?? null, grant.reference]
      )
    );
    return rows.length > 0;
  }

  async trials(userId: string, since: Date): Promise<TrialRecord> {
    await this.tables.exist();
    const [row] = rowsOf(
      await this.database.query(
        `SELECT count(*) FILTER (WHERE user_id = $1)::int AS had,
                count(*) FILTER (WHERE created_at >= $2)::int AS given
           FROM lesson_grants WHERE source = 'trial'`,
        [userId, since.toISOString()]
      )
    );
    return { hadOne: Number(row?.had ?? 0) > 0, givenSince: Number(row?.given ?? 0) };
  }

  private async load(sql: SqlRunner, userId: string): Promise<LessonAllowance> {
    const grants = rowsOf(
      await sql.query(
        `SELECT id, source, units_given, units_left, expires_at, created_at FROM lesson_grants
           WHERE user_id = $1 AND units_left > 0`,
        [userId]
      )
    ).map(grantOf);
    const [row] = rowsOf(
      await sql.query(
        `SELECT lesson_id, line, session_id, charged_until, seen_at, video_room FROM lesson_clocks WHERE user_id = $1`,
        [userId]
      )
    );
    return { grants, clock: clockOf(row), videoRoom: row?.video_room ? String(row.video_room) : null };
  }

  private async save(
    sql: SqlRunner,
    userId: string,
    before: LessonAllowance,
    after: LessonAllowance
  ): Promise<void> {
    const unitsBefore = new Map(before.grants.map((grant) => [grant.id, grant.unitsLeft]));
    for (const grant of after.grants) {
      if (unitsBefore.get(grant.id) === grant.unitsLeft) continue;
      await sql.query("UPDATE lesson_grants SET units_left = $2 WHERE id = $1", [grant.id, grant.unitsLeft]);
    }
    if (before.clock === after.clock && before.videoRoom === after.videoRoom) return;
    const { clock, videoRoom } = after;
    await sql.query(
      `INSERT INTO lesson_clocks (user_id, lesson_id, line, session_id, charged_until, seen_at, video_room)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET
           lesson_id = EXCLUDED.lesson_id, line = EXCLUDED.line, session_id = EXCLUDED.session_id,
           charged_until = EXCLUDED.charged_until, seen_at = EXCLUDED.seen_at,
           video_room = EXCLUDED.video_room, updated_at = now()`,
      [
        userId,
        clock?.lessonId ?? null,
        clock?.line ?? null,
        clock?.sessionId ?? null,
        clock?.chargedUntil.toISOString() ?? null,
        clock?.seenAt.toISOString() ?? null,
        videoRoom
      ]
    );
  }
}
