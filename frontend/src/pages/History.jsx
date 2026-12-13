import { useEffect, useState } from "react";
import {
  LuHistory,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
} from "react-icons/lu";

import api from "../api";

import { PAGE_SIZE } from "../constants";

const buttonStyle =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "border border-border bg-surface px-4 py-2.5 text-sm font-medium " +
  "text-heading transition-colors hover:bg-background cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-40";

function formatTimestamp(value) {
  if (!value) return "Date unavailable";

  // The backend creates UTC timestamps, but its DateTime column
  // can return them without a timezone suffix.
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
  const date = new Date(hasTimezone ? value : `${value}Z`);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatSessionWindow(startsAt, endsAt) {
  if (!startsAt && !endsAt) return "—";
  const startLabel = formatTimestamp(startsAt);
  const endLabel = formatTimestamp(endsAt);
  return `${startLabel} — ${endLabel}`;
}

function statusBadgeStyle(status) {
  if (status === "confirmed") {
    return "bg-available/10 text-available";
  }
  if (status === "cancelled") {
    return "bg-out-of-service/10 text-out-of-service";
  }
  return "bg-button/10 text-button";
}

const History = () => {
  const [history, setHistory] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: PAGE_SIZE,
    total: 0,
    pages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadHistory = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/labs/history", {
          params: {
            page,
            per_page: PAGE_SIZE,
          },
          signal: controller.signal,
          skipErrorToast: true,
        });

        if (controller.signal.aborted) return;

        const data = response.data;

        if (!Array.isArray(data?.history) || !data?.pagination) {
          throw new Error("Unexpected history response.");
        }

        const lastPage = Math.max(1, data.pagination.pages);

        // Recover if a refresh makes the current page invalid.
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setHistory(data.history);
        setPagination(data.pagination);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Unable to load reservation history. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadHistory();

    return () => controller.abort();
  }, [page, refreshKey]);

  const refresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const firstRecord = history.length
    ? (pagination.page - 1) * pagination.per_page + 1
    : 0;

  const lastRecord = history.length
    ? Math.min(firstRecord + history.length - 1, pagination.total)
    : 0;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      {/* Page heading */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-button">
            Administration
          </p>

          <h1 className="text-2xl font-bold tracking-tight text-heading md:text-3xl">
            Reservation History
          </h1>

          <p className="mt-2 text-sm text-text">
            Classroom reservation records, ordered from newest to oldest.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className={buttonStyle}
        >
          <LuRefreshCw aria-hidden="true" className="h-4 w-4" />
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <section
        aria-labelledby="history-list-title"
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
      >
        <div className="flex items-center gap-3 border-b border-border p-5">
          <div className="rounded-xl bg-button/10 p-3 text-button">
            <LuHistory aria-hidden="true" className="h-5 w-5" />
          </div>

          <div>
            <h2
              id="history-list-title"
              className="font-semibold text-heading"
            >
              Reservation log
            </h2>

            <p className="mt-1 text-xs text-text" aria-live="polite">
              {loading
                ? "Loading records..."
                : error
                  ? "History could not be loaded"
                  : `${pagination.total} ${
                      pagination.total === 1 ? "record" : "records"
                    }`}
            </p>
          </div>
        </div>

        {loading ? (
          <div
            role="status"
            className="px-6 py-16 text-center text-sm text-text"
          >
            Loading reservation history...
          </div>
        ) : error ? (
          <div className="px-6 py-14 text-center">
            <p role="alert" className="text-sm text-out-of-service">
              {error}
            </p>

            <button
              type="button"
              onClick={refresh}
              className={`${buttonStyle} mt-5`}
            >
              Try again
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <LuHistory
              aria-hidden="true"
              className="mx-auto h-10 w-10 text-text"
            />

            <h3 className="mt-4 font-semibold text-heading">
              No reservations yet
            </h3>

            <p className="mt-2 text-sm text-text">
              Classroom reservations will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Classroom reservation history
              </caption>

              <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-text">
                <tr>
                  <th scope="col" className="px-5 py-4">
                    Classroom
                  </th>
                  <th scope="col" className="px-5 py-4">
                    Teacher
                  </th>
                  <th scope="col" className="px-5 py-4">
                    Session window
                  </th>
                  <th scope="col" className="px-5 py-4">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-4">
                    Booked at
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {history.map((record) => (
                  <tr
                    key={record.id}
                    className="transition-colors hover:bg-background/60"
                  >
                    <th
                      scope="row"
                      className="whitespace-nowrap px-5 py-4 font-semibold text-heading"
                    >
                      {record.name || `Room #${record.lab_id}`}
                    </th>

                    <td className="px-5 py-4">
                      <div className="font-medium text-heading">
                        {record.teacher_name || `User #${record.teacher_id}`}
                      </div>
                      {record.teacher_email && (
                        <div className="text-xs text-text">
                          {record.teacher_email}
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-text">
                      {formatSessionWindow(record.starts_at, record.ends_at)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusBadgeStyle(
                          record.status,
                        )}`}
                      >
                        {record.status || "Unknown"}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-text">
                      {formatTimestamp(record.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-4">
            <p className="text-xs text-text">
              Showing {firstRecord}–{lastRecord} of {pagination.total}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((previous) => previous - 1)}
                aria-label="Previous page"
                className={buttonStyle}
              >
                <LuChevronLeft aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">Previous</span>
              </button>

              <span className="text-xs font-medium text-text">
                Page {pagination.page} of {Math.max(1, pagination.pages)}
              </span>

              <button
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => setPage((previous) => previous + 1)}
                aria-label="Next page"
                className={buttonStyle}
              >
                <span className="hidden sm:inline">Next</span>
                <LuChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="text-xs text-text">
        Dates are displayed in your device’s local time zone.
      </p>
    </div>
  );
};

export default History;