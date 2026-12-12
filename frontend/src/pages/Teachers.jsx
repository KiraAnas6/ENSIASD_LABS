import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuUsers,
  LuPlus,
  LuSearch,
  LuX,
  LuChevronLeft,
  LuChevronRight,
} from "react-icons/lu";

import api from "../api";
import TeacherPopUp from "../components/AddTeacher";

const PAGE_SIZE = 10;

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl " +
  "border border-border bg-surface px-4 py-2.5 text-sm font-medium " +
  "text-heading transition-colors hover:bg-background cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-40";

const Teachers = () => {
  const [teachers, setTeachers] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [popupHidden, setPopupHidden] = useState(true);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Wait until typing pauses before searching.
  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timeout);
  }, [searchInput]);

  const fetchTeachers = useCallback(
    async (signal) => {
      setLoading(true);
      setLoadError("");

      try {
        const params = {
          page,
          per_page: PAGE_SIZE,
        };

        if (searchQuery) params.search = searchQuery;

        const response = await api.get("/teachers", {
          params,
          signal,
        });

        if (signal?.aborted) return;

        setTeachers(response.data?.teachers || []);
        setTotal(response.data?.pagination?.total ?? 0);
        setTotalPages(response.data?.pagination?.pages ?? 0);
      } catch (err) {
        if (signal?.aborted) return;

        setLoadError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Unable to load teachers. Please try again.",
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, searchQuery],
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchTeachers(controller.signal);

    return () => controller.abort();
  }, [fetchTeachers]);

  const handleTeacherCreated = () => {
    setActionError("");
    setFeedback("Teacher account created successfully.");

    if (page === 1) {
      fetchTeachers();
    } else {
      setPage(1);
    }
  };

  const clearSearch = () => {
    setSearchInput("");
    setSearchQuery("");
    setPage(1);
  };

  const handleToggleActive = async (teacher) => {
    if (actionLoadingId !== null) return;

    const nextActive = teacher.active === false;

    setActionLoadingId(teacher.id);
    setActionError("");
    setFeedback("");

    try {
      await api.patch(`/users/${teacher.id}`, {
        active: nextActive,
      });

      setTeachers((previous) =>
        previous.map((item) =>
          item.id === teacher.id
            ? { ...item, active: nextActive }
            : item,
        ),
      );

      setFeedback(
        `${teacher.name}'s account has been ${
          nextActive ? "activated" : "deactivated"
        }.`,
      );
    } catch (err) {
      setActionError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to update this account. Please try again.",
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const firstResult =
    teachers.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0;

  const lastResult =
    teachers.length > 0
      ? Math.min((page - 1) * PAGE_SIZE + teachers.length, total)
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
            Teachers
          </h1>

          <p className="mt-2 text-sm text-text">
            Manage teacher accounts and access to the reservation system.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPopupHidden(false)}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-button px-4 py-3 text-sm font-semibold text-button-txt transition-colors hover:bg-button-hover"
        >
          <LuPlus aria-hidden="true" className="h-4 w-4" />
          Add Teacher
        </button>
      </header>

      {/* Action feedback */}
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-available/20 bg-available/10 px-4 py-3 text-sm text-heading"
        >
          {feedback}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-out-of-service/20 bg-out-of-service/10 px-4 py-3 text-sm text-out-of-service"
        >
          {actionError}
        </div>
      )}

      {/* Teacher directory */}
      <section
        aria-labelledby="teacher-directory-title"
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-button/10 p-3 text-button">
              <LuUsers aria-hidden="true" className="h-5 w-5" />
            </div>

            <div>
              <h2
                id="teacher-directory-title"
                className="font-semibold text-heading"
              >
                Teacher directory
              </h2>

              <p
                className="mt-1 text-xs text-text"
                aria-live="polite"
              >
                {loading
                  ? "Loading accounts..."
                  : loadError
                    ? "Unable to update the directory"
                    : `${total} ${
                        searchQuery ? "matching" : "registered"
                      } ${total === 1 ? "teacher" : "teachers"}`}
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-80">
            <LuSearch
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text"
            />

            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search teachers"
              className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-11 text-sm text-heading"
            />

            {searchInput && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-text hover:bg-surface"
              >
                <LuX aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div
            role="status"
            className="px-6 py-16 text-center text-sm text-text"
          >
            Loading teachers...
          </div>
        ) : loadError ? (
          <div className="px-6 py-14 text-center">
            <p role="alert" className="text-sm text-out-of-service">
              {loadError}
            </p>

            <button
              type="button"
              onClick={() => fetchTeachers()}
              className={`${secondaryButton} mt-5`}
            >
              Try again
            </button>
          </div>
        ) : teachers.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <LuUsers
              aria-hidden="true"
              className="mx-auto h-10 w-10 text-text"
            />

            <h3 className="mt-4 font-semibold text-heading">
              {searchQuery ? "No matching teachers" : "No teachers found"}
            </h3>

            <p className="mt-2 text-sm text-text">
              {searchQuery
                ? "Try a different name or email address."
                : "Add a teacher account to get started."}
            </p>

            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                className={`${secondaryButton} mt-5`}
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Teacher accounts, their status and management actions
              </caption>

              <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-text">
                <tr>
                  <th scope="col" className="px-5 py-4 font-semibold">
                    Teacher
                  </th>
                  <th scope="col" className="px-5 py-4 font-semibold">
                    Email address
                  </th>
                  <th scope="col" className="px-5 py-4 font-semibold">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-4 text-right font-semibold"
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {teachers.map((teacher) => {
                  const inactive = teacher.active === false;
                  const busy = actionLoadingId === teacher.id;

                  return (
                    <tr
                      key={teacher.id}
                      className="transition-colors hover:bg-background/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-button/10 font-semibold uppercase text-button"
                          >
                            {teacher.name?.trim().charAt(0) || "T"}
                          </div>

                          <span className="whitespace-nowrap font-semibold capitalize text-heading">
                            {teacher.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-text">
                        {teacher.email}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                            inactive
                              ? "bg-background text-text"
                              : "bg-available/10 text-available"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full bg-current"
                          />
                          {inactive ? "Inactive" : "Active"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/users/${teacher.id}`}
                            aria-label={`View ${teacher.name}'s profile`}
                            className="whitespace-nowrap rounded-lg border border-border px-3 py-2 text-xs font-medium text-heading transition-colors hover:bg-background"
                          >
                            View profile
                          </Link>

                          <button
                            type="button"
                            disabled={actionLoadingId !== null}
                            onClick={() => handleToggleActive(teacher)}
                            aria-label={`${
                              inactive ? "Activate" : "Deactivate"
                            } ${teacher.name}'s account`}
                            className={`min-w-24 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                              inactive
                                ? "bg-available/10 text-available hover:bg-available/20"
                                : "bg-out-of-service/10 text-out-of-service hover:bg-out-of-service/20"
                            }`}
                          >
                            {busy
                              ? "Updating..."
                              : inactive
                                ? "Activate"
                                : "Deactivate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loadError && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-4">
            <p className="text-xs text-text">
              {loading
                ? "Loading results..."
                : `Showing ${firstResult}–${lastResult} of ${total}`}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={loading || page <= 1}
                onClick={() => setPage((previous) => previous - 1)}
                aria-label="Previous page"
                className={secondaryButton}
              >
                <LuChevronLeft aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">Previous</span>
              </button>

              <span className="text-xs font-medium text-text">
                {page} / {Math.max(1, totalPages)}
              </span>

              <button
                type="button"
                disabled={loading || page >= totalPages}
                onClick={() => setPage((previous) => previous + 1)}
                aria-label="Next page"
                className={secondaryButton}
              >
                <span className="hidden sm:inline">Next</span>
                <LuChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Existing teacher creation form */}
      {!popupHidden && (
        <TeacherPopUp
          ishidden={popupHidden}
          onClose={() => setPopupHidden(true)}
          onSuccess={handleTeacherCreated}
        />
      )}
    </div>
  );
};

export default Teachers;