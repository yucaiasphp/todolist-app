import React, { useState, useEffect } from 'react';
import { useStore } from '../store';

export default function ContactModal() {
  const {
    showContactModal, editingContact, closeContactModal,
    createContact, updateContact, domains, domainLabels
  } = useStore();

  const domainKeys = domains.map(d => d.label);

  const [form, setForm] = useState({ name: '', domains: [domains[0]?.label || '个人事项'], note: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (showContactModal) {
      if (editingContact) {
        setForm({
          name: editingContact.name || '',
          domains: editingContact.domains || [editingContact.domain || (domains[0]?.label || '个人事项')],
          note: editingContact.note || ''
        });
      } else {
        setForm({ name: '', domains: [domains[0]?.label || '个人事项'], note: '' });
      }
    }
  }, [showContactModal, editingContact]);

  if (!showContactModal) return null;

  const toggleDomain = (d) => {
    setForm(prev => {
      const has = prev.domains.includes(d);
      let next = has
        ? prev.domains.filter(x => x !== d)
        : [...prev.domains, d];
      if (next.length === 0) next = [domains[0]?.label || '个人事项'];
      return { ...prev, domains: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const data = {
        name: form.name.trim(),
        domains: form.domains,
        domain: form.domains[0],
        note: form.note
      };
      if (editingContact) {
        await updateContact(editingContact.id, data);
      } else {
        await createContact(data);
      }
      closeContactModal();
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={closeContactModal}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">
            {editingContact ? '编辑联系人' : '新建联系人'}
          </span>
          <button className="btn-icon" onClick={closeContactModal}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">姓名 *</label>
              <input
                type="text"
                className="form-input"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="输入联系人姓名"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">工作域（可多选）</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {domainKeys.map(d => (
                  <button
                    key={d}
                    type="button"
                    className={`domain-tab ${form.domains.includes(d) ? 'active' : ''}`}
                    onClick={() => toggleDomain(d)}
                  >
                    {domainLabels[d]}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">备注</label>
              <textarea
                className="form-textarea"
                value={form.note}
                onChange={e => setForm({ ...form, note: e.target.value })}
                placeholder="职务、联系方式等（可选）"
                rows={3}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn" onClick={closeContactModal}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '保存中...' : (editingContact ? '更新' : '创建')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
