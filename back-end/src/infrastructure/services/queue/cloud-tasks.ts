import { GoogleAuth } from "google-auth-library";
import type { EnvConfig } from "@/config/env.config";

const TASKS_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

export interface CloudTaskOptions {
  readonly delaySeconds?: number;
  readonly name?: string;
}

export class CloudTasks {
  private readonly auth = new GoogleAuth({ scopes: TASKS_SCOPE });

  constructor(private readonly config: EnvConfig) { }

  async post(path: string, body: unknown, options: CloudTaskOptions = {}): Promise<"queued" | "duplicate"> {
    const parent =
      `projects/${this.config.GCP_PROJECT_ID}` +
      `/locations/${this.config.GCP_TASKS_LOCATION}` +
      `/queues/${this.config.GCP_TASKS_QUEUE}`;

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.config.EXTRACTION_WORKER_TOKEN) {
      headers["X-Extraction-Token"] = this.config.EXTRACTION_WORKER_TOKEN;
    }
    const task: Record<string, unknown> = {
      httpRequest: {
        url: `${this.config.EXTRACTION_WORKER_URL}${path}`,
        httpMethod: "POST",
        headers,
        body: Buffer.from(JSON.stringify(body), "utf8").toString("base64")
      }
    };
    if (options.delaySeconds) {
      task.scheduleTime = new Date(Date.now() + options.delaySeconds * 1000).toISOString();
    }
    if (options.name) {
      task.name = `${parent}/tasks/${sanitizeTaskId(options.name)}`;
    }

    try {
      const client = await this.auth.getClient();
      await client.request({
        url: `https://cloudtasks.googleapis.com/v2/${parent}/tasks`,
        method: "POST",
        data: { task }
      });
      return "queued";
    } catch (error) {
      if (isAlreadyExists(error)) return "duplicate";
      throw error;
    }
  }
}

function sanitizeTaskId(key: string): string {
  return key.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 500);
}

function isAlreadyExists(error: unknown): boolean {
  const status = (error as { response?: { status?: number }; code?: number })?.response?.status
    ?? (error as { code?: number })?.code;
  return status === 409;
}
