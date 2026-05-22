const express = require('express');
const db = require('../db');
const { authMiddleware } = require('./auth');

const router = express.Router();
router.use(authMiddleware);

// Helper: parse domains from GROUP_CONCAT result
function parseDomains(contact) {
  contact.domains = (contact.domain_csv || '').split(',').filter(Boolean);
  delete contact.domain_csv;
  return contact;
}

// Get all contacts
router.get('/', (req, res) => {
  const { domain, search } = req.query;
  let sql = `
    SELECT c.*, GROUP_CONCAT(cd.domain) as domain_csv
    FROM contacts c
    LEFT JOIN contact_domains cd ON c.id = cd.contact_id
  `;
  const params = [];
  const conditions = ['c.user_id = ?'];
  params.push(req.user.id);

  if (domain && domain !== 'all') {
    conditions.push('c.id IN (SELECT contact_id FROM contact_domains WHERE domain = ?)');
    params.push(domain);
  }
  if (search) {
    conditions.push('(c.name LIKE ? OR c.note LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  sql += ' WHERE ' + conditions.join(' AND ');
  sql += ' GROUP BY c.id ORDER BY c.name ASC';

  const contacts = db.prepare(sql).all(...params);
  res.json(contacts.map(parseDomains));
});

// Get single contact
router.get('/:id', (req, res) => {
  const contact = db.prepare(`
    SELECT c.*, GROUP_CONCAT(cd.domain) as domain_csv
    FROM contacts c
    LEFT JOIN contact_domains cd ON c.id = cd.contact_id
    WHERE c.id = ? AND c.user_id = ?
    GROUP BY c.id
  `).get(req.params.id, req.user.id);
  if (!contact) return res.status(404).json({ error: '联系人不存在' });
  res.json(parseDomains(contact));
});

// Create contact
router.post('/', (req, res) => {
  const { name, domain = '个人事项', domains, note = '' } = req.body;
  if (!name) return res.status(400).json({ error: '姓名不能为空' });

  const domainList = (domains && domains.length > 0) ? domains : [domain];

  const result = db.prepare('INSERT INTO contacts (user_id, name, domain, note) VALUES (?, ?, ?, ?)').run(req.user.id, name, domainList[0], note);
  const contactId = result.lastInsertRowid;

  const ins = db.prepare('INSERT OR IGNORE INTO contact_domains (contact_id, domain) VALUES (?, ?)');
  for (const d of domainList) {
    ins.run(contactId, d);
  }

  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(contactId);
  contact.domains = domainList;
  res.status(201).json(contact);
});

// Update contact
router.put('/:id', (req, res) => {
  const { name, domain, domains, note } = req.body;
  const existing = db.prepare('SELECT * FROM contacts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: '联系人不存在' });

  db.prepare(`
    UPDATE contacts SET
      name = COALESCE(?, name),
      domain = COALESCE(?, domain),
      note = COALESCE(?, note),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `).run(name || null, domain || null, note !== undefined ? note : null, req.params.id, req.user.id);

  // Update junction table if domains provided
  if (domains && Array.isArray(domains)) {
    db.prepare('DELETE FROM contact_domains WHERE contact_id = ?').run(req.params.id);
    const ins = db.prepare('INSERT OR IGNORE INTO contact_domains (contact_id, domain) VALUES (?, ?)');
    for (const d of domains) {
      ins.run(req.params.id, d);
    }
    // Sync primary domain
    if (domains.length > 0) {
      db.prepare('UPDATE contacts SET domain = ? WHERE id = ?').run(domains[0], req.params.id);
    }
  }

  const contact = db.prepare(`
    SELECT c.*, GROUP_CONCAT(cd.domain) as domain_csv
    FROM contacts c
    LEFT JOIN contact_domains cd ON c.id = cd.contact_id
    WHERE c.id = ? AND c.user_id = ?
    GROUP BY c.id
  `).get(req.params.id, req.user.id);
  res.json(parseDomains(contact));
});

// Delete contact
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM contacts WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: '联系人不存在' });
  db.prepare('UPDATE tasks SET contact_id = NULL WHERE contact_id = ? AND user_id = ?').run(req.params.id, req.user.id);
  db.prepare('DELETE FROM contact_domains WHERE contact_id = ?').run(req.params.id);
  db.prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: '已删除' });
});

module.exports = router;
