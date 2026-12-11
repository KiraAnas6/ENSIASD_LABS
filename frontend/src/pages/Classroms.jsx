import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FaSearch } from "react-icons/fa";
import api from "../api";
import { isAllowed } from "../helpers/rbac";
import PopUp from "../components/PopUp";

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function toLocalDatetimeInput(date) {
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const Labs = () => {
  const [hidden, setHidden] = useState(true);
  const [labs, setLabs] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("available_first"); // "available_first" | "unavailable_first" | "name"

  const [mode, setMode] = useState("next_2_hours"); // "next_2_hours" | "advance"
  const [advanceStart, setAdvanceStart] = useState(() =>
    toLocalDatetimeInput(new Date(Date.now() + 7 * MS_PER_DAY))
  );
  const [durationHours, setDurationHours] = useState(2);

  const [pendingBooking, setPendingBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Advance booking window: 7 days to 30 days (1 month) from now
  const bounds = useMemo(() => {
    const now = Date.now();
    const minAdvance = new Date(now + 7 * MS_PER_DAY);
    const maxAdvance = new Date(now + 30 * MS_PER_DAY);
    return {
      minInput: toLocalDatetimeInput(minAdvance),
      maxInput: toLocalDatetimeInput(maxAdvance),
      minMs: minAdvance.getTime(),
      maxMs: maxAdvance.getTime(),
    };
  }, []);

  const activeWindow = useMemo(() => {
    if (mode === "next_2_hours") {
      const start = new Date();
      const end = new Date(start.getTime() + 2 * MS_PER_HOUR);
      return {
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        startLabel: formatDateTime(start),
        endLabel: formatDateTime(end),
      };
    }

    const startDate = new Date(advanceStart);
    const hours = Math.max(1, Math.min(8, Number(durationHours) || 2));
    const endDate = new Date(startDate.getTime() + hours * MS_PER_HOUR);

    return {
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
      startLabel: formatDateTime(startDate),
      endLabel: formatDateTime(endDate),
    };
  }, [mode, advanceStart, durationHours]);

  const fetchLabs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        start_time: activeWindow.startIso,
        end_time: activeWindow.endIso,
      };
      if (search.trim()) {
        params.search = search.trim();
      }

      const res = await api.get("/labs/availability", { params });
      setLabs(res.data?.labs || []);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to load labs."
      );
    } finally {
      setLoading(false);
    }
  }, [activeWindow.startIso, activeWindow.endIso, search]);

  useEffect(() => {
    fetchLabs();
  }, [fetchLabs]);

  const sortedLabs = useMemo(() => {
    const list = [...labs];
    list.sort((a, b) => {
      const aAvail = Boolean(a.is_available);
      const bAvail = Boolean(b.is_available);

      if (sortBy === "available_first" && aAvail !== bAvail) {
        return aAvail ? -1 : 1;
      }
      if (sortBy === "unavailable_first" && aAvail !== bAvail) {
        return aAvail ? 1 : -1;
      }
      return (a.name || "").localeCompare(b.name || "");
    });
    return list;
  }, [labs, sortBy]);

  const openReservationConfirm = (lab) => {
    setError("");
    setFeedback("");

    if (mode === "advance") {
      const startMs = new Date(advanceStart).getTime();
      if (Number.isNaN(startMs)) {
        setError("Please select a valid start date and time.");
        return;
      }
      if (startMs < bounds.minMs || startMs > bounds.maxMs) {
        setError(
          "Advance reservations must be scheduled between 1 week (7 days) and 1 month (30 days) ahead."
        );
        return;
      }
    }

    setPendingBooking({
      lab,
      startsAt: activeWindow.startIso,
      endsAt: activeWindow.endIso,
      startLabel: activeWindow.startLabel,
      endLabel: activeWindow.endLabel,
    });
  };

  const confirmReservation = async () => {
    if (!pendingBooking) return;
    const { lab, startsAt, endsAt, startLabel, endLabel } = pendingBooking;

    setSubmittingId(lab.id);
    setError("");
    setFeedback("");

    try {
      await api.post("/reservations", {
        lab_id: lab.id,
        starts_at: startsAt,
        ends_at: endsAt,
      });

      setFeedback(
        `Confirmed: ${lab.name} is reserved from ${startLabel} to ${endLabel}.`
      );
      setPendingBooking(null);
      await fetchLabs();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Could not complete reservation."
      );
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div>
      {/* Top Search & Sort Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-button-txt w-full p-4 border-b border-b-heading/1 shadow-md">
        <div className="bg-heading/5 rounded-md flex gap-3 relative">
          <FaSearch className="block absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            className="py-2 pl-8 pr-3 bg-transparent"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Enter Lab Name..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="sort-labs" className="opacity-75">
            Sort:
          </label>
          <select
            id="sort-labs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="border rounded-md px-2.5 py-1.5"
          >
            <option value="available_first">Available First</option>
            <option value="unavailable_first">Unavailable First</option>
            <option value="name">Lab Name</option>
          </select>
        </div>
      </div>

      {/* Admin Add Lab Section */}
      <section className="m-4 bg-button-txt rounded-md py-4 px-4 flex items-center justify-between">
        <h2>Labs</h2>
        {isAllowed("admin") && (
          <>
            <button
              type="button"
              onClick={() => setHidden(false)}
              className="cursor-pointer bg-button/20 py-2 px-4 rounded-md"
            >
              Add Lab
            </button>
            <PopUp
              ishidden={hidden}
              onClose={() => setHidden(true)}
              onSuccess={() => {
                fetchLabs();
              }}
            />
          </>
        )}
      </section>

      {/* Time Window & Availability Section */}
      <section className="m-4 bg-button-txt rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Labs Status</h2>
            <p className="text-sm opacity-75">
              Window: <strong>{activeWindow.startLabel}</strong> to{" "}
              <strong>{activeWindow.endLabel}</strong>
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode("next_2_hours")}
              className={`cursor-pointer py-1.5 px-3 rounded-md text-sm border ${
                mode === "next_2_hours" ? "bg-button/20 font-medium" : ""
              }`}
            >
              Next 2 Hours
            </button>
            <button
              type="button"
              onClick={() => setMode("advance")}
              className={`cursor-pointer py-1.5 px-3 rounded-md text-sm border ${
                mode === "advance" ? "bg-button/20 font-medium" : ""
              }`}
            >
              Reserve Ahead (1 Week – 1 Month)
            </button>
          </div>
        </div>

        {mode === "advance" && (
          <div className="flex flex-wrap items-end gap-4 pt-2 border-t text-sm">
            <div>
              <label htmlFor="advance-start" className="block mb-1 font-medium">
                Start Date & Time (7 to 30 days ahead)
              </label>
              <input
                id="advance-start"
                type="datetime-local"
                value={advanceStart}
                min={bounds.minInput}
                max={bounds.maxInput}
                onChange={(e) => setAdvanceStart(e.target.value)}
                className="border rounded-md px-3 py-1.5"
              />
            </div>

            <div>
              <label htmlFor="duration-hours" className="block mb-1 font-medium">
                Duration (hours)
              </label>
              <select
                id="duration-hours"
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value))}
                className="border rounded-md px-3 py-1.5"
              >
                <option value={1}>1 hour</option>
                <option value={2}>2 hours</option>
                <option value={3}>3 hours</option>
                <option value={4}>4 hours</option>
              </select>
            </div>
          </div>
        )}

        {feedback && (
          <p className="text-sm text-green-700 bg-green-500/10 p-2.5 rounded-md">
            {feedback}
          </p>
        )}
        {error && (
          <p className="text-sm text-red-700 bg-red-500/10 p-2.5 rounded-md">
            {error}
          </p>
        )}

        {pendingBooking && (
          <div className="border rounded-md p-4 bg-heading/5 space-y-2">
            <h3 className="font-semibold">Confirm Lab Reservation</h3>
            <p className="text-sm">
              Lab <strong>{pendingBooking.lab.name}</strong> will be reserved from{" "}
              <strong>{pendingBooking.startLabel}</strong> to{" "}
              <strong>{pendingBooking.endLabel}</strong>.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={submittingId === pendingBooking.lab.id}
                onClick={confirmReservation}
                className="cursor-pointer bg-button/20 py-1.5 px-4 rounded-md text-sm font-medium"
              >
                {submittingId === pendingBooking.lab.id
                  ? "Reserving..."
                  : "Confirm Reservation"}
              </button>
              <button
                type="button"
                onClick={() => setPendingBooking(null)}
                className="cursor-pointer border py-1.5 px-3 rounded-md text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-sm opacity-75">Loading labs...</p>
        ) : sortedLabs.length === 0 ? (
          <p className="text-sm opacity-75">No labs found.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedLabs.map((lab) => {
              const isAvailable = Boolean(lab.is_available);

              return (
                <div
                  key={lab.id}
                  className="border rounded-md p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-base">{lab.name}</h3>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          isAvailable
                            ? "bg-emerald-500/20 text-emerald-800"
                            : "bg-red-500/20 text-red-800"
                        }`}
                      >
                        {isAvailable ? "Available" : "Unavailable"}
                      </span>
                    </div>

                    {!isAvailable && lab.reserved_by && (
                      <p className="text-xs opacity-80">
                        Reserved by: <strong>{lab.reserved_by}</strong>
                        {lab.reserved_until && (
                          <> until {formatDateTime(lab.reserved_until)}</>
                        )}
                      </p>
                    )}
                  </div>

                  <div>
                    {isAvailable ? (
                      <button
                        type="button"
                        onClick={() => openReservationConfirm(lab)}
                        className="cursor-pointer w-full bg-button/20 py-2 px-3 rounded-md text-sm font-medium"
                      >
                        Reserve ({activeWindow.startLabel} – {activeWindow.endLabel})
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full border py-2 px-3 rounded-md text-sm opacity-45 cursor-not-allowed"
                      >
                        Unavailable in Selected Window
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Labs;