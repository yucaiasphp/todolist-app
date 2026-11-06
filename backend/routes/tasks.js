const express = require('express');
const db = require('../db');
const { authMiddleware } = require('./auth');

const router = express.Router();

// Apply auth to all routes
router.use(authMiddleware);

function getDomainLabels() {
  return db.prepare('SELECT label FROM domains ORDER BY sort_order ASC').all().map(d => d.label);
}

/**
 * Convert remind_at to UTC ISO string.
 * If no timezone info, treat as Shanghai time (GMT+8).
 */
function toUTC(remind_at) {
  if (!remind_at) return null;
  // Already has timezone info (Z or +HH:MM)
  if (remind_at.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(remind_at)) {
    return new Date(remind_at).toISOString();
  }
  // No timezone: treat as Shanghai time (GMT+8)
  return new Date(remind_at + '+08:00').toISOString();
}

// Get all tasks with optional filters
// archived=1 → history library (archived only); otherwise → active list (archived excluded)
router.get('/', (req, res) => {
  const { domain, status, priority, search, sort, limit = 100, offset = 0, archived } = req.query;
  const wantArchived = archived === '1' || archived === 'true';
  let sql = `
    SELECT t.*, c.name as contact_name, c.domain as contact_domain
    FROM tasks t
    LEFT JOIN contacts c ON t.contact_id = c.id
    WHERE t.user_id = ?
  `;
  const params = [req.user.id];

  if (wantArchived) {
    sql += ' AND t.archived = 1';
  } else {
    sql += ' AND t.archived = 0';
  }
  if (domain && domain !== 'all') {
    sql += ' AND t.domain = ?';
    params.push(domain);
  }
  if (status) {
    sql += ' AND t.status = ?';
    params.push(status);
  }
  if (priority) {
    sql += ' AND t.priority = ?';
    params.push(priority);
  }
  if (search) {
    sql += ' AND (t.title LIKE ? OR t.content LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  // History list sorts by archive time; active list by created/updated
  if (wantArchived) {
    sql += ' ORDER BY COALESCE(t.archived_at, t.completed_at) DESC LIMIT ? OFFSET ?';
  } else {
    const sortCol = sort === 'updated_at' ? 't.updated_at' : 't.created_at';
    sql += ' ORDER BY ' + sortCol + ' DESC LIMIT ? OFFSET ?';
  }
  params.push(parseInt(limit), parseInt(offset));

  const tasks = db.prepare(sql).all(...params);
  res.json(tasks);
});

// Get single task
router.get('/:id', (req, res) => {
  const task = db.prepare(`
    SELECT t.*, c.name as contact_name
    FROM tasks t
    LEFT JOIN contacts c ON t.contact_id = c.id
    WHERE t.id = ? AND t.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  res.json(task);
});

// Create task
router.post('/', (req, res) => {
  const { title, content = '', domain = '个人事项', contact_id, remind_at, priority = 'normal' } = req.body;
  if (!title) return res.status(400).json({ error: '标题不能为空' });
  const validDomains = getDomainLabels();
  if (!validDomains.includes(domain)) return res.status(400).json({ error: '无效的工作域' });

  const utcRemindAt = toUTC(remind_at);

  const result = db.prepare(`
    INSERT INTO tasks (user_id, title, content, domain, contact_id, remind_at, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, title, content, domain, contact_id || null, utcRemindAt, priority);

  const task = db.prepare(`
    SELECT t.*, c.name as contact_name
    FROM tasks t
    LEFT JOIN contacts c ON t.contact_id = c.id
    WHERE t.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(task);
});

// Update task
router.put('/:id', (req, res) => {
  const { title, content, domain, contact_id, remind_at, status, priority } = req.body;
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: '任务不存在' });

  // Reset reminder_sent_at if remind_at changes
  const newRemindAt = remind_at !== undefined ? toUTC(remind_at) : existing.remind_at;

  // Maintain history-archive fields on status transitions
  const effectiveStatus = status || existing.status;
  let completedAt = existing.completed_at;
  let archived = existing.archived;
  let archivedAt = existing.archived_at;
  if (effectiveStatus !== existing.status) {
    if (effectiveStatus === 'completed') {
      // UTC 'YYYY-MM-DD HH:MM:SS' — same format as SQLite datetime('now')
      completedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
    } else {
      completedAt = null;
      archived = 0;
      archivedAt = null;
    }
  }

  db.prepare(`
    UPDATE tasks SET
      title = COALESCE(?, title),
      content = COALESCE(?, content),
      domain = COALESCE(?, domain),
      contact_id = ?,
      remind_at = ?,
      reminder_sent_at = CASE WHEN ? != ? THEN NULL ELSE reminder_sent_at END,
      status = COALESCE(?, status),
      priority = COALESCE(?, priority),
      completed_at = ?,
      archived = ?,
      archived_at = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `).run(
    title || null, content !== undefined ? content : null, domain || null,
    contact_id !== undefined ? contact_id : existing.contact_id,
    newRemindAt,
    newRemindAt, existing.remind_at || '',
    status || null, priority || null,
    completedAt, archived, archivedAt,
    req.params.id, req.user.id
  );

  const task = db.prepare(`
    SELECT t.*, c.name as contact_name
    FROM tasks t
    LEFT JOIN contacts c ON t.contact_id = c.id
    WHERE t.id = ? AND t.user_id = ?
  `).get(req.params.id, req.user.id);
  res.json(task);
});

// Delete task
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: '任务不存在' });
  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: '已删除' });
});

// Get stats summary
router.get('/stats/summary', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND archived = 0').get(req.user.id).count;
  const pending = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND status = 'pending' AND archived = 0").get(req.user.id).count;
  const completed = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND status = 'completed' AND archived = 0").get(req.user.id).count;
  const archived = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND archived = 1').get(req.user.id).count;
  const high = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND priority = 'high' AND status = 'pending' AND archived = 0").get(req.user.id).count;
  const upcoming = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND remind_at IS NOT NULL AND remind_at > datetime('now') AND status = 'pending' AND archived = 0").get(req.user.id).count;

  const byDomain = db.prepare(`
    SELECT domain, COUNT(*) as count FROM tasks WHERE user_id = ? AND status = 'pending' AND archived = 0 GROUP BY domain
  `).all(req.user.id);

  res.json({ total, pending, completed, archived, high, upcoming, byDomain });
});

module.exports = router;
