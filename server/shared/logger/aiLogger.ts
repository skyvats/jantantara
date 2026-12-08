const REDACT_KEYS = ['apikey', 'api_key', 'authorization', 'token', 'secret', 'password', 'cookie'];

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(meta)) {
    const lower = key.toLowerCase();
    if (REDACT_KEYS.some((rk) => lower.includes(rk))) {
      clean[key] = '[REDACTED]';
      continue;
    }
    if (typeof val === 'string') {
      clean[key] = val.length > 240 ? `${val.slice(0, 240)}...` : val;
    } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
      clean[key] = val;
    } else if (Array.isArray(val)) {
      clean[key] = `[Array(${val.length})]`;
    } else if (typeof val === 'object') {
      clean[key] = '[Object]';
    }
  }
  return clean;
}

export const aiLogger = {
  info(event: string, meta?: Record<string, unknown>) {
    const payload = {
      level: 'info',
      ts: new Date().toISOString(),
      event,
      ...(sanitizeMeta(meta) ?? {}),
    };
    console.log(JSON.stringify(payload));
  },
  warn(event: string, meta?: Record<string, unknown>) {
    const payload = {
      level: 'warn',
      ts: new Date().toISOString(),
      event,
      ...(sanitizeMeta(meta) ?? {}),
    };
    console.warn(JSON.stringify(payload));
  },
  error(event: string, meta?: Record<string, unknown>) {
    const payload = {
      level: 'error',
      ts: new Date().toISOString(),
      event,
      ...(sanitizeMeta(meta) ?? {}),
    };
    console.error(JSON.stringify(payload));
  },
};
