const https = require('https');

// Per-appId token cache (prevents token cross-contamination between users)
const tokenCacheMap = new Map();

/**
 * Get tenant_access_token (cached per appId)
 */
async function getTenantToken(appId, appSecret) {
  const cached = tokenCacheMap.get(appId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }

  const body = JSON.stringify({ app_id: appId, app_secret: appSecret });

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'open.feishu.cn',
      path: '/open-apis/auth/v3/tenant_access_token/internal',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      timeout: 10000, // 10s connect timeout
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.code === 0) {
            tokenCacheMap.set(appId, {
              token: json.tenant_access_token,
              expiresAt: Date.now() + (json.expire - 300) * 1000,
            });
            resolve(json.tenant_access_token);
          } else {
            reject(new Error(`Token error: ${json.msg}`));
          }
        } catch (e) {
          reject(new Error(`Invalid response: ${data}`));
        }
      });
    });
    req.setTimeout(10000, () => { req.destroy(new Error('Feishu API timeout (10s)')); });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Feishu API timeout')));
    req.write(body);
    req.end();
  });
}

/**
 * Send a message via Feishu Bot API
 */
async function sendFeishuMessage({ appId, appSecret, receiveId, receiveIdType, msgType, content }) {
  const token = await getTenantToken(appId, appSecret);
  const body = JSON.stringify({
    receive_id: receiveId,
    msg_type: msgType,
    content: typeof content === 'string' ? content : JSON.stringify(content),
  });

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'open.feishu.cn',
      path: `/open-apis/im/v1/messages?receive_id_type=${receiveIdType}`,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
      timeout: 10000,
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.code === 0) {
            resolve(json.data);
          } else {
            reject(new Error(`Send error: ${json.msg}`));
          }
        } catch (e) {
          reject(new Error(`Invalid response: ${data}`));
        }
      });
    });
    req.setTimeout(10000, () => { req.destroy(new Error('Feishu API timeout (10s)')); });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Feishu API timeout')));
    req.write(body);
    req.end();
  });
}

/**
 * Send a task reminder card to Feishu (with action buttons)
 */
async function sendTaskReminder(config, task) {
  const domainLabel = task.domain_label || task.domain;
  const priorityMap = { high: '🔴 高', low: '⚪ 低', normal: '🔵 中' };
  const priorityLabel = priorityMap[task.priority] || task.priority;
  const contactInfo = task.contact_name ? `\n👤 关系人：${task.contact_name}` : '';

  // Format remind_at to Beijing time (UTC+8)
  let remindAtStr = task.remind_at;
  try {
    const d = new Date(task.remind_at);
    const beijing = new Date(d.getTime() + 8 * 60 * 60 * 1000);
    remindAtStr = beijing.toISOString().replace('T', ' ').slice(0, 16);
  } catch (e) { /* keep original */ }

  const card = JSON.stringify({
    header: {
      title: { tag: 'plain_text', content: '⏰ 任务提醒' },
      template: 'amber',
    },
    elements: [
      {
        tag: 'markdown',
        content: `📋 **${task.title}**\n\n🏷️ 工作域：${domainLabel}\n⚡ 优先级：${priorityLabel}${contactInfo}\n${task.content ? `\n📝 ${task.content}` : ''}`,
      },
      {
        tag: 'note',
        elements: [
          { tag: 'plain_text', content: `提醒时间：${remindAtStr} | 每日提醒` },
        ],
      },
      {
        tag: 'action',
        actions: [
          {
            tag: 'button',
            text: { tag: 'plain_text', content: '✅ 已完成' },
            type: 'primary',
            value: { task_id: String(task.id), action: "completed" },
          },
          {
            tag: 'button',
            text: { tag: 'plain_text', content: '⏰ 待完成' },
            type: 'default',
            value: { task_id: String(task.id), action: "remind_tomorrow" },
          },
        ],
      },
    ],
  });

  return sendFeishuMessage({
    appId: config.appId,
    appSecret: config.appSecret,
    receiveId: config.receiveId,
    receiveIdType: config.receiveIdType,
    msgType: 'interactive',
    content: card,
  });
}

/**
 * Send a test message to Feishu
 */
async function sendTestMessage(config) {
  const card = JSON.stringify({
    header: {
      title: { tag: 'plain_text', content: '✅ 测试通知' },
      template: 'green',
    },
    elements: [
      {
        tag: 'markdown',
        content: 'Todolist记事本通知配置成功！\n\n当你设置的任务到达提醒时间时，会收到这样的通知。',
      },
    ],
  });

  return sendFeishuMessage({
    appId: config.appId,
    appSecret: config.appSecret,
    receiveId: config.receiveId,
    receiveIdType: config.receiveIdType,
    msgType: 'interactive',
    content: card,
  });
}

module.exports = { sendFeishuMessage, sendTaskReminder, sendTestMessage };
