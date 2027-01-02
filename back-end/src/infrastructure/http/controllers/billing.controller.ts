import type { Request, Response } from "express";
import type { LessonShop } from "@/application/services/lesson-shop";

export class BillingController {
  constructor(private readonly shop: LessonShop) { }

  account = async (req: Request, res: Response): Promise<void> => {
    res.set("Cache-Control", "no-store").json(await this.shop.account(req.auth!.userId));
  };

  checkout = async (req: Request, res: Response): Promise<void> => {
    const { offer, currency, language } = req.body;
    res.json({ url: await this.shop.buy({ userId: req.auth!.userId, offer, currency, language }) });
  };

  confirm = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.shop.confirm(req.auth!.userId, req.body.checkoutId));
  };

  manage = async (req: Request, res: Response): Promise<void> => {
    res.json({ url: await this.shop.manage(req.auth!.userId, req.body.language) });
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.shop.refresh(req.auth!.userId));
  };

  receive = async (req: Request, res: Response): Promise<void> => {
    await this.shop.receive(req.body as Buffer, req.get("stripe-signature") ?? "");
    res.json({ received: true });
  };
}
