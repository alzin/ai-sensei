import type {
  EnqueueOptions,
  ExtractionJob,
  ExtractionQueue
} from "@/domain/services/extraction-queue";
import type { Logger } from "@/domain/services/logger";
import type { CloudTasks } from "@/infrastructure/services/queue/cloud-tasks";

export class CloudTasksExtractionQueue implements ExtractionQueue {
  constructor(
    private readonly tasks: CloudTasks,
    private readonly logger: Logger
  ) { }

  async enqueue(job: ExtractionJob, options?: EnqueueOptions): Promise<void> {
    const outcome = await this.tasks.post("/internal/extraction/run", job, {
      delaySeconds: options?.delaySeconds,
      name: options?.dedupeKey
    });
    if (outcome === "duplicate") {
      this.logger
        .scope("extraction-queue")
        .info(`document ${job.documentId} · job already queued · skipping duplicate`);
    }
  }
}
