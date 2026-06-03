const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required. Refusing to start with hardcoded fallback.');
  process.exit(1);
}
const JWT_SECRET = process.env.JWT_SECRET;

// ---- Captcha (in-memory, math-based) ----
const captchaStore = new Map();

function generateCaptcha() {
  const ops = ['+', '-'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a, b;
  if (op === '-') {
    a = Math.floor(Math.random() * 20) + 1;
    b = Math.floor(Math.random() * a) + 1; // b <= a, no negative result
  } else {
    a = Math.floor(Math.random() * 20) + 1;
    b = Math.floor(Math.random() * 20) + 1;
  }
  const answer = op === '+' ? a + b : a - b;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  captchaStore.set(id, { answer: String(answer), expires: Date.now() + 5 * 60 * 1000 });
  return { id, question: `${a} ${op} ${b} = ?` };
}

function verifyCaptcha(captchaId, userAnswer) {
  const captcha = captchaStore.get(captchaId);
  if (!captcha) return { ok: false, error: '验证码不存在，请刷新' };
  if (captcha.expires < Date.now()) {
    captchaStore.delete(captchaId);
    return { ok: false, error: '验证码已过期，请刷新' };
  }
  if (String(captcha.answer).trim() !== String(userAnswer).trim()) {
    return { ok: false, error: '验证码错误' };
  }
  captchaStore.delete(captchaId);
  return { ok: true };
}

// Cleanup expired captchas every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [id, c] of captchaStore) {
    if (c.expires < now) captchaStore.delete(id);
  }
}, 5 * 60 * 1000);

// GET /captcha — generate a new captcha
router.get('/captcha', (req, res) => {
  const captcha = generateCaptcha();
  res.json(captcha);
});

// POST /login — login with captcha
router.post('/login', (req, res) => {
  const { username, password, captcha_id, captcha_answer } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  if (!captcha_id || captcha_answer === undefined) {
    return res.status(400).json({ error: '请输入验证码' });
  }
  const cv = verifyCaptcha(captcha_id, captcha_answer);
  if (!cv.ok) return res.status(400).json({ error: cv.error });

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  if (user.status === 'disabled') {
    return res.status(403).json({ error: '账号已被禁用，请联系管理员' });
  }
  db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
  const token = jwt.sign({ id: user.id, username: user.username, is_admin: user.is_admin ? 1 : 0 }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, username: user.username, is_admin: !!user.is_admin });
});

// POST /register — register with invite code
router.post('/register', (req, res) => {
  const { username, password, invite_code, captcha_id, captcha_answer } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  if (username.length < 2 || username.length > 20) {
    return res.status(400).json({ error: '用户名长度 2-20 个字符' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: '密码至少 6 个字符' });
  }
  if (!invite_code) {
    return res.status(400).json({ error: '请输入邀请码' });
  }
  if (!captcha_id || captcha_answer === undefined) {
    return res.status(400).json({ error: '请输入验证码' });
  }
  const cv = verifyCaptcha(captcha_id, captcha_answer);
  if (!cv.ok) return res.status(400).json({ error: cv.error });

  // Validate invite code
  const invite = db.prepare('SELECT * FROM invite_codes WHERE code = ? AND used_by IS NULL').get(invite_code);
  if (!invite) {
    return res.status(400).json({ error: '邀请码无效或已被使用' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: '用户名已存在' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hash);

  // Mark invite code as used
  db.prepare('UPDATE invite_codes SET used_by = ?, used_at = CURRENT_TIMESTAMP WHERE id = ?').run(result.lastInsertRowid, invite.id);

  db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(result.lastInsertRowid);
  const token = jwt.sign({ id: result.lastInsertRowid, username, is_admin: 0 }, JWT_SECRET, { expiresIn: '30d' });
  res.status(201).json({ token, username, is_admin: false });
});

// PUT /password — change password
router.put('/password', authMiddleware, (req, res) => {
  const { old_password, new_password } = req.body;
  if (!old_password || !new_password) {
    return res.status(400).json({ error: '请填写原密码和新密码' });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ error: '新密码至少 6 个字符' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || !bcrypt.compareSync(old_password, user.password)) {
    return res.status(401).json({ error: '原密码错误' });
  }
  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, req.user.id);
  res.json({ message: '密码修改成功' });
});

// Auth middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未授权' });
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token无效或已过期' });
  }
}

module.exports = { router, authMiddleware };
