import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

// Auth
export const getCaptcha = () =>
  api.get('/auth/captcha').then(r => r.data);
export const login = (username, password, captchaId, captchaAnswer) =>
  api.post('/auth/login', { username, password, captcha_id: captchaId, captcha_answer: captchaAnswer }).then(r => r.data);
export const register = (username, password, inviteCode, captchaId, captchaAnswer) =>
  api.post('/auth/register', { username, password, invite_code: inviteCode, captcha_id: captchaId, captcha_answer: captchaAnswer }).then(r => r.data);
export const changePassword = (oldPassword, newPassword) =>
  api.put('/auth/password', { old_password: oldPassword, new_password: newPassword }).then(r => r.data);

// Tasks
export const getTasks = (params) =>
  api.get('/tasks', { params }).then(r => r.data);
export const getTask = (id) =>
  api.get(`/tasks/${id}`).then(r => r.data);
export const createTask = (data) =>
  api.post('/tasks', data).then(r => r.data);
export const updateTask = (id, data) =>
  api.put(`/tasks/${id}`, data).then(r => r.data);
export const deleteTask = (id) =>
  api.delete(`/tasks/${id}`).then(r => r.data);
export const getStats = () =>
  api.get('/tasks/stats/summary').then(r => r.data);

// Contacts
export const getContacts = (params) =>
  api.get('/contacts', { params }).then(r => r.data);
export const createContact = (data) =>
  api.post('/contacts', data).then(r => r.data);
export const updateContact = (id, data) =>
  api.put(`/contacts/${id}`, data).then(r => r.data);
export const deleteContact = (id) =>
  api.delete(`/contacts/${id}`).then(r => r.data);

// Domains
export const getDomains = () =>
  api.get('/domains').then(r => r.data);
export const createDomain = (data) =>
  api.post('/domains', data).then(r => r.data);
export const updateDomain = (id, data) =>
  api.put(`/domains/${id}`, data).then(r => r.data);
export const deleteDomain = (id) =>
  api.delete(`/domains/${id}`).then(r => r.data);

// Settings
export const getSettings = () =>
  api.get('/settings').then(r => r.data);
export const updateSettings = (data) =>
  api.put('/settings', data).then(r => r.data);
export const testNotify = () =>
  api.post('/settings/test-notify').then(r => r.data);

// AI API keys
export const getApiKeys = () =>
  api.get('/settings/api-keys').then(r => r.data);
export const createApiKey = (name) =>
  api.post('/settings/api-keys', { name }).then(r => r.data);
export const deleteApiKey = (id) =>
  api.delete(`/settings/api-keys/${id}`).then(r => r.data);

// Admin
export const adminGetUsers = () =>
  api.get('/admin/users').then(r => r.data);
export const adminCreateUser = (username) =>
  api.post('/admin/users', { username }).then(r => r.data);
export const adminUpdateUserStatus = (id, status) =>
  api.put(`/admin/users/${id}/status`, { status }).then(r => r.data);
export const adminToggleAdmin = (id) =>
  api.put(`/admin/users/${id}/admin`).then(r => r.data);
export const adminResetPassword = (id, newPassword) =>
  api.put(`/admin/users/${id}/password`, { new_password: newPassword }).then(r => r.data);
export const adminDeleteUser = (id) =>
  api.delete(`/admin/users/${id}`).then(r => r.data);
export const adminGetStats = () =>
  api.get('/admin/stats').then(r => r.data);
export const adminGetTasks = (params) =>
  api.get('/admin/tasks', { params }).then(r => r.data);
export const adminGenerateInviteCodes = (count) =>
  api.post('/admin/invite-codes', { count }).then(r => r.data);
export const adminGetInviteCodes = (params) =>
  api.get('/admin/invite-codes', { params }).then(r => r.data);
export const adminDeleteInviteCode = (id) =>
  api.delete(`/admin/invite-codes/${id}`).then(r => r.data);

export default api;
