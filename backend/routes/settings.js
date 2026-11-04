const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { authMiddleware } = require('./auth');

const router = express.Router();
router.use(authMiddleware);

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function generateApiKey() {
  return 'tdl_' + crypto.randomBytes(24).toString('hex');
}

const FIELDS = ['feishu_app_id', 'feishu_app_secret', 'feishu_receive_id', 'feishu_receive_id_type', 'notify_enabled'];

// Get current user settings
router.get('/', (req, res) => {
  const user = db.prepare(`SELECT id, username, ${FIELDS.join(', ')} FROM users WHERE id = ?`).get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  res.json({
    username: user.username,
    feishu_app_id: user.feishu_app_id || '',
    feishu_app_secret: user.feishu_app_secret || '',
    feishu_receive_id: user.feishu_receive_id || '',
    feishu_receive_id_type: user.feishu_receive_id_type || 'open_id',
    notify_enabled: !!user.notify_enabled,
  });
});

// Update settings
router.put('/', (req, res) => {
  const allowed = ['feishu_app_id', 'feishu_app_secret', 'feishu_receive_id', 'feishu_receive_id_type', 'notify_enabled'];
  const sets = [];
  const params = [];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      sets.push(`${field} = ?`);
      if (field === 'notify_enabled') {
        params.push(req.body[field] ? 1 : 0);
      } else {
        params.push(req.body[field]);
      }
    }
  }

  if (sets.length === 0) return res.status(400).json({ error: '无更新内容' });

  params.push(req.user.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...params);

  const user = db.prepare(`SELECT id, username, ${FIELDS.join(', ')} FROM users WHERE id = ?`).get(req.user.id);
  res.json({
    username: user.username,
    feishu_app_id: user.feishu_app_id || '',
    feishu_app_secret: user.feishu_app_secret || '',
    feishu_receive_id: user.feishu_receive_id || '',
    feishu_receive_id_type: user.feishu_receive_id_type || 'open_id',
    notify_enabled: !!user.notify_enabled,
  });
});

// Test notification
router.post('/test-notify', async (req, res) => {
  const user = db.prepare(`SELECT ${FIELDS.join(', ')} FROM users WHERE id = ?`).get(req.user.id);
  if (!user) return res.status(404).json({ error: '用户不存在' });

  if (!user.feishu_app_id || !user.feishu_app_secret || !user.feishu_receive_id) {
    return res.status(400).json({ error: '请先完整配置飞书应用信息' });
  }

  try {
    const { sendTestMessage } = require('../notify');
    await sendTestMessage({
      appId: user.feishu_app_id,
      appSecret: user.feishu_app_secret,
      receiveId: user.feishu_receive_id,
      receiveIdType: user.feishu_receive_id_type || 'open_id',
    });
    res.json({ message: '测试消息发送成功，请检查飞书' });
  } catch (err) {
    res.status(400).json({ error: `发送失败: ${err.message}` });
  }
});

// ─── AI open API keys (per program) ───────────────────────

// List API keys (never returns full key)
router.get('/api-keys', (req, res) => {
  const keys = db.prepare(`
    SELECT id, name, key_prefix, created_at, last_used_at, revoked
    FROM api_keys
    WHERE user_id = ?
    ORDER BY id DESC
  `).all(req.user.id);
  res.json(keys);
});

// Create API key for a named AI program; full key returned only once
router.post('/api-keys', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 50);
  if (!name) return res.status(400).json({ error: '请填写 AI 程序名称' });

  const fullKey = generateApiKey();
  const keyPrefix = fullKey.slice(0, 12) + '…';

  try {
    const result = db.prepare(`
      INSERT INTO api_keys (user_id, name, key_hash, key_prefix)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, name, sha256(fullKey), keyPrefix);

    res.status(201).json({
      id: result.lastInsertRowid,
      name,
      key: fullKey,
      key_prefix: keyPrefix,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(500).json({ error: '生成密钥冲突，请重试' });
    }
    throw err;
  }
});

// Revoke (delete) API key
router.delete('/api-keys/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM api_keys WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'API Key 不存在' });
  db.prepare('DELETE FROM api_keys WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: '已吊销' });
});

module.exports = router;
