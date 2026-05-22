import React, { useState, useEffect } from 'react';
import * as api from '../api';

const STATUS_MAP = { pending: '待办', completed: '已完成', cancelled: '已取消' };
const PRIORITY_MAP = { high: '高', normal: '普通', low: '低' };

export default function AdminTasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ user_id: '', status: '', domain: '', q: '' });

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.user_id) params.user_id = filters.user_id;
      if (filters.status) params.status = filters.status;
      if (filters.domain) params.domain = filters.domain;
      if (filters.q) params.q = filters.q;
      const data = await api.adminGetTasks(params);
      setTasks(data);
    } catch (err) {
      console.error('Load admin tasks failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filters]);

  return (
    <div>
      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="搜索任务..."
            value={filters.q}
            onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
            style={{ flex: 1, minWidth: 150, padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)', color: 'var(--text)', fontSize: 13 }}
          />
          <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))} style={{ padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)', color: 'var(--text)', fontSize: 13 }}>
            <option value="">全部状态</option>
            <option value="pending">待办</option>
            <option value="completed">已完成</option>
            <option value="cancelled">已取消</option>
          </select>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>共 {tasks.length} 条</span>
        </div>
      </div>

      {/* Task list */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>加载中...</div>
          ) : tasks.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>暂无任务</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
                    <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 500 }}>标题</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>所属用户</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>工作域</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>优先级</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>状态</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>创建时间</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map(t => (
                    <tr key={t.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 12px', maxWidth: 300 }}>
                        <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</div>
                        {t.content && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 280 }}>{t.content}</div>}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <span className="badge badge-low">{t.owner_name || '-'}</span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>{t.domain}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <span className={`badge badge-${t.priority}`}>{PRIORITY_MAP[t.priority] || t.priority}</span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <span className={`badge badge-${t.status}`}>{STATUS_MAP[t.status] || t.status}</span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                        {t.created_at?.slice(0, 16)?.replace('T', ' ') || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
