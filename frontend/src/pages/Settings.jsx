import React, { useState, useEffect } from 'react';
import { useStore } from '../store';
import * as api from '../api';

export default function Settings() {
  const { settings, fetchSettings, updateSettings, testWebhook } = useStore();
  const [form, setForm] = useState({
    feishu_app_id: '',
    feishu_app_secret: '',
    feishu_receive_id: '',
    feishu_receive_id_type: 'open_id',
    notify_enabled: false,
  });
  const [loading, setLoading] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [saved, setSaved] = useState(false);
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    fetchSettings().then(s => {
      setForm({
        feishu_app_id: s.feishu_app_id || '',
        feishu_app_secret: s.feishu_app_secret || '',
        feishu_receive_id: s.feishu_receive_id || '',
        feishu_receive_id_type: s.feishu_receive_id_type || 'open_id',
        notify_enabled: s.notify_enabled,
      });
    });
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setSaved(false);
    try {
      await updateSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      alert(err.response?.data?.error || '保存失败');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    setTestResult(null);
    try {
      const res = await testWebhook();
      setTestResult({ success: true, message: res.message });
    } catch (err) {
      setTestResult({ success: false, message: err.response?.data?.error || '发送失败' });
    }
  };

  const isConfigComplete = form.feishu_app_id && form.feishu_app_secret && form.feishu_receive_id;

  return (
    <div style={{ maxWidth: 640 }}>
      {/* Feishu Bot API config */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <span className="card-title">飞书通知配置</span>
        </div>
        <div className="card-body">
          <div style={{ marginBottom: 16, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
            <p style={{ marginBottom: 8 }}>配置步骤：</p>
            <ol style={{ paddingLeft: 20, margin: 0 }}>
              <li>前往 <a href="https://open.feishu.cn/app" target="_blank" rel="noopener" style={{ color: 'var(--accent-500)' }}>飞书开放平台</a> 创建应用（或使用已有应用）</li>
              <li>在应用的 <strong>凭证与基础信息</strong> 页获取 App ID 和 App Secret</li>
              <li>在 <strong>权限管理</strong> 中开启 <code>im:message:send_as_bot</code> 权限</li>
              <li>将应用发布上线（或创建测试版本）</li>
              <li>获取你的飞书 <strong>open_id</strong>（可通过飞书API调试台获取）</li>
            </ol>
          </div>

          <div className="form-group">
            <label className="form-label">App ID</label>
            <input
              type="text"
              className="form-input"
              value={form.feishu_app_id}
              onChange={e => setForm({ ...form, feishu_app_id: e.target.value })}
              placeholder="cli_xxxxxxxxxx"
            />
          </div>

          <div className="form-group">
            <label className="form-label">App Secret</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showSecret ? 'text' : 'password'}
                className="form-input"
                value={form.feishu_app_secret}
                onChange={e => setForm({ ...form, feishu_app_secret: e.target.value })}
                placeholder="xxxxxxxxxxxxxxxxxx"
                style={{ paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowSecret(!showSecret)}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                {showSecret ? '隐藏' : '显示'}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">接收 ID 类型</label>
            <select
              className="form-select"
              value={form.feishu_receive_id_type}
              onChange={e => setForm({ ...form, feishu_receive_id_type: e.target.value })}
            >
              <option value="open_id">open_id（用户）</option>
              <option value="chat_id">chat_id（群聊）</option>
              <option value="user_id">user_id（用户ID）</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">接收 ID</label>
            <input
              type="text"
              className="form-input"
              value={form.feishu_receive_id}
              onChange={e => setForm({ ...form, feishu_receive_id: e.target.value })}
              placeholder={
                form.feishu_receive_id_type === 'open_id' ? 'ou_xxxxxxxxxx' :
                form.feishu_receive_id_type === 'chat_id' ? 'oc_xxxxxxxxxx' :
                'xxxxxxxxxx'
              }
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              {form.feishu_receive_id_type === 'open_id' && '在飞书开放平台 API 调试台可获取你的 open_id'}
              {form.feishu_receive_id_type === 'chat_id' && '在飞书群设置页面可获取群聊 chat_id'}
              {form.feishu_receive_id_type === 'user_id' && '你的飞书用户 ID'}
            </div>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.notify_enabled}
                onChange={e => setForm({ ...form, notify_enabled: e.target.checked })}
                style={{ width: 16, height: 16, cursor: 'pointer' }}
              />
              <span style={{ fontSize: 14, fontWeight: 500 }}>启用提醒通知</span>
            </label>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, marginLeft: 26 }}>
              开启后，到达提醒时间的任务会自动发送飞书通知
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
              {loading ? '保存中...' : '保存配置'}
            </button>
            <button
              className="btn"
              onClick={handleTest}
              disabled={!isConfigComplete}
              style={!isConfigComplete ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
            >
              发送测试消息
            </button>
            {saved && (
              <span style={{ alignSelf: 'center', fontSize: 13, color: 'var(--green)' }}>
                ✓ 已保存
              </span>
            )}
          </div>

          {testResult && (
            <div style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 'var(--radius)',
              fontSize: 13,
              background: testResult.success ? 'var(--green-bg)' : 'var(--red-bg)',
              color: testResult.success ? 'var(--green)' : 'var(--red)',
              border: `1px solid ${testResult.success ? 'rgba(22,163,74,0.15)' : 'rgba(220,38,38,0.15)'}`,
            }}>
              {testResult.success ? '✓ ' : '✕ '}{testResult.message}
            </div>
          )}
        </div>
      </div>

      {/* AI open API keys */}
      <AiApiKeysCard />

      {/* Account info */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <span className="card-title">账号信息</span>
        </div>
        <div className="card-body">
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            <div style={{ marginBottom: 8 }}>
              <span style={{ color: 'var(--text-muted)', display: 'inline-block', width: 80 }}>用户名：</span>
              <strong>{settings?.username || '...'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)', display: 'inline-block', width: 80 }}>通知状态：</span>
              <span style={{ color: form.notify_enabled ? 'var(--green)' : 'var(--text-muted)' }}>
                {form.notify_enabled ? '已启用' : '未启用'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Change password */}
      <ChangePasswordCard />
    </div>
  );
}

function ChangePasswordCard() {
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [newPwd2, setNewPwd2] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (!oldPwd || !newPwd) { setMsg({ ok: false, text: '请填写原密码和新密码' }); return; }
    if (newPwd.length < 6) { setMsg({ ok: false, text: '新密码至少 6 个字符' }); return; }
    if (newPwd !== newPwd2) { setMsg({ ok: false, text: '两次新密码不一致' }); return; }
    if (oldPwd === newPwd) { setMsg({ ok: false, text: '新密码不能与原密码相同' }); return; }
    setLoading(true);
    try {
      await api.changePassword(oldPwd, newPwd);
      setMsg({ ok: true, text: '密码修改成功，下次登录请使用新密码' });
      setOldPwd(''); setNewPwd(''); setNewPwd2('');
    } catch (err) {
      setMsg({ ok: false, text: err.response?.data?.error || '修改失败' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">修改密码</span>
      </div>
      <div className="card-body">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">原密码</label>
            <input type="password" className="form-input" value={oldPwd} onChange={e => setOldPwd(e.target.value)} placeholder="输入当前密码" />
          </div>
          <div className="form-group">
            <label className="form-label">新密码</label>
            <input type="password" className="form-input" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="至少 6 个字符" />
          </div>
          <div className="form-group">
            <label className="form-label">确认新密码</label>
            <input type="password" className="form-input" value={newPwd2} onChange={e => setNewPwd2(e.target.value)} placeholder="再次输入新密码" />
          </div>
          {msg && (
            <div style={{
              marginBottom: 12, padding: '8px 12px', borderRadius: 'var(--radius)', fontSize: 13,
              background: msg.ok ? 'var(--green-bg)' : 'var(--red-bg)',
              color: msg.ok ? 'var(--green)' : 'var(--red)',
              border: `1px solid ${msg.ok ? 'rgba(22,163,74,0.15)' : 'rgba(220,38,38,0.15)'}`,
            }}>
              {msg.ok ? '✓ ' : '✕ '}{msg.text}
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? '修改中...' : '修改密码'}
          </button>
        </form>
      </div>
    </div>
  );
}

function AiApiKeysCard() {
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [freshKey, setFreshKey] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [showUsage, setShowUsage] = useState(false);

  const BASE_URL = 'https://todo.asphp.xyz/api/ai';

  const loadKeys = async () => {
    setLoading(true);
    try {
      const list = await api.getApiKeys();
      setKeys(list);
    } catch (err) {
      setError(err.response?.data?.error || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadKeys(); }, []);

  const handleCreate = async () => {
    setError('');
    if (!name.trim()) { setError('请填写 AI 程序名称'); return; }
    setCreating(true);
    try {
      const created = await api.createApiKey(name.trim());
      setFreshKey(created);
      setName('');
      setCopied(false);
      await loadKeys();
    } catch (err) {
      setError(err.response?.data?.error || '创建失败');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id, keyName) => {
    if (!window.confirm(`确定吊销「${keyName}」的 API Key？吊销后对应程序将立即无法访问。`)) return;
    try {
      await api.deleteApiKey(id);
      await loadKeys();
    } catch (err) {
      setError(err.response?.data?.error || '吊销失败');
    }
  };

  const copyKey = async () => {
    if (!freshKey?.key) return;
    try {
      await navigator.clipboard.writeText(freshKey.key);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('复制失败，请手动选择复制');
    }
  };

  const usageExample = [
    `curl -X POST ${BASE_URL}/todos \\`,
    `  -H "Authorization: Bearer ${freshKey?.key || 'tdl_你的密钥'}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"title":"写入一条待办","domain":"个人事项","priority":"normal"}'`,
    '',
    '# 其他接口：',
    `# GET    ${BASE_URL}/todos          列表`,
    `# PUT    ${BASE_URL}/todos/:id      更新（status: pending/completed/cancelled）`,
    `# DELETE ${BASE_URL}/todos/:id      删除`,
  ].join('\n');

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <span className="card-title">AI 开放接口</span>
      </div>
      <div className="card-body">
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8, marginBottom: 16 }}>
          <p style={{ marginBottom: 6 }}>
            为不同的 AI 程序创建独立 API Key，即可远程读写/删除你的待办。
            密钥仅创建时完整显示一次，服务器只保存哈希；可随时吊销单个程序的权限。
          </p>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            接口地址：<code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-600)' }}>{BASE_URL}</code>
            <span style={{ marginLeft: 12 }}>限流：120 次/分钟 · 仅 HTTPS</span>
          </div>
        </div>

        {freshKey && (
          <div style={{
            marginBottom: 16, padding: '12px 14px', borderRadius: 'var(--radius)',
            background: 'var(--amber-bg)', border: '1px solid rgba(217,119,6,0.25)',
          }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--amber)', marginBottom: 8 }}>
              「{freshKey.name}」密钥创建成功 — 仅显示一次，请立即复制保存
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <input
                readOnly
                value={freshKey.key}
                style={{
                  flex: 1, fontFamily: 'var(--font-mono)', fontSize: 12, padding: '8px 10px',
                  border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                  background: 'var(--bg-surface)', color: 'var(--text-primary)',
                }}
                onFocus={e => e.target.select()}
              />
              <button className="btn btn-primary" onClick={copyKey} style={{ padding: '6px 14px' }}>
                {copied ? '已复制' : '复制'}
              </button>
              <button className="btn" onClick={() => setFreshKey(null)} style={{ padding: '6px 14px' }}>
                知道了
              </button>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              关闭后将无法再次查看完整密钥；丢失只能重新创建。
            </div>
          </div>
        )}

        {error && (
          <div style={{
            marginBottom: 12, padding: '8px 12px', borderRadius: 'var(--radius)', fontSize: 13,
            background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid rgba(220,38,38,0.15)',
          }}>
            ✕ {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <input
            className="form-input"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="AI 程序名称，如：Claude、GPT、MiMo"
            maxLength={50}
            style={{ flex: 1 }}
            onKeyDown={e => { if (e.key === 'Enter') handleCreate(); }}
          />
          <button className="btn btn-primary" onClick={handleCreate} disabled={creating}>
            {creating ? '创建中...' : '创建密钥'}
          </button>
        </div>

        {keys.length === 0 && !loading && (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '8px 0' }}>
            还没有 API Key。创建后即可在其他 AI 工具中调用。
          </div>
        )}

        {keys.map(k => (
          <div key={k.id} style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0',
            borderBottom: '1px solid var(--border-light)', fontSize: 13,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                {k.name}
                {k.revoked ? (
                  <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--red)' }}>已吊销</span>
                ) : null}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {k.key_prefix}
                <span style={{ fontFamily: 'var(--font-sans)', marginLeft: 10 }}>
                  创建于 {k.created_at ? k.created_at.slice(0, 10) : '—'}
                  {k.last_used_at ? ` · 最近使用 ${String(k.last_used_at).slice(0, 16).replace('T', ' ')}` : ' · 未使用'}
                </span>
              </div>
            </div>
            <button
              className="btn"
              onClick={() => handleRevoke(k.id, k.name)}
              style={{ color: 'var(--red)', padding: '4px 12px', fontSize: 12 }}
            >
              吊销
            </button>
          </div>
        ))}

        <div style={{ marginTop: 16 }}>
          <button
            className="btn"
            onClick={() => setShowUsage(!showUsage)}
            style={{ fontSize: 12, padding: '4px 10px' }}
          >
            {showUsage ? '收起调用示例' : '查看调用示例'}
          </button>
          {showUsage && (
            <pre style={{
              marginTop: 10, padding: '12px 14px', borderRadius: 'var(--radius)',
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              fontSize: 12, lineHeight: 1.7, overflowX: 'auto',
              fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)',
              whiteSpace: 'pre-wrap', wordBreak: 'break-all',
            }}>
{usageExample}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
