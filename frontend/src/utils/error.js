export function getErrorMessage(error, fallback = "Something went wrong.") {
  if (!error?.response) {
    return "Network error. Please make sure backend is running on localhost:8080.";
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
