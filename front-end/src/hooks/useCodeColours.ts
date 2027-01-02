import { useEffect, useMemo, useState } from "react";
import { codeColourer, withoutColours, type CodeColourer, type CodePiece } from "@/lib/board/codeColours";

export function useCodeColours(code: string, language: string): CodePiece[][] {
  const [colourer, setColourer] = useState<{ colour: CodeColourer }>({ colour: withoutColours });

  useEffect(() => {
    let wanted = true;
    void codeColourer().then((colour) => {
      if (wanted) setColourer({ colour });
    });
    return () => {
      wanted = false;
    };
  }, []);

  return useMemo(() => colourer.colour(code, language), [colourer, code, language]);
}
