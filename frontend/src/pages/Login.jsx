import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '../store';
import * as api from '../api';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [captchaId, setCaptchaId] = useState('');
  const [captchaQuestion, setCaptchaQuestion] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useStore(s => s.login);

  const fetchCaptcha = useCallback(async () => {
    try {
      const res = await api.getCaptcha();
      setCaptchaId(res.id);
      setCaptchaQuestion(res.question);
      setCaptchaAnswer('');
    } catch {
      setCaptchaQuestion('加载失败，点击刷新');
    }
  }, []);

  useEffect(() => {
    fetchCaptcha();
  }, [fetchCaptcha]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('请填写用户名和密码');
      return;
    }
    if (!captchaAnswer.trim()) {
      setError('请输入验证码');
      return;
    }

    setLoading(true);
    try {
      await login(username.trim(), password, captchaId, captchaAnswer.trim());
    } catch (err) {
      setError(err.response?.data?.error || '登录失败');
      fetchCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f5f6f8',
      backgroundImage: 'radial-gradient(ellipse at 20% 50%, rgba(59,130,246,0.06) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(59,130,246,0.04) 0%, transparent 50%)',
      zIndex: 9999,
    }}>
      <div className="login-box">
        <div className="login-title">TODO</div>
        <div className="login-subtitle">Personal Task Manager</div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">用户名</label>
            <input
              type="text" className="form-input" value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="输入用户名"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">密码</label>
            <input
              type="password" className="form-input" value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="输入密码"
            />
          </div>
          <div className="form-group">
            <label className="form-label">验证码</label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input
                type="text" className="form-input" value={captchaAnswer}
                onChange={e => setCaptchaAnswer(e.target.value.replace(/\D/g, ''))}
                placeholder="计算结果"
                style={{ flex: 1 }}
                maxLength={4}
              />
              <div
                onClick={fetchCaptcha}
                title="点击刷新"
                style={{
                  padding: '10px 14px', borderRadius: 'var(--radius)',
                  background: 'var(--accent-50)', border: '1px solid var(--accent-200)',
                  fontSize: 14, fontWeight: 600, color: 'var(--accent-700)',
                  cursor: 'pointer', whiteSpace: 'nowrap', userSelect: 'none',
                  fontFamily: 'var(--font-mono)', letterSpacing: 1,
                  transition: 'all 0.12s',
                }}
              >
                {captchaQuestion || '...'}
              </div>
            </div>
          </div>
          <button
            type="submit" className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
            disabled={loading}
          >
            {loading ? '登录中...' : '登 录'}
          </button>
        </form>
      </div>
    </div>
  );
}
