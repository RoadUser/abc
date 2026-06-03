const sqlite3 = require('sqlite3').verbose();

const DataTypes = {
  TEXT: 'TEXT',
  INTEGER: 'INTEGER',
  NULL: 'NULL'
};

class SqliteDatabase {
  constructor(dbFile) {
    this.dbFile = dbFile;
    this.openConnections = 0;
    this.db = null;
  }

  open() {
    if (this.openConnections <= 0) {
      this.db = new sqlite3.Database(this.dbFile);
      this.openConnections = 1;
    } else this.openConnections++;
  }

  close() {
    if (this.openConnections <= 1) {
      if (this.db) this.db.close();
      this.db = null;
      this.openConnections = 0;
    } else this.openConnections--;
  }

  async runQuery(query, params = null) {
    return new Promise((resolve, reject) => {
      this.db.run(query, params ? params : [], function (err) {
        if (err) return reject(err);
        resolve({ lastId: this.lastID, changes: this.changes });
      });
    });
  }

  async runSelectQuery(query, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(query, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }

  async getLastRecord(tableName) {
    return new Promise((resolve, reject) => {
      this.db.get(`SELECT * FROM ${tableName} ORDER BY Id DESC LIMIT 1`, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  async insertValue(tableName, value) {
    return this.insertValues(tableName, [value]);
  }

  async insertValues(tableName, values) {
    if (!values || !values.length) return { lastId: 0, changes: 0 };
    const columnNames = Object.keys(values[0]);
    let rowValueStr = '';
    let params = [];
    for (const val of values) {
      rowValueStr += '(' + columnNames.map(() => '?').join(',') + '),';
      params.push(...columnNames.map(c => (val[c] !== undefined ? val[c] : null)));
    }
    rowValueStr = rowValueStr.slice(0, -1);
    const q = `INSERT INTO ${tableName}(${columnNames.join(',')}) VALUES ${rowValueStr}`;
    return this.runQuery(q, params);
  }

  async updateValue(tableName, value, filter = null) {
    const columns = Object.keys(value);
    let setStr = columns.map(c => `${c} = ?`).join(',');
    let params = columns.map(c => (value[c] !== undefined ? value[c] : null));

    let whereStr = '1=1';
    if (filter && Object.keys(filter).length) {
      whereStr = Object.keys(filter).map(k => `${k} = ?`).join(' AND ');
      params = params.concat(Object.keys(filter).map(k => filter[k]));
    }
    const q = `UPDATE ${tableName} SET ${setStr} WHERE ${whereStr}`;
    return this.runQuery(q, params);
  }

  async deleteValues(tableName, filter = null) {
    let whereStr = '1=1';
    let params = [];
    if (filter && Object.keys(filter).length) {
      whereStr = Object.keys(filter).map(k => `${k} = ?`).join(' AND ');
      params = Object.keys(filter).map(k => filter[k]);
    }
    const q = `DELETE FROM ${tableName} WHERE ${whereStr}`;
    return this.runQuery(q, params);
  }

  async getValues(tableName, filter = null) {
    let whereStr = '1=1';
    let params = [];
    if (filter && Object.keys(filter).length) {
      whereStr = Object.keys(filter).map(k => `${k} = ?`).join(' AND ');
      params = Object.keys(filter).map(k => filter[k]);
    }
    const q = `SELECT * FROM ${tableName} WHERE ${whereStr}`;
    return this.runSelectQuery(q, params);
  }
}

module.exports = { SqliteDatabase, DataTypes };
