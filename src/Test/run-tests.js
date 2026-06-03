const { connect } = require('./test-utils');
const helloTests = require('./TestCases/HelloTest');

(async () => {
  try {
    const url = 'wss://localhost:8081';
    const client = await connect(url);
    await helloTests.run(client);
    console.log('All tests completed successfully.');
    process.exit(0);
  } catch (e) {
    console.error('Tests failed:', e);
    process.exit(1);
  }
})();
