import { useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { BookshelfView } from "@/components/library/BookshelfView";
import { BookSearch } from "@/components/library/toolbar/BookSearch";
import { useLiveAvailability } from "@/hooks/teacher/useLiveAvailability";

export function LibraryPage() {
  const [query, setQuery] = useState("");
  useLiveAvailability();
  return (
    <>
      <AppHeader>
        <BookSearch query={query} onQuery={setQuery} />
      </AppHeader>
      <BookshelfView query={query} onQuery={setQuery} />
    </>
  );
}
