import { useState } from "react";
import { FaChevronLeft, FaRightFromBracket } from "react-icons/fa6";
import { useNavigate, useLocation } from "react-router-dom";
import { clearToken, getTokenPayload } from "../tokenService";
import {
  ICON_SITE,
  navigationConfig,
  ROLE_LABELS,
} from "../constants/index.jsx";

const NavBar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const role = getTokenPayload()?.role || "admin";
  const links = navigationConfig[role] || [];

  const handleLogout = () => {
    clearToken();
    navigate("/login");
  };

  return (
    <nav
      className={`
        print:hidden
        min-h-screen sticky top-0
        bg-white border-r border-heading/10
        flex flex-col
        transition-all duration-300 ease-in-out
        ${collapsed ? "w-[7%]" : "w-[25%]"}
      `}
    >
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={`
          absolute top-[26px] z-20
          w-[42px] aspect-square
          bg-white border border-heading/15 rounded-full
          flex items-center justify-center
          text-[9px] text-text cursor-pointer
          hover:bg-button hover:text-button-txt hover:border-button
          transition-all duration-200
          ${collapsed ? "-right-[11px] rotate-180" : "right-[12px]"}
        `}
      >
        <FaChevronLeft />
      </button>

      <div
        className={`
          flex items-center gap-[11px] py-[22px] overflow-hidden point-events-none
          ${collapsed ? "justify-center px-0" : "justify-start px-[18px]"}
        `}
      >
        <div className="navbar-logo-mark p-2 rounded-sm bg-text flex items-center justify-center flex-shrink-0">
          <img src={ICON_SITE} width={46} alt="logo" />
        </div>
        <span
          className={`
            font-semibold text-heading whitespace-nowrap tracking-[-0.2px]
            transition-all duration-300
            ${collapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"}
          `}
        >
          ENSIASD Classroom <br /> Reservation
        </span>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-[10px] pt-[2px] pb-[10px]">
        <ul className="flex flex-col gap-[2px]">
          {links.map((link, i) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.destination;

            return (
              <li key={i} className="group relative">
                <button
                  onClick={() => navigate(link.destination)}
                  className={`
                    navbar-nav-btn
                    w-full flex items-center gap-[11px]
                    px-[10px] py-[9px] rounded-[10px]
                    text-lg font-medium cursor-pointer
                    transition-all duration-200
                    ${collapsed ? "justify-center" : "justify-start"}
                    ${
                      isActive
                        ? "navbar-active bg-button text-button-txt"
                        : "text-text hover:bg-background hover:text-heading hover:translate-x-px"
                    }
                  `}
                >
                  <Icon
                    className={`
                      text-[15px] flex-shrink-0 transition-colors duration-150
                      ${isActive ? "text-button-txt" : "text-text/70 group-hover:text-heading"}
                    `}
                  />

                  <span
                    className={`
                      whitespace-nowrap transition-all duration-300 uppercase
                      ${collapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"}
                    `}
                  >
                    {link.label}
                  </span>

                  {isActive && !collapsed && (
                    <span className="ml-auto w-[5px] h-[5px] rounded-full bg-button-txt/50 flex-shrink-0" />
                  )}
                </button>

                {collapsed && (
                  <span className="navbar-tooltip absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 bg-heading text-button-txt text-[12px] px-[10px] py-[5px] rounded-[7px] whitespace-nowrap shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150">
                    {link.label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="px-[10px] py-[12px] border-t border-heading/10">
        <button
          onClick={handleLogout}
          className={`
            w-full flex items-center gap-[11px]
            px-[10px] py-[9px] rounded-[10px]
            text-[13.5px] font-medium text-out-of-service cursor-pointer
            hover:bg-out-of-service/10
            transition-colors duration-200
            ${collapsed ? "justify-center" : "justify-start"}
          `}
        >
          <FaRightFromBracket className="text-[15px] flex-shrink-0" />
          <span
            className={`
              whitespace-nowrap transition-all duration-300
              ${collapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"}
            `}
          >
            Logout
          </span>
        </button>
      </div>
    </nav>
  );
};

export default NavBar;
