export const NO_PIECE = -1;

export function spokenPiece(beingExplained: boolean, teacherSpeaking: boolean, piecesShown: number): number {
  return beingExplained && teacherSpeaking ? piecesShown - 1 : NO_PIECE;
}
