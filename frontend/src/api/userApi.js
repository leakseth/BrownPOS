import api from "./axios";

export const userApi = {
  getUsers: (params) => api.get("/users", { params }),
  updateUser: (id, payload) => api.put(`/users/${id}`, payload),
  resetPassword: (id, newPassword) => api.put(`/users/${id}/password`, { newPassword }),
  setManagerPin: (id, pin) => api.put(`/users/${id}/pin`, { pin })
};
