import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import dayjs from 'dayjs';

export default function HistoryList() {
  const {
    historyTasks, historyLoading, historySearch, setHistorySearch,
    fetchHistory, restoreFromHistory, deleteHistoryTask, domainLabels,
  } = useStore();
  const [searchInput, setSearchInput] = useState('');

  useEffect(() => {
    fetchHistory();
  }, [historySearch]);

  const handleSearch = (e) => {
    e.preventDefault();
    setHistorySearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setHistorySearch('');
  };

  const handleRestore = async (id) => {
    if (window.confirm('恢复为待办？任务将重新出现在任务列表中。')) {
      await restoreFromHistory(id);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('确定彻底删除此任务？删除后无法恢复。')) {
      await deleteHistoryTask(id);
    }
  };

  return (
    <div>
      {/* Mechanism explanation */}
      <div style={{
        marginBottom: 16,
        padding: '10px 14px',
        background: 'var(--bg-hover)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        fontSize: 13,
        color: 'var(--text-secondary)',
        lineHeight: 1.6,
      }}>
        任务勾选完成满 <strong>7 天</strong> 后会自动转入历史库，不再显示在任务列表中。
        数据仍完整保留，可随时恢复或彻底删除。
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          type="text"
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          placeholder="搜索历史任务..."
          style={{
            flex: 1,
            padding: '8px 12px',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            fontSize: 13,
            outline: 'none',
          }}
        />
        <button type="submit" className="btn btn-sm">搜索</button>
        {historySearch && (
          <button type="button" className="btn btn-sm" onClick={handleClearSearch}>清除</button>
        )}
      </form>

      {historySearch && (
        <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-muted)' }}>
          搜索「<strong style={{ color: 'var(--accent-600)' }}>{historySearch}</strong>」，找到 {historyTasks.length} 条结果
        </div>
      )}

      {/* List */}
      {historyLoading ? (
        <div className="empty-state">加载中...</div>
      ) : historyTasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">▤</div>
          <div className="empty-state-text">
            {historySearch ? '没有匹配的历史任务' : '历史库为空'}
          </div>
        </div>
      ) : (
        <div className="task-list">
          {historyTasks.map(task => (
            <div key={task.id} className="task-item" style={{ opacity: 0.75 }}>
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
                ✓
              </div>
              <div className="task-body">
                <div className="task-title" style={{ textDecoration: 'line-through', textDecorationColor: 'var(--text-muted)' }}>
                  {task.title}
                </div>
                {task.content && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                    {task.content.length > 100 ? task.content.slice(0, 100) + '...' : task.content}
                  </div>
                )}
                <div className="task-meta">
                  <span className="task-badge domain">
                    {domainLabels[task.domain] || task.domain}
                  </span>
                  <span className="task-badge" style={{
                    background: 'var(--green-bg)',
                    color: 'var(--green)',
                  }}>
                    已完成
                  </span>
                  {task.completed_at && (
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      完成于 {dayjs.utc(task.completed_at).local().format('YYYY/MM/DD HH:mm')}
                    </span>
                  )}
                  {task.archived_at && (
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      归档于 {dayjs.utc(task.archived_at).local().format('YYYY/MM/DD HH:mm')}
                    </span>
                  )}
                  {task.contact_name && (
                    <span className="task-contact">◎ {task.contact_name}</span>
                  )}
                </div>
              </div>
              <div className="task-actions" style={{ opacity: 1 }}>
                <button
                  className="btn btn-sm"
                  onClick={() => handleRestore(task.id)}
                  title="恢复为待办，重新出现在任务列表"
                >
                  恢复
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => handleDelete(task.id)}
                  style={{ color: 'var(--red)' }}
                  title="彻底删除"
                >
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
