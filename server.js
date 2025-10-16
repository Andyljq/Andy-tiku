/**
 * Simple demo backend for "Andy题库"
 * - Email+password auth (bcrypt)
 * - Stores data in backend/data.json (lightweight, for demo only)
 * - Supports file/image uploads (saved in uploads/)
 *
 * NOTE: This is a demo implementation for non-production use.
 * For production, use a real database and secure file storage.
 */

const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());
app.use(cors({ origin: true, credentials: true }));

// storage
const dataFile = path.join(__dirname, 'data.json');
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
if (!fs.existsSync(dataFile)) {
  const init = { users: [], categories: [], questions: [] };
  fs.writeFileSync(dataFile, JSON.stringify(init, null, 2));
}
function readData(){ return JSON.parse(fs.readFileSync(dataFile)); }
function writeData(d){ fs.writeFileSync(dataFile, JSON.stringify(d, null, 2)); }

// multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadsDir); },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + '-' + Math.random().toString(36).slice(2,9) + ext);
  }
});
const upload = multer({ storage });

// --- Auth: register/login using email ---
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if(!email || !password) return res.status(400).json({ error: '缺少邮箱或密码' });
  const data = readData();
  if (data.users.find(u => u.email === email)) return res.status(400).json({ error: '邮箱已被注册' });
  const hash = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), email, password_hash: hash, created_at: new Date().toISOString() };
  data.users.push(user);
  writeData(data);
  // return minimal user info (no token for demo)
  res.json({ id: user.id, email: user.email });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const data = readData();
  const user = data.users.find(u => u.email === email);
  if (!user) return res.status(400).json({ error: '无效的邮箱或密码' });
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(400).json({ error: '无效的邮箱或密码' });
  // For demo, we return user info and a simple session id (not secure)
  const session = uuidv4();
  user.last_session = session;
  writeData(data);
  res.json({ id: user.id, email: user.email, session });
});

// simple middleware to check session
function authMiddleware(req, res, next){
  const session = req.headers['x-session'];
  if(!session) return res.status(401).json({ error: '未登录，请在请求头 x-session 里带上 session 值' });
  const data = readData();
  const user = data.users.find(u => u.last_session === session);
  if(!user) return res.status(401).json({ error: 'session 无效' });
  req.user = user;
  next();
}

// Categories
app.get('/api/categories', (req, res) => {
  const data = readData();
  res.json(data.categories);
});
app.post('/api/categories', authMiddleware, (req, res) => {
  const { name } = req.body;
  if(!name) return res.status(400).json({ error: '缺少名称' });
  const data = readData();
  const exists = data.categories.find(c => c.name === name);
  if (exists) return res.status(400).json({ error: '分类已存在' });
  const cat = { id: uuidv4(), name, created_at: new Date().toISOString() };
  data.categories.push(cat);
  writeData(data);
  res.json(cat);
});
app.delete('/api/categories/:id', authMiddleware, (req, res) => {
  const id = req.params.id;
  const data = readData();
  data.categories = data.categories.filter(c => c.id !== id);
  // set questions' category to null
  data.questions.forEach(q => { if(q.category_id === id) q.category_id = null; });
  writeData(data);
  res.json({ ok: true });
});

// Questions (upload)
app.get('/api/questions', (req, res) => {
  const { category } = req.query;
  const data = readData();
  let q = data.questions.slice().reverse(); // newest first
  if(category) q = q.filter(x => x.category_id === category);
  res.json(q);
});

app.post('/api/questions', authMiddleware, upload.single('file'), (req, res) => {
  const { title, content, category_id, question_type } = req.body;
  const file_path = req.file ? '/uploads/' + req.file.filename : null;
  const data = readData();
  const q = {
    id: uuidv4(),
    title: title || '',
    content: content || '',
    file_path,
    category_id: category_id || null,
    question_type: question_type || null,
    user_id: req.user.id,
    created_at: new Date().toISOString()
  };
  data.questions.push(q);
  writeData(data);
  res.json(q);
});

app.delete('/api/questions/:id', authMiddleware, (req, res) => {
  const id = req.params.id;
  const data = readData();
  const q = data.questions.find(x => x.id === id);
  if(!q) return res.status(404).json({ error: '未找到题目' });
  // allow deletion only by uploader (simple rule)
  if(q.user_id !== req.user.id) return res.status(403).json({ error: '没有权限删除' });
  // delete file if exists
  if(q.file_path){
    const p = path.join(__dirname, q.file_path);
    fs.unlink(p, ()=>{});
  }
  data.questions = data.questions.filter(x => x.id !== id);
  writeData(data);
  res.json({ ok: true });
});

// static uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.listen(PORT, () => {
  console.log('Andy题库 后端运行在 http://localhost:' + PORT);
});