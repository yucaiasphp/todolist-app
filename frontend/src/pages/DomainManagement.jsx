import React, { useState, useEffect } from 'react';
import { useStore } from '../store';

export default function DomainManagement() {
  const { domains, fetchDomains, createDomain, updateDomain, deleteDomain } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formLabel, setFormLabel] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchDomains();
  }, []);

  const resetForm = () => {
    setFormLabel('');
    setEditing(null);
    setShowForm(false);
  };

  const handleEdit = (domain) => {
    setEditing(domain);
    setFormLabel(domain.label);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formLabel.trim()) return;
    setLoading(true);
    try {
      if (editing) {
        await updateDomain(editing.id, { label: formLabel.trim() });
      } else {
        await createDomain({ label: formLabel.trim() });
      }
      resetForm();
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (domain) => {
    if (domain.label === '个人事项') {
      alert('不能删除"个人事项"工作域');
      return;
    }
    const msg = `确定删除工作域"${domain.label}"？\n\n该工作域下的任务和关系人不会被删除，但需要手动转移到其他工作域。`;
    if (!window.confirm(msg)) return;
    try {
      const result = await deleteDomain(domain.id);
      if (result.taskCount > 0 || result.contactCount > 0) {
        alert(`已删除。注意：还有 ${result.taskCount} 个任务和 ${result.contactCount} 个关系人属于该工作域，请手动调整。`);
      }
    } catch (err) {
      alert(err.response?.data?.error || '删除失败');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowForm(true); }}>
          + 新增工作域
        </button>
      </div>

      {/* Inline form */}
      {showForm && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <span className="card-title">{editing ? '编辑工作域' : '新增工作域'}</span>
            <button className="btn-icon" onClick={resetForm}>✕</button>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                  <label className="form-label">名称</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formLabel}
                    onChange={e => setFormLabel(e.target.value)}
                    placeholder="如：财务部、人力资源"
                    autoFocus
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? '保存中...' : '保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Domain list */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">工作域列表</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>共 {domains.length} 个</span>
        </div>
        <div style={{ padding: 0 }}>
          {domains.map((domain, index) => (
            <div
              key={domain.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 20px',
                borderBottom: index < domains.length - 1 ? '1px solid var(--border-light)' : 'none',
                transition: 'background 0.1s',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  background: 'var(--bg-elevated)',
                  padding: '2px 8px',
                  borderRadius: 4,
                  minWidth: 50,
                  textAlign: 'center',
                }}>
                  {domain.sort_order}
                </span>
                <div>
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{domain.label}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm" onClick={() => handleEdit(domain)}>
                  编辑
                </button>
                {domain.label !== '个人事项' && (
                  <button
                    className="btn btn-sm"
                    onClick={() => handleDelete(domain)}
                    style={{ color: 'var(--red)' }}
                  >
                    删除
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
