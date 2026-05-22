import React, { useState, useEffect, useCallback } from 'react';
import * as api from '../api';

export default function Register() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [captchaId, setCaptchaId] = useState('');
  const [captchaQuestion, setCaptchaQuestion] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Read invite code from URL query parameter
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      setInviteCode(code.toUpperCase());
    }
  }, []);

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

    if (!username.trim()) { setError('请填写用户名'); return; }
    if (username.trim().length < 2 || username.trim().length > 20) { setError('用户名长度 2-20 个字符'); return; }
    if (!password) { setError('请填写密码'); return; }
    if (password.length < 6) { setError('密码至少 6 个字符'); return; }
    if (password !== password2) { setError('两次密码不一致'); return; }
    if (!inviteCode.trim()) { setError('请输入邀请码'); return; }
    if (!captchaAnswer.trim()) { setError('请输入验证码'); return; }

    setLoading(true);
    try {
      const res = await api.register(username.trim(), password, inviteCode.trim().toUpperCase(), captchaId, captchaAnswer.trim());
      localStorage.setItem('token', res.token);
      localStorage.setItem('username', res.username);
      localStorage.setItem('isAdmin', res.is_admin ? 'true' : 'false');
      setSuccess(true);
      // Redirect to app after 1.5s
      setTimeout(() => {
        window.location.href = '/';
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.error || '注册失败');
      fetchCaptcha();
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#f5f6f8',
        zIndex: 9999,
      }}>
        <div className="login-box" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: 'var(--green)' }}>注册成功</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>正在跳转...</div>
        </div>
      </div>
    );
  }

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
        <div className="login-subtitle">注册账号</div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">邀请码</label>
            <input
              type="text" className="form-input" value={inviteCode}
              onChange={e => setInviteCode(e.target.value.toUpperCase())}
              placeholder="输入管理员提供的邀请码"
              maxLength={8}
              readOnly={!!new URLSearchParams(window.location.search).get('code')}
              style={{
                fontFamily: 'var(--font-mono)', letterSpacing: 1,
                background: new URLSearchParams(window.location.search).get('code') ? 'var(--bg-hover)' : undefined,
              }}
            />
          </div>
          <div className="form-group">
            <label className="form-label">用户名</label>
            <input
              type="text" className="form-input" value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="2-20 个字符"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">密码</label>
            <input
              type="password" className="form-input" value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="至少 6 个字符"
            />
          </div>
          <div className="form-group">
            <label className="form-label">确认密码</label>
            <input
              type="password" className="form-input" value={password2}
              onChange={e => setPassword2(e.target.value)}
              placeholder="再次输入密码"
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
            {loading ? '注册中...' : '注 册'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <a
            href="/"
            style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}
          >
            已有账号？去登录
          </a>
        </div>
      </div>
    </div>
  );
}
