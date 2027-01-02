import { useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { BookshelfView } from "@/components/library/BookshelfView";
import { BookSearch } from "@/components/library/toolbar/BookSearch";

export function LibraryPage() {
  const [query, setQuery] = useState("");
  return (
    <>
      <AppHeader>
        <BookSearch query={query} onQuery={setQuery} />
      </AppHeader>
      <BookshelfView query={query} onQuery={setQuery} />
    </>
  );
}
