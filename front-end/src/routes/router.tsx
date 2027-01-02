import { createBrowserRouter, Navigate } from "react-router-dom";
import { LoginPage } from "@/pages/LoginPage";
import { LibraryPage } from "@/pages/LibraryPage";
import { PlansPage } from "@/pages/PlansPage";
import { SellerPage } from "@/pages/SellerPage";
import { WorkspacePage } from "@/pages/WorkspacePage";
import { DOCUMENT_ROUTE, LIBRARY_ROUTE, PLANS_ROUTE, SELLER_ROUTE, paths } from "./paths";
import { ProtectedRoute } from "./ProtectedRoute";
import { PublicOnlyRoute } from "./PublicOnlyRoute";

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [{ path: paths.login, element: <LoginPage /> }]
  },
  {
    element: <ProtectedRoute />,
    children: [
      { path: LIBRARY_ROUTE, element: <LibraryPage /> },
      { path: PLANS_ROUTE, element: <PlansPage /> },
      { path: DOCUMENT_ROUTE, element: <WorkspacePage /> }
    ]
  },
  { path: SELLER_ROUTE, element: <SellerPage /> },
  { path: "*", element: <Navigate to={paths.library} replace /> }
]);
