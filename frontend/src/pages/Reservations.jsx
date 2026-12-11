import React, { useEffect, useState } from "react";
import api from "../api";

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const MyReservations = () => {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadReservations = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.get("/reservations/me");
        if (!active) return;
        const list = Array.isArray(res.data)
          ? res.data
          : res.data?.reservations || [];
        setReservations(list);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load reservations."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadReservations();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <p className="p-4 text-sm opacity-75">Loading reservations...</p>;
  }

  if (error) {
    return <p className="p-4 text-sm text-red-600">{error}</p>;
  }

  if (reservations.length === 0) {
    return <p className="p-4 text-sm opacity-75">No upcoming reservations.</p>;
  }

  return (
    <section className="p-4 space-y-3">
      <h2 className="text-xl font-semibold">My Upcoming Reservations</h2>
      <ul className="space-y-2">
        {reservations.map((item) => (
          <li
            key={item.id}
            className="border rounded-md p-3 flex flex-wrap items-center justify-between gap-2 text-sm"
          >
            <div>
              <p className="font-medium">
                {item.lab_name || item.lab?.name || `Lab #${item.lab_id}`}
              </p>
              <p className="opacity-75">
                {formatDateTime(item.starts_at)} – {formatDateTime(item.ends_at)}
              </p>
            </div>
            <span className="capitalize text-xs px-2.5 py-1 rounded-full bg-heading/10">
              {item.status || "confirmed"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default MyReservations;