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
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Classroms from "./pages/Classroms";
import Teachers from "./pages/Teachers";
import History from "./pages/History";
// PAGES :
import Home from "./pages/index";
import Login from "./pages/Login";
const LayoutWithNavbar = ({ children }) => {
  return (
    <div className="flex">
      <Navbar />
      <div className="flex-1">{children}</div>
    </div>
  );
};
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Profile from "./pages/Profile";
import { getTokenPayload } from "./helpers/tokenService";
import MyReservations from "./pages/Reservations";

const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <LayoutWithNavbar>
        <Home />
      </LayoutWithNavbar>
    ),
  },
  {
    path: "/classrooms",
    element: (
      <ProtectedRoute allowedRoles={["user" , "admin"]}>
        <LayoutWithNavbar>
          <Classroms />
        </LayoutWithNavbar>
      </ProtectedRoute>
    ),
  },
  {
    path: "/teachers",
    element: (
      <ProtectedRoute allowedRoles={["admin"]}>
        <LayoutWithNavbar>
          <Teachers />
        </LayoutWithNavbar>
      </ProtectedRoute>
    ),
  },
  {
    path: "/profile",
    element: (
      <ProtectedRoute allowedRoles={["admin" , "user"]}>
        <LayoutWithNavbar>
          <Profile id={getTokenPayload()?.id} />
        </LayoutWithNavbar>
      </ProtectedRoute>
    ),
  },
  {
    path: "/reservations",
    element: (
      <ProtectedRoute allowedRoles={["admin" , "user"]}>
        <LayoutWithNavbar>
          <MyReservations />
        </LayoutWithNavbar>
      </ProtectedRoute>
    ),
  },
  {
    path: "/history",
    element: (
      <ProtectedRoute allowedRoles={["admin" , "user"]}>
        <LayoutWithNavbar>
          <History />
        </LayoutWithNavbar>
      </ProtectedRoute>
    ),
  },
  {
    path: "/login",
    element: <Login />,
  },
]);
export default function App() {
  return (
    <main
      className="App font-primary bg-button/5 min-h-screen 
    text-heading"
    >
      <RouterProvider router={router} />
    </main>
  );
}
