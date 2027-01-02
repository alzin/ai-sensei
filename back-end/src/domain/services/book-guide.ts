import type { BookContentsEntry } from "@/domain/entities/book-overview";
import type { Planned } from "@/domain/services/lesson-planner";

export interface BookOverviewRequest {
  readonly name: string;
  readonly pageCount: number;
  readonly contents: ReadonlyArray<BookContentsEntry>;
  readonly firstPages: string;
  readonly brain?: string;
}

export interface WrittenOverview {
  readonly title: string;
  readonly about: string;
  readonly audience: string;
  readonly chapterLines: ReadonlyArray<string>;
}

export interface BookPlaceRequest {
  readonly wanted: string;
  readonly lessonPages: ReadonlyArray<number>;
  readonly pageCount: number;
  readonly contents: ReadonlyArray<BookContentsEntry>;
  readonly brain?: string;
}

export interface PickedPlace {
  readonly entry: number;
  readonly page: number;
}

export interface BookGuide {
  overview(request: BookOverviewRequest): Promise<Planned<WrittenOverview>>;
  place(request: BookPlaceRequest): Promise<Planned<PickedPlace>>;
}
