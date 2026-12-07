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
import Navbar from "./components/Navbar";
const LayoutWithNavbar = ({ children }) => {
  return (
    <div className="flex">
      <Navbar />
      <div className="flex-1 p-6">{children}</div>
    </div>
  );
};
import { createBrowserRouter, RouterProvider } from "react-router-dom";

const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <LayoutWithNavbar>
        <div>
          <h1>Welcome to the App</h1>

          <p className="text-[#475569] text-sm">
            This is a simple reservation management app.
          </p>

          <button className="mt-6 bg-[#0F766E] text-white text-sm px-5 py-3 rounded-lg">
            New Reservation
          </button>
        </div>
      </LayoutWithNavbar>
    ),
  },
]);
export default function App() {
  return (
    <main
      className="App font-primary bg-[#eee] min-h-screen 
    text-[#040303]"
    >
      <RouterProvider router={router} />
    </main>
  );
}
