const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const db = new sqlite3.Database(path.join(__dirname, "oralvis.db"));

db.serialize(() => {

  // PATIENTS
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      patient_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      password TEXT
    )
  `);

  // DENTISTS
  db.run(`
    CREATE TABLE IF NOT EXISTS dentists (
      dentist_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      password TEXT,
      specialization TEXT
    )
  `);

  // CHECKUP REQUESTS
  db.run(`
    CREATE TABLE IF NOT EXISTS checkup_requests (
      request_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      dentist_id INTEGER,
      status TEXT DEFAULT 'CREATED',
      issue TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES users(patient_id),
      FOREIGN KEY (dentist_id) REFERENCES dentists(dentist_id)
    )
  `);

  // CHECKUP REPORT
  db.run(`
    CREATE TABLE IF NOT EXISTS checkup_reports (
      report_id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES checkup_requests(request_id)
    )
  `);

  // CHECKUP IMAGES
  db.run(`
    CREATE TABLE IF NOT EXISTS checkup_images (
      image_id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER,
      image_path TEXT,
      FOREIGN KEY (report_id) REFERENCES checkup_reports(report_id)
    )
  `);
});

module.exports = db;
