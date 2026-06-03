module.exports = {
  ServiceTypes: {
    UPGRADE: "Upgrade",
    HELLO: "Hello"
  },
  ContractResponseTypes: {
    OK: 200,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500
  },
  Tables: {
    CONTRACT_VERSION: "ContractVersion",
    SQLSCRIPTMIGRATIONS: "SqlScriptMigrations",
    ACTIVITYLOG: "ActivityLog",
    HELLO: "HelloMessage"
  }
};
