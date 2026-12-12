import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  LuUser,
  LuShield,
  LuLock,
  LuSave,
  LuEye,
  LuEyeOff,
} from "react-icons/lu";

import api from "../api";
import { getTokenPayload } from "../helpers/tokenService";

const inputStyle =
  "w-full rounded-xl border border-border bg-background px-4 py-3 " +
  "text-sm text-heading placeholder:text-text/70 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "bg-button px-5 py-3 text-sm font-semibold text-button-txt " +
  "transition-colors hover:bg-button-hover cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-50";

function readCurrentUser() {
  try {
    return getTokenPayload();
  } catch {
    return null;
  }
}

const Profile = ({ id: propId = null }) => {
  const { id: paramId } = useParams();

  const [currentUser] = useState(readCurrentUser);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [accountDeleted, setAccountDeleted] = useState(false);

  const submittingRef = useRef(false);

  const currentUserId = Number(currentUser?.id ?? currentUser?.sub);
  const targetId = Number(paramId ?? propId ?? currentUserId);

  const validTarget = Number.isInteger(targetId) && targetId > 0;
  const isSelf = validTarget && targetId === currentUserId;
  const isAdmin = currentUser?.role === "admin";

  const roleLabel = isAdmin ? "Administrator" : "Teacher";

  useEffect(() => {
    setName(isSelf ? currentUser?.name || "" : "");
    setEmail(isSelf ? currentUser?.email || "" : "");
    setPassword("");
    setShowPassword(false);
    setFeedback("");
    setError("");
    setAccountDeleted(false);
  }, [currentUser, isSelf, targetId]);

  const handleSave = async (event) => {
    event.preventDefault();

    if (!isSelf || submittingRef.current) return;

    setError("");
    setFeedback("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail) {
      setError("Name and email are required.");
      return;
    }

    const updates = {
      name: trimmedName,
      email: trimmedEmail,
    };

    // An empty password means "keep the existing password".
    if (password) updates.password = password;

    submittingRef.current = true;
    setLoading(true);

    try {
      const response = await api.patch(`/users/${targetId}`, updates);

      if (response.data?.user) {
        setName(response.data.user.name);
        setEmail(response.data.user.email);
      }

      setPassword("");
      setShowPassword(false);
      setFeedback(
        response.data?.success ||
          response.data?.message ||
          "Profile updated successfully.",
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to update your profile. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleAdminAction = async (updates) => {
    if (
      !isAdmin ||
      isSelf ||
      !validTarget ||
      accountDeleted ||
      submittingRef.current
    ) {
      return;
    }

    if (
      updates.deleted &&
      !window.confirm(
        "Delete this teacher account? The teacher will no longer be able to log in.",
      )
    ) {
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setError("");
    setFeedback("");

    try {
      const response = await api.patch(`/users/${targetId}`, updates);

      if (updates.deleted) setAccountDeleted(true);

      setFeedback(
        response.data?.success ||
          response.data?.message ||
          "Account updated successfully.",
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to update this account. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (!currentUser || !validTarget) {
    return (
      <div className="p-6">
        <p
          role="alert"
          className="rounded-xl border border-border bg-surface p-5 text-sm text-text"
        >
          Unable to load this profile. Please log in again.
        </p>
      </div>
    );
  }

  if (!isSelf && !isAdmin) {
    return (
      <div className="p-6">
        <p
          role="alert"
          className="rounded-xl bg-out-of-service/10 p-5 text-sm text-out-of-service"
        >
          You do not have permission to manage this account.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
      {/* Page heading */}
      <header>
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-button">
          Account
        </p>

        <h1 className="text-2xl font-bold tracking-tight text-heading md:text-3xl">
          {isSelf ? "My Profile" : "Manage Teacher"}
        </h1>

        <p className="mt-2 text-sm text-text">
          {isSelf
            ? "Manage your personal details and account settings."
            : "Manage access for the selected teacher account."}
        </p>
      </header>

      {/* Account overview */}
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-button/10 text-2xl font-bold uppercase text-button"
        >
          {isSelf ? (
            name.trim().charAt(0) || "U"
          ) : (
            <LuUser className="h-7 w-7" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-semibold capitalize text-heading">
            {isSelf ? name || "Your account" : `Teacher account #${targetId}`}
          </h2>

          {isSelf && (
            <p className="mt-1 break-words text-sm text-text">
              {email}
            </p>
          )}
        </div>

        {isSelf && (
          <span className="inline-flex items-center gap-2 rounded-full bg-button/10 px-3 py-1.5 text-xs font-semibold text-button">
            <LuShield aria-hidden="true" className="h-4 w-4" />
            {roleLabel}
          </span>
        )}
      </section>

      {/* Feedback */}
      {feedback && (
        <p
          role="status"
          className="rounded-xl border border-available/20 bg-available/10 px-4 py-3 text-sm text-heading"
        >
          {feedback}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-out-of-service/20 bg-out-of-service/10 px-4 py-3 text-sm text-out-of-service"
        >
          {error}
        </p>
      )}

      {/* Personal profile form */}
      {isSelf && (
        <form onSubmit={handleSave} className="space-y-6">
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-background p-3 text-button">
                <LuUser aria-hidden="true" className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-heading">
                  Personal information
                </h2>
                <p className="mt-1 text-xs text-text">
                  Update your name and login email.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Full name
                </label>

                <input
                  id="profile-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={loading}
                  required
                  maxLength={120}
                  className={inputStyle}
                />
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="mb-2 block text-sm font-medium"
                >
                  Email address
                </label>

                <input
                  id="profile-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={loading}
                  required
                  maxLength={180}
                  className={inputStyle}
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-background p-3 text-button">
                <LuLock aria-hidden="true" className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-semibold text-heading">
                  Password
                </h2>
                <p className="mt-1 text-xs text-text">
                  Leave this field empty to keep your current password.
                </p>
              </div>
            </div>

            <label
              htmlFor="profile-password"
              className="mb-2 block text-sm font-medium"
            >
              New password
            </label>

            <div className="relative">
              <input
                id="profile-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
                placeholder="Enter a new password"
                className={`${inputStyle} pr-12`}
              />

              <button
                type="button"
                disabled={loading}
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-controls="profile-password"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-text hover:bg-surface disabled:opacity-50"
              >
                {showPassword ? (
                  <LuEyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <LuEye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className={primaryButton}
            >
              <LuSave aria-hidden="true" className="h-4 w-4" />
              {loading ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      )}

      {/* Admin controls for another account */}
      {!isSelf && isAdmin && (
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-semibold text-heading">
            Account access
          </h2>

          <p className="mt-2 text-sm text-text">
            Activate, deactivate or delete this teacher account.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            {[
              {
                label: "Activate account",
                updates: { active: true },
                style: "bg-available/10 text-available hover:bg-available/20",
              },
              {
                label: "Deactivate account",
                updates: { active: false },
                style: "bg-reserved/10 text-reserved hover:bg-reserved/20",
              },
              {
                label: "Delete account",
                updates: { deleted: true },
                style:
                  "bg-out-of-service/10 text-out-of-service hover:bg-out-of-service/20",
              },
            ].map((action) => (
              <button
                key={action.label}
                type="button"
                disabled={loading || accountDeleted}
                onClick={() => handleAdminAction(action.updates)}
                className={`cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${action.style}`}
              >
                {action.label}
              </button>
            ))}
          </div>

          {loading && (
            <p role="status" className="mt-4 text-sm text-text">
              Updating account...
            </p>
          )}
        </section>
      )}
    </div>
  );
};

export default Profile;