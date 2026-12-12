// TODO : INDEX PAGE
// DESCRIBE THE APP
// REDIRECT TO LOGIN PAGE IF NOT LOGGED IN
// SHOW CONTACT INFORMATION OF DEVS

import { Link } from "react-router-dom";
import {
  LuArrowRight,
  LuCalendarDays,
  LuClock,
  LuDoorOpen,
  LuUsers,
} from "react-icons/lu";

import { APP_NAME, ICON_SITE } from "../constants";
import { getTokenPayload } from "../helpers/tokenService";

const FEATURES = [
  {
    title: "Check availability",
    description:
      "See which classrooms and labs are available during your selected time slot.",
    icon: LuDoorOpen,
  },
  {
    title: "Plan your sessions",
    description:
      "Choose a classroom and reserve a time for your next teaching session.",
    icon: LuCalendarDays,
  },
  {
    title: "Track your bookings",
    description:
      "Find your current and upcoming reservations together in your account.",
    icon: LuClock,
  },
];

const STEPS = [
  {
    number: "01",
    title: "Sign in",
    description: "Use the account provided by your administrator.",
  },
  {
    number: "02",
    title: "Choose a classroom",
    description: "Select a time slot and check room availability.",
  },
  {
    number: "03",
    title: "Confirm your reservation",
    description: "Review the details and confirm your booking.",
  },
];

function hasActiveSession() {
  try {
    const payload = getTokenPayload();

    return Boolean(
      payload &&
        ["admin", "user"].includes(payload.role) &&
        typeof payload.exp === "number" &&
        payload.exp * 1000 > Date.now(),
    );
  } catch {
    return false;
  }
}

const Home = () => {
  const loggedIn = hasActiveSession();
  const destination = loggedIn ? "/classrooms" : "/login";
  const buttonLabel = loggedIn ? "Go to Classrooms" : "Sign in";

  const primaryButton =
    "inline-flex items-center justify-center gap-2 rounded-xl " +
    "bg-button px-5 py-3 text-sm font-semibold text-button-txt " +
    "transition-colors hover:bg-button-hover";

  return (
    <div className="min-h-dvh bg-background">
      {/* Public navigation */}
      <header className="border-b border-border bg-surface">
        <nav
          aria-label="Public navigation"
          className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8"
        >
          <Link
            to="/"
            className="flex min-w-0 items-center gap-3 rounded-lg"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-button/10 p-2">
              <img
                src={ICON_SITE}
                alt=""
                className="h-full w-full object-contain"
              />
            </div>

            <span className="text-sm font-bold tracking-wide text-heading sm:text-base">
              {APP_NAME}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-6">
            <a
              href="#features"
              className="hidden text-sm font-medium text-text transition-colors hover:text-button md:block"
            >
              Features
            </a>

            <a
              href="#how-it-works"
              className="hidden text-sm font-medium text-text transition-colors hover:text-button md:block"
            >
              How it works
            </a>

            <Link to={destination} className={primaryButton}>
              {buttonLabel}
              <LuArrowRight
                aria-hidden="true"
                className="hidden h-4 w-4 sm:block"
              />
            </Link>
          </div>
        </nav>
      </header>

      {/* Introduction */}
      <section
        aria-labelledby="home-title"
        className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:py-24"
      >
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-button/15 bg-button/5 px-4 py-2 text-xs font-semibold text-button">
            <LuDoorOpen aria-hidden="true" className="h-4 w-4" />
            ENSIASD classroom reservations
          </span>

          <h1
            id="home-title"
            className="mt-6 text-4xl font-bold leading-tight tracking-tight text-heading sm:text-5xl lg:text-6xl"
          >
            A space for
            <br />
            <span className="text-button">your next session.</span>
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-text sm:text-lg">
            Find an available classroom, plan your teaching sessions and
            keep your reservations organized in one place.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to={destination} className={primaryButton}>
              {loggedIn ? "Browse classrooms" : "Get started"}
              <LuArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>

            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-3 text-sm font-medium text-heading transition-colors hover:bg-button/5"
            >
              How it works
            </a>
          </div>

          <p className="mt-5 text-xs text-text">
            Teacher accounts are provided by an administrator.
          </p>
        </div>

        {/* Existing project image */}
        <div className="relative">
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-lg">
            <img
              src="/login.jpg"
              alt="Campus setting"
              className="h-72 w-full object-cover sm:h-96"
            />

            <div className="flex items-start gap-4 p-5 sm:p-6">
              <div className="rounded-xl bg-button/10 p-3 text-button">
                <LuCalendarDays
                  aria-hidden="true"
                  className="h-6 w-6"
                />
              </div>

              <div>
                <p className="font-semibold text-heading">
                  Your next session starts here
                </p>

                <p className="mt-1 text-sm leading-relaxed text-text">
                  Check a time slot before confirming your classroom.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        aria-labelledby="features-title"
        className="scroll-mt-6 border-y border-border bg-surface"
      >
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-button">
              Designed for your workflow
            </p>

            <h2
              id="features-title"
              className="mt-3 text-2xl font-bold tracking-tight text-heading sm:text-3xl"
            >
              From finding a room to confirming your booking.
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-text">
              Access the information you need to organize your classroom
              sessions.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;

              return (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-border bg-background p-6"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-button/10 text-button">
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </div>

                  <h3 className="mt-5 text-lg font-semibold text-heading">
                    {feature.title}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-text">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-border p-5">
            <LuUsers
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-button"
            />

            <p className="text-sm leading-relaxed text-text">
              <span className="font-semibold text-heading">
                For administrators:
              </span>{" "}
              manage classrooms, create teacher accounts and control account
              access from the administration pages.
            </p>
          </div>
        </div>
      </section>

      {/* Steps */}
      <section
        id="how-it-works"
        aria-labelledby="steps-title"
        className="mx-auto max-w-7xl scroll-mt-6 px-5 py-16 sm:px-8"
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-button">
            For teachers
          </p>

          <h2
            id="steps-title"
            className="mt-3 text-2xl font-bold tracking-tight text-heading sm:text-3xl"
          >
            Book a classroom in three steps.
          </h2>
        </div>

        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="rounded-2xl border border-border bg-surface p-6"
            >
              <span className="text-3xl font-bold text-button/40">
                {step.number}
              </span>

              <h3 className="mt-4 font-semibold text-heading">
                {step.title}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-text">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Final entry point */}
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-heading px-6 py-10 sm:px-10">
          <div>
            <h2 className="text-2xl font-bold text-white">
              Ready to plan your next session?
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Open the platform and check classroom availability.
            </p>
          </div>

          <Link
            to={destination}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-heading transition-colors hover:bg-slate-100"
          >
            {buttonLabel}
            <LuArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-text sm:px-8">
          <p className="font-semibold text-heading">{APP_NAME}</p>
          <p>Classroom and laboratory reservation platform</p>
        </div>
      </footer>
    </div>
  );
};

export default Home;