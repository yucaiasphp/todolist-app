import React, { useState, useEffect } from 'react';
import * as api from '../api';

export default function AdminStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.adminGetStats();
        setStats(data);
      } catch (err) {
        console.error('Load stats failed:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="card"><div className="card-body">加载中...</div></div>;
  if (!stats) return <div className="card"><div className="card-body">加载失败</div></div>;

  const cards = [
    { label: '用户总数', value: stats.totalUsers, color: 'var(--accent)' },
    { label: '活跃用户', value: stats.activeUsers, color: 'var(--green)' },
    { label: '7天内登录', value: stats.activeRecently, color: 'var(--blue)' },
    { label: '任务总数', value: stats.totalTasks, color: 'var(--amber)' },
    { label: '今日新增', value: stats.todayTasks, color: 'var(--green)' },
    { label: '本周新增', value: stats.weekTasks, color: 'var(--blue)' },
  ];

  const statusColors = { pending: 'var(--amber)', completed: 'var(--green)', cancelled: 'var(--text-muted)' };
  const statusLabels = { pending: '待办', completed: '已完成', cancelled: '已取消' };

  return (
    <div>
      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12, marginBottom: 20 }}>
        {cards.map(c => (
          <div key={c.label} className="card" style={{ margin: 0 }}>
            <div className="card-body" style={{ padding: '12px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: c.color }}>{c.value}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        {/* Tasks by status */}
        <div className="card">
          <div className="card-header"><span className="card-title">任务状态分布</span></div>
          <div className="card-body">
            {stats.tasksByStatus.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>暂无数据</div>
            ) : stats.tasksByStatus.map(s => (
              <div key={s.status} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ width: 60, fontSize: 13, color: 'var(--text-secondary)' }}>{statusLabels[s.status] || s.status}</span>
                <div style={{ flex: 1, height: 20, background: 'var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, (s.count / stats.totalTasks) * 100)}%`, background: statusColors[s.status] || 'var(--accent)', borderRadius: 10, transition: 'width 0.3s' }} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, minWidth: 30, textAlign: 'right' }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tasks by domain */}
        <div className="card">
          <div className="card-header"><span className="card-title">工作域任务分布</span></div>
          <div className="card-body">
            {stats.tasksByDomain.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>暂无数据</div>
            ) : stats.tasksByDomain.map(d => (
              <div key={d.domain} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ width: 70, fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.domain}</span>
                <div style={{ flex: 1, height: 20, background: 'var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, (d.count / (stats.tasksByDomain[0]?.count || 1)) * 100)}%`, background: 'var(--accent)', borderRadius: 10, transition: 'width 0.3s' }} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600, minWidth: 30, textAlign: 'right' }}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent users */}
        <div className="card">
          <div className="card-header"><span className="card-title">最近注册用户</span></div>
          <div className="card-body">
            {stats.recentUsers.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>暂无数据</div>
            ) : stats.recentUsers.map(u => (
              <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{u.username}</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.created_at?.slice(0, 10) || '-'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
