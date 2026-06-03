const { HelloService } = require('../Services/Domain.Services/Hello.Service');
const Response = require('../Utils/Response.Helper');

/**
 * # HelloController
 *
 * **Purpose**
 * Handles `ServiceTypes.HELLO` requests for reading and updating the contract's "hello" message.
 *
 * This controller is invoked by the main router in `src/controller.js`, which dispatches based on
 * the incoming message's **case-sensitive** `Service` field:
 * - `Service: "Hello"` (i.e., `ServiceTypes.HELLO`) → `new HelloController(message).handleRequest()`
 *
 * **Dependencies**
 * - `HelloService` (`src/Services/Domain.Services/Hello.Service.js`)
 *   - Implements the data-layer operations (SQLite reads/writes).
 *   - Uses `Tables.HELLO` (which is the `HelloMessage` table) under the hood.
 * - `Response` helper (`src/Utils/Response.Helper.js`)
 *   - Forms responses consistently as `{ success: ... }` or `{ error: { code, message } }`.
 *
 * **Response codes**
 * This controller uses HTTP-like numeric codes (matching `ContractResponseTypes`):
 * - `400` (BAD_REQUEST): invalid action or missing required fields
 * - `500` (INTERNAL_SERVER_ERROR): unexpected exceptions
 *
 * **How it is called (high-level flow)**
 * 1. `src/startup.js` reads user input (JSON) and hands it to `src/controller.js`.
 * 2. `src/controller.js` routes by `message.Service` (case-sensitive).
 * 3. For `Hello`, it creates this controller and calls `handleRequest()`.
 * 4. The return value of `handleRequest()` is sent to the user by the startup loop.
 *
 * ---
 * ## Example payloads
 *
 * ### Read operation (read request / readonly)
 * Request:
 * ```json
 * { "Service": "Hello", "Action": "GetMessage" }
 * ```
 * Success response:
 * ```json
 * { "success": { "message": "Hello World!" } }
 * ```
 *
 * ### Update operation (consensus input / write)
 * Request:
 * ```json
 * { "Service": "Hello", "Action": "SetMessage", "data": { "message": "Hi Evernode" } }
 * ```
 * Success response:
 * ```json
 * { "success": { "updated": true } }
 * ```
 * Error response example:
 * ```json
 * { "error": { "code": 400, "message": "message is required" } }
 * ```
 *
 * ---
 * ## Notes / constraints / edge cases
 * - **Service name is case-sensitive** at routing time (`src/controller.js` checks exact match).
 * - **Action is case-insensitive** in this controller (it lowercases `message.Action`).
 * - Data-layer uses a **single-row semantics** for `HelloMessage` (implemented by `HelloService`):
 *   it reads all rows and uses the first row if present; otherwise it inserts one.
 * - Empty message updates are rejected (`message` must be a non-empty string).
 *
 * TODO (comments only):
 * - Consider max length enforcement for `message` to prevent oversized payloads.
 * - Consider permissioning (e.g., only maintainers can set the message).
 * - Consider trimming whitespace-only messages.
 */
class HelloController {
  constructor(message) {
    this.message = message;
    this.service = new HelloService();
  }

  /**
   * Handles a single Hello service request.
   *
   * The controller expects an incoming message shaped roughly as:
   * ```ts
   * type HelloRequest = {
   *   Service: 'Hello';
   *   Action: 'GetMessage' | 'SetMessage' | string;
   *   data?: { message?: string };
   * }
   * ```
   *
   * **Action routing (case-insensitive):**
   * - `GetMessage` → reads the current message via `HelloService.getMessage()`
   * - `SetMessage` → validates `data.message` and updates via `HelloService.setMessage(newMsg)`
   *
   * **Data layer/table usage**
   * - This controller does not reference table names directly.
   * - `HelloService` uses `Tables.HELLO` (table name: `HelloMessage`) for persistence.
   *
   * **Return value shape**
   * - Success:
   *   - GetMessage: `{ success: { message: string } }`
   *   - SetMessage: `{ success: { updated: true } }`
   * - Error: `{ error: { code: number, message: string } }`
   *
   * **Possible error codes**
   * - `400` (BAD_REQUEST):
   *   - missing/empty `data.message` for SetMessage
   *   - unsupported `Action`
   * - `500` (INTERNAL_SERVER_ERROR):
   *   - any exception thrown from service/db layer
   *
   * @returns {Promise<{success?: any, error?: {code: number, message: string}}>} Response object
   * compatible with `src/Utils/Response.Helper.js`.
   */
  async handleRequest() {
    try {
      // Action is normalized to lowercase to make action matching case-insensitive.
      switch ((this.message.Action || '').toLowerCase()) {
        case 'getmessage': {
          // Read: delegate to HelloService, which queries SQLite using Tables.HELLO (HelloMessage table).
          const msg = await this.service.getMessage();

          // Response formation: success responses follow `{ success: <payload> }`.
          return Response.success({ message: msg });
        }
        case 'setmessage': {
          // Input validation:
          // - `data.message` is required and must be non-empty.
          // - This controller currently treats missing/empty as BAD_REQUEST (400).
          const newMsg = (this.message.data && this.message.data.message) || '';
          if (!newMsg) return Response.error(400, 'message is required');

          // Write: delegate to HelloService, which updates/inserts the single hello-message row
          // in Tables.HELLO (HelloMessage table).
          await this.service.setMessage(newMsg);

          // Response formation: success payload indicates the update was accepted.
          return Response.success({ updated: true });
        }
        default:
          // Invalid action → BAD_REQUEST (400). (Matches ContractResponseTypes.BAD_REQUEST)
          return Response.error(400, 'Invalid action.');
      }
    } catch (e) {
      // Unexpected failures → INTERNAL_SERVER_ERROR (500). (Matches ContractResponseTypes.INTERNAL_SERVER_ERROR)
      return Response.error(500, e && e.message ? e.message : 'Internal error');
    }
  }
}

module.exports = { HelloController };
