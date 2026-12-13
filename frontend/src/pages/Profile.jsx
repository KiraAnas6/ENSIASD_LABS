import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  LuUser,
  LuShield,
  LuLock,
  LuSave,
  LuEye,
  LuEyeOff,
  LuKeyRound,
} from "react-icons/lu";

import api from "../api";
import { getTokenPayload } from "../helpers/tokenService";
import { isAllowed } from "../helpers/rbac";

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

  const currentUser = readCurrentUser();
  const currentUserId = Number(currentUser?.id ?? currentUser?.sub);
  const targetId = Number(paramId ?? propId ?? currentUserId);

  if (!currentUser || !Number.isInteger(targetId) || targetId < 1) {
    return (
      <p role="alert" className="p-6">
        Unable to load this profile. Please log in again.
      </p>
    );
  }

  if (targetId === currentUserId) {
    return <Account key="self" user={currentUser} isSelf />;
  }

  if (currentUser.role !== "admin") {
    return (
      <p role="alert" className="p-6">
        You do not have permission to manage this account.
      </p>
    );
  }

  return <TeacherProfile key={targetId} id={targetId} />;
};

// The API currently exposes teacher details only through the paginated list.
function TeacherProfile({ id }) {
  const [teacher, setTeacher] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadTeacher() {
      try {
        for (let page = 1; ; page++) {
          const { data } = await api.get("/teachers", {
            params: { page },
            signal,
            skipErrorToast: true,
          });
          if (signal.aborted) return;
          const match = data.teachers.find((item) => item.id === id);
          if (match) return setTeacher(match);
          if (page >= (data.pagination?.pages ?? 1)) break;
        }
        setError("Teacher not found.");
      } catch (err) {
        if (!signal.aborted) {
          setError(err.response?.data?.error || "Unable to load this teacher.");
        }
      }
    }

    loadTeacher();
    return () => controller.abort();
  }, [id]);

  if (error) return <p role="alert" className="p-6">{error}</p>;
  if (!teacher) return <p role="status" className="p-6">Loading teacher...</p>;
  return <Account user={teacher} />;
}

function Account({ user, isSelf = false }) {
  const targetId = Number(user.id ?? user.sub);
  const roleLabel = user.role === "admin" ? "Administrator" : "Teacher";
  const canResetTeacherPassword = !isSelf && isAllowed(["admin"]);

  const [active, setActive] = useState(user.active);
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [showResetForm, setShowResetForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [accountDeleted, setAccountDeleted] = useState(false);
  const submittingRef = useRef(false);

  const handleSave = async (event) => {
    event.preventDefault();

    if (!isSelf || submittingRef.current) return;

    setError("");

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
    if (isSelf || accountDeleted || submittingRef.current) {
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
    setResetSuccess("");

    try {
      const { data } = await api.patch(`/users/${targetId}`, updates, {
        skipErrorToast: true,
      });

      if (updates.deleted) {
        setAccountDeleted(true);
        setShowResetForm(false);
      } else {
        setActive(data.user?.active ?? updates.active);
      }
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

  const handleResetPassword = async (event) => {
    event.preventDefault();

    if (!canResetTeacherPassword || accountDeleted || submittingRef.current) {
      return;
    }

    setError("");
    setResetSuccess("");

    if (!newPassword.trim() || !confirmPassword.trim()) {
      setError("New password and confirmation are required.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Password and confirmation do not match.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const { data } = await api.patch(
        `/teachers/${targetId}/password`,
        { password: newPassword },
        { skipErrorToast: true },
      );

      setNewPassword("");
      setConfirmPassword("");
      setShowResetPassword(false);
      setShowResetForm(false);
      setResetSuccess(data?.success || "Teacher password reset successfully.");
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to reset password. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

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
            {name || "Your account"}
          </h2>

          <p className="mt-1 break-words text-sm text-text">{email}</p>
          {!isSelf && (
            <p className="mt-1 text-sm text-text">
              Teacher #{targetId} ·{" "}
              {accountDeleted ? "Deleted" : active ? "Active" : "Inactive"}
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

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-out-of-service/20 bg-out-of-service/10 px-4 py-3 text-sm text-out-of-service"
        >
          {error}
        </p>
      )}

      {resetSuccess && (
        <p
          role="status"
          className="rounded-xl border border-available/20 bg-available/10 px-4 py-3 text-sm text-available"
        >
          {resetSuccess}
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
                <h2 className="font-semibold text-heading">Password</h2>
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
      {!isSelf && (
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-semibold text-heading">Account access</h2>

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
                disabled={
                  loading ||
                  accountDeleted ||
                  action.updates.active === active
                }
                onClick={() => handleAdminAction(action.updates)}
                className={`cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${action.style}`}
              >
                {action.label}
              </button>
            ))}

            {canResetTeacherPassword && (
              <button
                type="button"
                disabled={loading || accountDeleted}
                onClick={() => {
                  setError("");
                  setResetSuccess("");
                  setShowResetForm((prev) => !prev);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-button/10 px-4 py-3 text-sm font-semibold text-button transition-colors hover:bg-button/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LuKeyRound aria-hidden="true" className="h-4 w-4" />
                Reset password
              </button>
            )}
          </div>

          {canResetTeacherPassword && showResetForm && !accountDeleted && (
            <form
              onSubmit={handleResetPassword}
              className="mt-6 space-y-4 border-t border-border pt-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reset-password"
                    className="mb-2 block text-sm font-medium"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="reset-password"
                      name="newPassword"
                      type={showResetPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      disabled={loading || accountDeleted}
                      placeholder="Enter new password"
                      className={`${inputStyle} pr-12`}
                    />
                    <button
                      type="button"
                      disabled={loading || accountDeleted}
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      aria-label={
                        showResetPassword ? "Hide password" : "Show password"
                      }
                      aria-controls="reset-password"
                      className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-text hover:bg-background disabled:opacity-50"
                    >
                      {showResetPassword ? (
                        <LuEyeOff aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <LuEye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm-reset-password"
                    className="mb-2 block text-sm font-medium"
                  >
                    Confirm password
                  </label>
                  <input
                    id="confirm-reset-password"
                    name="confirmPassword"
                    type={showResetPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    disabled={loading || accountDeleted}
                    placeholder="Confirm new password"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setShowResetForm(false);
                    setNewPassword("");
                    setConfirmPassword("");
                    setError("");
                  }}
                  className="cursor-pointer rounded-xl border border-border px-4 py-3 text-sm font-semibold text-text transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={loading || accountDeleted}
                  className={primaryButton}
                >
                  {loading ? "Resetting..." : "Confirm reset"}
                </button>
              </div>
            </form>
          )}

          {loading && (
            <p role="status" className="mt-4 text-sm text-text">
              Updating account...
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export default Profile;