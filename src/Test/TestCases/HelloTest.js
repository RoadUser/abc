const { submitRead, submitWrite, assertEqual, assertSuccessResponse } = require('../test-utils');

async function run(client) {
  // Initial read
  let res = await submitRead(client, { Service: 'Hello', Action: 'GetMessage' });
  assertSuccessResponse(res, 'GetMessage should return success');
  console.log('Initial message:', res.success.message);

  // Update message
  await submitWrite(client, { Service: 'Hello', Action: 'SetMessage', data: { message: 'Hi Evernode' } });

  // Read back
  res = await submitRead(client, { Service: 'Hello', Action: 'GetMessage' });
  assertSuccessResponse(res, 'GetMessage should return success');
  assertEqual(res.success.message, 'Hi Evernode', 'Updated message should match');
}

module.exports = { run };
