const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

// Admin middleware — must be applied after auth middleware
function adminMiddleware(req, res, next) {
  const user = db.prepare('SELECT is_admin FROM users WHERE id = ?').get(req.user.id);
  if (!user || !user.is_admin) {
    return res.status(403).json({ error: '需要管理员权限' });
  }
  next();
}

// Apply admin check to all routes below
router.use(adminMiddleware);

// Helper: generate random password
function generatePassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let pwd = '';
  for (let i = 0; i < length; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pwd;
}

// ─── User Management ─────────────────────────────────────

// GET /users — list all users
router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT id, username, is_admin, status, created_at, last_login,
      (SELECT COUNT(*) FROM tasks WHERE user_id = users.id) as task_count,
      (SELECT COUNT(*) FROM contacts WHERE user_id = users.id) as contact_count
    FROM users ORDER BY id ASC
  `).all();
  res.json(users);
});

// POST /users — create new user (auto-generate password)
router.post('/users', (req, res) => {
  const { username } = req.body;
  if (!username || username.length < 2 || username.length > 20) {
    return res.status(400).json({ error: '用户名长度 2-20 个字符' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: '用户名已存在' });
  }
  const password = generatePassword();
  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hash);
  res.status(201).json({ id: result.lastInsertRowid, username, password });
});

// PUT /users/:id/status — enable/disable user
router.put('/users/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['active', 'disabled'].includes(status)) {
    return res.status(400).json({ error: '状态值无效' });
  }
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: '不能禁用自己的账号' });
  }
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, userId);
  res.json({ message: status === 'disabled' ? '用户已禁用' : '用户已启用' });
});

// PUT /users/:id/admin — toggle admin status
router.put('/users/:id/admin', (req, res) => {
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: '不能修改自己的管理员状态' });
  }
  const user = db.prepare('SELECT id, is_admin FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  const newStatus = user.is_admin ? 0 : 1;
  db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(newStatus, userId);
  res.json({ message: newStatus ? '已设为管理员' : '已取消管理员', is_admin: !!newStatus });
});

// PUT /users/:id/password — admin reset password
router.put('/users/:id/password', (req, res) => {
  const { new_password } = req.body;
  if (!new_password || new_password.length < 6) {
    return res.status(400).json({ error: '新密码至少 6 个字符' });
  }
  const userId = Number(req.params.id);
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, userId);
  res.json({ message: '密码已重置' });
});

// DELETE /users/:id — delete user and all their data
router.delete('/users/:id', (req, res) => {
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: '不能删除自己' });
  }
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: '用户不存在' });

  // Delete user's tasks, contacts, contact_domains, invite codes, then the user
  db.prepare('DELETE FROM tasks WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM contact_domains WHERE contact_id IN (SELECT id FROM contacts WHERE user_id = ?)').run(userId);
  db.prepare('DELETE FROM contacts WHERE user_id = ?').run(userId);
  db.prepare('UPDATE invite_codes SET used_by = NULL WHERE used_by = ?').run(userId);
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  res.json({ message: '用户已删除' });
});

// ─── Statistics ───────────────────────────────────────────

// GET /stats — system statistics
router.get('/stats', (req, res) => {
  const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  const activeUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE status = 'active'").get().count;
  const totalTasks = db.prepare('SELECT COUNT(*) as count FROM tasks').get().count;
  const todayTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE DATE(created_at) = DATE('now')").get().count;
  const weekTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE created_at >= datetime('now', '-7 days')").get().count;

  // Tasks by status
  const tasksByStatus = db.prepare(`
    SELECT status, COUNT(*) as count FROM tasks GROUP BY status
  `).all();

  // Tasks by domain (top 10)
  const tasksByDomain = db.prepare(`
    SELECT domain, COUNT(*) as count FROM tasks GROUP BY domain ORDER BY count DESC LIMIT 10
  `).all();

  // Recent registrations (last 5)
  const recentUsers = db.prepare(`
    SELECT id, username, created_at FROM users ORDER BY created_at DESC LIMIT 5
  `).all();

  // Active users (logged in within 7 days)
  const activeRecently = db.prepare(`
    SELECT COUNT(*) as count FROM users WHERE last_login >= datetime('now', '-7 days')
  `).get().count;

  res.json({
    totalUsers,
    activeUsers,
    activeRecently,
    totalTasks,
    todayTasks,
    weekTasks,
    tasksByStatus,
    tasksByDomain,
    recentUsers,
  });
});

// ─── Task Overview ────────────────────────────────────────

// GET /tasks — all tasks with user info
router.get('/tasks', (req, res) => {
  const { user_id, status, domain, q } = req.query;
  let sql = `
    SELECT t.*, u.username as owner_name
    FROM tasks t
    LEFT JOIN users u ON t.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (user_id) { sql += ' AND t.user_id = ?'; params.push(Number(user_id)); }
  if (status) { sql += ' AND t.status = ?'; params.push(status); }
  if (domain) { sql += ' AND t.domain = ?'; params.push(domain); }
  if (q) { sql += ' AND (t.title LIKE ? OR t.content LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }

  sql += ' ORDER BY t.created_at DESC LIMIT 200';

  const tasks = db.prepare(sql).all(...params);
  res.json(tasks);
});

// ─── Invite Codes ────────────────────────────────────────

// Helper: generate invite code
function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// POST /invite-codes — generate invite code(s)
router.post('/invite-codes', (req, res) => {
  const { count = 1 } = req.body;
  const num = Math.min(Math.max(1, Number(count) || 1), 20);
  const codes = [];
  const ins = db.prepare('INSERT INTO invite_codes (code, created_by) VALUES (?, ?)');
  for (let i = 0; i < num; i++) {
    let code;
    let attempts = 0;
    do {
      code = generateInviteCode();
      attempts++;
    } while (db.prepare('SELECT id FROM invite_codes WHERE code = ?').get(code) && attempts < 10);
    ins.run(code, req.user.id);
    codes.push(code);
  }
  res.status(201).json({ codes, count: codes.length });
});

// GET /invite-codes — list invite codes
router.get('/invite-codes', (req, res) => {
  const { status } = req.query;
  let sql = `
    SELECT ic.*, u.username as creator_name, u2.username as used_by_name
    FROM invite_codes ic
    LEFT JOIN users u ON ic.created_by = u.id
    LEFT JOIN users u2 ON ic.used_by = u2.id
    WHERE 1=1
  `;
  const params = [];
  if (status === 'unused') { sql += ' AND ic.used_by IS NULL'; }
  if (status === 'used') { sql += ' AND ic.used_by IS NOT NULL'; }
  sql += ' ORDER BY ic.created_at DESC LIMIT 100';
  const codes = db.prepare(sql).all(...params);
  res.json(codes);
});

// DELETE /invite-codes/:id — revoke unused invite code
router.delete('/invite-codes/:id', (req, res) => {
  const code = db.prepare('SELECT * FROM invite_codes WHERE id = ?').get(req.params.id);
  if (!code) return res.status(404).json({ error: '邀请码不存在' });
  if (code.used_by) return res.status(400).json({ error: '该邀请码已被使用，无法撤销' });
  db.prepare('DELETE FROM invite_codes WHERE id = ?').run(req.params.id);
  res.json({ message: '已撤销' });
});

module.exports = router;
