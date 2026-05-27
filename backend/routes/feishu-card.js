const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * POST /api/feishu/card-action
 * Feishu card button callback handler
 */
router.post('/', (req, res) => {
  const body = req.body;

  // 1. URL Verification (飞书首次配置时的 challenge 验证)
  if (body.type === 'url_verification') {
    console.log('[Feishu Card] URL verification challenge received');
    return res.json({ challenge: body.challenge });
  }

  // 2. Card action callback
  try {
    const action = body.action;
    if (!action || !action.value) {
      console.log('[Feishu Card] No action value, ignoring');
      return res.json({});
    }

    const { task_id, action: actionType } = action.value;
    const openId = body.open_id;

    console.log(`[Feishu Card] Action: ${actionType}, Task: ${task_id}, User: ${openId}`);

    if (actionType === 'completed') {
      // Mark task as completed — no more reminders
      db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?')
        .run('completed', new Date().toISOString(), task_id);
      console.log(`[Feishu Card] Task #${task_id} marked completed`);

      return res.json({
        toast: { type: 'success', content: '✅ 任务已标记完成，不再提醒' },
      });
    }

    if (actionType === 'remind_tomorrow') {
      // "待完成" — do nothing, scheduler will remind again tomorrow
      // (scheduler checks last_daily_remind_date < today)
      console.log(`[Feishu Card] Task #${task_id} acknowledged, will remind again tomorrow`);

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
