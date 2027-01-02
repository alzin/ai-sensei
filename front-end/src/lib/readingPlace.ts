export interface PageBox {
  offsetTop: number;
  offsetHeight: number;
}

export interface ReadingPlace {
  index: number;
  share: number;
}

export function placeAt(pages: (PageBox | null)[], scrollTop: number): ReadingPlace | null {
  let place: ReadingPlace | null = null;
  for (const [index, page] of pages.entries()) {
    if (!page || page.offsetHeight <= 0) continue;
    if (page.offsetTop > scrollTop) break;
    place = { index, share: Math.min(1, (scrollTop - page.offsetTop) / page.offsetHeight) };
  }
  return place;
}

export function scrollTopFor(place: ReadingPlace, pages: (PageBox | null)[]): number | null {
  const page = pages[place.index];
  return page ? page.offsetTop + place.share * page.offsetHeight : null;
}
