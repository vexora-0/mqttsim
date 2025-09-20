import winston from 'winston';
import { LoggingConfig } from '../types';
import path from 'path';
import fs from 'fs';

export class Logger {
  private logger: winston.Logger;

  constructor(config: LoggingConfig) {
    // Ensure log directory exists
    if (config.logToFile) {
      const logDir = path.dirname(config.filename);
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
    }

    // Create transports array
    const transports: winston.transport[] = [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          winston.format.printf(({ timestamp, level, message, ...meta }) => {
            let metaStr = '';
            if (Object.keys(meta).length > 0) {
              metaStr = ' ' + JSON.stringify(meta);
            }
            return `${timestamp} [${level}]: ${message}${metaStr}`;
          })
        )
      })
    ];

    // Add file transport if enabled
    if (config.logToFile) {
      transports.push(
        new winston.transports.File({
          filename: config.filename,
          maxsize: this.parseSize(config.maxSize),
          maxFiles: config.maxFiles,
          format: winston.format.combine(
            winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            winston.format.json()
          )
        })
      );
    }

    this.logger = winston.createLogger({
      level: config.level,
      transports,
      exitOnError: false
    });
  }

  private parseSize(sizeStr: string): number {
    const size = parseInt(sizeStr);
    const unit = sizeStr.slice(-1).toLowerCase();
    
    switch (unit) {
      case 'k':
        return size * 1024;
      case 'm':
        return size * 1024 * 1024;
      case 'g':
        return size * 1024 * 1024 * 1024;
      default:
        return size;
    }
  }

  debug(message: string, meta?: any): void {
    this.logger.debug(message, meta);
  }

  info(message: string, meta?: any): void {
    this.logger.info(message, meta);
  }

  warn(message: string, meta?: any): void {
    this.logger.warn(message, meta);
  }

  error(message: string, error?: Error | any): void {
    if (error instanceof Error) {
      this.logger.error(message, { 
        error: error.message, 
        stack: error.stack 
      });
    } else {
      this.logger.error(message, error);
    }
  }

  fatal(message: string, error?: Error | any): void {
    this.error(message, error);
    process.exit(1);
  }
}
