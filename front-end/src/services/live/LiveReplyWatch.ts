// A reply that may not use tools can open with tool filler and loop on it; the limit stops asking again without end.
export const SPOKEN_REPLY_DROP_LIMIT = 3;

const SPOKEN_REPLY = "spoken";
const FILLER_PHASE = "commentary";
const MESSAGE = "message";
const CANCELLED = "cancelled";
const CANCELLED_TOO_LATE = "response_cancel_not_active";

type Fields = Record<string, unknown>;

export interface ReplyEnd {
  askedAgain: number;
  heldBack: boolean;
}

const A_TURN: ReplyEnd = { askedAgain: 0, heldBack: false };

function fields(value: unknown): Fields {
  return value && typeof value === "object" ? (value as Fields) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function answers(output: unknown): boolean {
  if (!Array.isArray(output)) return false;
  return output.some((item) => fields(item).type === MESSAGE && fields(item).phase !== FILLER_PHASE);
}

export class LiveReplyWatch {
  private asked: Fields | null = null;
  private drops = 0;
  private watched = false;
  private responseId = "";
  private messages: string[] = [];
  private filler = new Set<string>();
  private dropping = false;
  private silenced = false;
  private unheard = new Set<string>();

  constructor(private readonly send: (event: Fields) => void) {}

  ask(response: Fields): void {
    this.asked = { ...response, metadata: { reply: SPOKEN_REPLY } };
    this.drops = 0;
    this.unheard.clear();
    this.send({ type: "response.create", response: this.asked });
  }

  forget(): void {
    this.asked = null;
    this.dropping = false;
    this.silenced = false;
  }

  created(response: Fields): void {
    this.watched = this.asked !== null && fields(response.metadata).reply === SPOKEN_REPLY;
    this.responseId = text(response.id);
    this.messages = [];
    this.filler.clear();
    this.dropping = false;
    this.silenced = false;
  }

  itemAdded(item: Fields, teacherAudible: boolean): void {
    if (!this.watched || item.type !== MESSAGE) return;
    const id = text(item.id);
    this.messages.push(id);
    if (item.phase !== FILLER_PHASE) return;
    if (this.dropping) {
      this.filler.add(id);
      return;
    }
    if (this.drops >= SPOKEN_REPLY_DROP_LIMIT) return;
    this.drops += 1;
    this.dropping = true;
    this.filler.add(id);
    this.send({ type: "response.cancel" });
    this.silenced = !teacherAudible;
    if (this.silenced) this.clearAudio();
  }

  isDropping(): boolean {
    return this.dropping;
  }

  isFiller(itemId: string): boolean {
    return this.filler.has(itemId);
  }

  holdsAudioStart(responseId: string): boolean {
    if (!this.silenced || !responseId || responseId !== this.responseId) return false;
    this.unheard.add(responseId);
    this.clearAudio();
    return true;
  }

  holdsAudioEnd(responseId: string): boolean {
    return this.unheard.has(responseId);
  }

  ownsError(code: string): boolean {
    return this.dropping && code === CANCELLED_TOO_LATE;
  }

  done(response: Fields): ReplyEnd {
    const asked = this.asked;
    if (!this.dropping || !asked) return A_TURN;
    this.dropping = false;
    if (response.status !== CANCELLED && !this.silenced && answers(response.output)) {
      return { askedAgain: 0, heldBack: true };
    }
    this.messages.forEach((id) => this.send({ type: "conversation.item.delete", item_id: id }));
    this.send({ type: "response.create", response: asked });
    return { askedAgain: this.drops, heldBack: false };
  }

  private clearAudio(): void {
    this.send({ type: "output_audio_buffer.clear" });
  }
}
