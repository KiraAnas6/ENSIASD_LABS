import { useEffect, useRef, useState } from "react";
import { LuUsers, LuPlus, LuX, LuEye, LuEyeOff } from "react-icons/lu";
import api from "../api";

const inputStyle =
  "w-full rounded-xl border border-border bg-background px-4 py-3 " +
  "text-sm text-heading placeholder:text-text/70";

const AddTeacher = ({ ishidden, onClose, onSuccess }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dialogRef = useRef(null);
  const nameRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (ishidden) return;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    nameRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [ishidden]);

  if (ishidden) return null;

  const closeDialog = () => {
    if (!submittingRef.current) onClose?.();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
      return;
    }

    // Keep keyboard navigation inside the popup.
    if (event.key === "Tab") {
      const elements = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [tabindex="0"]',
      );

      if (!elements?.length) return;

      const first = elements[0];
      const last = elements[elements.length - 1];
      const current = document.activeElement;

      if (event.shiftKey && current === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submittingRef.current) return;

    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password.trim()) {
      setError("Please complete all fields.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    let response;

    try {
      response = await api.post("/teachers", {
        name: trimmedName,
        email: trimmedEmail,
        password,
      },{
        skipErrorToast: true,
      });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to create the teacher account. Please try again.",
      );
      return;
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }

    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);

    onSuccess?.(response.data);
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-heading/40 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
      onKeyDown={handleKeyDown}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-teacher-title"
        aria-describedby="add-teacher-description"
        aria-busy={loading}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-button/10 p-3 text-button">
              <LuUsers aria-hidden="true" className="h-6 w-6" />
            </div>

            <div>
              <h2
                id="add-teacher-title"
                className="text-xl font-bold text-heading"
              >
                Add a teacher
              </h2>

              <p
                id="add-teacher-description"
                className="mt-1 text-sm text-text"
              >
                Create an account for classroom reservations.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close dialog"
            aria-disabled={loading}
            className="cursor-pointer rounded-lg p-2 text-text transition-colors hover:bg-background hover:text-heading aria-disabled:cursor-wait aria-disabled:opacity-50"
          >
            <LuX aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* Name */}
          <div>
            <label
              htmlFor="teacher-name"
              className="mb-2 block text-sm font-medium text-heading"
            >
              Full name
            </label>

            <input
              ref={nameRef}
              id="teacher-name"
              name="name"
              type="text"
              autoComplete="off"
              value={name}
              readOnly={loading}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              placeholder="Enter the teacher's full name"
              required
              maxLength={120}
              className={inputStyle}
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="teacher-email"
              className="mb-2 block text-sm font-medium text-heading"
            >
              Email address
            </label>

            <input
              id="teacher-email"
              name="email"
              type="email"
              autoComplete="off"
              value={email}
              readOnly={loading}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              placeholder="teacher@example.com"
              required
              maxLength={180}
              aria-describedby="teacher-email-hint"
              className={inputStyle}
            />

            <p id="teacher-email-hint" className="mt-2 text-xs text-text">
              The teacher will use this email to log in.
            </p>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="teacher-password"
              className="mb-2 block text-sm font-medium text-heading"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="teacher-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                readOnly={loading}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                placeholder="Create a password"
                required
                className={`${inputStyle} pr-12`}
              />

              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-controls="teacher-password"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-text transition-colors hover:bg-surface hover:text-heading"
              >
                {showPassword ? (
                  <LuEyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <LuEye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Account information */}
          <div className="rounded-xl border border-border bg-background px-4 py-3">
            <p className="text-sm font-medium text-heading">
              Teacher account
            </p>
            <p className="mt-1 text-xs leading-relaxed text-text">
              This account can access classrooms and make reservations.
              Administrator permissions are not included.
            </p>
          </div>

          {/* Error feedback */}
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-out-of-service/20 bg-out-of-service/10 px-4 py-3 text-sm text-out-of-service"
            >
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeDialog}
              aria-disabled={loading}
              className="cursor-pointer rounded-xl border border-border px-5 py-3 text-sm font-medium text-heading transition-colors hover:bg-background aria-disabled:cursor-wait aria-disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              aria-disabled={loading}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-button px-5 py-3 text-sm font-semibold text-button-txt transition-colors hover:bg-button-hover aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <LuPlus aria-hidden="true" className="h-4 w-4" />
              {loading ? "Creating..." : "Create teacher"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default AddTeacher;