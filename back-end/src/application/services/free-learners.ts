import type { UserRepository } from "@/domain/repositories/user-repository";

export function freeLearners(
  limitsAreOn: boolean,
  exemptEmails: ReadonlyArray<string>,
  users: Pick<UserRepository, "findById">
): (userId: string) => Promise<boolean> {
  if (!limitsAreOn) return async () => true;
  if (exemptEmails.length === 0) return async () => false;
  const known = new Map<string, boolean>();
  return async (userId) => {
    const answer = known.get(userId);
    if (answer !== undefined) return answer;
    const user = await users.findById(userId);
    const exempt = user !== null && exemptEmails.includes(user.email.toLowerCase());
    if (user) known.set(userId, exempt);
    return exempt;
  };
}
