const express = require('express');
const db = require('../db');
const { authMiddleware } = require('./auth');

const router = express.Router();
router.use(authMiddleware);

// Get all domains
router.get('/', (req, res) => {
  const domains = db.prepare('SELECT id, label, sort_order, created_at FROM domains ORDER BY sort_order ASC').all();
  res.json(domains);
});

// Create domain
router.post('/', (req, res) => {
  const { label } = req.body;
  if (!label) return res.status(400).json({ error: '名称不能为空' });
  const exists = db.prepare('SELECT id FROM domains WHERE label = ?').get(label);
  if (exists) return res.status(400).json({ error: '该工作域已存在' });
  const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM domains').get().max || 0;
  const result = db.prepare('INSERT INTO domains (key, label, sort_order) VALUES (?, ?, ?)').run(label, label, maxOrder + 1);
  const domain = db.prepare('SELECT id, label, sort_order, created_at FROM domains WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(domain);
});

// Update domain
router.put('/:id', (req, res) => {
  const { label, sort_order } = req.body;
  const existing = db.prepare('SELECT * FROM domains WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '工作域不存在' });

  if (label && label !== existing.label) {
    // Check uniqueness
    const dup = db.prepare('SELECT id FROM domains WHERE label = ? AND id != ?').get(label, req.params.id);
    if (dup) return res.status(400).json({ error: '该工作域名称已存在' });
    db.prepare('UPDATE domains SET label = ?, key = ? WHERE id = ?').run(label, label, req.params.id);
    // Update tasks and contacts that reference the old label
    db.prepare('UPDATE tasks SET domain = ? WHERE domain = ?').run(label, existing.label);
    db.prepare('UPDATE contacts SET domain = ? WHERE domain = ?').run(label, existing.label);
  }
  if (sort_order !== undefined) {
    db.prepare('UPDATE domains SET sort_order = ? WHERE id = ?').run(sort_order, req.params.id);
  }

  const domain = db.prepare('SELECT id, label, sort_order, created_at FROM domains WHERE id = ?').get(req.params.id);
  res.json(domain);
});

// Delete domain
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM domains WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '工作域不存在' });
  if (existing.label === '个人事项') return res.status(400).json({ error: '不能删除"个人事项"工作域' });

  // Count tasks/contacts using this domain
  const taskCount = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE domain = ?').get(existing.label).count;
  const contactCount = db.prepare('SELECT COUNT(*) as count FROM contacts WHERE domain = ?').get(existing.label).count;

  db.prepare('DELETE FROM domains WHERE id = ?').run(req.params.id);
  res.json({ message: '已删除', taskCount, contactCount });
});

module.exports = router;
