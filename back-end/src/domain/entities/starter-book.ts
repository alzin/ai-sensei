export interface StarterCard {
  readonly slug: string;
  readonly cover: string | null;
  readonly author: string;
  readonly license: string;
  readonly licenseUrl: string;
  readonly sourceUrl: string;
}

export interface StarterBook extends StarterCard {
  readonly id: string;
  readonly title: string;
  readonly pageCount: number;
  readonly fileSize: number;
}
