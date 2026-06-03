const db = require('./db');
const { sendTaskReminder } = require('./notify');

let timeoutId = null;
let isRunning = false;
let checkCount = 0;
let started = false;

/**
 * Schema B (2026-06-03 fix): remind_at is a UTC ISO string.
 * - Trigger condition: status=pending AND remind_at date <= today_utc AND current_utc_HHMM >= remind_at_HHMM AND (last_daily_remind_date IS NULL OR < today_utc)
 * - "Daily repeat": once sent today, won't send again until tomorrow
 */

function getUtcDateStr(d) {
  return d.toISOString().slice(0, 10);
}

function getUtcHHMM(d) {
  return d.toISOString().slice(11, 16);
}

function getRemindAtUtcHHMM(remindAtStr) {
  return new Date(remindAtStr).toISOString().slice(11, 16);
}

function getRemindAtUtcDate(remindAtStr) {
  return new Date(remindAtStr).toISOString().slice(0, 10);
}

function getUtcNowSql() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

async function checkReminders() {
  if (isRunning) return;
  isRunning = true;
  checkCount++;

  // Watchdog: if a single check takes longer than 25s, force-release isRunning
  // so the next 30s cycle isn't blocked forever by a hung sendTaskReminder.
  let watchdogFired = false;
  const watchdog = setTimeout(() => {
    watchdogFired = true;
    console.error('[Scheduler] WATCHDOG: checkReminders exceeded 25s, force-releasing isRunning lock');
    isRunning = false;
  }, 25000);

  try {
    const now = new Date();
    const todayStr = getUtcDateStr(now);
    const currentHHMM = getUtcHHMM(now);

    const user = db.prepare(
      'SELECT feishu_app_id, feishu_app_secret, feishu_receive_id, feishu_receive_id_type FROM users WHERE notify_enabled = 1 AND feishu_app_id != ? AND feishu_app_secret != ? AND feishu_receive_id != ? LIMIT 1'
    ).get('', '', '');

    if (!user) return;

    // Filter 1: pending + has remind_at + not yet reminded today
    const candidates = db.prepare(`
      SELECT t.*, c.name as contact_name, d.label as domain_label
      FROM tasks t
      LEFT JOIN contacts c ON t.contact_id = c.id
      LEFT JOIN domains d ON t.domain = d.key
      WHERE t.status = 'pending'
        AND t.remind_at IS NOT NULL
        AND (t.last_daily_remind_date IS NULL OR t.last_daily_remind_date < ?)
      ORDER BY t.remind_at ASC
    `).all(todayStr);

    for (const task of candidates) {
      try {
        const remindDate = getRemindAtUtcDate(task.remind_at);
        const remindHHMM = getRemindAtUtcHHMM(task.remind_at);

        // Filter 2: remind_at's UTC date must be <= today_utc
        // (otherwise it's a future-dated task, don't trigger yet)
        if (remindDate > todayStr) {
          continue;
        }
        // Filter 3: current UTC HH:MM must be >= remind_at HH:MM
        if (currentHHMM < remindHHMM) {
          continue;
        }
      } catch (e) {
        continue;
      }

      // Retry up to 3 times with exponential backoff (1s, 2s, 4s)
      let lastErr = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await sendTaskReminder({
            appId: user.feishu_app_id,
            appSecret: user.feishu_app_secret,
            receiveId: user.feishu_receive_id,
            receiveIdType: user.feishu_receive_id_type || 'open_id',
          }, task);
          db.prepare('UPDATE tasks SET last_daily_remind_date = ?, reminder_sent_at = ? WHERE id = ?')
            .run(todayStr, getUtcNowSql(), task.id);
          console.log('[Scheduler] Daily reminder sent for task #' + task.id + ': ' + task.title + ' (' + todayStr + ' UTC)' + (attempt > 1 ? ' [attempt ' + attempt + ']' : ''));
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          console.error('[Scheduler] Failed for task #' + task.id + ' (attempt ' + attempt + '): ' + err.message);
          if (attempt < 3) {
            await new Promise(r => setTimeout(r, Math.pow(2, attempt - 1) * 1000));
          }
        }
      }
      if (lastErr) {
        console.error('[Scheduler] Giving up on task #' + task.id + ' after 3 attempts');
      }
    }
  } catch (err) {
    console.error('[Scheduler] Error: ' + err.message);
  } finally {
    if (!watchdogFired) {
      clearTimeout(watchdog);
      isRunning = false;
    }
  }
}

function scheduleNext(intervalMs) {
  timeoutId = setTimeout(async () => {
    await checkReminders();
    scheduleNext(intervalMs);
  }, intervalMs);
}

function startScheduler(intervalMs) {
  if (started) return;
  started = true;
  intervalMs = intervalMs || 30000;

  console.log('[Scheduler] Started (checking every ' + (intervalMs / 1000) + 's, UTC-based, future-date guarded)');
  checkReminders().then(function () {
    scheduleNext(intervalMs);
  }).catch(function (err) {
    console.error('[Scheduler] Initial check error: ' + err.message);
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

module.exports = { startScheduler: startScheduler, stopScheduler: stopScheduler, checkReminders: checkReminders, resetReminder: resetReminder };
