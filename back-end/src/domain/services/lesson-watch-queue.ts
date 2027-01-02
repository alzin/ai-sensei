export interface LessonWatch {
  readonly userId: string;
  readonly lessonId: string;
}

export interface LessonWatchQueue {
  enqueue(watch: LessonWatch, delaySeconds: number): Promise<void>;
}
