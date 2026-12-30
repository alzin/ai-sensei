import type { TutorReplyRequest } from "@/domain/services/tutor-service";
import type { EnvConfig } from "@/config/env.config";
import { buildTutorInstructions } from "@/config/prompt.config";
import { NORMAL_GENERATION } from "@/config/constant.config";
import { buildLessonMaterial } from "@/domain/logic/lesson-material";

export interface TurnSettings {
  model: string;
  historyWindow: number;
  reasoningEffort: string;
  maxOutputTokens: number;
}

export class TutorRequestFactory {
  constructor(private readonly config: EnvConfig) { }

  settingsFor(_request: TutorReplyRequest): TurnSettings {
    return { model: this.config.OPENAI_TUTOR_MODEL, ...NORMAL_GENERATION };
  }

  initialInput(request: TutorReplyRequest, settings: TurnSettings): Record<string, unknown>[] {
    const lessonMaterial = buildLessonMaterial(request.pages, request.selectedPages);
    return [
      ...(lessonMaterial ? [{ role: "developer", content: lessonMaterial }] : []),
      ...request.history.slice(-settings.historyWindow).map((message) => ({
        role: message.role,
        content: message.content
      })),
      { role: "user", content: request.message }
    ];
  }

  body(
    settings: TurnSettings,
    input: Record<string, unknown>[],
    request: TutorReplyRequest
  ): Record<string, unknown> {
    return {
      model: settings.model,
      instructions: buildTutorInstructions({
        allowAsking: request.allowAsking,
        teacher: request.teacher
      }),
      reasoning: { effort: settings.reasoningEffort },
      max_output_tokens: settings.maxOutputTokens,
      input,
      stream: true
    };
  }
}
