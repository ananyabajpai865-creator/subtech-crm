const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'subtech_data.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('cache_size = -64000');
db.pragma('foreign_keys = ON');

function init() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      pin TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'employee',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT,
      spec TEXT,
      hsn TEXT DEFAULT '8536',
      unit TEXT DEFAULT 'Nos',
      price REAL NOT NULL DEFAULT 0,
      gst INTEGER DEFAULT 18,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS quotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      q_number TEXT UNIQUE,
      status TEXT DEFAULT 'Draft',
      customer_name TEXT,
      customer_company TEXT,
      customer_attention TEXT,
      customer_phone TEXT,
      customer_email TEXT,
      customer_gstin TEXT,
      customer_address TEXT,
      project_name TEXT,
      panel_type TEXT,
      project_location TEXT,
      voltage TEXT DEFAULT '415V, 3Ph, 50Hz',
      ref_number TEXT,
      bom_json TEXT DEFAULT '{"v":2,"sections":{"input":[],"input_addons":[],"output":[],"output_addons":[],"wiring":[],"panel":[],"busbar":[]}}',
      discount_pct REAL DEFAULT 0,
      terms TEXT,
      notes TEXT,
      remarks_hi TEXT DEFAULT '',
      design_files TEXT DEFAULT '[]',
      pdf_data TEXT,
      created_by INTEGER REFERENCES employees(id),
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      l_number TEXT UNIQUE,
      status TEXT DEFAULT 'New',
      priority TEXT DEFAULT 'Medium',
      customer_name TEXT NOT NULL,
      customer_company TEXT,
      customer_phone TEXT,
      customer_email TEXT,
      customer_location TEXT,
      panel_type TEXT,
      enquiry TEXT,
      source TEXT DEFAULT 'Manual',
      assigned_to TEXT DEFAULT '',
      created_by TEXT DEFAULT '',
      converted_q_id INTEGER REFERENCES quotations(id),
      notes TEXT,
      follow_up_date TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS panel_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      name_hi TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      description TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_input (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '', current_rating TEXT DEFAULT '',
      breaking_capacity TEXT DEFAULT '', poles TEXT DEFAULT '',
      trip_type TEXT DEFAULT '', mounting TEXT DEFAULT '',
      frame_size TEXT DEFAULT '', voltage_rating TEXT DEFAULT '415V',
      ct_ratio TEXT DEFAULT '', accuracy_class TEXT DEFAULT '',
      display_type TEXT DEFAULT '', protection_functions TEXT DEFAULT '',
      catalog_no TEXT DEFAULT '', hsn TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos', price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 18, remarks TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_input_addons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '', voltage_range TEXT DEFAULT '',
      protection_level TEXT DEFAULT '', discharge_current TEXT DEFAULT '',
      time_delay TEXT DEFAULT '', output_contacts TEXT DEFAULT '',
      input_voltage TEXT DEFAULT '', mounting TEXT DEFAULT '',
      catalog_no TEXT DEFAULT '', hsn TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos', price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 18, remarks TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_output (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '', hp_rating TEXT DEFAULT '',
      current_rating TEXT DEFAULT '', current_range TEXT DEFAULT '',
      poles TEXT DEFAULT '', coil_voltage TEXT DEFAULT '',
      ac3_rating TEXT DEFAULT '', utilization_category TEXT DEFAULT '',
      aux_contacts TEXT DEFAULT '', trip_class TEXT DEFAULT '',
      starter_type TEXT DEFAULT '', color TEXT DEFAULT '',
      catalog_no TEXT DEFAULT '', hsn TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos', price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 18, remarks TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_output_addons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '', hp_rating TEXT DEFAULT '',
      kw_rating TEXT DEFAULT '', input_voltage TEXT DEFAULT '',
      output_voltage TEXT DEFAULT '', ip_rating TEXT DEFAULT '',
      control_type TEXT DEFAULT '', communication TEXT DEFAULT '',
      display_type TEXT DEFAULT '', brand_model TEXT DEFAULT '',
      dio_count TEXT DEFAULT '', generator_kva TEXT DEFAULT '',
      catalog_no TEXT DEFAULT '', hsn TEXT DEFAULT '',
      unit TEXT DEFAULT 'Nos', price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 18, remarks TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_wiring (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '', cross_section TEXT DEFAULT '',
      core_count TEXT DEFAULT '', insulation TEXT DEFAULT '',
      color TEXT DEFAULT '', voltage_grade TEXT DEFAULT '',
      current_capacity TEXT DEFAULT '', duct_width TEXT DEFAULT '',
      duct_depth TEXT DEFAULT '', rail_type TEXT DEFAULT '',
      terminal_pitch TEXT DEFAULT '', terminal_current TEXT DEFAULT '',
      wire_range TEXT DEFAULT '', unit_length TEXT DEFAULT '',
      catalog_no TEXT DEFAULT '', hsn TEXT DEFAULT '',
      unit TEXT DEFAULT 'Mtr', price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 18, remarks TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_panel (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '',
      panel_width_mm INTEGER DEFAULT 0, panel_height_mm INTEGER DEFAULT 0,
      panel_depth_mm INTEGER DEFAULT 0, sheet_thickness TEXT DEFAULT '',
      material TEXT DEFAULT '', finish TEXT DEFAULT '',
      color_shade TEXT DEFAULT '', ip_rating TEXT DEFAULT '',
      ik_rating TEXT DEFAULT '', mounting_type TEXT DEFAULT '',
      door_type TEXT DEFAULT '', weight_kg REAL DEFAULT 0,
      gland_size TEXT DEFAULT '', fan_cfm TEXT DEFAULT '',
      watt_rating TEXT DEFAULT '', catalog_no TEXT DEFAULT '',
      hsn TEXT DEFAULT '', unit TEXT DEFAULT 'Nos',
      price REAL DEFAULT 0, gst_percent REAL DEFAULT 18,
      remarks TEXT DEFAULT '', is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS products_busbar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, brand TEXT NOT NULL,
      component_type TEXT DEFAULT '', material TEXT DEFAULT '',
      width_mm INTEGER DEFAULT 0, thickness_mm REAL DEFAULT 0,
      cross_section_sqmm INTEGER DEFAULT 0, current_capacity TEXT DEFAULT '',
      length_mm INTEGER DEFAULT 0, voltage_rating TEXT DEFAULT '',
      insulation_level TEXT DEFAULT '', color TEXT DEFAULT '',
      bore_size TEXT DEFAULT '', shrink_ratio TEXT DEFAULT '',
      catalog_no TEXT DEFAULT '', hsn TEXT DEFAULT '',
      unit TEXT DEFAULT 'Kg', price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 18, remarks TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Migrations for existing DBs
  const migrations = [
    "ALTER TABLE quotations ADD COLUMN pdf_data TEXT",
    "ALTER TABLE leads ADD COLUMN converted_q_id INTEGER REFERENCES quotations(id)",
    "ALTER TABLE leads ADD COLUMN follow_up_date TEXT",
    "ALTER TABLE leads ADD COLUMN priority TEXT DEFAULT 'Medium'",
    'ALTER TABLE quotations ADD COLUMN remarks_hi TEXT DEFAULT ""',
    'ALTER TABLE quotations ADD COLUMN design_files TEXT DEFAULT "[]"',
    'ALTER TABLE leads ADD COLUMN assigned_to TEXT DEFAULT ""',
    'ALTER TABLE leads ADD COLUMN created_by TEXT DEFAULT ""',
    'ALTER TABLE products ADD COLUMN is_active INTEGER DEFAULT 1',
    'UPDATE products SET is_active=active WHERE is_active IS NULL',
    'ALTER TABLE products ADD COLUMN description TEXT DEFAULT ""',
    'UPDATE products SET description=COALESCE(spec,"") WHERE description=""',
    'ALTER TABLE products ADD COLUMN gst_percent INTEGER DEFAULT 18',
    'UPDATE products SET gst_percent=COALESCE(gst,18) WHERE gst_percent IS NULL',
    'ALTER TABLE quotations ADD COLUMN created_by_name TEXT DEFAULT ""'
  ];
  for (const sql of migrations) {
    try { db.exec(sql); } catch(e) {}
  }

  // Seed default settings
  const settingsDefaults = {
    company_name: 'S S Power System',
    company_alt: 'Subtech',
    company_address: '271, Udyog Kendra II, Ecotech III, Greater Noida - 201306, UP, India',
    company_phone: '',
    company_email: 'info@subtech.in',
    company_gstin: '09ABSFS4326A1Z3',
    company_website: 'www.subtech.in',
    bank_name: '',
    bank_account: '',
    bank_ifsc: '',
    bank_branch: '',
    quotation_validity: '30',
    default_gst: '18',
    default_terms: `1. Quotation validity: 30 days from date of issue.
2. Payment: 50% advance, 40% before dispatch, 10% within 30 days of delivery.
3. Delivery: 3-4 weeks from receipt of order and advance payment.
4. Transportation: Extra at actual. Risk in transit is buyer's account.
5. Warranty: 12 months from commissioning or 18 months from dispatch, whichever is earlier.
6. GST: Extra as applicable.
7. All disputes subject to Greater Noida jurisdiction only.
8. Prices subject to change without notice if order not placed within validity period.`,
    admin_password: 'subtech@admin',
    q_counter: '0',
    l_counter: '0'
  };
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)`);
  for (const [k, v] of Object.entries(settingsDefaults)) {
    insertSetting.run(k, v);
  }

  // Seed admin employee if none
  if (db.prepare('SELECT COUNT(*) as c FROM employees').get().c === 0) {
    db.prepare(`INSERT INTO employees(name,pin,role) VALUES(?,?,?)`).run('Admin', '1234', 'admin');
  }

  // Seed old products table
  if (db.prepare('SELECT COUNT(*) as c FROM products').get().c === 0) {
    seedOldProducts();
  }

  // Seed panel_types
  if (db.prepare('SELECT COUNT(*) as c FROM panel_types').get().c === 0) {
    seedPanelTypes();
  }

  // Seed 7 section product tables
  if (db.prepare('SELECT COUNT(*) as c FROM products_input').get().c === 0) seedInputProducts();
  if (db.prepare('SELECT COUNT(*) as c FROM products_input_addons').get().c === 0) seedInputAddons();
  if (db.prepare('SELECT COUNT(*) as c FROM products_output').get().c === 0) seedOutputProducts();
  if (db.prepare('SELECT COUNT(*) as c FROM products_output_addons').get().c === 0) seedOutputAddons();
  if (db.prepare('SELECT COUNT(*) as c FROM products_wiring').get().c === 0) seedWiringProducts();
  if (db.prepare('SELECT COUNT(*) as c FROM products_panel').get().c === 0) seedPanelProducts();
  if (db.prepare('SELECT COUNT(*) as c FROM products_busbar').get().c === 0) seedBusbarProducts();
}

function seedPanelTypes() {
  const ins = db.prepare(`INSERT OR IGNORE INTO panel_types(name,name_hi,category,sort_order) VALUES(?,?,?,?)`);
  const types = [
    ['DOL Starter Panel','डीओएल स्टार्टर पैनल','Motor Control',1],
    ['Star Delta Starter Panel','स्टार डेल्टा स्टार्टर पैनल','Motor Control',2],
    ['VFD Panel','वीएफडी पैनल','Motor Control',3],
    ['Soft Starter Panel','सॉफ्ट स्टार्टर पैनल','Motor Control',4],
    ['MCC Panel','एमसीसी पैनल','Distribution',5],
    ['PCC Panel','पीसीसी पैनल','Distribution',6],
    ['LT Panel','एलटी पैनल','Distribution',7],
    ['AMF Panel','एएमएफ पैनल','Power Management',8],
    ['ATS Panel','एटीएस पैनल','Power Management',9],
    ['APFC Panel','एपीएफसी पैनल','Power Quality',10],
    ['Fire Fighting Panel','फायर फाइटिंग पैनल','Safety',11],
    ['Feeder Pillar','फीडर पिलर','Distribution',12],
    ['DB Board','डीबी बोर्ड','Distribution',13],
    ['Pump Control Panel','पंप कंट्रोल पैनल','Motor Control',14],
    ['Auto Changeover Panel','ऑटो चेंजओवर पैनल','Power Management',15],
    ['PLC Automation Panel','पीएलसी ऑटोमेशन पैनल','Automation',16],
    ['Custom Panel','कस्टम पैनल','General',17]
  ];
  for (const t of types) ins.run(...t);
}

function seedInputProducts() {
  const ins = db.prepare(`INSERT INTO products_input(name,brand,component_type,current_rating,breaking_capacity,poles,trip_type,mounting,frame_size,voltage_rating,ct_ratio,accuracy_class,display_type,protection_functions,catalog_no,hsn,unit,price,gst_percent) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['ACB 800A','L&T','ACB','800A','65kA','4P','Microprocessor','Drawout','','415V','','','','','ABS-804-A','8536','Nos',125000,18],
    ['ACB 1000A','L&T','ACB','1000A','65kA','4P','Microprocessor','Drawout','','415V','','','','','ABS-1004-A','8536','Nos',145000,18],
    ['ACB 1250A','L&T','ACB','1250A','65kA','4P','Microprocessor','Drawout','','415V','','','','','','8536','Nos',175000,18],
    ['ACB 1600A','Schneider','ACB','1600A','65kA','4P','Microprocessor','Drawout','','415V','','','','','','8536','Nos',210000,18],
    ['MCCB 63A','L&T','MCCB','63A','25kA','3P','TM','Fixed','BM100','415V','','','','','','8536','Nos',2850,18],
    ['MCCB 100A','L&T','MCCB','100A','25kA','3P','TM','Fixed','BM100','415V','','','','','','8536','Nos',3650,18],
    ['MCCB 160A','L&T','MCCB','160A','36kA','3P','TM','Fixed','BM250','415V','','','','','','8536','Nos',5200,18],
    ['MCCB 200A','Schneider','MCCB','200A','36kA','3P','ELR','Fixed','NSX250','415V','','','','','','8536','Nos',8500,18],
    ['MCCB 250A','Schneider','MCCB','250A','36kA','3P','ELR','Fixed','NSX250','415V','','','','','','8536','Nos',10500,18],
    ['MCCB 400A','L&T','MCCB','400A','50kA','3P','ELR','Fixed','BM400','415V','','','','','','8536','Nos',18500,18],
    ['MCCB 630A','L&T','MCCB','630A','50kA','3P','ELR','Fixed','BM630','415V','','','','','','8536','Nos',28000,18],
    ['Energy Meter 3Ph','Rishabh','Energy Meter','','','3P','N/A','Panel Mount','','415V','100/5A','1.0','Digital','','','9028','Nos',3500,18],
    ['CT 100/5A','AE','CT','','','','N/A','Panel Mount','','415V','100/5A','0.5','Analog','','','8504','Nos',450,18],
    ['CT 200/5A','AE','CT','','','','N/A','Panel Mount','','415V','200/5A','0.5','Analog','','','8504','Nos',650,18],
    ['CT 400/5A','AE','CT','','','','N/A','Panel Mount','','415V','400/5A','0.5','Analog','','','8504','Nos',850,18],
    ['Phase Failure Relay','Minilec','Protection Relay','','','','N/A','DIN Rail','','415V','','','','PF,OV,UV','','8536','Nos',850,18],
    ['RCCB 63A 30mA 2P','L&T','RCCB','63A','','2P','N/A','DIN Rail','','240V','','','','','','8536','Nos',1250,18],
    ['RCCB 63A 30mA 4P','L&T','RCCB','63A','','4P','N/A','DIN Rail','','415V','','','','','','8536','Nos',2200,18]
  ];
  for (const i of items) ins.run(...i);
}

function seedInputAddons() {
  const ins = db.prepare(`INSERT INTO products_input_addons(name,brand,component_type,voltage_range,protection_level,discharge_current,time_delay,output_contacts,mounting,hsn,unit,price) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['VMR 415V 3Ph','Minilec','VMR','320-460V','','','0-10s','1NO+1NC','DIN Rail','8536','Nos',1200],
    ['SPD Type 2 40kA','Schneider','SPD','','Type 2','40kA','','','DIN Rail','8536','Nos',4500],
    ['SPD Type 1+2 12.5kA','Schneider','SPD','','Type 1+2','12.5kA','','','DIN Rail','8536','Nos',8500],
    ['Neutral Link 100A','Generic','Neutral Link','','','','','','Busbar Mount','8538','Nos',350],
    ['Phase Indicator 415V','Generic','Phase Indicator','415V','','','','','Panel Mount','9405','Nos',120]
  ];
  for (const i of items) ins.run(...i);
}

function seedOutputProducts() {
  const ins = db.prepare(`INSERT INTO products_output(name,brand,component_type,hp_rating,current_rating,current_range,poles,coil_voltage,ac3_rating,aux_contacts,trip_class,color,hsn,unit,price) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['Contactor 9A','L&T','Contactor','3HP','9A','','3P','230V AC','AC3-9A','1NO+1NC','','','8536','Nos',680],
    ['Contactor 12A','L&T','Contactor','5HP','12A','','3P','230V AC','AC3-12A','1NO+1NC','','','8536','Nos',850],
    ['Contactor 18A','L&T','Contactor','7.5HP','18A','','3P','230V AC','AC3-18A','1NO+1NC','','','8536','Nos',1100],
    ['Contactor 25A','L&T','Contactor','10HP','25A','','3P','230V AC','AC3-25A','1NO+1NC','','','8536','Nos',1450],
    ['Contactor 32A','L&T','Contactor','15HP','32A','','3P','230V AC','AC3-32A','1NO+1NC','','','8536','Nos',1850],
    ['Contactor 50A','L&T','Contactor','25HP','50A','','3P','230V AC','AC3-50A','1NO+1NC','','','8536','Nos',2800],
    ['Contactor 65A','L&T','Contactor','30HP','65A','','3P','230V AC','AC3-65A','1NO+1NC','','','8536','Nos',3600],
    ['Contactor 80A','L&T','Contactor','40HP','80A','','3P','230V AC','AC3-80A','1NO+1NC','','','8536','Nos',4800],
    ['Contactor 95A','L&T','Contactor','50HP','95A','','3P','230V AC','AC3-95A','1NO+1NC','','','8536','Nos',5800],
    ['Overload Relay 4-6.3A','L&T','Overload Relay','','','4-6.3A','','','','','Class 10A','','8536','Nos',480],
    ['Overload Relay 6-10A','L&T','Overload Relay','','','6-10A','','','','','Class 10A','','8536','Nos',520],
    ['Overload Relay 9-13A','L&T','Overload Relay','','','9-13A','','','','','Class 10A','','8536','Nos',580],
    ['Overload Relay 12-18A','L&T','Overload Relay','','','12-18A','','','','','Class 10A','','8536','Nos',650],
    ['Overload Relay 17-25A','L&T','Overload Relay','','','17-25A','','','','','Class 10A','','8536','Nos',750],
    ['Overload Relay 24-37A','L&T','Overload Relay','','','24-37A','','','','','Class 10A','','8536','Nos',950],
    ['Overload Relay 37-50A','L&T','Overload Relay','','','37-50A','','','','','Class 10A','','8536','Nos',1150],
    ['Push Button Green','L&T','Push Button','','','','','','','','','Green','8536','Nos',85],
    ['Push Button Red','L&T','Push Button','','','','','','','','','Red','8536','Nos',85],
    ['Push Button Black','L&T','Push Button','','','','','','','','','Black','8536','Nos',85],
    ['Selector Switch 2-position','L&T','Selector Switch','','','','','','','1NO+1NC','','','8536','Nos',220],
    ['Selector Switch 3-position','L&T','Selector Switch','','','','','','','1NO+1NC','','','8536','Nos',280],
    ['Pilot Lamp Green 230V','TEKMEC','Pilot Lamp','','','','','230V AC','','','','Green','9405','Nos',65],
    ['Pilot Lamp Red 230V','TEKMEC','Pilot Lamp','','','','','230V AC','','','','Red','9405','Nos',65],
    ['Pilot Lamp Amber 230V','TEKMEC','Pilot Lamp','','','','','230V AC','','','','Amber','9405','Nos',65]
  ];
  for (const i of items) ins.run(...i);
}

function seedOutputAddons() {
  const ins = db.prepare(`INSERT INTO products_output_addons(name,brand,component_type,hp_rating,kw_rating,input_voltage,ip_rating,control_type,communication,brand_model,generator_kva,hsn,unit,price) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['VFD 5HP','ABB','VFD','5HP','3.7kW','415V 3Ph 50Hz','IP20','V/F','Modbus RTU','ABB ACS310','','8504','Nos',12500],
    ['VFD 10HP','ABB','VFD','10HP','7.5kW','415V 3Ph 50Hz','IP20','V/F','Modbus RTU','ABB ACS310','','8504','Nos',18500],
    ['VFD 20HP','Schneider','VFD','20HP','15kW','415V 3Ph 50Hz','IP21','Vector','Modbus RTU','Altivar 312','','8504','Nos',32000],
    ['VFD 30HP','Schneider','VFD','30HP','22kW','415V 3Ph 50Hz','IP21','Vector','Modbus RTU','Altivar 312','','8504','Nos',48000],
    ['Soft Starter 22kW','L&T','Soft Starter','30HP','22kW','415V 3Ph 50Hz','','','','','','8504','Nos',28000],
    ['AMF Controller','Subtech','AMF Controller','','','415V 3Ph','','','Modbus RTU','','Universal','8537','Nos',8500],
    ['ATS Controller','Subtech','ATS Controller','','','415V 3Ph','','','','','Universal','8537','Nos',6500]
  ];
  for (const i of items) ins.run(...i);
}

function seedWiringProducts() {
  const ins = db.prepare(`INSERT INTO products_wiring(name,brand,component_type,cross_section,core_count,insulation,color,voltage_grade,current_capacity,duct_width,duct_depth,rail_type,terminal_current,wire_range,hsn,unit,price) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['Wire 1.5sqmm Red','Polycab','Wire','1.5sqmm','1C','PVC','Red','1100V','16A','','','','','','8544','Mtr',14],
    ['Wire 1.5sqmm Black','Polycab','Wire','1.5sqmm','1C','PVC','Black','1100V','16A','','','','','','8544','Mtr',14],
    ['Wire 1.5sqmm Yellow','Polycab','Wire','1.5sqmm','1C','PVC','Yellow','1100V','16A','','','','','','8544','Mtr',14],
    ['Wire 2.5sqmm Red','Polycab','Wire','2.5sqmm','1C','PVC','Red','1100V','23A','','','','','','8544','Mtr',22],
    ['Wire 4sqmm Red','Polycab','Wire','4sqmm','1C','PVC','Red','1100V','31A','','','','','','8544','Mtr',36],
    ['Wire 6sqmm Red','Polycab','Wire','6sqmm','1C','PVC','Red','1100V','40A','','','','','','8544','Mtr',52],
    ['Wire 10sqmm Red','Polycab','Wire','10sqmm','1C','PVC','Red','1100V','58A','','','','','','8544','Mtr',85],
    ['Cable Duct 40x40mm','Legrand','Cable Duct','','','','','','','40mm','40mm','','','','3917','Mtr',85],
    ['Cable Duct 60x60mm','Legrand','Cable Duct','','','','','','','60mm','60mm','','','','3917','Mtr',130],
    ['Cable Duct 80x80mm','Legrand','Cable Duct','','','','','','','80mm','80mm','','','','3917','Mtr',185],
    ['DIN Rail TS35 2m','Phoenix','DIN Rail','','','','','','','','','TS35','','','7318','Nos',180],
    ['Terminal Block 10A','Connectwell','Terminal Block','','','','','','','','','','10A','1-2.5sqmm','8536','Nos',28],
    ['Terminal Block 25A','Connectwell','Terminal Block','','','','','','','','','','25A','2.5-6sqmm','8536','Nos',45],
    ['Ferrules 1.5sqmm Pkt','Altech','Ferrule','1.5sqmm','','','','','','','','','','0.5-1.5sqmm','8536','Pkt',180],
    ['Ferrules 2.5sqmm Pkt','Altech','Ferrule','2.5sqmm','','','','','','','','','','2.5sqmm','8536','Pkt',250],
    ['Cable Ties 100mm Pkt','Generic','Cable Tie','','','','','','','','','','','','3926','Pkt',35],
    ['Cable Ties 200mm Pkt','Generic','Cable Tie','','','','','','','','','','','','3926','Pkt',55]
  ];
  for (const i of items) ins.run(...i);
}

function seedPanelProducts() {
  const ins = db.prepare(`INSERT INTO products_panel(name,brand,component_type,panel_width_mm,panel_height_mm,panel_depth_mm,sheet_thickness,material,finish,color_shade,ip_rating,mounting_type,door_type,weight_kg,gland_size,watt_rating,hsn,unit,price) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['Panel Box 400x600x200 MS','Subtech','Enclosure',400,600,200,'2mm','MS CRCA','Powder Coated','RAL 7032','IP42','Wall Mounted','Single Door',12,'','','8538','Nos',3200],
    ['Panel Box 600x800x250 MS','Subtech','Enclosure',600,800,250,'2mm','MS CRCA','Powder Coated','RAL 7032','IP54','Floor Standing','Single Door',28,'','','8538','Nos',6800],
    ['Panel Box 800x1000x300 MS','Subtech','Enclosure',800,1000,300,'2mm','MS CRCA','Powder Coated','RAL 7032','IP54','Floor Standing','Single Door',45,'','','8538','Nos',11500],
    ['Panel Box 1000x2000x400 MS','Subtech','Enclosure',1000,2000,400,'2mm','MS CRCA','Powder Coated','RAL 7032','IP54','Floor Standing','Single Door',120,'','','8538','Nos',28000],
    ['Panel Box 1200x2000x600 MS','Subtech','Enclosure',1200,2000,600,'2mm','MS CRCA','Powder Coated','RAL 7032','IP54','Floor Standing','Double Door',180,'','','8538','Nos',42000],
    ['Panel Box 600x800x300 SS304','Subtech','Enclosure',600,800,300,'2mm','SS304','Stainless','','IP65','Wall Mounted','Single Door',35,'','','8538','Nos',18500],
    ['Mounting Plate 800x1800','Subtech','Mounting Plate',800,1800,0,'2mm','MS CRCA','','','','','',0,'','','7308','Nos',2800],
    ['Cable Gland M20 Brass','Comet','Cable Gland',0,0,0,'','Brass','','','IP68','','',0,'M20','','8538','Nos',85],
    ['Cable Gland M25 Brass','Comet','Cable Gland',0,0,0,'','Brass','','','IP68','','',0,'M25','','8538','Nos',120],
    ['Anti-Condensation Heater 25W','Stego','Heater',0,0,0,'','','','','','','',0,'','25W','8516','Nos',650],
    ['Panel Fan 100CFM 230V','Ebm-Papst','Fan',0,0,0,'','','','','','','',0,'','25W','8414','Nos',1200]
  ];
  for (const i of items) ins.run(...i);
}

function seedBusbarProducts() {
  const ins = db.prepare(`INSERT INTO products_busbar(name,brand,component_type,material,width_mm,thickness_mm,cross_section_sqmm,current_capacity,length_mm,voltage_rating,insulation_level,color,bore_size,shrink_ratio,hsn,unit,price) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const items = [
    ['Aluminium Busbar 25x5mm','Hindalco','Busbar','Aluminium',25,5,125,'160A',3000,'415V','','','','','7605','Kg',400],
    ['Aluminium Busbar 32x6mm','Hindalco','Busbar','Aluminium',32,6,192,'250A',3000,'415V','','','','','7605','Kg',400],
    ['Aluminium Busbar 50x6mm','Hindalco','Busbar','Aluminium',50,6,300,'400A',3000,'415V','','','','','7605','Kg',400],
    ['Aluminium Busbar 63x8mm','Hindalco','Busbar','Aluminium',63,8,504,'630A',3000,'415V','','','','','7605','Kg',400],
    ['Aluminium Busbar 80x10mm','Hindalco','Busbar','Aluminium',80,10,800,'800A',3000,'415V','','','','','7605','Kg',400],
    ['Copper Busbar 25x5mm','Hindalco','Busbar','Copper',25,5,125,'200A',3000,'415V','','','','','7407','Kg',700],
    ['Copper Busbar 50x6mm','Hindalco','Busbar','Copper',50,6,300,'500A',3000,'415V','','','','','7407','Kg',700],
    ['Busbar Insulator 50mm','Generic','Insulator','Polyamide',0,0,0,'','0','1.1kV','1.1kV','','M10','','8547','Nos',35],
    ['Busbar Insulator 63mm','Generic','Insulator','Polyamide',0,0,0,'','0','1.1kV','1.1kV','','M12','','8547','Nos',55],
    ['Heat Shrink Tube Red 32mm','Raychem','Shrink Tube','PVC',32,0,0,'','0','','1kV','Red','','2:1','3917','Mtr',85],
    ['Heat Shrink Tube Yellow 32mm','Raychem','Shrink Tube','PVC',32,0,0,'','0','','1kV','Yellow','','2:1','3917','Mtr',85],
    ['Heat Shrink Tube Blue 32mm','Raychem','Shrink Tube','PVC',32,0,0,'','0','','1kV','Blue','','2:1','3917','Mtr',85],
    ['Phase Tape Red 20m','3M','Phase Tape','PVC',0,0,0,'','0','','','Red','','','3919','Roll',45],
    ['Phase Tape Yellow 20m','3M','Phase Tape','PVC',0,0,0,'','0','','','Yellow','','','3919','Roll',45],
    ['Phase Tape Blue 20m','3M','Phase Tape','PVC',0,0,0,'','0','','','Blue','','','3919','Roll',45]
  ];
  for (const i of items) ins.run(...i);
}

function seedOldProducts() {
  const ins = db.prepare(`INSERT OR IGNORE INTO products(name,category,brand,description,unit,price,gst_percent,hsn,is_active) VALUES(?,?,?,?,?,?,?,?,1)`);
  const items = [
    // ACBs
    ['ACB 800A 3P 50kA','ACB','ABB','Air Circuit Breaker 800A 3 Pole 50kA','Nos',85000,18,'8536'],
    ['ACB 1000A 3P 50kA','ACB','ABB','Air Circuit Breaker 1000A 3 Pole 50kA','Nos',105000,18,'8536'],
    ['ACB 1600A 3P 50kA','ACB','ABB','Air Circuit Breaker 1600A 3 Pole 50kA','Nos',145000,18,'8536'],
    ['ACB 2000A 3P 65kA','ACB','ABB','Air Circuit Breaker 2000A 3 Pole 65kA','Nos',195000,18,'8536'],
    // MCCBs
    ['MCCB 63A 3P 25kA','MCCB','Schneider','Molded Case Circuit Breaker 63A 3P 25kA','Nos',3200,18,'8536'],
    ['MCCB 100A 3P 25kA','MCCB','Schneider','Molded Case Circuit Breaker 100A 3P 25kA','Nos',4800,18,'8536'],
    ['MCCB 160A 3P 25kA','MCCB','Schneider','Molded Case Circuit Breaker 160A 3P 25kA','Nos',7200,18,'8536'],
    ['MCCB 200A 3P 35kA','MCCB','Schneider','Molded Case Circuit Breaker 200A 3P 35kA','Nos',9500,18,'8536'],
    ['MCCB 250A 3P 35kA','MCCB','Schneider','Molded Case Circuit Breaker 250A 3P 35kA','Nos',12500,18,'8536'],
    ['MCCB 400A 3P 50kA','MCCB','Schneider','Molded Case Circuit Breaker 400A 3P 50kA','Nos',22000,18,'8536'],
    ['MCCB 630A 3P 50kA','MCCB','Schneider','Molded Case Circuit Breaker 630A 3P 50kA','Nos',38000,18,'8536'],
    // MCBs
    ['MCB 6A SP','MCB','Legrand','Miniature Circuit Breaker 6A Single Pole C-Curve','Nos',120,18,'8536'],
    ['MCB 16A SP','MCB','Legrand','Miniature Circuit Breaker 16A Single Pole C-Curve','Nos',140,18,'8536'],
    ['MCB 32A SP','MCB','Legrand','Miniature Circuit Breaker 32A Single Pole C-Curve','Nos',185,18,'8536'],
    ['MCB 6A 3P','MCB','Legrand','Miniature Circuit Breaker 6A 3 Pole C-Curve','Nos',380,18,'8536'],
    ['MCB 16A 3P','MCB','Legrand','Miniature Circuit Breaker 16A 3 Pole C-Curve','Nos',420,18,'8536'],
    ['MCB 32A 3P','MCB','Legrand','Miniature Circuit Breaker 32A 3 Pole C-Curve','Nos',580,18,'8536'],
    // Contactors
    ['Contactor 9A 230V','Contactor','Schneider','LC1D09 3P AC Contactor 9A 230V Coil','Nos',650,18,'8536'],
    ['Contactor 12A 230V','Contactor','Schneider','LC1D12 3P AC Contactor 12A 230V Coil','Nos',720,18,'8536'],
    ['Contactor 18A 230V','Contactor','Schneider','LC1D18 3P AC Contactor 18A 230V Coil','Nos',850,18,'8536'],
    ['Contactor 25A 230V','Contactor','Schneider','LC1D25 3P AC Contactor 25A 230V Coil','Nos',980,18,'8536'],
    ['Contactor 32A 230V','Contactor','Schneider','LC1D32 3P AC Contactor 32A 230V Coil','Nos',1150,18,'8536'],
    ['Contactor 40A 230V','Contactor','Schneider','LC1D40 3P AC Contactor 40A 230V Coil','Nos',1380,18,'8536'],
    ['Contactor 50A 230V','Contactor','Schneider','LC1D50 3P AC Contactor 50A 230V Coil','Nos',1680,18,'8536'],
    ['Contactor 65A 230V','Contactor','Schneider','LC1D65 3P AC Contactor 65A 230V Coil','Nos',2100,18,'8536'],
    ['Contactor 80A 230V','Contactor','Schneider','LC1D80 3P AC Contactor 80A 230V Coil','Nos',2650,18,'8536'],
    ['Contactor 95A 230V','Contactor','Schneider','LC1D95 3P AC Contactor 95A 230V Coil','Nos',3200,18,'8536'],
    // Overload Relays
    ['Overload Relay 0.63-1A','Overload Relay','Schneider','LRD06 Thermal Overload Relay 0.63-1A','Nos',580,18,'8536'],
    ['Overload Relay 1-1.6A','Overload Relay','Schneider','LRD07 Thermal Overload Relay 1-1.6A','Nos',580,18,'8536'],
    ['Overload Relay 1.6-2.5A','Overload Relay','Schneider','LRD08 Thermal Overload Relay 1.6-2.5A','Nos',580,18,'8536'],
    ['Overload Relay 2.5-4A','Overload Relay','Schneider','LRD10 Thermal Overload Relay 2.5-4A','Nos',580,18,'8536'],
    ['Overload Relay 4-6A','Overload Relay','Schneider','LRD12 Thermal Overload Relay 4-6A','Nos',620,18,'8536'],
    ['Overload Relay 5.5-8A','Overload Relay','Schneider','LRD14 Thermal Overload Relay 5.5-8A','Nos',620,18,'8536'],
    ['Overload Relay 7-10A','Overload Relay','Schneider','LRD16 Thermal Overload Relay 7-10A','Nos',680,18,'8536'],
    ['Overload Relay 9-13A','Overload Relay','Schneider','LRD21 Thermal Overload Relay 9-13A','Nos',720,18,'8536'],
    ['Overload Relay 12-18A','Overload Relay','Schneider','LRD22 Thermal Overload Relay 12-18A','Nos',780,18,'8536'],
    ['Overload Relay 16-24A','Overload Relay','Schneider','LRD32 Thermal Overload Relay 16-24A','Nos',850,18,'8536'],
    // Push Buttons
    ['Push Button Green NO','Push Button','Schneider','XB5AA31 Green Flush Push Button NO','Nos',220,18,'8536'],
    ['Push Button Red NC','Push Button','Schneider','XB5AA42 Red Flush Push Button NC','Nos',220,18,'8536'],
    ['Push Button Yellow NO','Push Button','Schneider','XB5AA51 Yellow Flush Push Button NO','Nos',220,18,'8536'],
    ['Emergency Stop 40mm','Push Button','Schneider','XB5AS8445 Emergency Stop 40mm Mushroom','Nos',680,18,'8536'],
    // Pilot Lamps
    ['Pilot Lamp Red LED 230V','Pilot Lamp','Schneider','XB5AVG4 Red LED Pilot Lamp 230V','Nos',185,18,'8536'],
    ['Pilot Lamp Green LED 230V','Pilot Lamp','Schneider','XB5AVG3 Green LED Pilot Lamp 230V','Nos',185,18,'8536'],
    ['Pilot Lamp Amber LED 230V','Pilot Lamp','Schneider','XB5AVG5 Amber LED Pilot Lamp 230V','Nos',185,18,'8536'],
    // Selector Switches
    ['Selector Switch 2 Pos','Selector Switch','Schneider','XB5AD21 2-Position Selector Switch','Nos',380,18,'8536'],
    ['Selector Switch 3 Pos','Selector Switch','Schneider','XB5AD33 3-Position Selector Switch','Nos',420,18,'8536'],
    ['Selector Switch Key 2 Pos','Selector Switch','Schneider','XB5AG21 Key Operated 2-Position','Nos',850,18,'8536'],
    // Timers
    ['Timer Relay 0.1-10s','Timer','Omron','H3CR-A8 ON-Delay Timer 0.1-10s 230V','Nos',980,18,'8536'],
    ['Timer Relay 1-60s','Timer','Omron','H3CR-A8 ON-Delay Timer 1-60s 230V','Nos',980,18,'8536'],
    ['Star Delta Timer 0-30s','Timer','Omron','H3CR-F Star Delta Timer 0-30s','Nos',1200,18,'8536'],
    // Aux Contactors / Relays
    ['Aux Contact Block NO+NC','Aux Contact','Schneider','LA1DN11 Aux Contact Block 1NO+1NC','Nos',180,18,'8536'],
    ['Relay 8 Pin 230V DPDT','Relay','Omron','MY2N DPDT 8 Pin Relay 230VAC','Nos',280,18,'8536'],
    ['Relay Base 8 Pin','Relay','Omron','PYF08A 8 Pin Relay Base','Nos',120,18,'8536'],
    ['Relay 11 Pin 230V 3PDT','Relay','Omron','MY3N 3PDT 11 Pin Relay 230VAC','Nos',320,18,'8536'],
    ['Relay Base 11 Pin','Relay','Omron','PYF11A 11 Pin Relay Base','Nos',140,18,'8536'],
    // Energy Meters / CTs
    ['Energy Meter 3P 100A','Energy Meter','Secure','Secure Elite 440 3P Energy Meter 100A','Nos',2800,18,'9028'],
    ['Energy Meter 3P CT Operated','Energy Meter','Secure','Secure Elite 440 3P CT Operated Energy Meter','Nos',3800,18,'9028'],
    ['CT 100/5A','CT','Kappa','Current Transformer 100/5A Class 1','Nos',480,18,'8504'],
    ['CT 200/5A','CT','Kappa','Current Transformer 200/5A Class 1','Nos',580,18,'8504'],
    ['CT 400/5A','CT','Kappa','Current Transformer 400/5A Class 1','Nos',750,18,'8504'],
    ['CT 600/5A','CT','Kappa','Current Transformer 600/5A Class 1','Nos',980,18,'8504'],
    // Busbars
    ['Aluminium Busbar 25x5mm','Busbar','Hindalco','Aluminium Busbar 25x5mm per kg','Kg',400,18,'7605'],
    ['Aluminium Busbar 32x6mm','Busbar','Hindalco','Aluminium Busbar 32x6mm per kg','Kg',400,18,'7605'],
    ['Aluminium Busbar 50x6mm','Busbar','Hindalco','Aluminium Busbar 50x6mm per kg','Kg',400,18,'7605'],
    ['Copper Busbar 25x5mm','Busbar','Hindalco','Copper Busbar 25x5mm per kg','Kg',700,18,'7407'],
    ['Copper Busbar 50x6mm','Busbar','Hindalco','Copper Busbar 50x6mm per kg','Kg',700,18,'7407'],
    // Cables & Wires
    ['Wire 1sqmm 100m Red','Cable','Polycab','FR PVC Single Core 1sqmm 100mtr Red','Coil',850,18,'8544'],
    ['Wire 1.5sqmm 100m Red','Cable','Polycab','FR PVC Single Core 1.5sqmm 100mtr Red','Coil',1150,18,'8544'],
    ['Wire 2.5sqmm 100m Red','Cable','Polycab','FR PVC Single Core 2.5sqmm 100mtr Red','Coil',1750,18,'8544'],
    ['Wire 4sqmm 100m Black','Cable','Polycab','FR PVC Single Core 4sqmm 100mtr Black','Coil',2600,18,'8544'],
    ['Wire 6sqmm 100m Black','Cable','Polycab','FR PVC Single Core 6sqmm 100mtr Black','Coil',3800,18,'8544'],
    ['Cable 3.5Cx16sqmm 1mtr','Cable','Polycab','XLPE Armoured 3.5Cx16sqmm per mtr','Mtr',380,18,'8544'],
    ['Cable 3.5Cx35sqmm 1mtr','Cable','Polycab','XLPE Armoured 3.5Cx35sqmm per mtr','Mtr',680,18,'8544'],
    ['Cable 3.5Cx70sqmm 1mtr','Cable','Polycab','XLPE Armoured 3.5Cx70sqmm per mtr','Mtr',1200,18,'8544'],
    ['Cable 3.5Cx120sqmm 1mtr','Cable','Polycab','XLPE Armoured 3.5Cx120sqmm per mtr','Mtr',1900,18,'8544'],
    // Enclosures
    ['Panel Box 400x600x200 MS','Enclosure','Subtech','MS CRCA Powder Coated Panel Box 400x600x200mm','Nos',3200,18,'8538'],
    ['Panel Box 600x800x250 MS','Enclosure','Subtech','MS CRCA Powder Coated Panel Box 600x800x250mm','Nos',6800,18,'8538'],
    ['Panel Box 800x1000x300 MS','Enclosure','Subtech','MS CRCA Powder Coated Panel Box 800x1000x300mm','Nos',11500,18,'8538'],
    ['Panel Box 1000x2000x400 MS','Enclosure','Subtech','MS CRCA Floor Mounted Double Door 1000x2000x400mm','Nos',28000,18,'8538'],
    ['Panel Box 1200x2000x600 MS','Enclosure','Subtech','MS CRCA Floor Mounted Double Door 1200x2000x600mm','Nos',42000,18,'8538'],
    // VFD / Soft Starters
    ['VFD 1HP 415V 3P','VFD','ABB','ACS355 VFD Drive 1HP 0.75kW 415V 3Phase','Nos',8500,18,'8504'],
    ['VFD 2HP 415V 3P','VFD','ABB','ACS355 VFD Drive 2HP 1.5kW 415V 3Phase','Nos',11000,18,'8504'],
    ['VFD 5HP 415V 3P','VFD','ABB','ACS355 VFD Drive 5HP 3.7kW 415V 3Phase','Nos',18500,18,'8504'],
    ['VFD 10HP 415V 3P','VFD','ABB','ACS355 VFD Drive 10HP 7.5kW 415V 3Phase','Nos',28000,18,'8504'],
    ['VFD 20HP 415V 3P','VFD','ABB','ACS355 VFD Drive 20HP 15kW 415V 3Phase','Nos',48000,18,'8504'],
    ['Soft Starter 18A 415V','Soft Starter','Schneider','ATS01N218QN Soft Starter 18A 415V','Nos',12500,18,'8504'],
    ['Soft Starter 32A 415V','Soft Starter','Schneider','ATS01N232QN Soft Starter 32A 415V','Nos',18500,18,'8504'],
    // PLC / Controllers
    ['PLC S7-1200 CPU 1212C','PLC','Siemens','SIMATIC S7-1200 CPU 1212C DC/DC/DC','Nos',28000,18,'8537'],
    ['AMF Controller','Controller','Deep Sea','DSE7310 Automatic Mains Failure Controller','Nos',22000,18,'8537'],
    ['APFC Controller 12 Step','Controller','Ducati','APFC Controller 12 Step 415V','Nos',8500,18,'8537'],
    // Accessories
    ['DIN Rail 1m','Accessory','Phoenix','TS35 DIN Rail 1 Meter','Nos',180,18,'7318'],
    ['Terminal Block 10A','Accessory','Connectwell','Screw Clamp Terminal Block 10A 2.5sqmm','Nos',28,18,'8536'],
    ['Terminal Block 25A','Accessory','Connectwell','Screw Clamp Terminal Block 25A 6sqmm','Nos',45,18,'8536'],
    ['Ferrule Set 1.5sqmm','Accessory','Altech','Pre-insulated End Ferrules 1.5sqmm Pkt100','Pkt',180,18,'8536'],
    ['Cable Duct 25x40mm 2m','Accessory','Hager','Slotted Cable Duct 25x40mm 2mtr','Nos',220,18,'3917'],
    ['Cable Duct 40x60mm 2m','Accessory','Hager','Slotted Cable Duct 40x60mm 2mtr','Nos',380,18,'3917'],
    // Labour
    ['Wiring Labour per day','Labour','Subtech','Electrician wiring labour per day','Day',1200,18,'9987'],
    ['Panel Fabrication Labour','Labour','Subtech','Panel fabrication and assembly per panel','Nos',5000,18,'9987'],
    ['Testing Commissioning','Labour','Subtech','Testing and commissioning charges','LS',8000,18,'9987'],
    ['Transportation Charges','Transport','Subtech','Transportation and forwarding charges','LS',3500,18,'9965'],
    ['Packing Charges','Packing','Subtech','Packing and forwarding charges','LS',1500,18,'9965']
  ];
  for (const i of items) ins.run(...i);
}

init();
module.exports = db;
