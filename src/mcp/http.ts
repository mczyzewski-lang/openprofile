/**
 * Transport Streamable HTTP (bezstanowy): POST /mcp. Uruchomienie: npm run mcp:http
 *
 * Zabezpieczenia:
 *  - domyślnie nasłuch tylko na 127.0.0.1,
 *  - walidacja nagłówków Host i Origin (ochrona przed DNS rebinding),
 *  - poza loopback wymagany `Authorization: Bearer <MCP_AUTH_TOKEN>`; bez tokenu serwer nie startuje,
 *  - limit żądań na adres IP i limit rozmiaru treści,
 *  - logi zawierają wyłącznie metodę, status i czas — nigdy treść żądania ani zapytania.
 */
import "../../scripts/env";
import { createHash, timingSafeEqual } from "node:crypto";
import type { Server } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express, { type ErrorRequestHandler, type Express, type NextFunction, type Request, type Response } from "express";
import { mcp as cfg } from "../config";
import { closePool } from "../lib/db";
import { rateLimit } from "../server/rate-limit";
import { createServer, SERVER_NAME, SERVER_VERSION } from "./server";

export const BODY_LIMIT_BYTES = 64 * 1024;
const RATE_MAX = 60;
const RATE_WINDOW_MS = 60_000;
const LOOPBACK_HOSTS = ["127.0.0.1", "localhost", "::1", "[::1]"];

export type HttpOptions = {
  host?: string;
  token?: string;
  allowedOrigins?: string[];
  /** Dodatkowe dozwolone wartości nagłówka Host (bez portu), np. publiczna nazwa za reverse proxy. */
  allowedHosts?: string[];
  rateMax?: number;
};

export const isLoopback = (host: string): boolean => LOOPBACK_HOSTS.includes(host.toLowerCase());

const rpcError = (res: Response, status: number, code: number, message: string) =>
  void res.status(status).json({ jsonrpc: "2.0", error: { code, message }, id: null });

/** Nazwa hosta z nagłówka Host, bez portu; IPv6 w nawiasach. */
function hostnameOf(header: string | undefined): string | null {
  if (!header) return null;
  try {
    return new URL(`http://${header}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function createHttpApp(opts: HttpOptions = {}): Express {
  const host = opts.host ?? cfg.host();
  const token = opts.token ?? authToken();
  const loopback = isLoopback(host);
  if (!loopback && !token) throw new Error("Nasłuch poza loopback wymaga ustawienia MCP_AUTH_TOKEN.");

  const origins = new Set((opts.allowedOrigins ?? cfg.allowedOrigins()).map((o) => o.replace(/\/+$/, "").toLowerCase()));
  const hosts = new Set<string>(["127.0.0.1", "localhost", "[::1]"]);
  if (!["0.0.0.0", "::", "[::]"].includes(host)) hosts.add(host.includes(":") && !host.startsWith("[") ? `[${host}]` : host.toLowerCase());
  for (const h of opts.allowedHosts ?? envList("MCP_ALLOWED_HOSTS")) hosts.add(h.toLowerCase());
  for (const o of origins) {
    const h = hostnameOf(o.replace(/^https?:\/\//, ""));
    if (h) hosts.add(h);
  }

  const app = express();
  app.disable("x-powered-by");

  // Log bez treści: metoda, ścieżka, status, czas.
  app.use((req, res, next) => {
    const t0 = Date.now();
    const path = req.path;
    res.on("finish", () => console.error(`[mcp-http] ${req.method} ${path} ${res.statusCode} ${Date.now() - t0}ms`));
    next();
  });

  // 1. Host i Origin — przed odczytaniem treści.
  app.use((req, res, next) => {
    const h = hostnameOf(req.headers.host);
    if (!h || !hosts.has(h)) return rpcError(res, 403, -32000, "Forbidden: Host header not allowed");
    const origin = req.headers.origin;
    if (origin !== undefined) {
      const o = origin.replace(/\/+$/, "").toLowerCase();
      let originHost: string | null = null;
      try {
        originHost = new URL(o).hostname;
      } catch {
        originHost = null;
      }
      // Przeglądarkowe źródła: tylko jawnie dozwolone; przy nasłuchu lokalnym także lokalne narzędzia (np. inspektor MCP).
      const allowed = origins.has(o) || (loopback && originHost != null && isLoopback(originHost));
      if (!allowed) return rpcError(res, 403, -32000, "Forbidden: Origin not allowed");
    }
    next();
  });

  // 2. Limit na adres IP (adres gniazda — nagłówkom X-Forwarded-For nie ufamy).
  app.use((req, res, next) => {
    const ip = req.socket.remoteAddress ?? "unknown";
    if (!rateLimit(`mcp:${ip}`, opts.rateMax ?? RATE_MAX, RATE_WINDOW_MS)) {
      res.setHeader("Retry-After", String(RATE_WINDOW_MS / 1000));
      return rpcError(res, 429, -32000, "Too many requests");
    }
    next();
  });

  // 3. Token — zawsze, gdy jest ustawiony; obowiązkowy poza loopback.
  app.use("/mcp", (req, res, next) => {
    if (!token) return next();
    const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
    if (!m || !safeEqual(m[1], token)) {
      res.setHeader("WWW-Authenticate", "Bearer");
      return rpcError(res, 401, -32001, "Unauthorized");
    }
    next();
  });

  app.post("/mcp", express.json({ limit: BODY_LIMIT_BYTES, inflate: false, type: "application/json" }), async (req: Request, res: Response) => {
    // Tryb bezstanowy: nowy serwer i transport na każde żądanie, bez identyfikatora sesji.
    const server = createServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => {
      void transport.close().catch(() => {});
      void server.close().catch(() => {});
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (e) {
      console.error(`[mcp-http] błąd obsługi żądania: ${(e as Error).name}`);
      if (!res.headersSent) rpcError(res, 500, -32603, "Internal server error");
    }
  });

  app.all("/mcp", (_req, res) => {
    res.setHeader("Allow", "POST");
    rpcError(res, 405, -32000, "Method not allowed. Use POST (stateless Streamable HTTP).");
  });

  app.use((_req, res) => rpcError(res, 404, -32000, "Not found"));

  const onError: ErrorRequestHandler = (err: { type?: string; status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    void _next;
    if (res.headersSent) return;
    if (err?.type === "entity.too.large") return rpcError(res, 413, -32000, "Request body too large");
    if (err?.status && err.status >= 400 && err.status < 500) return rpcError(res, 400, -32700, "Parse error");
    console.error("[mcp-http] nieobsłużony błąd");
    rpcError(res, 500, -32603, "Internal server error");
  };
  app.use(onError);
  return app;
}

function envList(key: string): string[] {
  return (process.env[key] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** MCP_AUTH_TOKEN (konfiguracja); MCP_HTTP_TOKEN przyjmowany jako alias. */
function authToken(): string {
  return cfg.authToken() || (process.env.MCP_HTTP_TOKEN ?? "");
}

export async function startHttp(opts: HttpOptions & { port?: number } = {}): Promise<Server> {
  const host = opts.host ?? cfg.host();
  const port = opts.port ?? cfg.port();
  const app = createHttpApp({ ...opts, host });
  return new Promise((resolve, reject) => {
    const srv = app.listen(port, host, () => {
      console.error(`[mcp-http] ${SERVER_NAME} ${SERVER_VERSION} — http://${host.includes(":") ? `[${host}]` : host}:${port}/mcp${isLoopback(host) ? "" : " (wymagany token)"}`);
      resolve(srv);
    });
    srv.once("error", reject);
    srv.requestTimeout = 30_000;
    srv.headersTimeout = 10_000;
  });
}

if (process.argv[1]?.endsWith("http.ts")) {
  startHttp()
    .then((srv) => {
      const shutdown = () => {
        srv.close(() => void closePool().finally(() => process.exit(0)));
        setTimeout(() => process.exit(0), 3000).unref();
      };
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    })
    .catch((e) => {
      console.error(`[mcp-http] nie udało się uruchomić: ${(e as Error).message}`);
      process.exit(1);
    });
}
