import { Link } from "react-router-dom";
import { LuShield, LuArrowLeft, LuLogOut } from "react-icons/lu";

import { clearToken } from "../helpers/tokenService";

const Forbidden = () => {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-5 py-12">
      <section
        aria-labelledby="forbidden-title"
        className="w-full max-w-lg rounded-3xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12"
      >
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-button/10 text-button">
          <LuShield aria-hidden="true" className="h-10 w-10" />
        </div>

        <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-button">
          403 · Access denied
        </p>

        <h1
          id="forbidden-title"
          className="mt-3 text-3xl font-bold tracking-tight text-heading"
        >
          This page is restricted
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-text">
          Your account does not have permission to access this page.
          If you believe you should have access, contact your administrator.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/classrooms"
            replace
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-button px-5 py-3 text-sm font-semibold text-button-txt transition-colors hover:bg-button-hover"
          >
            <LuArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to Classrooms
          </Link>

          <Link
            to="/login"
            replace
            onClick={() => clearToken()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-medium text-heading transition-colors hover:bg-background"
          >
            <LuLogOut aria-hidden="true" className="h-4 w-4" />
            Switch account
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Forbidden;