import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api";
import { getToken, getTokenPayload } from "../helpers/tokenService";
import { isAllowed } from "../helpers/rbac";

const Profile = ({ id: propId = null }) => {
  const { id: paramId } = useParams();
  const targetId = paramId ?? propId;

  const [payload, setPayload] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setPayload(null);
      return;
    }

    const decoded = getTokenPayload(token);
    setPayload(decoded || null);

    const tokenUserId = decoded?.id ?? Number(decoded?.sub);
    const isViewingSelf = !targetId || Number(targetId) === Number(tokenUserId);

    if (decoded && isViewingSelf) {
      setName(decoded.name || "");
      setEmail(decoded.email || "");
    }
  }, [targetId]);

  if (!payload) {
    return <p className="p-4 text-red-600">Unable to load user from token.</p>;
  }

  const tokenUserId = payload.id ?? Number(payload.sub);
  const profileId = targetId ?? tokenUserId;
  const isSelf = Number(profileId) === Number(tokenUserId);
  const canAdminManage = isAllowed("admin");

  const handleSelfUpdate = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    const body = {};
    if (name.trim()) body.name = name.trim();
    if (email.trim()) body.email = email.trim();
    if (password) body.password = password;

    if (Object.keys(body).length === 0) {
      setError("Please provide at least one field to update.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.patch(`/users/${profileId}`, body);
      setPassword("");
      setMessage(res.data?.success || "Profile updated successfully.");

      if (res.data?.user) {
        setName(res.data.user.name);
        setEmail(res.data.user.email);
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to update profile."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAdminAction = async (updates) => {
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const res = await api.patch(`/users/${profileId}`, updates);
      setMessage(res.data?.success || "User updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Action failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-lg mx-auto m-4 p-6 bg-button-txt rounded-md shadow">
      <div className="mb-4">
        <h2 className="text-xl font-semibold">Profile</h2>
        <p className="text-sm opacity-75">
          Target ID: <span className="font-medium">{profileId}</span>
        </p>
      </div>

      {isSelf && (
        <form onSubmit={handleSelfUpdate} className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium mb-1">
              Name
            </label>
            <input
              type="text"
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-sm font-medium mb-1">
              Email
            </label>
            <input
              type="email"
              id="profile-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-password" className="block text-sm font-medium mb-1">
              New Password (leave blank to keep current)
            </label>
            <input
              type="password"
              id="profile-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border rounded-md px-3 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer bg-button/20 py-2 px-4 rounded-md font-medium"
          >
            {loading ? "Saving..." : "Save Changes"}
          </button>
        </form>
      )}

      {canAdminManage && !isSelf && (
        <div className="mt-6 pt-4 border-t space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide opacity-75">
            Admin Controls
          </h3>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleAdminAction({ active: false })}
              className="cursor-pointer bg-amber-500/20 text-amber-800 py-2 px-4 rounded-md"
            >
              Deactivate Account
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleAdminAction({ active: true })}
              className="cursor-pointer bg-emerald-500/20 text-emerald-800 py-2 px-4 rounded-md"
            >
              Activate Account
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                if (window.confirm("Are you sure you want to delete this user?")) {
                  handleAdminAction({ deleted: true });
                }
              }}
              className="cursor-pointer bg-red-500/20 text-red-800 py-2 px-4 rounded-md"
            >
              Delete User
            </button>
          </div>
        </div>
      )}

      {message && <p className="mt-4 text-sm text-green-600">{message}</p>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
    </section>
  );
};

export default Profile;