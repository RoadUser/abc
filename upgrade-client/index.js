const fs = require('fs');
const nacl = require('tweetnacl');
const ContractService = require('./contract-service');

// Usage: node index.js <contractUrl> <zipFilePath> <privateKeyHexSeed32Bytes> <version> <description>

function hexToUint8Array(hex) {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const arr = new Uint8Array(clean.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(clean.substr(i * 2, 2), 16);
  return arr;
}

async function main() {
  const contractUrl = process.argv[2];
  const filepath = process.argv[3];
  const privateKeyHexSeed = process.argv[4];
  const version = parseFloat(process.argv[5]);
  const description = process.argv[6] || '';

  if (!contractUrl || !filepath || !privateKeyHexSeed || isNaN(version)) {
    console.log('Usage: node index.js <contractUrl> <zipFilePath> <privateKeyHexSeed32Bytes> <version> <description>');
    process.exit(1);
  }

  const seed = hexToUint8Array(privateKeyHexSeed);
  if (seed.length !== 32) {
    console.error('privateKeyHexSeed must be 32 bytes (64 hex chars)');
    process.exit(1);
  }
  const kp = nacl.sign.keyPair.fromSeed(seed);
  const keyPair = { publicKey: kp.publicKey, privateKey: kp.secretKey };

  const client = new ContractService([contractUrl], keyPair, true);
  const ok = await client.init();
  if (!ok) process.exit(1);

  const zipBuffer = fs.readFileSync(filepath);
  const sig = nacl.sign.detached(new Uint8Array(zipBuffer), keyPair.privateKey);
  const sigHex = Buffer.from(sig).toString('hex');

  const payload = {
    Service: 'Upgrade',
    Action: 'UpgradeContract',
    data: {
      version: version,
      description: description,
      zipBase64: zipBuffer.toString('base64'),
      zipSignatureHex: sigHex
    }
  };

  try {
    const res = await client.submitInput(payload);
    console.log('Upgrade submission response:', res);
  } catch (e) {
    console.error('Upgrade failed:', e);
  } finally {
    process.exit(0);
  }
}

main();
