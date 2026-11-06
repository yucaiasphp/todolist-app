# Todolist 个人任务管理

一个轻量级的个人任务管理系统，支持飞书消息提醒与交互式卡片回调。

🔗 **在线访问**：https://todo.asphp.xyz

---

## 功能特性

### 任务管理
- 任务 CRUD（创建/编辑/删除/取消）
- 工作域分类（邮电院、柏羽、申拓、希林、华锐、个人事项等）
- 关系人关联（支持多工作域）
- 优先级标记（高/中/低）
- 任务状态：待办 → 已完成 / 已取消
- 历史待办库：勾选完成满 7 天自动归档，任务清单不再列示，支持搜索、恢复、彻底删除

### 飞书提醒
- **每日定时提醒**：未完成的任务每天同一时间自动提醒
- **交互式卡片**：提醒消息附带两个按钮
  - ✅ 已完成 → 标记任务完成，不再提醒
  - ⏰ 待完成 → 明天同一时间再次提醒
- 支持多个飞书 Bot 账号配置

### 仪表盘
- 待办/高优先级/已完成/待提醒 统计卡片
- 工作域概览（点击跳转筛选）
- 最近任务列表（含已完成，按更新时间排序）
- 快速新建任务按钮

### 其他
- 用户注册 + 数学验证码登录
- 关系人管理（多工作域关联）
- 工作域管理（自定义排序）
- 管理员后台（用户管理/统计/邀请码）
- 移动端自适应

---

## 技术栈

| 层级 | 技术 |
|------|------|
| **前端** | React 18 + Vite + Zustand + dayjs |
| **后端** | Node.js + Express |
| **数据库** | SQLite（better-sqlite3） |
| **认证** | JWT + bcrypt |
| **通知** | 飞书 Bot API（Interactive Card） |
| **进程管理** | PM2（cluster 模式） |
| **反向代理** | Nginx + Let's Encrypt SSL |

---

## 项目结构

```
todolist-app/
├── backend/
│   ├── server.js              # Express 入口
│   ├── db.js                  # 数据库初始化 + 表结构
│   ├── notify.js              # 飞书消息发送（卡片 + 按钮）
│   ├── scheduler.js           # 定时任务提醒调度器
│   ├── ecosystem.config.cjs   # PM2 配置
│   └── routes/
│       ├── auth.js            # 认证（登录/注册/改密）
│       ├── tasks.js           # 任务 CRUD + 统计
│       ├── contacts.js        # 关系人管理
│       ├── domains.js         # 工作域管理
│       ├── settings.js        # 用户设置（飞书通知配置）
│       ├── admin.js           # 管理员接口
│       └── feishu-card.js     # 飞书卡片回调处理
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # 路由 + 布局
│   │   ├── store.js           # Zustand 全局状态
│   │   ├── api.js             # API 请求封装
│   │   ├── styles/App.css     # 全局样式
│   │   └── pages/
│   │       ├── Dashboard.jsx  # 仪表盘
│   │       ├── TaskList.jsx   # 任务列表
│   │       ├── TaskModal.jsx  # 新建/编辑任务弹窗
│   │       ├── ContactList.jsx
│   │       ├── ContactModal.jsx
│   │       ├── DomainManagement.jsx
│   │       ├── Settings.jsx
│   │       ├── Login.jsx
│   │       ├── Register.jsx
│   │       └── Admin*.jsx     # 管理员页面
│   ├── serve-with-proxy.cjs   # 生产环境静态服务 + API 代理
│   └── vite.config.js
├── backups/                   # 自动备份目录
└── backup.sh                  # 备份脚本
```

---

## 部署

### 环境要求
- Node.js >= 18
- PM2（全局安装）

### 安装依赖
```bash
# 后端
cd backend && npm install

# 前端
cd frontend && npm install && npm run build
```

### 启动服务
```bash
# 使用 PM2 启动
cd backend && pm2 start ecosystem.config.cjs

# 前端通过 serve-with-proxy.cjs 提供静态文件
cd frontend && pm2 start serve-with-proxy.cjs --name todolist-frontend
```

### 环境变量
在 `backend/ecosystem.config.cjs` 中配置：
- `JWT_SECRET` — JWT 签名密钥

### 飞书 Bot 配置
1. 在飞书开放平台创建应用，获取 App ID 和 App Secret
2. 在系统设置页面填入飞书配置并启用通知
3. 在飞书开放平台配置消息卡片回调地址：`https://your-domain/api/feishu/card-action`
4. 开通 `im:message.card:action` 事件订阅

---

## 数据库

数据库文件位于 `backend/data/todolist.db`（SQLite），主要表结构：

| 表名 | 用途 |
|------|------|
| `users` | 用户账号 + 飞书通知配置 |
| `tasks` | 任务数据（含每日提醒字段） |
| `contacts` | 关系人 |
| `domains` | 工作域 |
| `contact_domains` | 关系人-工作域多对多关联 |
| `invite_codes` | 注册邀请码 |

---

## 备份

每日自动备份（凌晨 3:00），保留最近 7 天：
```bash
# 手动备份
bash backup.sh
```

备份文件保存在 `backups/` 目录。

---

## License

MIT
