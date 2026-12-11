import { useState } from "react";
import { FaChevronLeft, FaRightFromBracket } from "react-icons/fa6";
import { useNavigate, useLocation } from "react-router-dom";
import { clearToken, getTokenPayload } from "../helpers/tokenService.js";
import {
  APP_NAME,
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
        bg-white text-heading border-r border-heading/10
        flex flex-col
        transition-all duration-300 ease-in-out
        relative
        ${collapsed ? "w-[7%]" : "w-[22%]"}
      `}
    >
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={`
          absolute top-1/2 -translate-y-1/2 z-20
          w-[42px] aspect-square
          bg-button border border-heading/15 rounded-full
          flex items-center justify-center
          text-[14px] text-button-txt cursor-pointer
          hover:bg-button hover:text-button-txt hover:border-button
          transition-all duration-200 shadow-md -right-[21px]
          ${collapsed ? "rotate-180" : ""}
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
        {/*         <div className="navbar-logo-mark p-2 
        rounded-sm bg-button flex items-center justify-center flex-shrink-0">
          <img src={ICON_SITE} width={46} alt="logo" />
        </div> */}
        <h3
          className={`
            font-light whitespace-nowrap tracking-[-0.2px]
            transition-all duration-300 mx-auto bg-button text-button-txt
            w-full text-center py-2 rounded-lg 
            ${collapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"}
          `}
        >
          {APP_NAME}
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-[10px] pt-[2px] pb-[10px]">
        <ul className="flex flex-col gap-[2px] mt-12">
          {links.map((link, i) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.destination;

            return (
              <li key={i} className="group relative">
                <button
                  onClick={() => navigate(link.destination)}
                  className={`
                    navbar-nav-btn
                    w-[70%] flex items-center gap-[11px] mb-4
                    p-2 rounded-[10px]
                    text-md font-medium cursor-pointer
                    transition-all duration-200 text-[13px]
                    ${collapsed ? "justify-center" : "justify-start"}
                    ${
                      isActive
                        ? "navbar-active bg-button/90 text-button-txt"
                        : "hover:bg-background hover:text-heading hover:translate-x-px"
                    }
                  `}
                >
                  <Icon
                    className={`
                      flex-shrink-0 transition-colors duration-150
                      ${isActive ? "text-button-txt" : " group-hover:text-heading"}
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
