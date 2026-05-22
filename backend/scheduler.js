const db = require('./db');
const { sendTaskReminder } = require('./notify');

let timeoutId = null;
let isRunning = false;
let checkCount = 0;
let started = false;

async function checkReminders() {
  if (isRunning) return;
  isRunning = true;
  checkCount++;

  try {
    const now = new Date().toISOString();

    const user = db.prepare(
      'SELECT feishu_app_id, feishu_app_secret, feishu_receive_id, feishu_receive_id_type FROM users WHERE notify_enabled = 1 AND feishu_app_id != ? AND feishu_app_secret != ? AND feishu_receive_id != ? LIMIT 1'
    ).get('', '', '');

    if (!user) return;

    const dueTasks = db.prepare(`
      SELECT t.*, c.name as contact_name, d.label as domain_label
      FROM tasks t
      LEFT JOIN contacts c ON t.contact_id = c.id
      LEFT JOIN domains d ON t.domain = d.key
      WHERE t.remind_at IS NOT NULL
        AND t.remind_at <= ?
        AND t.reminder_sent_at IS NULL
        AND t.status = 'pending'
      ORDER BY t.remind_at ASC
    `).all(now);

    for (const task of dueTasks) {
      try {
        await sendTaskReminder({
          appId: user.feishu_app_id,
          appSecret: user.feishu_app_secret,
          receiveId: user.feishu_receive_id,
          receiveIdType: user.feishu_receive_id_type || 'open_id',
        }, task);
        db.prepare('UPDATE tasks SET reminder_sent_at = ? WHERE id = ?').run(now, task.id);
        console.log(`[Scheduler] ✓ Sent reminder for task #${task.id}: ${task.title}`);
      } catch (err) {
        console.error(`[Scheduler] ✕ Failed for task #${task.id}: ${err.message}`);
        // 发送失败不标记已发送，下次轮询自动重试
        // 超过24小时仍未发送成功则放弃，防止无限重试
        const remindAtMs = new Date(task.remind_at).getTime();
        if (Date.now() - remindAtMs > 24 * 3600 * 1000) {
          db.prepare('UPDATE tasks SET reminder_sent_at = ? WHERE id = ?').run(now, task.id);
          console.log(`[Scheduler] ⚠ Task #${task.id} overdue >24h, giving up`);
        }
      }
    }
  } catch (err) {
    console.error(`[Scheduler] Error: ${err.message}`);
  } finally {
    isRunning = false;
  }
}

function scheduleNext(intervalMs) {
  timeoutId = setTimeout(async () => {
    await checkReminders();
    scheduleNext(intervalMs);
  }, intervalMs);
}

function startScheduler(intervalMs = 30000) {
  if (started) return;
  started = true;

  console.log(`[Scheduler] Started (checking every ${intervalMs / 1000}s)`);
  checkReminders().then(() => {
    scheduleNext(intervalMs);
  }).catch(err => {
    console.error('[Scheduler] Initial check error:', err.message);
    scheduleNext(intervalMs);
  });
}

function stopScheduler() {
  if (timeoutId) {
    clearTimeout(timeoutId);
    timeoutId = null;
    started = false;
  }
}

function resetReminder(taskId) {
  db.prepare('UPDATE tasks SET reminder_sent_at = NULL WHERE id = ?').run(taskId);
}

module.exports = { startScheduler, stopScheduler, checkReminders, resetReminder };
