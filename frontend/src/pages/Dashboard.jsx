import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import dayjs from 'dayjs';

const PRIORITY_LABELS = { high: '高优先级', normal: '普通', low: '低优先级' };

export default function Dashboard() {
  const { stats, fetchStats, tasks, fetchTasks, setCurrentPage, setActiveDomain, domainLabels, openTaskModal } = useStore();
  const [detailTask, setDetailTask] = useState(null);

  useEffect(() => {
    fetchStats();
    fetchTasks({ limit: 5, sort: 'updated_at' });
  }, []);

  if (!stats) {
    return <div className="empty-state">加载中...</div>;
  }

  const handleDomainClick = (domain) => {
    setActiveDomain(domain);
    setCurrentPage('tasks');
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}></span>
        <button className="btn btn-primary" onClick={() => openTaskModal()} style={{ fontSize: 13, padding: '6px 14px' }}>
          + 新建任务
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-label">待办任务</div>
        </div>
        <div className="stat-card red">
          <div className="stat-value">{stats.high}</div>
          <div className="stat-label">高优先级</div>
        </div>
        <div className="stat-card green">
          <div className="stat-value">{stats.completed}</div>
          <div className="stat-label">已完成</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-value">{stats.upcoming}</div>
          <div className="stat-label">待提醒</div>
        </div>
      </div>

      {/* Domain breakdown */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <span className="card-title">工作域概览</span>
        </div>
        <div className="card-body">
          <div className="domain-scroll-row">
            {stats.byDomain?.map(item => (
              <button
                key={item.domain}
                className="domain-tab"
                onClick={() => handleDomainClick(item.domain)}
                style={{ display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <span>{domainLabels[item.domain] || item.domain}</span>
                <span style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  color: 'var(--accent-600)',
                  background: 'var(--accent-50)',
                  padding: '1px 6px',
                  borderRadius: 4
                }}>
                  {item.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recent tasks */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">最近任务</span>
          <button className="btn btn-sm" onClick={() => setCurrentPage('tasks')}>
            查看全部 →
          </button>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {tasks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">◻</div>
              <div className="empty-state-text">暂无任务</div>
            </div>
          ) : (
            <div className="task-list" style={{ padding: '8px 12px' }}>
              {tasks.slice(0, 5).map(task => (
                <div
                  key={task.id}
                  className={`task-item ${task.status === 'completed' ? 'done' : ''}`}
                  onClick={() => setDetailTask(task)}
                  style={{ cursor: 'pointer' }}
                >
                  <div
                    className={`task-check ${task.status === 'completed' ? 'done' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      useStore.getState().toggleTask(task.id);
                    }}
                  />
                  <div className="task-body">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <div className="task-title" style={{ flex: 1, minWidth: 0, marginBottom: 0 }}>{task.title}</div>
                      <div className="dashboard-badges">
                        <span className="task-badge domain" style={{ minWidth: 46 }}>
                          {domainLabels[task.domain] || task.domain}
                        </span>
                        <span className={`task-badge priority-${task.priority}`} style={{ minWidth: 36, textAlign: 'center' }}>
                          {task.priority === 'high' ? '高' : task.priority === 'low' ? '低' : '中'}
                        </span>
                        {task.contact_name ? (
                          <span className="task-contact" style={{ minWidth: 48 }}>◎ {task.contact_name}</span>
                        ) : (
                          <span style={{ minWidth: 48, display: 'inline-block' }} />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Task detail popup */}
      {detailTask && (
        <div className="modal-overlay" onClick={() => setDetailTask(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">任务详情</span>
              <button className="btn-icon" onClick={() => setDetailTask(null)}>✕</button>
            </div>
            <div className="modal-body">
              <h3 style={{ fontSize: 17, fontWeight: 600, marginBottom: 16, color: 'var(--text-primary)' }}>
                {detailTask.title}
              </h3>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                <span className="task-badge domain">
                  {domainLabels[detailTask.domain] || detailTask.domain}
                </span>
                <span className={`task-badge priority-${detailTask.priority}`}>
                  {PRIORITY_LABELS[detailTask.priority] || detailTask.priority}
                </span>
                <span className="task-badge" style={{
                  background: detailTask.status === 'completed' ? 'var(--green-bg)' : detailTask.status === 'cancelled' ? 'var(--bg-hover)' : 'var(--accent-50)',
                  color: detailTask.status === 'completed' ? 'var(--green)' : detailTask.status === 'cancelled' ? 'var(--text-muted)' : 'var(--accent-600)',
                }}>
                  {detailTask.status === 'completed' ? '已完成' : detailTask.status === 'cancelled' ? '已取消' : '待办'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
                {detailTask.contact_name && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 56, flexShrink: 0 }}>关系人</span>
                    <span style={{ fontWeight: 500 }}>◎ {detailTask.contact_name}</span>
                  </div>
                )}
                {detailTask.remind_at && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 56, flexShrink: 0 }}>提醒时间</span>
                    <span style={{ color: 'var(--amber)', fontFamily: 'var(--font-mono)' }}>
                      ⏰ {dayjs.utc(detailTask.remind_at).local().format('YYYY-MM-DD HH:mm')}
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ color: 'var(--text-muted)', minWidth: 56, flexShrink: 0 }}>创建时间</span>
                  <span>{dayjs.utc(detailTask.created_at).local().format('YYYY-MM-DD HH:mm')}</span>
                </div>
                {detailTask.updated_at !== detailTask.created_at && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 56, flexShrink: 0 }}>更新时间</span>
                    <span>{dayjs.utc(detailTask.updated_at).local().format('YYYY-MM-DD HH:mm')}</span>
                  </div>
                )}
                {detailTask.content && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 56, flexShrink: 0 }}>具体事项</span>
                    <span style={{ lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{detailTask.content}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setDetailTask(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
