export const LESSON_REPLIES = [
  "quickReplies.continue",
  "quickReplies.again",
  "quickReplies.example",
  "quickReplies.unsure"
] as const;

export const QUESTION_REPLIES = ["quickReplies.hint", "quickReplies.again", "quickReplies.dontKnow"] as const;

export type QuickReply = (typeof LESSON_REPLIES)[number] | (typeof QUESTION_REPLIES)[number];

const REPLIES_THAT_ASK_FOR_HELP: ReadonlySet<QuickReply> = new Set(["quickReplies.again", "quickReplies.example"]);

export function asksForHelp(reply: QuickReply): boolean {
  return REPLIES_THAT_ASK_FOR_HELP.has(reply);
}
