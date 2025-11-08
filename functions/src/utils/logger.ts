type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const CURRENT_LOG_LEVEL: LogLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[CURRENT_LOG_LEVEL];
}

function formatTimestamp(): string {
  return new Date().toISOString();
}

function formatMessage(level: LogLevel, prefix: string, message: string, data?: any): string {
  const timestamp = formatTimestamp();
  const levelEmoji = {
    debug: '🔍',
    info: 'ℹ️',
    warn: '⚠️',
    error: '❌',
  }[level];

  const parts = [`[${timestamp}] ${levelEmoji} [${prefix}] ${message}`];
  
  if (data && Object.keys(data).length > 0) {
    parts.push(JSON.stringify(data, null, 2));
  }
  
  return parts.join('\n');
}

export const logger = {
  debug: (prefix: string, message: string, data?: any) => {
    if (shouldLog('debug')) {
      console.log(formatMessage('debug', prefix, message, data));
    }
  },

  info: (prefix: string, message: string, data?: any) => {
    if (shouldLog('info')) {
      console.log(formatMessage('info', prefix, message, data));
    }
  },

  warn: (prefix: string, message: string, data?: any) => {
    if (shouldLog('warn')) {
      console.warn(formatMessage('warn', prefix, message, data));
    }
  },

  error: (prefix: string, message: string, error?: any) => {
    if (shouldLog('error')) {
      const errorData = error instanceof Error 
        ? { message: error.message, stack: error.stack }
        : error;
      console.error(formatMessage('error', prefix, message, errorData));
    }
  },
};

