const express = require('express');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure upload directory exists
const UPLOAD_ROOT = path.join(__dirname, 'uploads', 'quotations');
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

// Multer: store files under uploads/quotations/:id/
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(UPLOAD_ROOT, String(req.params.id));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const base = path.basename(file.originalname, ext).replace(/[^a-z0-9_\-]/gi, '_');
    cb(null, `${Date.now()}_${base}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (req, file, cb) => {
    const allowed = /\.(pdf|dwg|dxf|png|jpg|jpeg|svg|xlsx|docx|zip)$/i;
    cb(null, allowed.test(file.originalname));
  }
});

app.use(compression());
app.use(express.json({ limit: '10mb' }));

// Static files with 1-day cache
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true,
  lastModified: true
}));

// Serve uploaded files (auth protected via route)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use(session({
  secret: 'subtech_qm_secret_2026_v5',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 12 * 60 * 60 * 1000 }
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// ─── Middleware ───────────────────────────────────────────────
function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  return res.status(401).json({ error: true, message: 'Not authenticated' });
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.user && ['admin', 'superadmin'].includes(req.session.user.role)) return next();
  return res.status(403).json({ error: true, message: 'Admin access required' });
}

// ─── AUTH ─────────────────────────────────────────────────────
app.get('/api/auth/employees-list', (req, res) => {
  try {
    const employees = db.prepare('SELECT id, name FROM employees WHERE active=1 ORDER BY name').all();
    res.json(employees);
  } catch (e) { res.json([]); }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { type, name, pin, password } = req.body;
    if (type === 'admin') {
      const stored = db.prepare("SELECT value FROM settings WHERE key='admin_password'").get();
      if (!stored || password !== stored.value)
        return res.status(401).json({ error: true, message: 'Invalid admin password' });
      req.session.user = { id: 0, name: 'Admin', role: 'admin' };
      return res.json({ success: true, user: req.session.user });
    }
    const emp = db.prepare("SELECT * FROM employees WHERE name=? AND active=1").get(name);
    if (!emp || pin !== emp.pin)
      return res.status(401).json({ error: true, message: 'Invalid name or PIN' });
    req.session.user = { id: emp.id, name: emp.name, role: emp.role };
    res.json({ success: true, user: req.session.user });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.session.user });
});

// ─── SETTINGS ─────────────────────────────────────────────────
app.get('/api/settings', requireAuth, (req, res) => {
  try {
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const obj = {};
    rows.forEach(r => obj[r.key] = r.value);
    res.json(obj);
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/settings', requireAdmin, (req, res) => {
  try {
    const upsert = db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
    const updateMany = db.transaction((data) => {
      for (const [k, v] of Object.entries(data)) {
        upsert.run(k, String(v ?? ''));
      }
    });
    updateMany(req.body);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── EMPLOYEES ────────────────────────────────────────────────
app.get('/api/employees', requireAuth, (req, res) => {
  try {
    res.json(db.prepare('SELECT id,name,role,active,created_at FROM employees ORDER BY name').all());
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/employees', requireAdmin, (req, res) => {
  try {
    const { name, pin, role } = req.body;
    if (!name || !pin) return res.status(400).json({ error: true, message: 'Name and PIN are required' });
    if (pin.length < 4 || pin.length > 6) return res.status(400).json({ error: true, message: 'PIN must be 4-6 digits' });
    if (db.prepare('SELECT id FROM employees WHERE name=?').get(name))
      return res.status(400).json({ error: true, message: 'Employee with this name already exists' });
    const result = db.prepare("INSERT INTO employees(name,pin,role) VALUES(?,?,?)").run(name, pin, role || 'employee');
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.put('/api/employees/:id', requireAdmin, (req, res) => {
  try {
    const { name, pin, role, active } = req.body;
    const fields = [], vals = [];
    if (name !== undefined) { fields.push('name=?'); vals.push(name); }
    if (pin !== undefined) {
      if (pin.length < 4 || pin.length > 6)
        return res.status(400).json({ error: true, message: 'PIN must be 4-6 digits' });
      fields.push('pin=?'); vals.push(pin);
    }
    if (role !== undefined) { fields.push('role=?'); vals.push(role); }
    if (active !== undefined) { fields.push('active=?'); vals.push(active ? 1 : 0); }
    if (!fields.length) return res.status(400).json({ error: true, message: 'Nothing to update' });
    vals.push(req.params.id);
    db.prepare(`UPDATE employees SET ${fields.join(',')} WHERE id=?`).run(...vals);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/employees/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('UPDATE employees SET active=0 WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── PANEL TYPES ──────────────────────────────────────────────
app.get('/api/panel-types', requireAuth, (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM panel_types WHERE is_active=1 ORDER BY sort_order,name').all());
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/panel-types', requireAdmin, (req, res) => {
  try {
    const { name, name_hi, category } = req.body;
    if (!name) return res.status(400).json({ error: true, message: 'Name required' });
    const maxOrder = db.prepare('SELECT MAX(sort_order) as m FROM panel_types').get().m || 0;
    const result = db.prepare(`INSERT INTO panel_types(name,name_hi,category,sort_order) VALUES(?,?,?,?)`).run(
      name, name_hi || '', category || 'Other', maxOrder + 1
    );
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.put('/api/panel-types/:id', requireAdmin, (req, res) => {
  try {
    const { name, name_hi, category, is_active, sort_order } = req.body;
    const fields = [], vals = [];
    if (name !== undefined) { fields.push('name=?'); vals.push(name); }
    if (name_hi !== undefined) { fields.push('name_hi=?'); vals.push(name_hi); }
    if (category !== undefined) { fields.push('category=?'); vals.push(category); }
    if (is_active !== undefined) { fields.push('is_active=?'); vals.push(is_active ? 1 : 0); }
    if (sort_order !== undefined) { fields.push('sort_order=?'); vals.push(sort_order); }
    if (!fields.length) return res.status(400).json({ error: true, message: 'Nothing to update' });
    vals.push(req.params.id);
    db.prepare(`UPDATE panel_types SET ${fields.join(',')} WHERE id=?`).run(...vals);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/panel-types/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('UPDATE panel_types SET is_active=0 WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// Batch reorder: body = [{id, sort_order}, ...]
app.post('/api/panel-types/reorder', requireAdmin, (req, res) => {
  try {
    const upd = db.prepare('UPDATE panel_types SET sort_order=? WHERE id=?');
    const tx = db.transaction((items) => { for (const i of items) upd.run(i.sort_order, i.id); });
    tx(req.body);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── OLD PRODUCTS TABLE (legacy, price DB page) ────────────────
app.get('/api/products', requireAuth, (req, res) => {
  try {
    const { category, q } = req.query;
    let sql = 'SELECT * FROM products WHERE is_active=1';
    const params = [];
    if (category && category !== 'All') { sql += ' AND category=?'; params.push(category); }
    if (q) { sql += ' AND (name LIKE ? OR brand LIKE ? OR description LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY category,name';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.get('/api/products/categories', requireAuth, (req, res) => {
  try {
    res.json(db.prepare("SELECT DISTINCT category FROM products WHERE is_active=1 ORDER BY category").all().map(r => r.category));
  } catch (e) { res.json([]); }
});

app.post('/api/products', requireAdmin, (req, res) => {
  try {
    const { name, category, brand, description, hsn, unit, price, gst_percent } = req.body;
    if (!name || !category || price === undefined)
      return res.status(400).json({ error: true, message: 'Name, category, price required' });
    const result = db.prepare(
      "INSERT INTO products(name,category,brand,description,hsn,unit,price,gst_percent) VALUES(?,?,?,?,?,?,?,?)"
    ).run(name, category, brand || '', description || '', hsn || '8536', unit || 'Nos', parseFloat(price), parseInt(gst_percent) || 18);
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.put('/api/products/:id', requireAdmin, (req, res) => {
  try {
    const { name, category, brand, description, hsn, unit, price, gst_percent } = req.body;
    db.prepare(
      "UPDATE products SET name=?,category=?,brand=?,description=?,hsn=?,unit=?,price=?,gst_percent=? WHERE id=?"
    ).run(name, category, brand || '', description || '', hsn || '8536', unit || 'Nos', parseFloat(price), parseInt(gst_percent) || 18, req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('UPDATE products SET is_active=0 WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── SECTION PRODUCT TABLES ───────────────────────────────────
const SECTION_TABLES = {
  input: 'products_input',
  input_addons: 'products_input_addons',
  output: 'products_output',
  output_addons: 'products_output_addons',
  wiring: 'products_wiring',
  panel: 'products_panel',
  busbar: 'products_busbar'
};

app.get('/api/products/section/:section', requireAuth, (req, res) => {
  const tbl = SECTION_TABLES[req.params.section];
  if (!tbl) return res.status(400).json({ error: true, message: 'Unknown section' });
  try {
    const { q } = req.query;
    let sql = `SELECT * FROM ${tbl} WHERE is_active=1`;
    const params = [];
    if (q) { sql += ' AND (name LIKE ? OR brand LIKE ? OR component_type LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY name';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/products/section/:section', requireAdmin, (req, res) => {
  const tbl = SECTION_TABLES[req.params.section];
  if (!tbl) return res.status(400).json({ error: true, message: 'Unknown section' });
  try {
    const d = req.body;
    if (!d.name || !d.brand) return res.status(400).json({ error: true, message: 'Name and brand required' });
    // Build dynamic insert from body keys (only valid column values)
    const allowed = Object.keys(d).filter(k => !['id','is_active','created_at'].includes(k));
    const cols = allowed.join(',');
    const ph = allowed.map(() => '?').join(',');
    const vals = allowed.map(k => d[k]);
    const result = db.prepare(`INSERT INTO ${tbl}(${cols}) VALUES(${ph})`).run(...vals);
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.put('/api/products/section/:section/:id', requireAdmin, (req, res) => {
  const tbl = SECTION_TABLES[req.params.section];
  if (!tbl) return res.status(400).json({ error: true, message: 'Unknown section' });
  try {
    const d = req.body;
    const allowed = Object.keys(d).filter(k => !['id','is_active','created_at'].includes(k));
    if (!allowed.length) return res.status(400).json({ error: true, message: 'Nothing to update' });
    const set = allowed.map(k => `${k}=?`).join(',');
    const vals = [...allowed.map(k => d[k]), req.params.id];
    db.prepare(`UPDATE ${tbl} SET ${set} WHERE id=?`).run(...vals);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/products/section/:section/:id', requireAdmin, (req, res) => {
  const tbl = SECTION_TABLES[req.params.section];
  if (!tbl) return res.status(400).json({ error: true, message: 'Unknown section' });
  try {
    db.prepare(`UPDATE ${tbl} SET is_active=0 WHERE id=?`).run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── QUOTATIONS ───────────────────────────────────────────────
function nextQNumber() {
  const year = new Date().getFullYear();
  const row = db.prepare("SELECT value FROM settings WHERE key='q_counter'").get();
  const counter = parseInt(row?.value || '0') + 1;
  db.prepare("INSERT INTO settings(key,value) VALUES('q_counter',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(counter));
  return `STQ-${year}-${String(counter).padStart(4, '0')}`;
}

app.get('/api/quotations', requireAuth, (req, res) => {
  try {
    const user = req.session.user;
    const { status, q } = req.query;
    let sql = `SELECT q.id,q.q_number,q.status,q.customer_name,q.customer_company,q.panel_type,
      q.created_at,q.updated_at,q.created_by_name FROM quotations q WHERE 1=1`;
    const params = [];
    if (user.role === 'employee') { sql += ' AND q.created_by_name=?'; params.push(user.name); }
    if (status && status !== 'All') { sql += ' AND q.status=?'; params.push(status); }
    if (q) { sql += ' AND (q.customer_name LIKE ? OR q.q_number LIKE ? OR q.panel_type LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY q.id DESC';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.get('/api/quotations/:id', requireAuth, (req, res) => {
  try {
    const q = db.prepare('SELECT * FROM quotations WHERE id=?').get(req.params.id);
    if (!q) return res.status(404).json({ error: true, message: 'Quotation not found' });
    res.json(q);
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/quotations', requireAuth, (req, res) => {
  try {
    const d = req.body;
    const qnum = nextQNumber();
    const defaultTerms = db.prepare("SELECT value FROM settings WHERE key='default_terms'").get()?.value || '';
    const result = db.prepare(`
      INSERT INTO quotations(q_number,status,customer_name,customer_company,customer_attention,
        customer_phone,customer_email,customer_gstin,customer_address,project_name,panel_type,
        project_location,voltage,ref_number,bom_json,discount_pct,terms,notes,
        remarks_hi,design_files,created_by_name)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(qnum, d.status || 'Draft', d.customer_name || '', d.customer_company || '',
      d.customer_attention || '', d.customer_phone || '', d.customer_email || '',
      d.customer_gstin || '', d.customer_address || '', d.project_name || '',
      d.panel_type || '', d.project_location || '', d.voltage || '415V, 3Ph, 50Hz',
      d.ref_number || '',
      d.bom_json || '{"v":2,"sections":{"input":[],"input_addons":[],"output":[],"output_addons":[],"wiring":[],"panel":[],"busbar":[]}}',
      parseFloat(d.discount_pct) || 0, d.terms || defaultTerms, d.notes || '',
      d.remarks_hi || '', d.design_files || '[]',
      req.session.user.name);
    res.json({ success: true, id: result.lastInsertRowid, q_number: qnum });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.put('/api/quotations/:id', requireAuth, (req, res) => {
  try {
    const d = req.body;
    db.prepare(`
      UPDATE quotations SET status=?,customer_name=?,customer_company=?,customer_attention=?,
        customer_phone=?,customer_email=?,customer_gstin=?,customer_address=?,project_name=?,
        panel_type=?,project_location=?,voltage=?,ref_number=?,bom_json=?,discount_pct=?,
        terms=?,notes=?,remarks_hi=?,updated_at=datetime('now','localtime')
      WHERE id=?
    `).run(d.status, d.customer_name, d.customer_company, d.customer_attention,
      d.customer_phone, d.customer_email, d.customer_gstin, d.customer_address,
      d.project_name, d.panel_type, d.project_location, d.voltage, d.ref_number,
      d.bom_json, parseFloat(d.discount_pct) || 0, d.terms, d.notes,
      d.remarks_hi || '', req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/quotations/:id/pdf', requireAuth, (req, res) => {
  try {
    const { html } = req.body;
    db.prepare("UPDATE quotations SET pdf_data=?,updated_at=datetime('now','localtime') WHERE id=?").run(html, req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.get('/api/quotations/:id/pdf', requireAuth, (req, res) => {
  try {
    const row = db.prepare('SELECT pdf_data FROM quotations WHERE id=?').get(req.params.id);
    if (!row || !row.pdf_data) return res.status(404).send('<h2>PDF not found. Please save and generate first.</h2>');
    res.setHeader('Content-Type', 'text/html');
    res.send(row.pdf_data);
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/quotations/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('DELETE FROM quotations WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── DESIGN FILE UPLOADS ──────────────────────────────────────
app.get('/api/quotations/:id/files', requireAuth, (req, res) => {
  try {
    const row = db.prepare('SELECT design_files FROM quotations WHERE id=?').get(req.params.id);
    if (!row) return res.status(404).json({ error: true, message: 'Quotation not found' });
    res.json(JSON.parse(row.design_files || '[]'));
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/quotations/:id/files', requireAuth, upload.array('files', 10), (req, res) => {
  try {
    const row = db.prepare('SELECT design_files FROM quotations WHERE id=?').get(req.params.id);
    if (!row) return res.status(404).json({ error: true, message: 'Quotation not found' });
    const existing = JSON.parse(row.design_files || '[]');
    const newFiles = (req.files || []).map(f => ({
      filename: f.filename,
      originalname: f.originalname,
      size: f.size,
      mimetype: f.mimetype,
      url: `/uploads/quotations/${req.params.id}/${f.filename}`,
      uploaded_at: new Date().toISOString()
    }));
    const updated = [...existing, ...newFiles];
    db.prepare("UPDATE quotations SET design_files=?,updated_at=datetime('now','localtime') WHERE id=?")
      .run(JSON.stringify(updated), req.params.id);
    res.json({ success: true, files: updated });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/quotations/:id/files/:filename', requireAuth, (req, res) => {
  try {
    const row = db.prepare('SELECT design_files FROM quotations WHERE id=?').get(req.params.id);
    if (!row) return res.status(404).json({ error: true, message: 'Quotation not found' });
    const files = JSON.parse(row.design_files || '[]');
    const target = files.find(f => f.filename === req.params.filename);
    if (target) {
      const fp = path.join(UPLOAD_ROOT, String(req.params.id), req.params.filename);
      try { fs.unlinkSync(fp); } catch (e2) {}
    }
    const updated = files.filter(f => f.filename !== req.params.filename);
    db.prepare("UPDATE quotations SET design_files=?,updated_at=datetime('now','localtime') WHERE id=?")
      .run(JSON.stringify(updated), req.params.id);
    res.json({ success: true, files: updated });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── LEADS ────────────────────────────────────────────────────
function nextLNumber() {
  const year = new Date().getFullYear();
  const row = db.prepare("SELECT value FROM settings WHERE key='l_counter'").get();
  const counter = parseInt(row?.value || '0') + 1;
  db.prepare("INSERT INTO settings(key,value) VALUES('l_counter',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(counter));
  return `SL-${year}-${String(counter).padStart(4, '0')}`;
}

app.get('/api/leads', requireAuth, (req, res) => {
  try {
    const user = req.session.user;
    const { status, q } = req.query;
    let sql = `SELECT * FROM leads WHERE 1=1`;
    const params = [];
    // Employees only see leads they created or are assigned to
    if (user.role === 'employee') {
      sql += ' AND (created_by=? OR assigned_to=?)';
      params.push(user.name, user.name);
    }
    if (status && status !== 'All') { sql += ' AND status=?'; params.push(status); }
    if (q) { sql += ' AND (customer_name LIKE ? OR l_number LIKE ? OR panel_type LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY id DESC';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.post('/api/leads', requireAuth, (req, res) => {
  try {
    const d = req.body;
    if (!d.customer_name) return res.status(400).json({ error: true, message: 'Customer name required' });
    const lnum = nextLNumber();
    const createdBy = req.session.user ? req.session.user.name : '';
    const result = db.prepare(`
      INSERT INTO leads(l_number,status,priority,customer_name,customer_company,customer_phone,
        customer_email,customer_location,panel_type,enquiry,source,notes,created_by,assigned_to)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(lnum, 'New', d.priority || 'Medium', d.customer_name, d.customer_company || '',
      d.customer_phone || '', d.customer_email || '', d.customer_location || '',
      d.panel_type || '', d.enquiry || '', d.source || 'Manual', d.notes || '',
      createdBy, d.assigned_to || '');
    res.json({ success: true, id: result.lastInsertRowid, l_number: lnum });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// Public leads endpoint for external configurator
app.post('/api/leads/public', (req, res) => {
  try {
    const d = req.body;
    if (!d.customer_name) return res.status(400).json({ error: true, message: 'Customer name required' });
    const lnum = nextLNumber();
    const result = db.prepare(`
      INSERT INTO leads(l_number,status,priority,customer_name,customer_company,customer_phone,
        customer_email,customer_location,panel_type,enquiry,source,notes)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(lnum, 'New', d.priority || 'Medium', d.customer_name, d.customer_company || '',
      d.customer_phone || '', d.customer_email || '', d.customer_location || '',
      d.panel_type || '', d.enquiry || '', d.source || 'Website', d.notes || '');
    res.json({ success: true, id: result.lastInsertRowid, l_number: lnum });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.put('/api/leads/:id', requireAuth, (req, res) => {
  try {
    const d = req.body;
    db.prepare(`
      UPDATE leads SET status=?,priority=?,customer_name=?,customer_company=?,customer_phone=?,
        customer_email=?,customer_location=?,panel_type=?,enquiry=?,source=?,
        notes=?,follow_up_date=?,updated_at=datetime('now','localtime')
      WHERE id=?
    `).run(d.status, d.priority || 'Medium', d.customer_name, d.customer_company || '',
      d.customer_phone || '', d.customer_email || '', d.customer_location || '',
      d.panel_type || '', d.enquiry || '', d.source || 'Manual',
      d.notes || '', d.follow_up_date || null, req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// Assign lead to employee (admin only)
app.post('/api/leads/:id/assign', requireAdmin, (req, res) => {
  try {
    const { assigned_to } = req.body;
    db.prepare("UPDATE leads SET assigned_to=?,updated_at=datetime('now','localtime') WHERE id=?")
      .run(assigned_to || '', req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

app.delete('/api/leads/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('DELETE FROM leads WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// Convert lead to quotation
app.post('/api/leads/:id/convert', requireAuth, (req, res) => {
  try {
    const lead = db.prepare('SELECT * FROM leads WHERE id=?').get(req.params.id);
    if (!lead) return res.status(404).json({ error: true, message: 'Lead not found' });
    const qnum = nextQNumber();
    const defaultTerms = db.prepare("SELECT value FROM settings WHERE key='default_terms'").get()?.value || '';
    const result = db.prepare(`
      INSERT INTO quotations(q_number,status,customer_name,customer_company,customer_phone,
        customer_email,panel_type,project_location,bom_json,terms,remarks_hi,design_files,created_by_name)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(qnum, 'Draft', lead.customer_name, lead.customer_company, lead.customer_phone,
      lead.customer_email, lead.panel_type, lead.customer_location,
      '{"v":2,"sections":{"input":[],"input_addons":[],"output":[],"output_addons":[],"wiring":[],"panel":[],"busbar":[]}}',
      defaultTerms, '', '[]', req.session.user.name);
    db.prepare("UPDATE leads SET converted_q_id=?,status='Quoted',updated_at=datetime('now','localtime') WHERE id=?")
      .run(result.lastInsertRowid, lead.id);
    res.json({ success: true, quotation_id: result.lastInsertRowid, q_number: qnum });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── STATS ────────────────────────────────────────────────────
app.get('/api/stats', requireAuth, (req, res) => {
  try {
    const user = req.session.user;
    const isAdmin = user && ['admin','superadmin'].includes(user.role);

    const totalQuotations = db.prepare('SELECT COUNT(*) as c FROM quotations').get().c;
    const activeLeads = db.prepare("SELECT COUNT(*) as c FROM leads WHERE status NOT IN ('Won','Lost')").get().c;
    const wonDeals = db.prepare("SELECT COUNT(*) as c FROM leads WHERE status='Won'").get().c;
    const draftCount = db.prepare("SELECT COUNT(*) as c FROM quotations WHERE status='Draft'").get().c;
    const sentCount = db.prepare("SELECT COUNT(*) as c FROM quotations WHERE status='Sent'").get().c;
    const newLeadCount = db.prepare("SELECT COUNT(*) as c FROM leads WHERE status='New'").get().c;
    const totalEmployees = db.prepare("SELECT COUNT(*) as c FROM employees WHERE active=1").get().c;

    // Pipeline value: compute grand total from bom_json for all Sent quotations
    const sentQuotations = db.prepare(
      "SELECT bom_json, discount_pct FROM quotations WHERE status='Sent'"
    ).all();
    const pipelineValue = sentQuotations.reduce((acc, q) => {
      try {
        const bj = JSON.parse(q.bom_json || '{}');
        const sections = bj.sections || {};
        let subtotal = 0, totalGst = 0;
        Object.values(sections).forEach(rows => {
          (rows || []).forEach(r => {
            const lineAmt = (r.qty || 0) * (r.price || 0);
            subtotal += lineAmt;
            totalGst += lineAmt * ((r.gst || 0) / 100);
          });
        });
        const disc = parseFloat(q.discount_pct) || 0;
        const grand = (subtotal - subtotal * (disc / 100)) + totalGst;
        return acc + (grand || 0);
      } catch (e) { return acc; }
    }, 0);

    // Employee stats: ALL active employees (admin) or just self (employee)
    const allEmployees = isAdmin
      ? db.prepare("SELECT name FROM employees WHERE active=1 ORDER BY name").all()
      : [{ name: user.name }];

    const employeeStats = allEmployees.map(emp => {
      const qStats = db.prepare(`
        SELECT COUNT(*) as total,
          SUM(CASE WHEN status='Draft'    THEN 1 ELSE 0 END) as draft,
          SUM(CASE WHEN status='Sent'     THEN 1 ELSE 0 END) as sent,
          SUM(CASE WHEN status='Approved' THEN 1 ELSE 0 END) as approved,
          SUM(CASE WHEN status='Won'      THEN 1 ELSE 0 END) as won
        FROM quotations WHERE created_by_name=?
      `).get(emp.name);
      const lStats = db.prepare(`
        SELECT COUNT(*) as total_leads,
          SUM(CASE WHEN status='Won' THEN 1 ELSE 0 END) as won_leads
        FROM leads WHERE assigned_to=? OR created_by=?
      `).get(emp.name, emp.name);
      const tl = lStats.total_leads || 0;
      return {
        name: emp.name,
        total: qStats.total || 0,
        draft: qStats.draft || 0,
        sent: qStats.sent || 0,
        approved: qStats.approved || 0,
        won: qStats.won || 0,
        total_leads: tl,
        won_leads: lStats.won_leads || 0,
        win_rate: tl > 0 ? Math.round(((lStats.won_leads||0) / tl) * 100) : 0
      };
    });

    const year = new Date().getFullYear();
    const monthlyData = db.prepare(`
      SELECT strftime('%m', created_at) as month, COUNT(*) as count
      FROM quotations WHERE strftime('%Y', created_at)=?
      GROUP BY month ORDER BY month
    `).all(String(year));
    const monthly = Array(12).fill(0);
    monthlyData.forEach(r => { monthly[parseInt(r.month) - 1] = r.count; });

    const pipelineRows = db.prepare('SELECT status, COUNT(*) as count FROM leads GROUP BY status').all();
    const pipelineMap = {};
    pipelineRows.forEach(r => { pipelineMap[r.status] = r.count; });

    const recent = db.prepare(`
      SELECT id,q_number,status,customer_name,panel_type,created_at,created_by_name
      FROM quotations ORDER BY id DESC LIMIT 5
    `).all();

    const recentLeads = db.prepare(`
      SELECT id,l_number,status,priority,customer_name,panel_type,assigned_to,created_at
      FROM leads ORDER BY id DESC LIMIT 4
    `).all();

    res.json({
      totalQuotations, activeLeads, wonDeals, draftCount, sentCount,
      newLeadCount, totalEmployees, pipelineValue,
      monthly, pipeline: pipelineMap, recent, recentLeads, employeeStats
    });
  } catch (e) {
    res.status(500).json({ error: true, message: e.message });
  }
});

// ─── START ────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Quotation Maker v5 running at:\n`);
  console.log(`  Local:   http://localhost:${PORT}`);
  const { networkInterfaces } = require('os');
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  Network: http://${net.address}:${PORT}`);
      }
    }
  }
  console.log(`\n  Default admin password: subtech@admin\n`);
});
