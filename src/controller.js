const { ServiceTypes } = require('./Constants/constants');
const { HelloController } = require('./Controllers/Hello.Controller');
const { UpgradeController } = require('./Controllers/Upgrade.Controller');

function getUserPubKeyHex(user) {
  // HotPocket user public key is typically hex string
  if (!user) return '';
  if (typeof user.publicKey === 'string') return user.publicKey;
  if (typeof user.pubKey === 'string') return user.pubKey;
  if (Buffer.isBuffer(user.publicKey)) return user.publicKey.toString('hex');
  return '';
}

class Controller {
  async handle(user, message) {
    const service = (message.Service || '').toString();
    switch (service) {
      case ServiceTypes.HELLO: {
        const ctrl = new HelloController(message);
        return await ctrl.handleRequest();
      }
      case ServiceTypes.UPGRADE: {
        const ctrl = new UpgradeController(message, getUserPubKeyHex(user));
        return await ctrl.handleRequest();
      }
      default:
        return { error: { code: 400, message: 'Invalid service' } };
    }
  }
}

module.exports = { Controller };
