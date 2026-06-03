const { UpgradeService } = require('../Services/Common.Services/Upgrade.Service');
const Response = require('../Utils/Response.Helper');
const { ContractResponseTypes } = require('../Constants/constants');
const { verifyEd25519Signature } = require('../Utils/Crypto.Helper');

function isMaintainer(userPubKeyHex) {
  const expected = (process.env.MAINTAINER_PUBKEY || '').toLowerCase();
  if (!expected || expected.length === 0) return false;
  return (userPubKeyHex || '').toLowerCase() === expected;
}

class UpgradeController {
  constructor(message, userPubKeyHex) {
    this.message = message;
    this.userPubKeyHex = userPubKeyHex;
    this.service = new UpgradeService();
  }

  async handleRequest() {
    try {
      const action = this.message.Action || '';
      if (action !== 'UpgradeContract') return Response.error(400, 'Invalid action');

      // Handshake auth: user public key must match maintainer
      if (!isMaintainer(this.userPubKeyHex)) {
        return Response.error(ContractResponseTypes.UNAUTHORIZED, 'Unauthorized');
      }

      // Content signature auth
      const data = this.message.data || {};
      const zipBase64 = data.zipBase64 || '';
      const sigHex = data.zipSignatureHex || '';
      if (!zipBase64 || !sigHex) return Response.error(400, 'zipBase64 and zipSignatureHex are required');

      const zipBuffer = Buffer.from(zipBase64, 'base64');
      const verified = verifyEd25519Signature(zipBuffer, sigHex, this.userPubKeyHex);
      if (!verified) return Response.error(ContractResponseTypes.UNAUTHORIZED, 'Signature verification failed');

      const res = await this.service.upgradeContract({
        version: parseFloat(data.version),
        description: data.description || '',
        zipBuffer
      });
      return Response.success(res);
    } catch (e) {
      return Response.error(500, e && e.message ? e.message : 'Upgrade failed');
    }
  }
}

module.exports = { UpgradeController };
