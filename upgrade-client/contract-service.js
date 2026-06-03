const HotPocket = require('hotpocket-js-client');
const bson = require('bson');

class ContractService {
  constructor(servers, keyPair, protocolJson = true) {
    this.servers = servers;
    this.userKeyPair = keyPair;
    this.protocol = protocolJson ? HotPocket.protocols.json : HotPocket.protocols.bson;
    this.client = null;
    this.promiseMap = new Map();
  }

  async init() {
    if (!this.client) this.client = await HotPocket.createClient(this.servers, this.userKeyPair, { protocol: this.protocol });

    this.client.on(HotPocket.events.disconnect, () => console.log('Disconnected'));
    this.client.on(HotPocket.events.connectionChange, (server, action) => console.log(server + ' ' + action));
    this.client.on(HotPocket.events.contractOutput, r => {
      r.outputs.forEach(o => {
        let output = o;
        try { output = typeof o === 'string' ? JSON.parse(o) : o; } catch (_) { try { output = bson.deserialize(o); } catch (_) { /* ignore */ } }
        const pId = output.promiseId;
        if (pId && this.promiseMap.has(pId)) {
          const { resolve, reject } = this.promiseMap.get(pId);
          if (output.error) reject(output.error); else resolve(output.success || output);
          this.promiseMap.delete(pId);
        }
      });
    });

    if (!(await this.client.connect())) {
      console.log('Connection failed.');
      return false;
    }
    console.log('HotPocket Connected.');
    return true;
  }

  async submitInput(payload) {
    const promiseId = Math.random().toString(36).slice(2);
    const withPid = Object.assign({ promiseId }, payload);
    const data = Buffer.from(JSON.stringify(withPid));
    const submission = await this.client.submitContractInput(data);
    return new Promise((resolve, reject) => {
      this.promiseMap.set(promiseId, { resolve, reject });
      submission?.submissionStatus?.then(s => {
        if (s.status !== 'accepted') {
          reject({ code: 500, message: 'Ledger_Rejection: ' + s.reason });
          this.promiseMap.delete(promiseId);
        }
      });
    });
  }
}

module.exports = ContractService;
