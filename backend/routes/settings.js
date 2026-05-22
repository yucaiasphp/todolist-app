const express = require('express');
const db = require('../db');
const { authMiddleware } = require('./auth');

const router = express.Router();
router.use(authMiddleware);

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

module.exports = router;
