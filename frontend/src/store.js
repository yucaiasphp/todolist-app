import { create } from 'zustand';
import * as api from './api';

const FALLBACK_LABELS = {
  all: '全部',
  '个人事项': '个人事项',
};

export const useStore = create((set, get) => ({
  // Auth
  token: localStorage.getItem('token') || null,
  username: localStorage.getItem('username') || null,
  isAdmin: localStorage.getItem('isAdmin') === 'true',
  isAuthenticated: !!localStorage.getItem('token'),

  login: async (username, password, captchaId, captchaAnswer) => {
    const res = await api.login(username, password, captchaId, captchaAnswer);
    localStorage.setItem('token', res.token);
    localStorage.setItem('username', res.username);
    localStorage.setItem('isAdmin', res.is_admin ? 'true' : 'false');
    const isAdmin = !!res.is_admin;
    set({ token: res.token, username: res.username, isAdmin, isAuthenticated: true, currentPage: isAdmin ? 'admin-stats' : 'dashboard' });
    return res;
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('lastActivityAt');
    set({ token: null, username: null, isAdmin: false, isAuthenticated: false });
  },

  // Update last activity timestamp (called by App.jsx on user input)
  touchActivity: () => {
    localStorage.setItem('lastActivityAt', String(Date.now()));
  },

  // Check inactivity and logout if exceeded (returns true if logged out)
  checkInactivity: (timeoutMs) => {
    const last = parseInt(localStorage.getItem('lastActivityAt') || '0', 10);
    if (last > 0 && Date.now() - last > timeoutMs) {
      get().logout();
      return true;
    }
    return false;
  },

  // Domains
  domains: [],
  domainLabels: { ...FALLBACK_LABELS },
  domainsLoading: false,

  fetchDomains: async () => {
    set({ domainsLoading: true });
    try {
      const domains = await api.getDomains();
      const labels = { all: '全部' };
      domains.forEach(d => { labels[d.label] = d.label; });
      set({ domains, domainLabels: labels, domainsLoading: false });
      return domains;
    } catch (err) {
      set({ domainsLoading: false });
      throw err;
    }
  },

  createDomain: async (data) => {
    const domain = await api.createDomain(data);
    await get().fetchDomains();
    return domain;
  },

  updateDomain: async (id, data) => {
    const domain = await api.updateDomain(id, data);
    await get().fetchDomains();
    return domain;
  },

  deleteDomain: async (id) => {
    const result = await api.deleteDomain(id);
    await get().fetchDomains();
    return result;
  },

  getDomainKeys: () => get().domains.map(d => d.label),
  getDomainLabel: (label) => get().domainLabels[label] || label,

  // Tasks
  tasks: [],
  tasksLoading: false,
  activeDomain: 'all',
  activeStatus: null,
  searchQuery: '',

  setActiveDomain: (domain) => set({ activeDomain: domain }),
  setActiveStatus: (status) => set({ activeStatus: status }),
  setSearchQuery: (q) => set({ searchQuery: q }),

  fetchTasks: async (params = {}) => {
    set({ tasksLoading: true });
    try {
      const { activeDomain, activeStatus, searchQuery } = get();
      const query = { ...params };
      if (activeDomain !== 'all') query.domain = activeDomain;
      if (activeStatus) query.status = activeStatus;
      if (searchQuery) query.search = searchQuery;
      const tasks = await api.getTasks(query);
      set({ tasks, tasksLoading: false });
    } catch (err) {
      set({ tasksLoading: false });
      throw err;
    }
  },

  createTask: async (data) => {
    const task = await api.createTask(data);
    set(state => ({ tasks: [task, ...state.tasks] }));
    return task;
  },

  updateTask: async (id, data) => {
    const task = await api.updateTask(id, data);
    set(state => ({
      tasks: state.tasks.map(t => t.id === id ? task : t)
    }));
    return task;
  },

  // Cancel task (soft delete → set status to 'cancelled')
  cancelTask: async (id) => {
    const task = await api.updateTask(id, { status: 'cancelled' });
    set(state => ({
      tasks: state.tasks.filter(t => t.id !== id)
    }));
    return task;
  },

  // Restore cancelled task back to pending
  restoreTask: async (id) => {
    const task = await api.updateTask(id, { status: 'pending' });
    set(state => ({
      tasks: state.tasks.map(t => t.id === id ? task : t)
    }));
    return task;
  },

  toggleTask: async (id) => {
    const task = get().tasks.find(t => t.id === id);
    if (!task) return;
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    return get().updateTask(id, { status: newStatus });
  },

  // Permanently delete a task
  deleteTask: async (id) => {
    await api.deleteTask(id);
    set(state => ({
      tasks: state.tasks.filter(t => t.id !== id)
    }));
  },

  // History library (auto-archived tasks: completed ≥ 7 days ago)
  historyTasks: [],
  historyLoading: false,
  historySearch: '',
  setHistorySearch: (q) => set({ historySearch: q }),

  fetchHistory: async () => {
    set({ historyLoading: true });
    try {
      const { historySearch } = get();
      const query = { archived: '1' };
      if (historySearch) query.search = historySearch;
      const historyTasks = await api.getTasks(query);
      set({ historyTasks, historyLoading: false });
    } catch (err) {
      set({ historyLoading: false });
      throw err;
    }
  },

  // Restore an archived task back to the active list as pending
  restoreFromHistory: async (id) => {
    await api.updateTask(id, { status: 'pending' });
    set(state => ({
      historyTasks: state.historyTasks.filter(t => t.id !== id)
    }));
  },

  deleteHistoryTask: async (id) => {
    await api.deleteTask(id);
    set(state => ({
      historyTasks: state.historyTasks.filter(t => t.id !== id)
    }));
  },

  // Contacts
  contacts: [],
  contactsLoading: false,

  fetchContacts: async (params = {}) => {
    set({ contactsLoading: true });
    try {
      const contacts = await api.getContacts(params);
      set({ contacts, contactsLoading: false });
    } catch (err) {
      set({ contactsLoading: false });
      throw err;
    }
  },

  createContact: async (data) => {
    const contact = await api.createContact(data);
    set(state => ({ contacts: [...state.contacts, contact] }));
    return contact;
  },

  updateContact: async (id, data) => {
    const contact = await api.updateContact(id, data);
    set(state => ({
      contacts: state.contacts.map(c => c.id === id ? contact : c)
    }));
    return contact;
  },

  deleteContact: async (id) => {
    await api.deleteContact(id);
    set(state => ({
      contacts: state.contacts.filter(c => c.id !== id)
    }));
  },

  // Stats
  stats: null,
  fetchStats: async () => {
    const stats = await api.getStats();
    set({ stats });
  },

  // Settings
  settings: null,
  fetchSettings: async () => {
    const settings = await api.getSettings();
    set({ settings });
    return settings;
  },
  updateSettings: async (data) => {
    const settings = await api.updateSettings(data);
    set({ settings });
    return settings;
  },
  testWebhook: async () => {
    return await api.testNotify();
  },

  // UI
  currentPage: 'dashboard',
  setCurrentPage: (page) => set({ currentPage: page }),
  showTaskModal: false,
  editingTask: null,
  openTaskModal: (task = null) => set({ showTaskModal: true, editingTask: task }),
  closeTaskModal: () => set({ showTaskModal: false, editingTask: null }),
  showContactModal: false,
  editingContact: null,
  openContactModal: (contact = null) => set({ showContactModal: true, editingContact: contact }),
  closeContactModal: () => set({ showContactModal: false, editingContact: null }),
}));
