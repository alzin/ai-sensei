export const NO_PIECE = -1;

export function spokenPiece(onNewestBlock: boolean, teacherSpeaking: boolean, piecesShown: number): number {
  return onNewestBlock && teacherSpeaking ? piecesShown - 1 : NO_PIECE;
}
