const express = require('express');
const crypto = require('crypto');
const db = require('../db');

const router = express.Router();

const RATE_LIMIT_PER_MINUTE = 120;
const WINDOW_MS = 60 * 1000;
const rateBuckets = new Map(); // keyId -> { count, windowStart }

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getDomainLabels() {
  return db.prepare('SELECT label FROM domains ORDER BY sort_order ASC').all().map(d => d.label);
}

function toUTC(remind_at) {
  if (!remind_at) return null;
  if (remind_at.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(remind_at)) {
    return new Date(remind_at).toISOString();
  }
  return new Date(remind_at + '+08:00').toISOString();
}

function allowRate(keyId) {
  const now = Date.now();
  let bucket = rateBuckets.get(keyId);
  if (!bucket || now - bucket.windowStart >= WINDOW_MS) {
    bucket = { count: 0, windowStart: now };
    rateBuckets.set(keyId, bucket);
  }
  bucket.count += 1;
  return bucket.count <= RATE_LIMIT_PER_MINUTE;
}

function extractApiKey(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token.startsWith('tdl_')) return token;
  }
  const headerKey = req.headers['x-api-key'];
  if (headerKey && String(headerKey).trim().startsWith('tdl_')) {
    return String(headerKey).trim();
  }
  return null;
}

function apiKeyAuth(req, res, next) {
  const rawKey = extractApiKey(req);
  if (!rawKey) {
    return res.status(401).json({ error: '缺少 API Key，请使用 Authorization: Bearer tdl_xxx 或 X-API-Key 头' });
  }

  const row = db.prepare(
    'SELECT id, user_id, name, revoked FROM api_keys WHERE key_hash = ?'
  ).get(sha256(rawKey));

  if (!row || row.revoked) {
    return res.status(401).json({ error: 'API Key 无效或已吊销' });
  }

  if (!allowRate(row.id)) {
    return res.status(429).json({ error: `请求过于频繁，每分钟最多 ${RATE_LIMIT_PER_MINUTE} 次` });
  }

  db.prepare('UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?').run(row.id);

  req.apiKeyId = row.id;
  req.apiKeyName = row.name;
  req.user = { id: row.user_id };
  next();
}

router.use(apiKeyAuth);

// Identify current key
router.get('/me', (req, res) => {
  res.json({
    key_id: req.apiKeyId,
    name: req.apiKeyName,
    user_id: req.user.id,
    rate_limit_per_minute: RATE_LIMIT_PER_MINUTE,
  });
});

// List todos (archived=1 → history library; default → active list only)
router.get('/todos', (req, res) => {
  const { domain, status, priority, search, sort, limit = 100, offset = 0, archived } = req.query;
  const wantArchived = archived === '1' || archived === 'true';
  let sql = `
    SELECT t.*, c.name as contact_name, c.domain as contact_domain
    FROM tasks t
    LEFT JOIN contacts c ON t.contact_id = c.id
    WHERE t.user_id = ?
  `;
  const params = [req.user.id];

  sql += wantArchived ? ' AND t.archived = 1' : ' AND t.archived = 0';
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

  const sortCol = sort === 'updated_at' ? 't.updated_at' : 't.created_at';
  sql += ' ORDER BY ' + sortCol + ' DESC LIMIT ? OFFSET ?';
  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);
  const parsedOffset = Math.max(parseInt(offset, 10) || 0, 0);
  params.push(parsedLimit, parsedOffset);

  const tasks = db.prepare(sql).all(...params);
  res.json({ items: tasks, count: tasks.length });
});

// Create todo
router.post('/todos', (req, res) => {
  const { title, content = '', domain = '个人事项', contact_id, remind_at, priority = 'normal' } = req.body || {};
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: '标题不能为空' });
  }
  const cleanTitle = String(title).trim().slice(0, 200);
  const cleanContent = String(content || '').slice(0, 5000);
  const cleanPriority = ['low', 'normal', 'high'].includes(priority) ? priority : 'normal';

  const validDomains = getDomainLabels();
  if (!validDomains.includes(domain)) {
    return res.status(400).json({ error: '无效的工作域', valid_domains: validDomains });
  }

  if (contact_id) {
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ?').get(contact_id, req.user.id);
    if (!contact) return res.status(400).json({ error: '关系人不存在' });
  }

  const utcRemindAt = toUTC(remind_at);
  const result = db.prepare(`
    INSERT INTO tasks (user_id, title, content, domain, contact_id, remind_at, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, cleanTitle, cleanContent, domain, contact_id || null, utcRemindAt, cleanPriority);

  const task = db.prepare(`
    SELECT t.*, c.name as contact_name
    FROM tasks t
    LEFT JOIN contacts c ON t.contact_id = c.id
    WHERE t.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(task);
});

// Update todo
router.put('/todos/:id', (req, res) => {
  const { title, content, domain, contact_id, remind_at, status, priority } = req.body || {};
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: '任务不存在' });

  if (title !== undefined && (!title || !String(title).trim())) {
    return res.status(400).json({ error: '标题不能为空' });
  }
  if (domain !== undefined && domain !== null && !getDomainLabels().includes(domain)) {
    return res.status(400).json({ error: '无效的工作域', valid_domains: getDomainLabels() });
  }
  if (status !== undefined && status !== null && !['pending', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: '无效的状态，可用值：pending / completed / cancelled' });
  }
  if (priority !== undefined && priority !== null && !['low', 'normal', 'high'].includes(priority)) {
    return res.status(400).json({ error: '无效的优先级，可用值：low / normal / high' });
  }

  const newRemindAt = remind_at !== undefined ? toUTC(remind_at) : existing.remind_at;

  // Maintain history-archive fields on status transitions
  const effectiveStatus = status || existing.status;
  let completedAt = existing.completed_at;
  let archived = existing.archived;
  let archivedAt = existing.archived_at;
  if (effectiveStatus !== existing.status) {
    if (effectiveStatus === 'completed') {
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
    title !== undefined && title !== null ? String(title).trim().slice(0, 200) : null,
    content !== undefined && content !== null ? String(content).slice(0, 5000) : null,
    domain || null,
    contact_id !== undefined ? (contact_id || null) : existing.contact_id,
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

// Delete todo
router.delete('/todos/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: '任务不存在' });
  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: '已删除', id: Number(req.params.id) });
});

module.exports = router;
