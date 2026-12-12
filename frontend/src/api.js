import axios from "axios";
import { clearToken, getToken } from "./helpers/tokenService";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

let responseInterceptorId = null;

// Attach the current token to outgoing requests.
api.interceptors.request.use(
  (config) => {
    const token = getToken();

    config.headers.Accept = "application/json";

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Only use text messages from the server.
function getMessage(data, fields, fallback) {
  for (const field of fields) {
    const value = data?.[field];

    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  return fallback;
}

function isLoginRequest(config) {
  const path = (config?.url || "").split("?")[0].replace(/\/$/, "");
  return path.endsWith("/auth/login");
}

// Called once by App with the hook's addToast function.
export const setupInterceptors = (addToast) => {
  // Prevent duplicate notifications if setup runs again.
  if (responseInterceptorId !== null) {
    api.interceptors.response.eject(responseInterceptorId);
  }

  const interceptorId = api.interceptors.response.use(
    (response) => {
      if (response.config?.skipToast) return response;

      const method = response.config?.method?.toUpperCase();
      const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(method);

      // Ordinary GET requests should not show success notifications.
      if (!isMutation) return response;

      const isLogin = isLoginRequest(response.config);

      const fallbackMessage = isLogin
        ? "You have signed in successfully."
        : response.status === 201
          ? "Created successfully."
          : "Changes saved successfully.";

      const message = getMessage(
        response.data,
        ["success", "message"],
        fallbackMessage,
      );

      // A login response must contain a token before showing success.
      if (
        isLogin &&
        (typeof response.data?.token !== "string" || !response.data.token)
      ) {
        return response;
      }

      addToast({
        type: "success",
        title: isLogin ? "Welcome back" : "Success",
        message,
      });

      return response;
    },

    (error) => {
      // Search changes and page navigation may intentionally cancel requests.
      if (axios.isCancel(error)) {
        return Promise.reject(error);
      }

      const status = error.response?.status;
      const isLogin = isLoginRequest(error.config);

      const hadToken = Boolean(
        error.config?.headers?.Authorization,
      );

      // Invalid login credentials are different from an expired session.
      if (status === 401 && !isLogin && hadToken) {
        clearToken();
      }

      // Optional flag for requests that manage their own notifications.
      const isAuthError = ( status === 401 && !isLogin ) || status === 403;

      // skipToast suppresses all notifications.
      // skipErrorToast suppresses ordinary error notifications only.
      const suppressErrorToast =
        error.config?.skipToast ||
         (error.config?.skipErrorToast && !isAuthError);

      if (suppressErrorToast) {
        return Promise.reject(error);
}

      let title = "Request failed";
      let fallbackMessage = "Something went wrong. Please try again.";

      if (!error.response) {
        title = "Connection problem";
        fallbackMessage =
          "Unable to reach the server. Check your connection and try again.";
      } else if (status === 401 && isLogin) {
        title = "Sign-in failed";
        fallbackMessage =
          "Incorrect email or password, or your account is inactive.";
      } else if (status === 401) {
        title = hadToken ? "Session expired" : "Sign-in required";
        fallbackMessage = "Please sign in to continue.";
      } else if (status === 403) {
        title = "Access denied";
        fallbackMessage =
          "You do not have permission to perform this action.";
      } else if (status === 409) {
        title = "Conflict";
        fallbackMessage =
          "This action conflicts with an existing record or reservation.";
      } else if (status === 400 || status === 422) {
        title = "Check your details";
        fallbackMessage =
          "Some information is missing or invalid.";
      } else if (status === 404) {
        title = "Not found";
        fallbackMessage =
          "The requested resource could not be found.";
      } else if (status >= 500) {
        title = "Server error";
        fallbackMessage =
          "The server could not complete your request. Please try again.";
      }

      const message = getMessage(
        error.response?.data,
        ["error", "message", "detail", "msg"],
        fallbackMessage,
      );

      addToast({
        type: "error",
        title,
        message,
        // Errors remain visible until dismissed.
        duration: 0,
      });

      // Keep the rejection so each page's catch block still works.
      return Promise.reject(error);
    },
  );

  responseInterceptorId = interceptorId;

  // App uses this function to clean up its interceptor.
  return () => {
    api.interceptors.response.eject(interceptorId);

    if (responseInterceptorId === interceptorId) {
      responseInterceptorId = null;
    }
  };
};

export default api;