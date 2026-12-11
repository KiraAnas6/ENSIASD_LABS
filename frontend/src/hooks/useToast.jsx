import { useCallback, useEffect, useRef, useState } from "react";

const useToast = () => {
  const [toasts, setToasts] = useState([]);

  const nextId = useRef(0);
  const timers = useRef(new Map());

  const removeToast = useCallback((id) => {
    const timer = timers.current.get(id);

    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }

    setToasts((previous) =>
      previous.filter((toast) => toast.id !== id),
    );
  }, []);

  const addToast = useCallback(
    ({
      type = "info",
      title = "",
      message = "",
      duration = 6000,
    }) => {
      const id = ++nextId.current;

      const toast = {
        id,
        type,
        title,
        message,
      };

      setToasts((previous) => [...previous, toast]);

      // A duration of 0 keeps the notification open until dismissed.
      if (duration > 0) {
        const timer = setTimeout(() => {
          removeToast(id);
        }, duration);

        timers.current.set(id, timer);
      }

      return id;
    },
    [removeToast],
  );

  const clearToasts = useCallback(() => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
    setToasts([]);
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;

    // Clean up timers when the component using this hook unmounts.
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  return {
    toasts,
    addToast,
    removeToast,
    clearToasts,
  };
};

export default useToast;