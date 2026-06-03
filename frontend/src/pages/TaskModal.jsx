import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../store';
import dayjs from 'dayjs';

export default function TaskModal() {
  const {
    showTaskModal, editingTask, closeTaskModal,
    createTask, updateTask, contacts, fetchContacts,
    domains, domainLabels, createContact, fetchDomains
  } = useStore();

  const [form, setForm] = useState({
    title: '',
    content: '',
    domain: domains[0]?.label || '个人事项',
    contact_id: '',
    contact_name: '',
    remind_at: '',
    priority: 'normal'
  });
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const contactRef = useRef(null);

  const domainKeys = domains.map(d => d.label);

  useEffect(() => {
    if (showTaskModal) {
      fetchContacts();
      fetchDomains();
      if (editingTask) {
        setForm({
          title: editingTask.title || '',
          content: editingTask.content || '',
          domain: editingTask.domain || (domains[0]?.label || '个人事项'),
          contact_id: editingTask.contact_id || '',
          contact_name: editingTask.contact_name || '',
          remind_at: editingTask.remind_at ? dayjs.utc(editingTask.remind_at).local().format('YYYY-MM-DDTHH:mm') : '',
          priority: editingTask.priority || 'normal'
        });
      } else {
        setForm({
          title: '', content: '', domain: domains[0]?.label || '个人事项',
          contact_id: '', contact_name: '', remind_at: '', priority: 'normal'
        });
      }
      setShowSuggestions(false);
    }
  }, [showTaskModal, editingTask]);

  if (!showTaskModal) return null;

  const filteredContacts = contacts.filter(c =>
    form.domain === '个人事项' || (c.domains.length > 0 ? c.domains : [c.domain]).includes(form.domain)
  );

  // Filter suggestions based on typed text
  const contactSuggestions = form.contact_name
    ? filteredContacts.filter(c =>
        c.name.toLowerCase().includes(form.contact_name.toLowerCase())
      )
    : filteredContacts;

  const handleContactSelect = (contact) => {
    setForm({ ...form, contact_id: contact.id, contact_name: contact.name });
    setShowSuggestions(false);
  };

  const handleContactInput = (value) => {
    setForm({ ...form, contact_name: value, contact_id: '' });
    setShowSuggestions(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setLoading(true);
    try {
      let contactId = form.contact_id || null;

      // If user typed a name but didn't select from list, auto-create contact
      if (!contactId && form.contact_name.trim()) {
        const existing = filteredContacts.find(
          c => c.name === form.contact_name.trim()
        );
        if (existing) {
          contactId = existing.id;
        } else {
          // Create new contact automatically
          const newContact = await createContact({
            name: form.contact_name.trim(),
            domains: [form.domain],
            domain: form.domain,
            note: ''
          });
          contactId = newContact.id;
        }
      }

      const data = {
        title: form.title.trim(),
        content: form.content,
        domain: form.domain,
        contact_id: contactId,
        remind_at: form.remind_at ? dayjs.tz(form.remind_at, 'Asia/Shanghai').toISOString() : null,
        priority: form.priority
      };

      if (editingTask) {
        await updateTask(editingTask.id, data);
      } else {
        await createTask(data);
      }
      closeTaskModal();
    } catch (err) {
      alert(err.response?.data?.error || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={closeTaskModal}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">
            {editingTask ? '编辑任务' : '新建任务'}
          </span>
          <button className="btn-icon" onClick={closeTaskModal}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Row 1: Title + Priority */}
            <div className="form-row">
              <div className="form-group form-group-grow">
                <label className="form-label">标题 *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="输入任务标题"
                  autoFocus
                />
              </div>
              <div className="form-group form-group-fixed">
                <label className="form-label">优先级</label>
                <select
                  className="form-select"
                  value={form.priority}
                  onChange={e => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="low">低</option>
                  <option value="normal">中</option>
                  <option value="high">高</option>
                </select>
              </div>
            </div>

            {/* Row 2: Domain + Contact */}
            <div className="form-row">
              <div className="form-group form-group-fixed">
                <label className="form-label">工作域 *</label>
                <select
                  className="form-select"
                  value={form.domain}
                  onChange={e => setForm({ ...form, domain: e.target.value, contact_id: '', contact_name: '' })}
                >
                  {domainKeys.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="form-group form-group-grow">
                <label className="form-label">关系人（可填可选）</label>
                <div style={{ position: 'relative' }}>
                  <input
                    ref={contactRef}
                    type="text"
                    className="form-input"
                    value={form.contact_name}
                    onChange={e => handleContactInput(e.target.value)}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    placeholder="输入或选择关系人"
                  />
                  {showSuggestions && contactSuggestions.length > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius)',
                      marginTop: 4,
                      maxHeight: 160,
                      overflowY: 'auto',
                      zIndex: 10,
                      boxShadow: 'var(--shadow-md)',
                    }}>
                      {contactSuggestions.map(c => (
                        <div
                          key={c.id}
                          onMouseDown={() => handleContactSelect(c)}
                          style={{
                            padding: '8px 12px',
                            cursor: 'pointer',
                            fontSize: 13,
                            borderBottom: '1px solid var(--border-light)',
                            transition: 'background 0.1s',
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                          <span style={{ fontWeight: 500 }}>{c.name}</span>
                          {c.note && (
                            <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: 12 }}>
                              {c.note}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {!form.contact_id && form.contact_name.trim() && !filteredContacts.find(c => c.name === form.contact_name.trim()) && (
                  <div style={{ fontSize: 11, color: 'var(--accent-500)', marginTop: 4 }}>
                    + 将自动创建新关系人"{form.contact_name.trim()}"
                  </div>
                )}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">提醒时间</label>
              <input
                type="datetime-local"
                className="form-input"
                value={form.remind_at}
                onChange={e => setForm({ ...form, remind_at: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">具体事项</label>
              <textarea
                className="form-textarea"
                value={form.content}
                onChange={e => setForm({ ...form, content: e.target.value })}
                placeholder="输入详细描述（可选）"
                rows={4}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={closeTaskModal}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '保存中...' : (editingTask ? '更新' : '创建')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
