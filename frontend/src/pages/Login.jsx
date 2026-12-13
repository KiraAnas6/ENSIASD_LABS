import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LuArrowRight,
  LuCalendarDays,
  LuDoorOpen,
  LuEye,
  LuEyeOff,
} from "react-icons/lu";

import api from "../api";
import { setToken } from "../helpers/tokenService";
import { APP_NAME, ICON_SITE } from "../constants";

const Login = () => {
  const navigate = useNavigate();
  const submittingRef = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submittingRef.current) return;

    setError("");

    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email: trimmedEmail,
        password,
      },{
        skipErrorToast: true,
      });

      const token = response.data?.token;

      if (typeof token !== "string" || !token) {
        setError("Login could not be completed. Please try again.");
        return;
      }

      setToken(token);
      navigate("/classrooms", { replace: true });
    } catch (err) {
      if (!err.response) {
        setError(
          "Unable to reach the server. Check your connection and try again.",
        );
      } else {
        const serverMessage =
          err.response.data?.error ||
          err.response.data?.message ||
          err.response.data?.detail;

        setError(
          typeof serverMessage === "string"
            ? serverMessage
            : err.response.status === 401
              ? "Incorrect email or password, or your account is inactive."
              : "Unable to sign in. Please try again.",
        );
      }
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const inputStyle =
    "w-full rounded-xl border border-border bg-background px-4 py-3.5 " +
    "text-sm text-heading placeholder:text-text/70 " +
    "disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-2">
      {/* Left panel */}
      <aside className="relative hidden overflow-hidden bg-heading lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/login.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/45" />

        <Link
          to="/"
          className="relative flex w-fit items-center gap-3 rounded-xl text-white"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white p-2">
            <img
              src={ICON_SITE}
              alt=""
              className="h-full w-full object-contain"
            />
          </div>

          <span className="text-lg font-bold tracking-wide">
            {APP_NAME}
          </span>
        </Link>

        <div className="relative my-16 max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white">
            <LuCalendarDays aria-hidden="true" className="h-4 w-4" />
            Classroom reservation platform
          </span>

          <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
            Find your space.
            <br />
            Plan your next session.
          </h1>

          <p className="mt-5 max-w-md text-base leading-relaxed text-slate-300">
            Check classroom availability, reserve a lab and keep track of
            your upcoming sessions in one place.
          </p>

          <div className="mt-8 flex items-center gap-3 text-sm text-slate-200">
            <div className="rounded-xl bg-white/10 p-3">
              <LuDoorOpen aria-hidden="true" className="h-5 w-5" />
            </div>

            <p>Built for the ENSIASD teaching community.</p>
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          ENSIASD Labs · Classroom and laboratory management
        </p>
      </aside>

      {/* Login panel */}
      <main className="flex min-h-dvh flex-col px-5 py-8 sm:px-10 lg:px-12">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg lg:hidden"
          >
            <img
              src={ICON_SITE}
              alt=""
              className="h-9 w-9 object-contain"
            />

            <span className="text-sm font-bold text-heading">
              {APP_NAME}
            </span>
          </Link>

          <Link
            to="/"
            className="ml-auto rounded-lg text-sm font-medium text-text transition-colors hover:text-button"
          >
            Back to home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-button/10 text-button">
                <LuDoorOpen aria-hidden="true" className="h-7 w-7" />
              </div>

              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-button">
                Welcome back
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
                Sign in to your account
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-text">
                Enter your credentials to access classrooms and reservations.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              aria-busy={loading}
              className="space-y-5"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-2 block text-sm font-medium text-heading"
                >
                  Email address
                </label>

                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  disabled={loading}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  placeholder="you@example.com"
                  required
                  className={inputStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-2 block text-sm font-medium text-heading"
                >
                  Password
                </label>

                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    disabled={loading}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError("");
                    }}
                    placeholder="Enter your password"
                    required
                    className={`${inputStyle} pr-12`}
                  />

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-controls="login-password"
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-text transition-colors hover:bg-surface hover:text-heading disabled:opacity-50"
                  >
                    {showPassword ? (
                      <LuEyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <LuEye aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-out-of-service/20 bg-out-of-service/10 px-4 py-3 text-sm text-out-of-service"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-button px-5 py-3.5 text-sm font-semibold text-button-txt transition-colors hover:bg-button-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}

                {!loading && (
                  <LuArrowRight aria-hidden="true" className="h-4 w-4" />
                )}
              </button>

              <p className="text-center text-xs leading-relaxed text-text">
                Need an account? Contact your administrator.
              </p>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-text">
          {APP_NAME}
        </p>
      </main>
    </div>
  );
};

export default Login;