const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { Tables } = require('../Constants/constants');
const settings = require('../settings.json').settings;

class DBInitializer {
  static async init() {
    const dbPath = settings.dbPath;
    const scriptsDir = settings.dbScriptsFolderPath;

    const createBaseSchema = (db) => new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run(`CREATE TABLE IF NOT EXISTS ${Tables.CONTRACT_VERSION} (
          Id INTEGER PRIMARY KEY AUTOINCREMENT,
          Version FLOAT NOT NULL,
          Description TEXT,
          CreatedOn DATETIME DEFAULT CURRENT_TIMESTAMP,
          LastUpdatedOn DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS ${Tables.SQLSCRIPTMIGRATIONS} (
          Id INTEGER PRIMARY KEY AUTOINCREMENT,
          Sprint TEXT NOT NULL,
          ScriptName TEXT NOT NULL,
          ExecutedTimestamp TEXT,
          ConcurrencyKey TEXT
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS ${Tables.ACTIVITYLOG} (
          Id INTEGER PRIMARY KEY AUTOINCREMENT,
          ActivityType TEXT,
          User TEXT,
          Service TEXT,
          Action TEXT,
          Message TEXT,
          ExceptionMessage TEXT,
          TimeStamp TEXT
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS ${Tables.HELLO} (
          Id INTEGER PRIMARY KEY AUTOINCREMENT,
          Message TEXT NOT NULL,
          CreatedOn DATETIME DEFAULT CURRENT_TIMESTAMP,
          LastUpdatedOn DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
          if (err) return reject(err);
          resolve();
        });
      });
    });

    const runMigrations = (db) => new Promise(async (resolve) => {
      try {
        if (!fs.existsSync(scriptsDir)) return resolve();
        const folders = fs.readdirSync(scriptsDir).filter(f => f.startsWith('Sprint_')).sort();
        for (const folder of folders) {
          const folderPath = path.join(scriptsDir, folder);
          const files = fs.readdirSync(folderPath).filter(f => /^\d+_.+\.sql$/.test(f)).sort();
          for (const file of files) {
            const already = await new Promise((res, rej) => {
              db.get(`SELECT 1 FROM ${Tables.SQLSCRIPTMIGRATIONS} WHERE Sprint = ? AND ScriptName = ?`, [folder, file], (e, r) => {
                if (e) return rej(e);
                res(!!r);
              });
            });
            if (!already) {
              const sql = fs.readFileSync(path.join(folderPath, file), 'utf8');
              await new Promise((res, rej) => db.exec(sql, (e) => e ? rej(e) : res()));
              await new Promise((res, rej) => db.run(`INSERT INTO ${Tables.SQLSCRIPTMIGRATIONS}(Sprint, ScriptName, ExecutedTimestamp) VALUES(?,?,datetime('now'))`, [folder, file], (e) => e ? rej(e) : res()));
            }
          }
        }
      } catch (e) {
        console.error('Migration error:', e.message);
      }
      resolve();
    });

    const ensureDefaultHello = (db) => new Promise((resolve, reject) => {
      db.get(`SELECT COUNT(1) AS C FROM ${Tables.HELLO}`, (e, row) => {
        if (e) return reject(e);
        if (row && row.C > 0) return resolve();
        db.run(`INSERT INTO ${Tables.HELLO}(Message) VALUES (?)`, ['Hello World!'], (err) => err ? reject(err) : resolve());
      });
    });

    if (!fs.existsSync(dbPath)) {
      const db = new sqlite3.Database(dbPath);
      try {
        await createBaseSchema(db);
        await ensureDefaultHello(db);
      } finally {
        db.close();
      }
    }

    if (fs.existsSync(dbPath)) {
      const db = new sqlite3.Database(dbPath);
      try {
        await runMigrations(db);
      } finally {
        db.close();
      }
    }
  }
}

module.exports = { DBInitializer };
