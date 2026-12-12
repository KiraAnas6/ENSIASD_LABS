// IF THE PAGE NOT BEEN FOUND 
import { Link, useNavigate } from "react-router-dom";
import { LuArrowLeft, LuHouse, LuSearch } from "react-icons/lu";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-5 py-12">
      <section
        aria-labelledby="not-found-title"
        className="w-full max-w-lg rounded-3xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12"
      >
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-button/10 text-button">
          <LuSearch aria-hidden="true" className="h-10 w-10" />
        </div>

        <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-button">
          404 · Page not found
        </p>

        <h1
          id="not-found-title"
          className="mt-3 text-3xl font-bold tracking-tight text-heading"
        >
          We couldn’t find this page
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-text">
          The address may be incorrect, or the page may no longer exist.
          Check the URL or return to the home page.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            replace
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-button px-5 py-3 text-sm font-semibold text-button-txt transition-colors hover:bg-button-hover"
          >
            <LuHouse aria-hidden="true" className="h-4 w-4" />
            Go to Home
          </Link>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-medium text-heading transition-colors hover:bg-background"
          >
            <LuArrowLeft aria-hidden="true" className="h-4 w-4" />
            Go back
          </button>
        </div>
      </section>
    </div>
  );
};

export default NotFound;