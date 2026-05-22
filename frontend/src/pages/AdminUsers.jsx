import React, { useState, useEffect } from 'react';
import * as api from '../api';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  // Create user modal
  const [showCreate, setShowCreate] = useState(false);
  const [createUsername, setCreateUsername] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createdResult, setCreatedResult] = useState(null); // { username, password }

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.adminGetUsers();
      setUsers(data);
    } catch (err) {
      setError(err.response?.data?.error || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreateUser = async () => {
    if (!createUsername || createUsername.length < 2) {
      alert('用户名至少 2 个字符');
      return;
    }
    setCreateLoading(true);
    try {
      const result = await api.adminCreateUser(createUsername);
      setCreatedResult(result);
      setShowCreate(false);
      setCreateUsername('');
      await load();
    } catch (err) {
      alert(err.response?.data?.error || '创建失败');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    const newStatus = user.status === 'active' ? 'disabled' : 'active';
    if (!confirm(`确定${newStatus === 'disabled' ? '禁用' : '启用'}用户 ${user.username}？`)) return;
    setActionLoading(user.id);
    try {
      await api.adminUpdateUserStatus(user.id, newStatus);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleAdmin = async (user) => {
    const action = user.is_admin ? '取消管理员' : '设为管理员';
    if (!confirm(`确定${action} ${user.username}？`)) return;
    setActionLoading(user.id);
    try {
      await api.adminToggleAdmin(user.id);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetPassword = async (user) => {
    if (!newPassword || newPassword.length < 6) {
      alert('密码至少 6 个字符');
      return;
    }
    setActionLoading(user.id);
    try {
      await api.adminResetPassword(user.id, newPassword);
      alert(`密码已重置，请告知用户 ${user.username}`);
      setEditingUser(null);
      setNewPassword('');
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (user) => {
    if (!confirm(`确定删除用户 ${user.username}？\n\n此操作不可恢复，该用户的所有任务和关系人都将被删除！`)) return;
    if (!confirm(`再次确认：删除 ${user.username}？`)) return;
    setActionLoading(user.id);
    try {
      await api.adminDeleteUser(user.id);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="card"><div className="card-body">加载中...</div></div>;
  if (error) return <div className="card"><div className="card-body" style={{ color: 'var(--red)' }}>{error}</div></div>;

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <span className="card-title">用户列表</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>共 {users.length} 个用户</span>
            <button className="btn btn-primary" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => setShowCreate(true)}>
              + 新增用户
            </button>
          </div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 500 }}>用户名</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>角色</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>状态</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>任务数</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>关系人数</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>注册时间</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>最后登录</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 500 }}>操作</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 12px' }}>
                      <strong>{u.username}</strong>
                      {u.id === 1 && <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-muted)' }}>(主账号)</span>}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <span className={`badge ${u.is_admin ? 'badge-high' : 'badge-low'}`}>
                        {u.is_admin ? '管理员' : '普通用户'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <span className={`badge ${u.status === 'active' ? 'badge-low' : 'badge-cancelled'}`}>
                        {u.status === 'active' ? '正常' : '已禁用'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>{u.task_count || 0}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>{u.contact_count || 0}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                      {u.created_at?.slice(0, 10) || '-'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                      {u.last_login?.slice(0, 10) || '从未登录'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                      {editingUser === u.id ? (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                          <input
                            type="password"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            placeholder="新密码≥6位"
                            style={{ width: 100, padding: '4px 6px', fontSize: 12, border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)' }}
                          />
                          <button className="btn btn-primary" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => handleResetPassword(u)} disabled={actionLoading === u.id}>
                            {actionLoading === u.id ? '...' : '确认'}
                          </button>
                          <button className="btn btn-ghost" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => { setEditingUser(null); setNewPassword(''); }}>
                            取消
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {u.id !== 1 && (
                            <>
                              <button className="btn btn-ghost" style={{ padding: '3px 6px', fontSize: 11 }} onClick={() => handleToggleAdmin(u)} disabled={actionLoading === u.id} title={u.is_admin ? '取消管理员' : '设为管理员'}>
                                {u.is_admin ? '撤权' : '授权'}
                              </button>
                              <button className="btn btn-ghost" style={{ padding: '3px 6px', fontSize: 11 }} onClick={() => handleToggleStatus(u)} disabled={actionLoading === u.id}>
                                {u.status === 'active' ? '禁用' : '启用'}
                              </button>
                            </>
                          )}
                          <button className="btn btn-ghost" style={{ padding: '3px 6px', fontSize: 11 }} onClick={() => setEditingUser(u.id)}>
                            重置密码
                          </button>
                          {u.id !== 1 && (
                            <button className="btn btn-ghost" style={{ padding: '3px 6px', fontSize: 11, color: 'var(--red)' }} onClick={() => handleDelete(u)} disabled={actionLoading === u.id}>
                              删除
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create user modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 360 }}>
            <div className="modal-header">
              <span className="modal-title">新增用户</span>
              <button className="modal-close" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">用户名</label>
                <input
                  type="text"
                  className="form-input"
                  value={createUsername}
                  onChange={e => setCreateUsername(e.target.value)}
                  placeholder="2-20 个字符"
                  autoFocus
                  onKeyDown={e => e.key === 'Enter' && handleCreateUser()}
                />
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                系统将自动生成 8 位随机密码，创建后请妥善保存。
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>取消</button>
              <button className="btn btn-primary" onClick={handleCreateUser} disabled={createLoading}>
                {createLoading ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Created result modal */}
      {createdResult && (
        <div className="modal-overlay" onClick={() => setCreatedResult(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 360 }}>
            <div className="modal-header">
              <span className="modal-title">✓ 用户已创建</span>
              <button className="modal-close" onClick={() => setCreatedResult(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: 16, fontSize: 14 }}>
                请将以下信息告知用户：
              </div>
              <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12 }}>
                <div style={{ marginBottom: 10 }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, display: 'block', marginBottom: 2 }}>用户名</span>
                  <strong style={{ fontSize: 16, userSelect: 'all' }}>{createdResult.username}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, display: 'block', marginBottom: 2 }}>密码</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <code style={{
                      fontSize: 18, fontWeight: 700, letterSpacing: 1, userSelect: 'all',
                      color: 'var(--accent)', padding: '4px 8px', background: 'var(--bg)',
                      borderRadius: 'var(--radius)', border: '1px solid var(--border)'
                    }}>
                      {createdResult.password}
                    </code>
                    <button
                      className="btn btn-ghost"
                      style={{ padding: '4px 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                      onClick={() => {
                        navigator.clipboard.writeText(createdResult.password).then(() => alert('已复制'));
                      }}
                    >
                      复制
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                用户首次登录后可在「设置」中修改密码。
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setCreatedResult(null)} style={{ width: '100%' }}>
                知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
