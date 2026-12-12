import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  FaChevronLeft,
  FaChevronRight,
  FaRightFromBracket,
} from "react-icons/fa6";

import { clearToken, getTokenPayload } from "../helpers/tokenService";
import {
  APP_NAME,
  ICON_SITE,
  navigationConfig,
} from "../constants/index.jsx";

const Navbar = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const user = getTokenPayload();
  const role = user?.role || "admin";
  const links = navigationConfig[role] || [];

  const roleLabel = !user
  ? "Guest"
  : role === "admin"
    ? "Administrator"
    : role === "user"
      ? "Teacher"
      : "Unknown role";

  const handleLogout = () => {
    clearToken();
    navigate("/login");
  };

  return (
    <aside
      className={`
        sticky top-0 flex h-dvh shrink-0 flex-col
        border-r border-border bg-surface
        transition-[width] duration-200 motion-reduce:transition-none
        print:hidden
        ${collapsed ? "w-20" : "w-20 md:w-64"}
      `}
    >
      {/* Application identity */}
      <div className="flex h-24 shrink-0 items-center justify-center border-b border-border px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-button/10">
            <img
              src={ICON_SITE}
              alt=""
              className="h-8 w-8 object-contain"
            />
          </div>

          {!collapsed && (
            <div className="hidden min-w-0 md:block">
              <p className="truncate text-sm font-bold tracking-wide text-heading">
                {APP_NAME}
              </p>
              <p className="mt-1 text-xs text-text">
                Lab reservation system
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className="min-h-0 flex-1 overflow-y-auto px-3 py-6"
      >
        {!collapsed && (
          <p className="mb-4 hidden px-3 text-[11px] font-semibold uppercase tracking-widest text-text md:block">
            Workspace
          </p>
        )}

        <ul className="space-y-2">
          {links.map((link) => {
            const Icon = link.icon;

            return (
              <li key={link.destination}>
                <NavLink
                  to={link.destination}
                  aria-label={link.label}
                  title={link.label}
                  className={({ isActive }) => `
                    flex min-h-12 items-center rounded-xl px-3
                    text-sm font-medium transition-colors
                    ${
                      collapsed
                        ? "justify-center"
                        : "justify-center gap-3 md:justify-start"
                    }
                    ${
                      isActive
                        ? "bg-button text-button-txt shadow-sm"
                        : "text-text hover:bg-button/10 hover:text-button"
                    }
                  `}
                >
                  <Icon
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0"
                  />

                  {!collapsed && (
                    <span className="hidden md:inline">
                      {link.label}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Account and sidebar controls */}
      <div className="shrink-0 space-y-3 border-t border-border p-3">
        {!collapsed && (
          <div className="hidden rounded-xl bg-background px-3 py-3 md:block">
            <p className="truncate text-sm font-semibold capitalize text-heading">
              {user?.name || "Welcome"}
            </p>
            <p className="mt-1 text-xs text-text">
              {roleLabel}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
          className={`
            flex min-h-11 w-full cursor-pointer items-center
            rounded-xl px-3 text-sm font-medium
            text-out-of-service transition-colors
            hover:bg-out-of-service/10
            ${
              collapsed
                ? "justify-center"
                : "justify-center gap-3 md:justify-start"
            }
          `}
        >
          <FaRightFromBracket
            aria-hidden="true"
            className="h-4 w-4 shrink-0"
          />

          {!collapsed && (
            <span className="hidden md:inline">Log out</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((previous) => !previous)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`
            hidden min-h-10 w-full cursor-pointer items-center
            rounded-xl border border-border px-3
            text-xs font-medium text-text transition-colors
            hover:bg-background hover:text-heading md:flex
            ${collapsed ? "justify-center" : "justify-between"}
          `}
        >
          {!collapsed && <span>Collapse sidebar</span>}

          {collapsed ? (
            <FaChevronRight aria-hidden="true" />
          ) : (
            <FaChevronLeft aria-hidden="true" />
          )}
        </button>
      </div>
    </aside>
  );
};

export default Navbar;