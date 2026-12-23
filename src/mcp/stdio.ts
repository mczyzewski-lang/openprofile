/**
 * Transport stdio. Na stdout trafia wyłącznie protokół MCP — wszystkie logi idą na stderr.
 * Uruchomienie: npm run mcp:stdio
 */
import "../../scripts/env";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { closePool } from "../lib/db";
import { createServer, SERVER_NAME, SERVER_VERSION } from "./server";

// Zabezpieczenie: żaden moduł nie może zapisać niczego na stdout poza transportem.
console.log = console.info = console.debug = (...args: unknown[]) => console.error(...args);

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    await server.close().catch(() => {});
    await closePool().catch(() => {});
    process.exit(0);
  };
  transport.onclose = () => void shutdown();
  process.stdin.on("end", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
  await server.connect(transport);
  console.error(`[mcp] ${SERVER_NAME} ${SERVER_VERSION} — stdio gotowe`);
}

main().catch((e) => {
  console.error("[mcp] nie udało się uruchomić serwera stdio:", (e as Error).message);
  process.exit(1);
});
