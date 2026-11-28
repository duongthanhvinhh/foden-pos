type Level = "debug" | "info" | "warn" | "error";

const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel: Level = process.env.NODE_ENV === "production" ? "info" : "debug";

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack, cause: error.cause ? String(error.cause) : undefined };
  }
  return { message: String(error) };
}

function write(level: Level, scope: string, message: string, context?: Record<string, unknown>) {
  if (order[level] < order[minLevel]) return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    scope,
    message,
    ...Object.fromEntries(
      Object.entries(context ?? {}).map(([k, v]) => [k, k === "error" ? serializeError(v) : v]),
    ),
  };
  // Structured JSON is indexed by Vercel Runtime Logs.
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export interface Logger {
  debug(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}

export function createLogger(scope: string): Logger {
  return {
    debug: (m, c) => write("debug", scope, m, c),
    info: (m, c) => write("info", scope, m, c),
    warn: (m, c) => write("warn", scope, m, c),
    error: (m, c) => write("error", scope, m, c),
  };
}

export const correlationId = () => crypto.randomUUID().slice(0, 8);
