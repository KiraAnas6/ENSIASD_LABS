import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuSearch,
  LuPlus,
  LuDoorOpen,
  LuCalendarDays,
  LuClock,
  LuCheck,
  LuX,
} from "react-icons/lu";
import { FiMail } from "react-icons/fi";
import api from "../api";
import { isAllowed } from "../helpers/rbac";
import PopUp from "../components/PopUp";
import { PAGE_SIZE } from "../constants"
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "bg-button px-4 py-3 text-sm font-semibold text-button-txt " +
  "transition-colors hover:bg-button-hover cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "border border-border bg-surface px-4 py-3 text-sm font-medium " +
  "text-heading transition-colors hover:bg-background cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const inputStyle =
  "w-full rounded-xl border border-border bg-surface px-4 py-3 " +
  "text-sm text-heading";

function toLocalInput(date) {
  const offset = date.getTimezoneOffset() * 60 * 1000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatDateTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const Classroms = () => {
  const [popupHidden, setPopupHidden] = useState(true);
  const [labs, setLabs] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("available_first");

  const [mode, setMode] = useState("next_2_hours");
  const [advanceStart, setAdvanceStart] = useState(() =>
    toLocalInput(new Date(Date.now() + 7 * DAY)),
  );
  const [durationHours, setDurationHours] = useState(2);

  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState(null);
  const [pendingBooking, setPendingBooking] = useState(null);
  const [error, setError] = useState("");

  // Bounds are rounded to match the datetime input's minute precision.
  const bounds = useMemo(() => {
    const now = new Date();
    now.setSeconds(0, 0);

    return {
      min: toLocalInput(new Date(now.getTime() + 1 * DAY)),
      max: toLocalInput(new Date(now.getTime() + 30 * DAY)),
    };
  }, []);

  const activeWindow = useMemo(() => {
    const start = mode === "next_2_hours" ? new Date() : new Date(advanceStart);

    // A cleared date input should not crash the page.
    if (Number.isNaN(start.getTime())) return null;

    const hours = mode === "next_2_hours" ? 2 : durationHours;
    const end = new Date(start.getTime() + hours * HOUR);

    return {
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      startLabel: formatDateTime(start),
      endLabel: formatDateTime(end),
    };
  }, [mode, advanceStart, durationHours]);

  const fetchLabs = useCallback(async () => {
    if (!activeWindow) {
      setLabs([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = {
        start_time: activeWindow.startIso,
        end_time: activeWindow.endIso,
      };

      if (search.trim()) params.search = search.trim();

      const response = await api.get("/classrooms/availability", {
        params,
        skipErrorToast: true,
      });
      setLabs(response.data?.labs || []);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to load classrooms. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeWindow, search]);

  useEffect(() => {
    fetchLabs();
  }, [fetchLabs]);

  const sortedLabs = useMemo(() => {
    return [...labs].sort((a, b) => {
      const aAvailable = Boolean(a.is_available);
      const bAvailable = Boolean(b.is_available);

      if (aAvailable !== bAvailable) {
        if (sortBy === "available_first") return aAvailable ? -1 : 1;
        if (sortBy === "unavailable_first") return aAvailable ? 1 : -1;
      }

      return (a.name || "").localeCompare(b.name || "");
    });
  }, [labs, sortBy]);

  const availableCount = labs.filter((lab) => lab.is_available).length;

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setPendingBooking(null);
    setError("");
  };

  const openConfirmation = (lab) => {
    setError("");

    if (!activeWindow) {
      setError("Please select a valid start date and time.");
      return;
    }

    if (
      mode === "advance" &&
      (advanceStart < bounds.min || advanceStart > bounds.max)
    ) {
      setError("Choose a start time between 1 and 30 days ahead.");
      return;
    }

    setPendingBooking({
      lab,
      ...activeWindow,
    });
  };

  const confirmReservation = async () => {
    if (!pendingBooking || submittingId !== null) return;

    const booking = pendingBooking;

    setSubmittingId(booking.lab.id);
    setError("");

    try {
      await api.post(
        "/reservations",
        {
          lab_id: booking.lab.id,
          starts_at: booking.startIso,
          ends_at: booking.endIso,
        },
        { skipErrorToast: true },
      );

      setPendingBooking(null);
      await fetchLabs();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to complete this reservation. Please try again.",
      );
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      {/* Page heading */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-button">
            Workspace
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-heading md:text-3xl">
            Classrooms & Labs
          </h1>
          <p className="mt-2 text-sm text-text">
            Find an available space and plan your next session.
          </p>
        </div>

        {isAllowed(["admin"]) && (
          <button
            type="button"
            onClick={() => setPopupHidden(false)}
            className={primaryButton}
          >
            <LuPlus aria-hidden="true" className="h-4 w-4" />
            Add Lab
          </button>
        )}
      </header>

      {/* Booking period */}
      <section
        aria-labelledby="booking-period-heading"
        className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-button/10 p-3 text-button">
              <LuCalendarDays aria-hidden="true" className="h-5 w-5" />
            </div>

            <div>
              <h2
                id="booking-period-heading"
                className="font-semibold text-heading"
              >
                When do you need a room?
              </h2>
              <p className="mt-1 text-sm text-text">
                Availability is checked for your selected period.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl bg-background p-1">
            {[
              ["next_2_hours", "Next 2 hours"],
              ["advance", "Reserve ahead"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                disabled={submittingId !== null}
                onClick={() => changeMode(value)}
                className={`cursor-pointer rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 ${
                  mode === value
                    ? "bg-surface text-button shadow-sm"
                    : "text-text hover:text-heading"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {mode === "advance" && (
          <div className="mt-5 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="advance-start"
                className="mb-2 block text-sm font-medium"
              >
                Start date and time
              </label>
              <input
                id="advance-start"
                type="datetime-local"
                value={advanceStart}
                min={bounds.min}
                max={bounds.max}
                disabled={submittingId !== null}
                onChange={(event) => {
                  setAdvanceStart(event.target.value);
                  setPendingBooking(null);
                }}
                className={inputStyle}
              />
              <p className="mt-2 text-xs text-text">
                Choose a date between 7 and 30 days ahead.
              </p>
            </div>

            <div>
              <label
                htmlFor="duration-hours"
                className="mb-2 block text-sm font-medium"
              >
                Session duration
              </label>
              <select
                id="duration-hours"
                value={durationHours}
                disabled={submittingId !== null}
                onChange={(event) => {
                  setDurationHours(Number(event.target.value));
                  setPendingBooking(null);
                }}
                className={inputStyle}
              >
                {[1, 2, 3, 4].map((hours) => (
                  <option key={hours} value={hours}>
                    {hours} {hours === 1 ? "hour" : "hours"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-start gap-2 rounded-xl bg-background px-4 py-3 text-sm text-text">
          <LuClock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {activeWindow ? (
            <p>
              <span className="font-medium text-heading">
                {activeWindow.startLabel}
              </span>
              {" — "}
              <span className="font-medium text-heading">
                {activeWindow.endLabel}
              </span>
            </p>
          ) : (
            <p>Select a valid date to check availability.</p>
          )}
        </div>
      </section>

      {/* Action feedback */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-out-of-service/20 bg-out-of-service/10 p-4 text-sm text-out-of-service"
        >
          {error}
        </div>
      )}

      {/* Reservation confirmation */}
      {pendingBooking && (
        <section
          aria-labelledby="confirmation-heading"
          className="rounded-2xl border border-button/30 bg-surface p-5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-button">
                Review your booking
              </p>
              <h2
                id="confirmation-heading"
                className="mt-2 text-lg font-semibold"
              >
                Reserve {pendingBooking.lab.name}
              </h2>
              <p className="mt-2 text-sm text-text">
                {pendingBooking.startLabel} — {pendingBooking.endLabel}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close reservation confirmation"
              disabled={submittingId !== null}
              onClick={() => setPendingBooking(null)}
              className="cursor-pointer rounded-lg p-2 text-text hover:bg-background disabled:opacity-50"
            >
              <LuX aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submittingId !== null}
              onClick={confirmReservation}
              className={primaryButton}
            >
              <LuCheck aria-hidden="true" className="h-4 w-4" />
              {submittingId !== null ? "Reserving..." : "Confirm reservation"}
            </button>

            <button
              type="button"
              disabled={submittingId !== null}
              onClick={() => setPendingBooking(null)}
              className={secondaryButton}
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Search and sorting */}
      <section aria-labelledby="classroom-list-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="classroom-list-heading" className="text-lg font-semibold">
              Browse classrooms
            </h2>
            <p className="mt-1 text-sm text-text" aria-live="polite">
              {loading
                ? "Checking availability..."
                : error
                  ? "Availability could not be updated."
                  : !activeWindow
                    ? "Select a booking period."
                    : `${availableCount} available · ${labs.length} matching rooms`}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <div className="relative">
              <LuSearch
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search classrooms..."
                aria-label="Search classrooms"
                className={`${inputStyle} pl-10 sm:w-60`}
              />
            </div>

            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort classrooms"
              className={`${inputStyle} sm:w-auto`}
            >
              <option value="available_first">Available first</option>
              <option value="unavailable_first">Unavailable first</option>
              <option value="name">Name: A–Z</option>
            </select>
          </div>
        </div>

        {/* Loading, empty state, or room cards */}
        {loading ? (
          <div
            role="status"
            className="rounded-2xl border border-border bg-surface p-12 text-center text-sm text-text"
          >
            Loading classrooms...
          </div>
        ) : !activeWindow ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-12 text-center text-sm text-text">
            Enter a valid date to view classrooms.
          </div>
        ) : sortedLabs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
            <LuDoorOpen
              aria-hidden="true"
              className="mx-auto h-9 w-9 text-text"
            />
            <h3 className="mt-4 font-semibold">
              {error ? "Classrooms unavailable" : "No classrooms found"}
            </h3>
            <p className="mt-2 text-sm text-text">
              {error
                ? "Try loading the classrooms again."
                : search
                  ? "Try searching for a different classroom name."
                  : "No classrooms are currently listed."}
            </p>

            {error && (
              <button
                type="button"
                onClick={fetchLabs}
                className={`${secondaryButton} mt-5`}
              >
                Try again
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sortedLabs.map((lab) => {
              const available = Boolean(lab.is_available);

              return (
                <article
                  key={lab.id}
                  className="flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="rounded-xl bg-background p-3 text-button">
                      <LuDoorOpen aria-hidden="true" className="h-6 w-6" />
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        available
                          ? "bg-available/10 text-available"
                          : "bg-reserved/10 text-reserved"
                      }`}
                    >
                      {available ? "Available" : "Unavailable"}
                    </span>
                  </div>

                  <h3 className="mt-5 break-words text-xl font-bold text-heading">
                    {lab.name}
                  </h3>

                  <div className="mb-5 mt-2 flex-1 text-sm leading-relaxed text-text">
                    {available ? (
                      <p>Available for your selected time slot.</p>
                    ) : (
                      <>
                        <p>This room is booked during the selected period.</p>
                        {lab.reserved_by && (
                          <p className="mt-2">
                            Reserved by{" "}
                            <span className="font-medium text-heading">
                              {lab.reserved_by}
                            </span>
                          </p>
                        )}
                        {lab.reserved_until && (
                          <p className="mt-1">
                            Until {formatDateTime(lab.reserved_until)}
                          </p>
                        )}
                        {lab.contact && (
                          <a
                            href={`mailto:${lab.contact}`}
                            className="mt-2 w-full inline-flex items-center gap-2 rounded-lg bg-button
     px-4 py-2 text-sm font-medium text-button-txt shadow-sm 
     transition hover:bg-button/70 
     focus:outline-none focus:ring-2 focus:ring-button/50 focus:ring-offset-2"
                          >
                            <div className="flex w-fit gap-2 mx-auto">
                              <FiMail className="h-4 w-4" />
                              <span>Contact Email</span>
                            </div>
                          </a>
                        )}
                      </>
                    )}
                  </div>
                  {isAllowed(["user"]) && (
                    <button
                      type="button"
                      disabled={!available || submittingId !== null}
                      onClick={() => openConfirmation(lab)}
                      className={
                        available
                          ? `${primaryButton} w-full`
                          : `${secondaryButton} w-full`
                      }
                    >
                      <LuCalendarDays aria-hidden="true" className="h-4 w-4" />
                      {available
                        ? "Reserve classroom"
                        : "Currently unavailable"}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Existing classroom creation form */}
      {isAllowed(["admin"]) && !popupHidden && (
        <div className="fixed inset-0 z-50">
          <PopUp
            ishidden={popupHidden}
            onClose={() => setPopupHidden(true)}
            onSuccess={() => {
              fetchLabs();
            }}
          />
        </div>
      )}
    </div>
  );
};

export default Classroms;
