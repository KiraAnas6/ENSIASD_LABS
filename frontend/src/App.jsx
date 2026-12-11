/* 
- font familly : primary
- text : #474747
- background : #eee
Background => #F1F5F4
Primary / Accent => #0F766E 
{
  bg : #0F766E
  text : #fff
}
Headings => #040303
Body Text => #475569
Borders => #868686

*/
// COMPONENTS :
import { useLayoutEffect } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import ToastContainer from "./components/ToastContainer";

import Home from "./pages/index";
import Login from "./pages/Login";
import Classroms from "./pages/Classroms";
import Teachers from "./pages/Teachers";
import Profile from "./pages/Profile";
import Reservations from "./pages/Reservations";
import History from "./pages/History";
import NotFound from "./pages/NotFound";

import useToast from "./hooks/useToast";
import { setupInterceptors } from "./api";

// Shared layout for authenticated pages.
// Individual pages already provide their own padding.
const LayoutWithNavbar = ({ children }) => {
  return (
    <div className="flex min-h-dvh">
      <Navbar />

      <div className="min-w-0 flex-1">
        {children}
      </div>
    </div>
  );
};

// Combines route protection with the dashboard layout.
const DashboardPage = ({ allowedRoles, children }) => {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <LayoutWithNavbar>
        {children}
      </LayoutWithNavbar>
    </ProtectedRoute>
  );
};

const router = createBrowserRouter([
  {
    path: "/",
    element: <Home />,
  },
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/classrooms",
    element: (
      <DashboardPage allowedRoles={["admin", "user"]}>
        <Classroms />
      </DashboardPage>
    ),
  },
  {
    path: "/teachers",
    element: (
      <DashboardPage allowedRoles={["admin"]}>
        <Teachers />
      </DashboardPage>
    ),
  },
  {
    path: "/profile",
    element: (
      <DashboardPage allowedRoles={["admin", "user"]}>
        <Profile />
      </DashboardPage>
    ),
  },
  {
    path: "/users/:id",
    element: (
      <DashboardPage allowedRoles={["admin"]}>
        <Profile />
      </DashboardPage>
    ),
  },
  {
    path: "/reservations",
    element: (
      <DashboardPage allowedRoles={["admin", "user"]}>
        <Reservations />
      </DashboardPage>
    ),
  },
{
  path: "/history",
  element: (
    <DashboardPage allowedRoles={["admin"]}>
      <History />
    </DashboardPage>
  ),
},
  {
    path: "*",
    element: <NotFound />,
  },
]);

const App = () => {
  const { toasts, addToast, removeToast } = useToast();

  // Register before page effects start fetching data.
  // The returned function removes the interceptor during cleanup.
  useLayoutEffect(() => {
    return setupInterceptors(addToast);
  }, [addToast]);

  return (
    <div className="App min-h-dvh bg-background font-primary text-heading">
      <RouterProvider router={router} />

      <ToastContainer
        toasts={toasts}
        onDismiss={removeToast}
      />
    </div>
  );
};

export default App;