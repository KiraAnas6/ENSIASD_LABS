import React, { useState } from "react";
import api from "../api";

const TeacherPopUp = ({ ishidden, onClose, onSuccess }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (ishidden) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password) {
      setError("All fields are required.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/teachers", {
        name: trimmedName,
        email: trimmedEmail,
        password,
      });

      setName("");
      setEmail("");
      setPassword("");

      if (onSuccess) {
        onSuccess(response.data);
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to create teacher account."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="teacher-name">Name</label>
          <input
            type="text"
            id="teacher-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Teacher full name"
            required
          />
        </div>

        <div>
          <label htmlFor="teacher-email">Email</label>
          <input
            type="email"
            id="teacher-email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teacher@example.com"
            required
          />
        </div>

        <div>
          <label htmlFor="teacher-password">Password</label>
          <input
            type="password"
            id="teacher-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p>{error}</p>}

        <div>
          <button type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create Teacher"}
          </button>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default TeacherPopUp;