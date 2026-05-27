const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * POST /api/feishu/card-action
 * Feishu card button callback handler (supports schema 1.0 and 2.0)
 */
router.post('/', (req, res) => {
  const body = req.body;

  // 1. URL Verification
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

    console.log(`[Feishu Card] Action: ${actionType}, Task: ${taskId}, User: ${openId}`);

    if (actionType === 'completed') {
      const result = db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ? AND status != ?')
        .run('completed', new Date().toISOString(), taskId, 'completed');
      console.log(`[Feishu Card] Task #${taskId} marked completed (changed: ${result.changes})`);
      return res.json({
        toast: { type: 'success', content: '✅ 任务已标记完成，不再提醒' },
      });
    }

    if (actionType === 'remind_tomorrow') {
      console.log(`[Feishu Card] Task #${taskId} will remind again tomorrow`);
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
