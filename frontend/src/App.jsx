import React, { useEffect, useState, useRef } from 'react';
import { useStore } from './store';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import TaskList from './pages/TaskList';
import HistoryList from './pages/HistoryList';
import ContactList from './pages/ContactList';
import DomainManagement from './pages/DomainManagement';
import Settings from './pages/Settings';
import TaskModal from './pages/TaskModal';
import ContactModal from './pages/ContactModal';
import AdminUsers from './pages/AdminUsers';
import AdminTasks from './pages/AdminTasks';
import AdminStats from './pages/AdminStats';
import AdminInviteCodes from './pages/AdminInviteCodes';

const NAV_ITEMS = [
  { id: 'dashboard', icon: '◈', label: '仪表盘' },
  { id: 'tasks', icon: '◻', label: '任务列表' },
  { id: 'history', icon: '▤', label: '历史库' },
  { id: 'contacts', icon: '◎', label: '关系人' },
  { id: 'domains', icon: '▦', label: '工作域' },
  { id: 'settings', icon: '⚙', label: '设置' },
];

const ADMIN_NAV_ITEMS = [
  { id: 'admin-stats', icon: '📊', label: '系统统计' },
  { id: 'admin-users', icon: '👥', label: '用户管理' },
  { id: 'admin-invite', icon: '🔑', label: '邀请码' },
  { id: 'admin-tasks', icon: '📋', label: '任务总览' },
];

export default function App() {
  const { isAuthenticated, isAdmin, currentPage, setCurrentPage, logout, username, fetchDomains, setSearchQuery, searchQuery, touchActivity, checkInactivity } = useStore();
  const [searchInput, setSearchInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const searchRef = useRef(null);

  // Determine which nav set to use
  const navItems = isAdmin ? ADMIN_NAV_ITEMS : NAV_ITEMS;

  useEffect(() => {
    if (isAuthenticated && !isAdmin) {
      fetchDomains();
    }
  }, [isAuthenticated, isAdmin]);

  // INACTIVITY TIMEOUT: auto-logout after 60 minutes of no user activity
  // (mouse, keyboard, touch, scroll events)
  useEffect(() => {
    if (!isAuthenticated) return;
    const INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000; // 60 min
    // Initial activity stamp
    if (!localStorage.getItem('lastActivityAt')) {
      localStorage.setItem('lastActivityAt', String(Date.now()));
    }
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    const handler = () => touchActivity();
    events.forEach(ev => window.addEventListener(ev, handler, { passive: true }));
    // Check every 60s whether inactivity exceeded
    const interval = setInterval(() => {
      const loggedOut = checkInactivity(INACTIVITY_TIMEOUT_MS);
      if (loggedOut) {
        alert('⏰ 由于长时间无操作，您已被自动登出');
      }
    }, 60 * 1000);
    return () => {
      events.forEach(ev => window.removeEventListener(ev, handler));
      clearInterval(interval);
    };
  }, [isAuthenticated, touchActivity, checkInactivity]);

  // Redirect admin to admin page on login
  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      const adminPages = ADMIN_NAV_ITEMS.map(n => n.id);
      if (!adminPages.includes(currentPage)) {
        setCurrentPage('admin-stats');
      }
    }
  }, [isAuthenticated, isAdmin, currentPage, setCurrentPage]);

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchQuery(q);
    if (q) setCurrentPage('tasks');
  };

  const handleSearchClear = () => {
    setSearchInput('');
    setSearchQuery('');
  };

  const navigate = (page) => {
    setCurrentPage(page);
    setSidebarOpen(false);
  };

  // 带邀请码参数时始终显示注册页
  const urlCode = new URLSearchParams(window.location.search).get('code');
  if (urlCode) {
    return <Register />;
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  // Current page label
  const currentLabel = navItems.find(n => n.id === currentPage)?.label || (isAdmin ? '管理后台' : '仪表盘');

  return (
    <div className="app-layout">
      {/* Sidebar overlay (mobile) */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'show' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">{isAdmin ? 'Admin' : 'Todo'}</div>
          <div className="sidebar-subtitle">{isAdmin ? '管理后台' : 'Personal Task Manager'}</div>
        </div>
        <nav className="sidebar-nav">
          {navItems.map(item => (
            <button
              key={item.id}
              className={`nav-item ${currentPage === item.id ? 'active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div style={{ marginBottom: 8, color: 'var(--text-secondary)', fontSize: 12 }}>
            {username} {isAdmin && <span style={{ opacity: 0.6 }}>(管理员)</span>}
          </div>
          <button
            className="nav-item"
            onClick={logout}
            style={{ padding: '6px 0', fontSize: 12 }}
          >
            <span className="nav-icon">⏻</span>
            <span>退出登录</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="main-content">
        <header className="top-bar">
          <div className="top-bar-left">
            <button className="hamburger-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
              {sidebarOpen ? '✕' : '☰'}
            </button>
            <h1 className="top-bar-title">{currentLabel}</h1>
          </div>
          <div className="top-bar-right">
            {/* Search — only for normal users */}
            {!isAdmin && (
              <form onSubmit={handleSearch} className="search-form">
                <span className="search-icon">⌕</span>
                <input
                  ref={searchRef}
                  type="text"
                  value={searchInput}
                  onChange={e => setSearchInput(e.target.value)}
                  placeholder="搜索任务..."
                  className="search-input"
                />
                {searchInput && (
                  <button type="button" onClick={handleSearchClear} className="search-clear">
                    ✕
                  </button>
                )}
              </form>
            )}

            {currentPage === 'tasks' && (
              <button className="btn btn-primary" onClick={() => useStore.getState().openTaskModal()}>
                + 新建
              </button>
            )}
            {currentPage === 'contacts' && (
              <button className="btn btn-primary" onClick={() => useStore.getState().openContactModal()}>
                + 新建
              </button>
            )}
          </div>
        </header>

        <div className="content-area">
          {/* Normal user pages */}
          {!isAdmin && currentPage === 'dashboard' && <Dashboard />}
          {!isAdmin && currentPage === 'tasks' && <TaskList />}
          {!isAdmin && currentPage === 'history' && <HistoryList />}
          {!isAdmin && currentPage === 'contacts' && <ContactList />}
          {!isAdmin && currentPage === 'domains' && <DomainManagement />}
          {!isAdmin && currentPage === 'settings' && <Settings />}

          {/* Admin pages */}
          {isAdmin && currentPage === 'admin-users' && <AdminUsers />}
          {isAdmin && currentPage === 'admin-invite' && <AdminInviteCodes />}
          {isAdmin && currentPage === 'admin-tasks' && <AdminTasks />}
          {isAdmin && currentPage === 'admin-stats' && <AdminStats />}
        </div>
      </main>

      {!isAdmin && <TaskModal />}
      {!isAdmin && <ContactModal />}
    </div>
  );
}
