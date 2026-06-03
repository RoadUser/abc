const { SqliteDatabase } = require('../../Services/Common.Services/dbHandler');
const { Tables } = require('../../Constants/constants');
const settings = require('../../settings.json').settings;

class HelloService {
  constructor() {
    this.db = new SqliteDatabase(settings.dbPath);
  }

  async getMessage() {
    try {
      this.db.open();
      const rows = await this.db.getValues(Tables.HELLO, {});
      if (rows && rows.length > 0) return rows[0].Message;
      return 'Hello World!';
    } finally {
      this.db.close();
    }
  }

  async setMessage(message) {
    try {
      this.db.open();
      const rows = await this.db.getValues(Tables.HELLO, {});
      if (rows && rows.length > 0) {
        await this.db.updateValue(Tables.HELLO, { Message: message, LastUpdatedOn: new Date().toISOString() }, { Id: rows[0].Id });
      } else {
        await this.db.insertValue(Tables.HELLO, { Message: message });
      }
    } finally {
      this.db.close();
    }
  }
}

/**
 * Get a preview of the currently stored Hello message without modifying any persisted data.
 *
 * This utility reads the current Hello message using the same query pattern as {@link HelloService#getMessage}
 * (i.e., selecting from {@link Tables.HELLO} and using the first row's `Message` column).
 *
 * @async
 * @param {number} [limit=64] Maximum number of characters to include in the preview.
 * If `limit` is less than 0, it will be clamped to 0.
 * @returns {Promise<{ preview: string, fullLength: number, isTruncated: boolean }>} An object containing:
 * - `preview`: The first `limit` characters of the stored message.
 * - `fullLength`: The full message length.
 * - `isTruncated`: `true` if `fullLength > limit`, otherwise `false`.
 *
 * @example
 * // If the stored message is "Hello Evernode!"
 * const r = await getHelloMessagePreview(5);
 * // r === { preview: "Hello", fullLength: 14, isTruncated: true }
 *
 * @throws {any} Propagates database errors thrown by the underlying SqliteDatabase calls.
 */
async function getHelloMessagePreview(limit = 64) {
  const db = new SqliteDatabase(settings.dbPath);

  // Clamp negative limits to 0. Do not throw for non-positive values.
  const effectiveLimit = typeof limit === 'number' && limit < 0 ? 0 : limit;

  try {
    db.open();
    const rows = await db.getValues(Tables.HELLO, {});

    // If no message exists or it is null/undefined, treat it as an empty string.
    const message = (rows && rows.length > 0 && rows[0] && rows[0].Message != null) ? rows[0].Message : '';

    const full = message.toString();
    const fullLength = full.length;
    const lim = typeof effectiveLimit === 'number' ? effectiveLimit : 64;

    const preview = full.substring(0, lim);
    return {
      preview,
      fullLength,
      isTruncated: fullLength > lim
    };
  } finally {
    db.close();
  }
}

module.exports = { HelloService, getHelloMessagePreview };
