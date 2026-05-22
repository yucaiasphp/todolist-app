import React, { useState, useEffect } from 'react';
import * as api from '../api';

export default function AdminInviteCodes() {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | unused | used
  const [generating, setGenerating] = useState(false);
  const [genCount, setGenCount] = useState(1);
  const [showGen, setShowGen] = useState(false);
  const [newCodes, setNewCodes] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter === 'unused') params.status = 'unused';
      if (filter === 'used') params.status = 'used';
      const data = await api.adminGetInviteCodes(params);
      setCodes(data);
    } catch (err) {
      console.error('Load invite codes failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filter]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const result = await api.adminGenerateInviteCodes(genCount);
      setNewCodes(result.codes);
      setShowGen(false);
      setGenCount(1);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || '生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async (code) => {
    if (!confirm(`确定撤销邀请码 ${code.code}？`)) return;
    try {
      await api.adminDeleteInviteCode(code.id);
      await load();
    } catch (err) {
      alert(err.response?.data?.error || '撤销失败');
    }
  };

  const getRegisterLink = (code) => {
    return `${window.location.origin}/?code=${code}`;
  };

  const handleCopyAll = (codes) => {
    const links = codes.map(c => getRegisterLink(c)).join('\n');
    navigator.clipboard.writeText(links).then(() => alert('已复制'));
  };

  const handleCopyOne = (code) => {
    navigator.clipboard.writeText(getRegisterLink(code)).then(() => alert('已复制'));
  };

  const unusedCount = codes.filter(c => !c.used_by).length;
  const usedCount = codes.filter(c => c.used_by).length;

  return (
    <div>
      {/* New codes result */}
      {newCodes && (
        <div className="card" style={{ marginBottom: 16, borderColor: 'var(--green)', borderWidth: 1 }}>
          <div className="card-header">
            <span className="card-title" style={{ color: 'var(--green)' }}>✓ 注册链接已生成</span>
            <button className="btn btn-ghost" style={{ padding: '3px 8px', fontSize: 12 }} onClick={() => setNewCodes(null)}>关闭</button>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <button className="btn btn-primary" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => handleCopyAll(newCodes)}>
                复制全部链接
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {newCodes.map(code => (
                <div key={code} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <code style={{
                    fontSize: 12, fontWeight: 600,
                    color: 'var(--accent)', padding: '6px 10px',
                    background: 'var(--bg)', borderRadius: 'var(--radius)',
                    border: '1px solid var(--border)',
                    fontFamily: 'var(--font-mono)',
                    flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {getRegisterLink(code)}
                  </code>
                  <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: 11, flexShrink: 0 }} onClick={() => handleCopyOne(code)}>
                    复制
                  </button>
                  <a
                    href={getRegisterLink(code)}
                    target="_blank" rel="noopener noreferrer"
                    className="btn btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 11, color: 'var(--accent)', flexShrink: 0, textDecoration: 'none' }}
                  >
                    打开
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">邀请码管理</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="btn btn-primary" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => setShowGen(true)}>
              + 生成邀请码
            </button>
          </div>
        </div>

        {/* Generate form */}
        {showGen && (
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>生成数量：</span>
              <input
                type="number"
                min={1}
                max={20}
                value={genCount}
                onChange={e => setGenCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
                style={{ width: 60, padding: '4px 8px', fontSize: 13, border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg)' }}
              />
              <button className="btn btn-primary" style={{ padding: '4px 12px', fontSize: 12 }} onClick={handleGenerate} disabled={generating}>
                {generating ? '生成中...' : '确认生成'}
              </button>
              <button className="btn btn-ghost" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => setShowGen(false)}>取消</button>
            </div>
          </div>
        )}

        {/* Filter tabs */}
        <div style={{ padding: '10px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
          {[
            { key: 'all', label: `全部 (${codes.length})` },
            { key: 'unused', label: `未使用 (${unusedCount})` },
            { key: 'used', label: `已使用 (${usedCount})` },
          ].map(f => (
            <button
              key={f.key}
              className="btn btn-ghost"
              style={{ padding: '4px 10px', fontSize: 12, background: filter === f.key ? 'var(--accent-50)' : 'transparent', color: filter === f.key ? 'var(--accent)' : 'var(--text-secondary)' }}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Code list */}
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>加载中...</div>
          ) : codes.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>暂无邀请码</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
                    <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 500 }}>邀请码</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>状态</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>创建者</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>使用者</th>
                    <th style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 500 }}>创建时间</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 500 }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {codes.map(c => (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, letterSpacing: 1, fontSize: 13 }}>{c.code}</code>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        <span className={`badge ${c.used_by ? 'badge-low' : 'badge-high'}`}>
                          {c.used_by ? '已使用' : '未使用'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12 }}>{c.creator_name || '-'}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12 }}>{c.used_by_name || '-'}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                        {c.created_at?.slice(0, 16)?.replace('T', ' ') || '-'}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                        {!c.used_by && (
                          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                            <button className="btn btn-ghost" style={{ padding: '3px 8px', fontSize: 11, color: 'var(--accent)' }} onClick={() => handleCopyOne(c.code)}>
                              复制链接
                            </button>
                            <button className="btn btn-ghost" style={{ padding: '3px 8px', fontSize: 11, color: 'var(--red)' }} onClick={() => handleRevoke(c)}>
                              撤销
                            </button>
                          </div>
                        )}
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
