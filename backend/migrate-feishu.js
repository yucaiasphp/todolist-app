const db = require('./db');
const cols = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
const migrations = [
  ['feishu_app_id', "ALTER TABLE users ADD COLUMN feishu_app_id TEXT DEFAULT ''"],
  ['feishu_app_secret', "ALTER TABLE users ADD COLUMN feishu_app_secret TEXT DEFAULT ''"],
  ['feishu_receive_id', "ALTER TABLE users ADD COLUMN feishu_receive_id TEXT DEFAULT ''"],
  ['feishu_receive_id_type', "ALTER TABLE users ADD COLUMN feishu_receive_id_type TEXT DEFAULT 'open_id'"],
];
for (const [col, sql] of migrations) {
  if (!cols.includes(col)) {
    db.exec(sql);
    console.log('Added:', col);
  } else {
    console.log('Exists:', col);
  }
}
console.log('Migration done');
