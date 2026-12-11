import axios from "axios";
import { clearToken, getToken } from "./helpers/tokenService.js";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

let responseInterceptorId = null;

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

export const setupInterceptors = (setErrorState, setSuccessState) => {
  if (responseInterceptorId !== null) {
    api.interceptors.response.eject(responseInterceptorId);
  }

  responseInterceptorId = api.interceptors.response.use(
    (response) => {
      const method = response.config?.method?.toUpperCase();
      const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
      const isLogin = response.config?.url?.includes("/auth/login");

      if (isMutation && !isLogin && setSuccessState) {
        const message =
          response.data?.message ||
          (response.status === 201
            ? "Created successfully."
            : "Changes saved.");
        setSuccessState({
          title: response.status === 201 ? "Created" : "Success",
          message,
        });
      }
      return response;
    },
    (error) => {
      if (error.response && setErrorState) {
        const { status, data } = error.response;
        const serverMessage =
          data?.error ||
          data?.message ||
          data?.detail ||
          "An unexpected error occurred.";

        if (status === 401) {
          setErrorState({ title: "Session Expired", message: serverMessage });
          clearToken();
        } else if (status === 403) {
          setErrorState({ title: "Access Denied", message: serverMessage });
        } else if (status === 409) {
          setErrorState({ title: "Conflict", message: serverMessage });
        } else if (status >= 500) {
          setErrorState({ title: "Server Error", message: serverMessage });
        } else {
          setErrorState({
            title: `Request Failed (${status})`,
            message: serverMessage,
          });
        }
      } else if (setErrorState) {
        setErrorState({
          title: "Network Error",
          message: "Unable to reach the server.",
        });
      }

      return Promise.reject(error);
    },
  );
};

export default api;
