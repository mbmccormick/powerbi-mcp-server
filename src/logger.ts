const LOG_LEVEL = process.env.LOG_LEVEL ?? "info";

const levels: Record<string, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function shouldLog(level: string): boolean {
  return (levels[level] ?? 1) >= (levels[LOG_LEVEL] ?? 1);
}

function log(level: string, message: string, ...args: unknown[]) {
  if (!shouldLog(level)) return;
  const timestamp = new Date().toISOString();
  const formatted = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  if (args.length > 0) {
    console.error(formatted, ...args);
  } else {
    console.error(formatted);
  }
}

export const logger = {
  debug: (message: string, ...args: unknown[]) => log("debug", message, ...args),
  info: (message: string, ...args: unknown[]) => log("info", message, ...args),
  warn: (message: string, ...args: unknown[]) => log("warn", message, ...args),
  error: (message: string, ...args: unknown[]) => log("error", message, ...args),
};
