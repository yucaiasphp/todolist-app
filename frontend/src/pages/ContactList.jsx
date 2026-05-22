import React, { useEffect } from 'react';
import { useStore } from '../store';

export default function ContactList() {
  const {
    contacts, contactsLoading, activeDomain,
    fetchContacts, deleteContact, openContactModal,
    domainLabels, domains, setActiveDomain
  } = useStore();

  useEffect(() => {
    fetchContacts();
  }, []);

  const handleDelete = async (id) => {
    if (window.confirm('确定删除此联系人？关联的任务将取消关联。')) {
      await deleteContact(id);
    }
  };

  const domainKeys = domains.map(d => d.label);

  const filteredContacts = activeDomain === 'all'
    ? contacts
    : contacts.filter(c => (c.domains || [c.domain]).includes(activeDomain));

  return (
    <div>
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

      {contactsLoading ? (
        <div className="empty-state">加载中...</div>
      ) : filteredContacts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◎</div>
          <div className="empty-state-text">暂无联系人</div>
        </div>
      ) : (
        <div className="contact-grid">
          {filteredContacts.map(contact => (
            <div key={contact.id} className="contact-card">
              <div className="contact-name">{contact.name}</div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                {(contact.domains || [contact.domain]).map(d => (
                  <span key={d} className="contact-domain">{domainLabels[d] || d}</span>
                ))}
              </div>
              {contact.note && <div className="contact-note">{contact.note}</div>}
              <div className="contact-actions">
                <button className="btn btn-sm" onClick={() => openContactModal(contact)}>
                  编辑
                </button>
                <button className="btn btn-sm" onClick={() => handleDelete(contact.id)} style={{ color: 'var(--red)' }}>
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
