import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import TeacherPopUp from "../components/AddTeacher";

const Teachers = () => {
  const [teachers, setTeachers] = useState([]);
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [isPopupHidden, setIsPopupHidden] = useState(true);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState("");

  // Debounce search input and reset page to 1 when query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchTeachers = useCallback(
    async (targetPage = page, activeSearch = searchQuery) => {
      setLoading(true);
      setError("");
      try {
        const params = {
          page: targetPage,
          per_page: perPage,
        };
        if (activeSearch) {
          params.search = activeSearch;
        }

        const res = await api.get("/teachers", { params });
        setTeachers(res.data?.teachers || []);
        setPage(res.data?.pagination?.page ?? targetPage);
        setTotalPages(Math.max(1, res.data?.pagination?.pages ?? 1));
        setTotal(res.data?.pagination?.total ?? 0);
      } catch (err) {
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load teachers."
        );
      } finally {
        setLoading(false);
      }
    },
    [page, perPage, searchQuery]
  );

  useEffect(() => {
    fetchTeachers(page, searchQuery);
  }, [fetchTeachers, page, searchQuery]);

  const handleTeacherCreated = () => {
    if (page === 1) {
      fetchTeachers(1, searchQuery);
    } else {
      setPage(1);
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchQuery("");
    setPage(1);
  };

  const handleToggleActive = async (teacher) => {
    const nextActiveState = teacher.active === false ? true : false;
    setError("");
    setActionLoadingId(teacher.id);

    try {
      await api.patch(`/users/${teacher.id}`, { active: nextActiveState });
      setTeachers((prev) =>
        prev.map((item) =>
          item.id === teacher.id ? { ...item, active: nextActiveState } : item
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to update teacher status."
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Teachers</h2>
          <p className="text-sm opacity-75">Total teachers: {total}</p>
        </div>
        <button
          type="button"
          onClick={() => setIsPopupHidden(false)}
          className="cursor-pointer bg-button/20 py-2 px-4 rounded-md font-medium"
        >
          Add Teacher
        </button>
      </div>

      <TeacherPopUp
        ishidden={isPopupHidden}
        onClose={() => setIsPopupHidden(true)}
        onSuccess={handleTeacherCreated}
      />

      {/* Search Filter */}
      <div className="flex items-center gap-2">
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by name or email..."
          aria-label="Search teachers"
          className="w-full max-w-sm border rounded-md px-3 py-2 text-sm"
        />
        {searchInput && (
          <button
            type="button"
            onClick={handleClearSearch}
            className="cursor-pointer border py-2 px-3 rounded-md text-sm"
          >
            Clear
          </button>
        )}
      </div>

      <section className="space-y-4">
        {error && <p className="text-sm text-red-600">{error}</p>}

        {loading ? (
          <p className="text-sm opacity-75">Loading teachers...</p>
        ) : teachers.length === 0 ? (
          <p className="text-sm opacity-75">
            {searchQuery
              ? `No teachers match "${searchQuery}".`
              : "No teachers found."}
          </p>
        ) : (
          <div className="overflow-x-auto border rounded-md">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b text-sm">
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((teacher) => {
                  const isInactive = teacher.active === false;
                  const isBusy = actionLoadingId === teacher.id;

                  return (
                    <tr
                      key={teacher.id}
                      className="border-b last:border-b-0 text-sm"
                    >
                      <td className="py-2 px-3 capitalize">{teacher.name}</td>
                      <td className="py-2 px-3">{teacher.email}</td>
                      <td className="py-2 px-3">
                        {isInactive ? "Inactive" : "Active"}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/users/${teacher.id}`}
                            className="border py-1 px-2.5 rounded-md text-xs font-medium"
                          >
                            Check Profile
                          </Link>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(teacher)}
                            className="cursor-pointer border py-1 px-2.5 rounded-md text-xs font-medium disabled:opacity-40"
                          >
                            {isBusy
                              ? "Updating..."
                              : isInactive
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

        {/* Pagination Controls */}
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm opacity-75">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading || page <= 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className="cursor-pointer border py-1.5 px-3 rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={loading || page >= totalPages}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              className="cursor-pointer border py-1.5 px-3 rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Teachers;