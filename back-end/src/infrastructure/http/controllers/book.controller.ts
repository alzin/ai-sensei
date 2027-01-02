import type { Request, Response } from "express";

import type { DescribeBookUseCase } from "@/application/use-cases/live/describe-book.use-case";
import type { FindBookPlaceUseCase } from "@/application/use-cases/live/find-book-place.use-case";

export class BookController {
  constructor(
    private readonly describeBook: DescribeBookUseCase,
    private readonly findBookPlace: FindBookPlaceUseCase
  ) { }

  describe = async (req: Request, res: Response): Promise<void> => {
    const overview = await this.describeBook.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ overview });
  };

  place = async (req: Request, res: Response): Promise<void> => {
    const place = await this.findBookPlace.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ place });
  };
}
