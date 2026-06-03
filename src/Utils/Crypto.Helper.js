const nacl = require('tweetnacl');

function hexToUint8Array(hex) {
  if (!hex || typeof hex !== 'string') return new Uint8Array();
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const arr = new Uint8Array(clean.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(clean.substr(i * 2, 2), 16);
  return arr;
}

function verifyEd25519Signature(messageBuffer, signatureHex, pubKeyHex) {
  const sig = hexToUint8Array(signatureHex);
  const pub = hexToUint8Array(pubKeyHex);
  return nacl.sign.detached.verify(new Uint8Array(messageBuffer), sig, pub);
}

module.exports = {
  hexToUint8Array,
  verifyEd25519Signature
};
