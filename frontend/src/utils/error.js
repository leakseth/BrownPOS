import { API_BASE_URL } from "../api/axios";

export function getErrorMessage(error, fallback = "Something went wrong.") {
  if (!error?.response) {
    return `Network error. Please make sure the backend server (${API_BASE_URL}) is running and reachable.`;
  }

  const data = error.response?.data;
  if (typeof data === "string" && data.trim().length > 0) {
    return data.trim();
  }

  const message =
    data?.message ||
    data?.error?.message ||
    data?.error;
  if (typeof message === "string" && message.trim().length > 0) {
    return message;
  }

  return fallback;
}
