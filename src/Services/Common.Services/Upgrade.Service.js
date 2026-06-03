const fs = require('fs');
const { SqliteDatabase } = require('./dbHandler');
const { Tables } = require('../../Constants/constants');
const settings = require('../../settings.json').settings;

class UpgradeService {
  constructor() {
    this.db = new SqliteDatabase(settings.dbPath);
  }

  /**
   * Reads the latest contract version entry from the ContractVersion table.
   *
   * The upgrade flow persists new version rows using the same schema fields used here
   * (e.g., `Version` and optional timestamps if present in the table schema).
   *
   * Notes:
   * - If no version record exists, returns `null`.
   * - If the stored version is not valid semantic version format `X.Y.Z`, the parsed
   *   `major`, `minor`, and `patch` will be `null` while still returning the raw `version`.
   *
   * @returns {Promise<{ version: string, major: number|null, minor: number|null, patch: number|null, createdAt: string|number } | null>}
   * @throws {Error} If a DB/read error occurs: "Failed to read current contract version: ..."
   *
   * @example
   * const { getCurrentContractVersion } = require('./Upgrade.Service');
   * const v = await getCurrentContractVersion();
   * // v => { version: '1.2.3', major: 1, minor: 2, patch: 3, createdAt: '2026-01-01T00:00:00.000Z' } | null
   */
  async getCurrentContractVersion() {
    try {
      this.db.open();
      const last = await this.db.getLastRecord(Tables.CONTRACT_VERSION);
      if (!last || last.Version === undefined || last.Version === null) return null;

      const version = String(last.Version);

      // Try semantic version parsing (X.Y.Z)
      let major = null;
      let minor = null;
      let patch = null;
      const semverMatch = version.match(/^(\d+)\.(\d+)\.(\d+)$/);
      if (semverMatch) {
        major = parseInt(semverMatch[1], 10);
        minor = parseInt(semverMatch[2], 10);
        patch = parseInt(semverMatch[3], 10);
      }

      // Determine createdAt based on whichever column exists in current schema.
      const createdAt =
        last.CreatedOn !== undefined
          ? last.CreatedOn
          : last.CreatedAt !== undefined
            ? last.CreatedAt
            : last.CreatedTimestamp !== undefined
              ? last.CreatedTimestamp
              : last.ExecutedTimestamp !== undefined
                ? last.ExecutedTimestamp
                : null;

      return {
        version,
        major,
        minor,
        patch,
        createdAt
      };
    } catch (e) {
      throw new Error(
        `Failed to read current contract version: ${e && e.message ? e.message : e}`
      );
    } finally {
      this.db.close();
    }
  }

  async upgradeContract({ version, description, zipBuffer }) {
    if (!version || isNaN(version)) throw new Error('Invalid version');
    try {
      this.db.open();
      const last = await this.db.getLastRecord(Tables.CONTRACT_VERSION);
      const currentVersion = last && last.Version ? parseFloat(last.Version) : 1.0;
      if (version <= currentVersion) throw new Error('Incoming version must be greater than current version');

      // Write zip to FS
      fs.writeFileSync(settings.newContractZipFileName, zipBuffer);

      // Create post_exec.sh to unzip and cleanup
      const sh = `#!/bin/bash\
\
! command -v unzip &>/dev/null && apt-get update && apt-get install --no-install-recommends -y unzip\
\
zip_file=\"${settings.newContractZipFileName}\"\
\
# Unzip to current dir\
unzip -o -d ./ \"$zip_file\" >>/dev/null\
\
# Remove zip\
rm -f \"$zip_file\" >>/dev/null\
`;
      fs.writeFileSync(settings.postExecutionScriptName, sh);
      fs.chmodSync(settings.postExecutionScriptName, 0o777);

      // Record new version
      await this.db.insertValue(Tables.CONTRACT_VERSION, {
        Version: version,
        Description: description
      });

      return { message: 'Upgrade artifact accepted', version };
    } finally {
      this.db.close();
    }
  }
}

// Export helper without removing/changing existing exports.
// Kept as a module-level helper that uses the same DB handler as UpgradeService.
async function getCurrentContractVersion() {
  const svc = new UpgradeService();
  return await svc.getCurrentContractVersion();
}

module.exports = { UpgradeService, getCurrentContractVersion };
