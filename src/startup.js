const HotPocket = require('hotpocket-nodejs-contract');
const { Controller } = require('./controller');
const { DBInitializer } = require('./Data.Deploy/initDB');
const { SqliteDatabase } = require('./Services/Common.Services/dbHandler');
const { Tables } = require('./Constants/constants');
const settings = require('./settings.json').settings;

const contract = async (ctx) => {
  console.log('HelloWorld contract is running.');

  try { await DBInitializer.init(); } catch (e) { console.error('DB init error:', e); }

  // log current version
  try {
    const db = new SqliteDatabase(settings.dbPath);
    db.open();
    const last = await db.getLastRecord(Tables.CONTRACT_VERSION);
    console.log('Current contract version:', last && last.Version ? last.Version : '1.0');
    db.close();
  } catch (e) { console.log('Version read error:', e && e.message ? e.message : e); }

  const controller = new Controller();

  for (const user of ctx.users.list()) {
    for (const input of user.inputs) {
      const buf = await ctx.users.read(input);
      let message = {};
      try { message = JSON.parse(buf.toString()); } catch (e) { message = {}; }
      const response = await controller.handle(user, message);
      await user.send(response);
    }
  }
};

const hpc = new HotPocket.Contract();
hpc.init(contract);
