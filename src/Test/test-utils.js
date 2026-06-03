const HotPocket = require('hotpocket-js-client');

async function connect(url) {
  const kp = await HotPocket.generateKeys();
  const client = await HotPocket.createClient([url], kp);
  if (!await client.connect()) throw new Error('Connection failed');
  return client;
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`Assertion failed: ${message} | expected=${expected}, actual=${actual}`);
}

function assertSuccessResponse(resp, message) {
  if (!resp || !resp.success) throw new Error(`Assertion failed: ${message} | no success`);
}

function assertErrorResponse(resp, code, message) {
  if (!resp || !resp.error) throw new Error(`Assertion failed: ${message} | no error`);
  if (code && resp.error.code !== code) throw new Error(`Assertion failed: wrong code expected=${code} actual=${resp.error.code}`);
}

async function submitRead(client, payload) {
  const out = await client.submitContractReadRequest(Buffer.from(JSON.stringify(payload)));
  try { return JSON.parse(out); } catch (_) { return out; }
}

async function submitWrite(client, payload) {
  const submission = await client.submitContractInput(Buffer.from(JSON.stringify(payload)));
  await submission.submissionStatus;
}

module.exports = {
  connect,
  assertEqual,
  assertSuccessResponse,
  assertErrorResponse,
  submitRead,
  submitWrite
};
