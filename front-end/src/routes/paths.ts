export const paths = {
  login: "/login",
  library: "/documents",
  plans: "/plans",
  document: (documentId: string) => `/documents/${documentId}`
} as const;

export const LIBRARY_ROUTE = "documents";

export const PLANS_ROUTE = "plans";

export const DOCUMENT_ROUTE = "documents/:documentId";
