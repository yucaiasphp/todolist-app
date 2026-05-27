const db = require('./db');
const { sendTaskReminder } = require('./notify');

let timeoutId = null;
let isRunning = false;
let checkCount = 0;
let started = false;

/**
 * Get Beijing date string (YYYY-MM-DD) from a Date or ISO string
 */
function getBeijingDate(dateInput) {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  // UTC+8
  const offset = 8 * 60 * 60 * 1000;
  return new Date(d.getTime() + offset).toISOString().slice(0, 10);
}

/**
 * Get current Beijing time as ISO-like string (for DB storage)
 */
function getBeijingNow() {
  const offset = 8 * 60 * 60 * 1000;
  return new Date(Date.now() + offset).toISOString().replace('T', ' ').slice(0, 19);
}

async function checkReminders() {
  if (isRunning) return;
  isRunning = true;
  checkCount++;

  try {
    const now = new Date();
    const todayStr = getBeijingDate(now);
    // Current time as HH:MM for comparison with remind_at time portion
    const offset = 8 * 60 * 60 * 1000;
    const beijingNow = new Date(now.getTime() + offset);
    const currentHHMM = beijingNow.toISOString().slice(11, 16); // "HH:MM"

    const user = db.prepare(
      'SELECT feishu_app_id, feishu_app_secret, feishu_receive_id, feishu_receive_id_type FROM users WHERE notify_enabled = 1 AND feishu_app_id != ? AND feishu_app_secret != ? AND feishu_receive_id != ? LIMIT 1'
    ).get('', '', '');

    if (!user) return;

    // Find tasks that need daily reminder:
    // - status = 'pending'
    // - remind_at is set
    // - last_daily_remind_date < today (or NULL)
    // - current time >= remind_at's time portion (HH:MM)
    const dueTasks = db.prepare(`
      SELECT t.*, c.name as contact_name, d.label as domain_label
      FROM tasks t
      LEFT JOIN contacts c ON t.contact_id = c.id
      LEFT JOIN domains d ON t.domain = d.key
      WHERE t.status = 'pending'
        AND t.remind_at IS NOT NULL
        AND (t.last_daily_remind_date IS NULL OR t.last_daily_remind_date < ?)
      ORDER BY t.remind_at ASC
    `).all(todayStr);

    for (const task of dueTasks) {
      // Check if current time >= remind_at time portion
      try {
        const remindAtStr = task.remind_at; // "YYYY-MM-DD HH:MM:SS" or ISO
        const remindHHMM = remindAtStr.slice(11, 16); // "HH:MM"
        if (currentHHMM < remindHHMM) {
          continue; // Not yet time today
        }
      } catch (e) {
        // If we can't parse, skip
        continue;
      }

      try {
        await sendTaskReminder({
          appId: user.feishu_app_id,
          appSecret: user.feishu_app_secret,
          receiveId: user.feishu_receive_id,
          receiveIdType: user.feishu_receive_id_type || 'open_id',
        }, task);
        db.prepare('UPDATE tasks SET last_daily_remind_date = ?, reminder_sent_at = ? WHERE id = ?')
          .run(todayStr, getBeijingNow(), task.id);
        console.log(`[Scheduler] ✓ Daily reminder sent for task #${task.id}: ${task.title} (${todayStr})`);
      } catch (err) {
        console.error(`[Scheduler] ✕ Failed for task #${task.id}: ${err.message}`);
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
  db.prepare('UPDATE tasks SET reminder_sent_at = NULL, last_daily_remind_date = NULL WHERE id = ?').run(taskId);
}

module.exports = { startScheduler, stopScheduler, checkReminders, resetReminder };
