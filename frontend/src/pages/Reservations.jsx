import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuCalendarDays,
  LuClock,
  LuDoorOpen,
  LuArrowRight,
  LuRefreshCw,
} from "react-icons/lu";
import { PAGE_SIZE } from "../constants";
import api from "../api";
import { getTokenPayload } from "../helpers/tokenService";

const transferEnabled = import.meta.env.VITE_ENABLE_TRANSFER === "true";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "bg-button px-4 py-3 text-sm font-semibold text-button-txt " +
  "transition-colors hover:bg-button-hover cursor-pointer";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "border border-border bg-surface px-4 py-3 text-sm font-medium " +
  "text-heading transition-colors hover:bg-background cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-50";

function parseDate(value) {
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);

  return date
    ? date.toLocaleDateString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Date unavailable";
}

function formatTime(value) {
  const date = parseDate(value);

  return date
    ? date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
}

function formatTimeRange(startValue, endValue) {
  const start = parseDate(startValue);
  const end = parseDate(endValue);

  if (!start || !end) return "Time unavailable";

  // Include the ending date if the booking crosses midnight.
  const sameDay = start.toDateString() === end.toDateString();

  return sameDay
    ? `${formatTime(startValue)} – ${formatTime(endValue)}`
    : `${formatTime(startValue)} – ${formatDate(endValue)}, ${formatTime(endValue)}`;
}

function formatDuration(startValue, endValue) {
  const start = parseDate(startValue);
  const end = parseDate(endValue);

  if (!start || !end || end <= start) return null;

  const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (!hours) return `${remainingMinutes} min`;
  if (!remainingMinutes) return `${hours} hr`;

  return `${hours} hr ${remainingMinutes} min`;
}

function getStatusStyle(status) {
  if (status === "confirmed") {
    return "bg-available/10 text-available";
  }

  if (status === "cancelled") {
    return "bg-out-of-service/10 text-out-of-service";
  }

  return "bg-background text-text";
}

const Reservations = () => {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [pending, setPending] = useState(false);
  const [transferId, setTransferId] = useState(null);
  const user = getTokenPayload();
  const userId = Number(user?.id ?? user?.sub);

  const fetchReservations = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/reservations/me", { signal, skipErrorToast: true });

      if (signal?.aborted) return;

      const list = Array.isArray(response.data)
        ? response.data
        : response.data?.reservations || [];

      setTransferId(null);
      setReservations(list);
    } catch (err) {
      if (signal?.aborted) return;

      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to load your reservations. Please try again.",
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchReservations(controller.signal);

    return () => controller.abort();
  }, [fetchReservations]);

  async function updateBooking(reservation, recipientId) {
    if (pending) return;
    const roomId = reservation.lab_id;
    const action = recipientId ? `Transfer to teacher #${recipientId}` : "Cancel reservation";
    if (!window.confirm(`${action} for ${reservation.lab_name || "room #" + roomId} (booking #${reservation.id})?`)) return;

    setPending(true);
    try {
      if (recipientId) {
        await api.post("/reservations/transfer", { roomId, userId: recipientId });
      } else {
        await api.post("/reservations/cancel", { lab_id: roomId });
      }
      await fetchReservations();
    } catch {
      // The existing API interceptor displays the server error.
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      {/* Page heading */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-button">
            Workspace
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-heading md:text-3xl">
            My Reservations
          </h1>

          <p className="mt-2 text-sm text-text">
            View your current and upcoming classroom bookings.
          </p>
        </div>

        <Link to="/classrooms" className={primaryButton}>
          <LuDoorOpen aria-hidden="true" className="h-4 w-4" />
          Browse Classrooms
        </Link>
      </header>

      {/* List heading and refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-button/10 p-3 text-button">
            <LuCalendarDays aria-hidden="true" className="h-5 w-5" />
          </div>

          <div>
            <h2 className="font-semibold text-heading">
              Your bookings
            </h2>

            <p className="mt-1 text-xs text-text" aria-live="polite">
              {loading
                ? "Checking your reservations..."
                : error
                  ? "Unable to update your bookings"
                  : `${reservations.length} ${
                      reservations.length === 1 ? "reservation" : "reservations"
                    }`}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || pending}
          onClick={() => fetchReservations()}
          className={secondaryButton}
        >
          <LuRefreshCw aria-hidden="true" className="h-4 w-4" />
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Loading state */}
      {loading ? (
        <div
          role="status"
          className="rounded-2xl border border-border bg-surface px-6 py-16 text-center text-sm text-text"
        >
          Loading your reservations...
        </div>
      ) : error ? (
        /* Error state */
        <div className="rounded-2xl border border-border bg-surface px-6 py-14 text-center">
          <p role="alert" className="text-sm text-out-of-service">
            {error}
          </p>

          <button
            type="button"
            onClick={() => fetchReservations()}
            className={`${secondaryButton} mt-5`}
          >
            <LuRefreshCw aria-hidden="true" className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : reservations.length === 0 ? (
        /* Empty state */
        <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-button/10 text-button">
            <LuCalendarDays aria-hidden="true" className="h-8 w-8" />
          </div>

          <h2 className="mt-5 text-lg font-semibold text-heading">
            No upcoming reservations
          </h2>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-text">
            Find an available classroom and reserve a time for your next
            session.
          </p>

          <Link to="/classrooms" className={`${primaryButton} mt-6`}>
            Browse Classrooms
            <LuArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        /* Reservation cards */
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reservations.map((reservation) => {
            const labName =
              reservation.lab_name ||
              reservation.lab?.name ||
              `Lab #${reservation.lab_id}`;

            const status = reservation.status || "unknown";

            // /reservations/me is already restricted to the signed-in owner.
            const canManage = user?.role === "user" && userId > 0 &&
              status === "confirmed" && reservation.lab_id > 0 &&
              (reservation.teacher_id == null || reservation.teacher_id === userId);
            const canTransfer = transferEnabled && canManage &&
              reservations.filter((item) => item.lab_id === reservation.lab_id).length === 1;

            const duration = formatDuration(
              reservation.starts_at,
              reservation.ends_at,
            );

            return (
              <li key={reservation.id}>
                <article className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm transition-shadow hover:shadow-md">
                  <div className="flex items-center justify-between gap-3">
                    <div className="rounded-xl bg-background p-3 text-button">
                      <LuDoorOpen
                        aria-hidden="true"
                        className="h-6 w-6"
                      />
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(status)}`}
                    >
                      {status}
                    </span>
                  </div>

                  <h3 className="mt-5 break-words text-xl font-bold text-heading">
                    {labName}
                  </h3>

                  <div className="mt-5 flex-1 space-y-4">
                    <div className="flex items-start gap-3">
                      <LuCalendarDays
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-text"
                      />

                      <div>
                        <p className="text-xs text-text">Date</p>
                        <p className="mt-1 text-sm font-medium text-heading">
                          {formatDate(reservation.starts_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <LuClock
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-text"
                      />

                      <div>
                        <p className="text-xs text-text">Time</p>
                        <p className="mt-1 text-sm font-medium text-heading">
                          {formatTimeRange(
                            reservation.starts_at,
                            reservation.ends_at,
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-text">
                    <span>Booking #{reservation.id}</span>

                    {duration && (
                      <span className="rounded-lg bg-background px-2.5 py-1 font-medium">
                        {duration}
                      </span>
                    )}
                  </footer>
                  {canManage && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={secondaryButton}
                        disabled={pending}
                        onClick={() => updateBooking(reservation)}
                      >
                        Cancel reservation
                      </button>
                      {canTransfer && (
                        <button
                          type="button"
                          className={secondaryButton}
                          disabled={pending}
                          onClick={() => setTransferId(transferId === reservation.id ? null : reservation.id)}
                        >
                          {transferId === reservation.id ? "Close" : "Transfer"}
                        </button>
                      )}
                    </div>
                  )}
                  {canTransfer && transferId === reservation.id && (
                    <form
                      className="mt-3 flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const input = event.currentTarget.elements.recipient;
                        const id = input.valueAsNumber;
                        if (!Number.isSafeInteger(id) || id < 1 || id === userId) {
                          input.setCustomValidity("Enter another teacher’s positive integer ID.");
                          input.reportValidity();
                          return;
                        }
                        updateBooking(reservation, id);
                      }}
                    >
                      <label className="text-sm text-heading">
                        Recipient teacher ID
                        <input
                          name="recipient" type="number" min="1" required
                          disabled={pending}
                          onChange={(event) => event.target.setCustomValidity("")}
                          className="mt-1 block w-full rounded-xl border border-border bg-background p-3"
                        />
                      </label>
                      <button disabled={pending} className={primaryButton}>Confirm transfer</button>
                    </form>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-text">
        Times are displayed using your device’s local time zone.
      </p>
    </div>
  );
};

export default Reservations;