type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const CURRENT_LEVEL: LogLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';

function formatTime(): string {
  return new Date().toISOString();
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[CURRENT_LEVEL];
}

function formatMessage(level: LogLevel, tag: string, message: string, data?: unknown): string {
  const prefix = `${formatTime()} [${level.toUpperCase().padEnd(5)}] [${tag}]`;
  if (data !== undefined) {
    const dataStr = typeof data === 'object' ? JSON.stringify(data) : String(data);
    return `${prefix} ${message} ${dataStr}`;
  }
  return `${prefix} ${message}`;
}

function createLogger(tag: string) {
  return {
    debug(message: string, data?: unknown) {
      if (shouldLog('debug')) {
        console.debug(formatMessage('debug', tag, message, data));
      }
    },
    info(message: string, data?: unknown) {
      if (shouldLog('info')) {
        console.log(formatMessage('info', tag, message, data));
      }
    },
    warn(message: string, data?: unknown) {
      if (shouldLog('warn')) {
        console.warn(formatMessage('warn', tag, message, data));
      }
    },
    error(message: string, data?: unknown) {
      if (shouldLog('error')) {
        console.error(formatMessage('error', tag, message, data));
      }
    },
  };
}

export const logger = {
  create: createLogger,
  info: (msg: string, data?: unknown) => {
    if (shouldLog('info')) console.log(formatMessage('info', 'APP', msg, data));
  },
  error: (msg: string, data?: unknown) => {
    if (shouldLog('error')) console.error(formatMessage('error', 'APP', msg, data));
  },
  warn: (msg: string, data?: unknown) => {
    if (shouldLog('warn')) console.warn(formatMessage('warn', 'APP', msg, data));
  },
  debug: (msg: string, data?: unknown) => {
    if (shouldLog('debug')) console.debug(formatMessage('debug', 'APP', msg, data));
  },
};
