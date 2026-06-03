import React, { useEffect } from 'react';
import { useStore } from '../store';
import dayjs from 'dayjs';

const STATUS_OPTIONS = [
  { value: null, label: '全部' },
  { value: 'pending', label: '待办' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' },
];

const PRIORITY_LABELS = { high: '高优先级', normal: '普通', low: '低优先级' };

export default function TaskList() {
  const {
    tasks, tasksLoading, activeDomain, activeStatus, searchQuery,
    setActiveDomain, setActiveStatus, fetchTasks,
    toggleTask, cancelTask, restoreTask, deleteTask, openTaskModal,
    domainLabels, domains
  } = useStore();

  useEffect(() => {
    fetchTasks();
  }, [activeDomain, activeStatus, searchQuery]);

  const handleCancel = async (id) => {
    if (window.confirm('确定取消此任务？可在"已取消"状态中恢复。')) {
      await cancelTask(id);
    }
  };

  const handleRestore = async (id) => {
    await restoreTask(id);
  };

  const handlePermanentDelete = async (id) => {
    if (window.confirm('确定彻底删除此任务？删除后无法恢复。')) {
      await deleteTask(id);
    }
  };

  const domainKeys = domains.map(d => d.label);

  return (
    <div>
      {/* Search indicator */}
      {searchQuery && (
        <div style={{
          marginBottom: 12,
          padding: '8px 14px',
          background: 'var(--accent-50)',
          border: '1px solid var(--accent-200)',
          borderRadius: 'var(--radius)',
          fontSize: 13,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <span>
            搜索：<strong style={{ color: 'var(--accent-600)' }}>{searchQuery}</strong>
            <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
              找到 {tasks.length} 条结果
            </span>
          </span>
          <button
            onClick={() => useStore.getState().setSearchQuery('')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent-600)',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 500,
            }}
          >
            清除搜索
          </button>
        </div>
      )}

      {/* Domain filter */}
      <div className="domain-tabs">
        <button
          className={`domain-tab ${activeDomain === 'all' ? 'active' : ''}`}
          onClick={() => setActiveDomain('all')}
        >
          全部
        </button>
        {domainKeys.map(d => (
          <button
            key={d}
            className={`domain-tab ${activeDomain === d ? 'active' : ''}`}
            onClick={() => setActiveDomain(d)}
          >
            {domainLabels[d] || d}
          </button>
        ))}
      </div>

      {/* Status filter */}
      <div className="domain-tabs" style={{ marginBottom: 16 }}>
        {STATUS_OPTIONS.map(s => (
          <button
            key={s.value || 'all'}
            className={`domain-tab ${activeStatus === s.value ? 'active' : ''}`}
            onClick={() => setActiveStatus(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Task list */}
      {tasksLoading ? (
        <div className="empty-state">加载中...</div>
      ) : tasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◻</div>
          <div className="empty-state-text">
            {searchQuery ? '没有匹配的任务' : '暂无任务'}
          </div>
        </div>
      ) : (
        <div className="task-list">
          {tasks.map(task => {
            const isCancelled = task.status === 'cancelled';
            return (
              <div
                key={task.id}
                className={`task-item ${task.status === 'completed' ? 'done' : ''}`}
                style={isCancelled ? { opacity: 0.6 } : {}}
              >
                {!isCancelled && (
                  <div
                    className={`task-check ${task.status === 'completed' ? 'done' : ''}`}
                    onClick={() => toggleTask(task.id)}
                  />
                )}
                {isCancelled && (
                  <div style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    border: '2px solid var(--text-muted)',
                    flexShrink: 0,
                    marginTop: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    color: 'var(--text-muted)',
                  }}>
                    ✕
                  </div>
                )}
                <div className="task-body">
                  <div className="task-title">{task.title}</div>
                  {task.content && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                      {task.content.length > 100 ? task.content.slice(0, 100) + '...' : task.content}
                    </div>
                  )}
                  <div className="task-meta">
                    <span className="task-badge domain">
                      {domainLabels[task.domain] || task.domain}
                    </span>
                    {!isCancelled && (
                      <span className={`task-badge priority-${task.priority}`}>
                        {PRIORITY_LABELS[task.priority] || task.priority}
                      </span>
                    )}
                    {isCancelled && (
                      <span className="task-badge" style={{
                        background: 'var(--bg-hover)',
                        color: 'var(--text-muted)',
                      }}>
                        已取消
                      </span>
                    )}
                    {task.contact_name && (
                      <span className="task-contact">◎ {task.contact_name}</span>
                    )}
                    {task.remind_at && (
                      <span className="task-remind">
                        ⏰ {dayjs.utc(task.remind_at).local().format('MM/DD HH:mm')}
                      </span>
                    )}
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      创建 {dayjs.utc(task.created_at).local().format('MM/DD HH:mm')}
                    </span>
                    {task.updated_at !== task.created_at && (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        更新 {dayjs.utc(task.updated_at).local().format('MM/DD HH:mm')}
                      </span>
                    )}
                  </div>
                </div>
                <div className="task-actions" style={{ opacity: 1 }}>
                  {isCancelled ? (
                    <>
                      <button
                        className="btn btn-sm"
                        onClick={() => handleRestore(task.id)}
                        title="恢复为待办"
                      >
                        恢复
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={() => handlePermanentDelete(task.id)}
                        style={{ color: 'var(--red)' }}
                        title="彻底删除"
                      >
                        删除
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="btn-icon" onClick={() => openTaskModal(task)} title="编辑">
                        ✎
                      </button>
                      <button className="btn-icon danger" onClick={() => handleCancel(task.id)} title="取消任务">
                        ✕
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
