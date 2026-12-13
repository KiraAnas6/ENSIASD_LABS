import { useEffect, useRef, useState } from "react";
import { LuDoorOpen, LuPlus, LuX } from "react-icons/lu";
import api from "../api";

const PopUp = ({ ishidden, onClose, onSuccess }) => {
  const [prefix, setPrefix] = useState("");
  const [number, setNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dialogRef = useRef(null);
  const prefixRef = useRef(null);
  const submittingRef = useRef(false);

  // Focus the form when opened and restore focus when closed.
  useEffect(() => {
    if (ishidden) return;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    prefixRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [ishidden]);

  if (ishidden) return null;

  const cleanedPrefix = prefix.trim().replace(/^#+/, "");
  const previewName =
    cleanedPrefix && number
      ? `#${cleanedPrefix.toLowerCase()}${Number(number)}`
      : null;

  const closeDialog = () => {
    if (!submittingRef.current) onClose?.();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
      return;
    }

    // Keep keyboard focus inside the open dialog.
    if (event.key === "Tab") {
      const elements = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [tabindex="0"]',
      );

      if (!elements?.length) return;

      const first = elements[0];
      const last = elements[elements.length - 1];
      const current = document.activeElement;

      if (event.shiftKey && current === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submittingRef.current) return;

    setError("");

    const roomNumber = Number(number);

    if (!cleanedPrefix) {
      setError("Please enter a room prefix.");
      prefixRef.current?.focus();
      return;
    }

    if (!Number.isSafeInteger(roomNumber) || roomNumber <= 0) {
      setError("Please enter a positive whole number.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    let response;

    try {
      response = await api.post("/classrooms", {
        prefix: cleanedPrefix,
        number: roomNumber,
      },{ skipErrorToast: true},);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to create the classroom. Please try again.",
      );
      return;
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }

    setPrefix("");
    setNumber("");

    onSuccess?.(response.data);
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-heading/40 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
      onKeyDown={handleKeyDown}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-lab-title"
        aria-describedby="add-lab-description"
        aria-busy={loading}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-surface shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-button/10 p-3 text-button">
              <LuDoorOpen aria-hidden="true" className="h-6 w-6" />
            </div>

            <div>
              <h2
                id="add-lab-title"
                className="text-xl font-bold text-heading"
              >
                Add a classroom
              </h2>
              <p
                id="add-lab-description"
                className="mt-1 text-sm text-text"
              >
                Enter the room prefix and number.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close dialog"
            aria-disabled={loading}
            className="cursor-pointer rounded-lg p-2 text-text transition-colors hover:bg-background hover:text-heading aria-disabled:cursor-wait aria-disabled:opacity-50"
          >
            <LuX aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Prefix */}
            <div>
              <label
                htmlFor="lab-prefix"
                className="mb-2 block text-sm font-medium text-heading"
              >
                Room prefix
              </label>

              <input
                ref={prefixRef}
                id="lab-prefix"
                type="text"
                value={prefix}
                readOnly={loading}
                onChange={(event) => {
                  setPrefix(event.target.value.replace(/^#+/, ""));
                  setError("");
                }}
                placeholder="e.g. F"
                required
                aria-describedby="lab-prefix-hint"
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-heading placeholder:text-text/70"
              />

              <p id="lab-prefix-hint" className="mt-2 text-xs text-text">
                The # symbol is added automatically.
              </p>
            </div>

            {/* Number */}
            <div>
              <label
                htmlFor="lab-number"
                className="mb-2 block text-sm font-medium text-heading"
              >
                Room number
              </label>

              <input
                id="lab-number"
                type="number"
                min="1"
                step="1"
                value={number}
                readOnly={loading}
                onChange={(event) => {
                  setNumber(event.target.value);
                  setError("");
                }}
                placeholder="e.g. 12"
                required
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-heading placeholder:text-text/70"
              />
            </div>
          </div>

          {/* Name preview */}
          <div className="mt-5 rounded-xl border border-border bg-background px-4 py-3">
            <p className="text-xs font-medium text-text">
              Classroom name preview
            </p>
            <p className="mt-1 break-words text-lg font-semibold text-heading">
              {previewName || "Enter the room details"}
            </p>
          </div>

          {/* Error feedback */}
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-out-of-service/20 bg-out-of-service/10 px-4 py-3 text-sm text-out-of-service"
            >
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeDialog}
              aria-disabled={loading}
              className="cursor-pointer rounded-xl border border-border px-5 py-3 text-sm font-medium text-heading transition-colors hover:bg-background aria-disabled:cursor-wait aria-disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              aria-disabled={loading}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-button px-5 py-3 text-sm font-semibold text-button-txt transition-colors hover:bg-button-hover aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <LuPlus aria-hidden="true" className="h-4 w-4" />
              {loading ? "Creating..." : "Create classroom"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default PopUp;