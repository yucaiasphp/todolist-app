const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../db');

/**
 * POST /api/feishu/card-action
 * Feishu card button callback handler (supports schema 1.0 and 2.0)
 *
 * Security: validates operator's open_id against task owner's open_id mapping
 * (configured in user settings). If user has feishu_encrypt_key configured,
 * additionally validates HMAC signature on the request.
 */
router.post('/', (req, res) => {
  const body = req.body;

  // 1. URL Verification (no auth required, but should still check signature if key set)
  if (body.type === 'url_verification') {
    console.log('[Feishu Card] URL verification challenge received');
    return res.json({ challenge: body.challenge });
  }

  try {
    // Schema 2.0: action is at body.event.action
    // Schema 1.0: action is at body.action
    const action = (body.event && body.event.action) || body.action;
    if (!action || !action.value) {
      console.log('[Feishu Card] No action value found');
      return res.json({});
    }

    // Safety parse: may be string or object
    let value;
    if (typeof action.value === 'string') {
      try { value = JSON.parse(action.value); } catch (e) {
        console.log('[Feishu Card] Failed to parse value:', action.value);
        return res.json({});
      }
    } else {
      value = action.value;
    }

    const taskId = value.task_id;
    const actionType = value.action;
    const openId = (body.event && body.event.operator) ? body.event.operator.open_id : body.open_id;

    if (!taskId || !actionType) {
      console.log('[Feishu Card] Missing task_id or action');
      return res.json({});
    }

    // Look up task and its owner
    const task = db.prepare('SELECT id, user_id FROM tasks WHERE id = ?').get(taskId);
    if (!task) {
      console.log('[Feishu Card] Task not found:', taskId);
      return res.json({});
    }

    // Look up task owner
    const owner = db.prepare('SELECT id, username, feishu_open_id, feishu_encrypt_key FROM users WHERE id = ?').get(task.user_id);
    if (!owner) {
      console.log('[Feishu Card] Task owner not found');
      return res.json({});
    }

    // ── Security Check 1: HMAC signature (if encrypt_key is configured) ──
    if (owner.feishu_encrypt_key) {
      const timestamp = req.headers['x-lark-request-timestamp'];
      const nonce = req.headers['x-lark-request-nonce'];
      const signature = req.headers['x-lark-signature'];
      if (!timestamp || !nonce || !signature) {
        console.log('[Feishu Card] Missing signature headers');
        return res.status(401).json({ error: 'unauthorized' });
      }
      // Timestamp must be within 5 minutes (replay protection)
      const now = Math.floor(Date.now() / 1000);
      if (Math.abs(now - parseInt(timestamp)) > 300) {
        console.log('[Feishu Card] Signature timestamp expired');
        return res.status(401).json({ error: 'unauthorized' });
      }
      // Compute HMAC-SHA256 over timestamp + nonce + raw body
      const rawBody = JSON.stringify(body);
      const hmac = crypto.createHmac('sha256', owner.feishu_encrypt_key);
      hmac.update(timestamp + nonce + rawBody);
      const expected = hmac.digest('base64');
      if (expected !== signature) {
        console.log('[Feishu Card] Signature mismatch');
        return res.status(401).json({ error: 'unauthorized' });
      }
    }

    // ── Security Check 2: operator open_id must match owner ──
    if (owner.feishu_open_id) {
      if (openId !== owner.feishu_open_id) {
        console.log('[Feishu Card] IDOR blocked: operator=' + openId + ', owner=' + owner.feishu_open_id);
        return res.status(403).json({ error: 'forbidden' });
      }
    } else {
      // No feishu_open_id configured for this user — allow only if the user is the
      // sole owner of the system (i.e., no other users exist). This is a soft fallback
      // for single-user deployments. In multi-user setups the operator mapping MUST
      // be configured.
      const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
      if (userCount > 1) {
        console.log('[Feishu Card] Multi-user system but task owner has no feishu_open_id — refusing');
        return res.status(403).json({ error: 'owner feishu_open_id not configured' });
      }
      // Single-user system: allow (backward compat)
    }

    console.log('[Feishu Card] Action: ' + actionType + ', Task: ' + taskId + ', User: ' + openId + ', Owner: ' + owner.username);

    if (actionType === 'completed') {
      const result = db.prepare(`UPDATE tasks SET status = ?, completed_at = ?, updated_at = ? WHERE id = ? AND status != ?`)
        .run('completed', new Date().toISOString().replace('T', ' ').slice(0, 19), new Date().toISOString(), taskId, 'completed');
      console.log('[Feishu Card] Task #' + taskId + ' marked completed (changed: ' + result.changes + ')');
      return res.json({
        toast: { type: 'success', content: '✅ 任务已标记完成，不再提醒' },
      });
    }

    if (actionType === 'remind_tomorrow') {
      console.log('[Feishu Card] Task #' + taskId + ' will remind again tomorrow');
      return res.json({
        toast: { type: 'info', content: '⏰ 明天同一时间再提醒' },
      });
    }

    return res.json({});
  } catch (err) {
    console.error('[Feishu Card] Error:', err.message);
    return res.json({});
  }
});

module.exports = router;
