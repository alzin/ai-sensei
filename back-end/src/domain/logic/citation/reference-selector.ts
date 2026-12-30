import type { Reference } from "@/domain/entities/chat";
import type { DocumentPage } from "@/domain/entities/document";
import type { CitationCandidate, QuoteMatching } from "@/domain/logic/citation/citation-types";
import type { CitationResolver } from "@/domain/logic/citation/citation-resolver";
import type { DocumentReferenceFactory } from "@/domain/logic/citation/document-reference-factory";

export interface ReferenceSelection {
  pages: ReadonlyArray<DocumentPage>;
  citedCandidates: ReadonlyArray<CitationCandidate>;
  matching?: QuoteMatching;
}

export class ReferenceSelector {
  constructor(
    private readonly citations: CitationResolver,
    private readonly referenceFactory: DocumentReferenceFactory
  ) { }

  select(input: ReferenceSelection): Reference | null {
    const { pages, citedCandidates, matching } = input;

    const resolved = this.citations.resolve(citedCandidates, pages, matching);
    if (resolved.length === 0) {
      return null;
    }

    const primaryPage = resolved[0]!.pageNumber;
    const base =
      this.referenceFactory.forPage(primaryPage, pages) ??
      { pageNumber: primaryPage, citations: [] };
    return { ...base, citations: resolved };
  }
}
