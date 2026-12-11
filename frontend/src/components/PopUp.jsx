import React, { useState } from "react";
import api from "../api";
import { VscClose } from "react-icons/vsc";
const PopUp = ({ ishidden, onClose, onSuccess }) => {
  const [prefix, setPrefix] = useState("");
  const [number, setNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (ishidden) return null;

  const handlePrefixChange = (e) => {
    const value = e.target.value;
    // Remove leading '#' if the user types one
    setPrefix(value.replace(/^#+/, ""));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanedPrefix = prefix.trim().replace(/^#+/, "");
    const roomNumber = Number(number);

    if (!number || Number.isNaN(roomNumber)) {
      setError("Please enter a valid class number.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        prefix: cleanedPrefix,
        number: roomNumber,
      };

      const response = await api.post("/classrooms", payload);

      setPrefix("");
      setNumber("");

      if (onSuccess) {
        onSuccess(response.data);
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to create classroom. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-screen h-screen absolute inset-0 bg-black/30 flex items-center justify-center">
      <div className="p-3 my-3 rounded-md bg-white rounded-md">
        <div className="flex justify-end">
          <button className="cursor-pointer bg-button/40 p-2 rounded-md" type="button" onClick={onClose}>
            <VscClose />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="flex flex-col gap-2">
            <label htmlFor="prefix">Room Prefix</label>
            <input
              type="text"
              id="prefix"
              value={prefix}
              onChange={handlePrefixChange}
              placeholder="Enter Room Prefix ex : X, F"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="number">Class Number</label>
            <input
              type="number"
              id="number"
              value={number}
              className="bg-heading/20 rounded-sm mb-2"
              onChange={(e) => setNumber(e.target.value)}
              required
            />
          </div>

          {error && <p style={{ color: "red" }}>{error}</p>}

          <button
            className="bg-button w-full px-4 py-2 text-sm text-button-txt rounded-md"
            type="submit"
            disabled={loading}
          >
            {loading ? "Saving..." : "Create Classroom"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PopUp;
