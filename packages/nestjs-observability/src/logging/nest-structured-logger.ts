import type { LoggerService } from "@nestjs/common";
import { type LogFields, type LoggerOptions, StructuredLogger } from "@app/observability";

type LogValue =
  | string
  | number
  | boolean
  | bigint
  | null
  | undefined
  | Error
  | readonly LogValue[]
  | { readonly [key: string]: LogValue };

type NestFields = LogFields & {
  component: string;
  nest_level: string;
  nest_context?: string;
  nest_message?: LogValue;
};

export class NestStructuredLogger implements LoggerService {
  private readonly logger: StructuredLogger;

  constructor(options: LoggerOptions) {
    this.logger = new StructuredLogger(options.service, options.write);
  }

  log(message: LogValue, ...optionalParams: LogValue[]): void {
    this.write("info", "log", message, optionalParams);
  }

  error(message: LogValue, ...optionalParams: LogValue[]): void {
    this.write("error", "error", message, optionalParams);
  }

  warn(message: LogValue, ...optionalParams: LogValue[]): void {
    this.write("warn", "warn", message, optionalParams);
  }

  debug(message: LogValue, ...optionalParams: LogValue[]): void {
    this.write("debug", "debug", message, optionalParams);
  }

  verbose(message: LogValue, ...optionalParams: LogValue[]): void {
    this.write("debug", "verbose", message, optionalParams);
  }

  fatal(message: LogValue, ...optionalParams: LogValue[]): void {
    this.write("error", "fatal", message, optionalParams);
  }

  private write(
    level: "debug" | "info" | "warn" | "error",
    nestLevel: string,
    message: LogValue,
    optionalParams: LogValue[],
  ): void {
    const context = nestContext(optionalParams, level === "error");
    const fields: NestFields = {
      component: "nestjs",
      nest_level: nestLevel,
    };
    if (context !== undefined) fields.nest_context = context;
    if (!isStringValue(message)) fields.nest_message = message;
    const text = isStringValue(message) ? message : "NestJS log";

    switch (level) {
      case "debug":
        this.logger.debug(fields, text);
        return;
      case "info":
        this.logger.info(fields, text);
        return;
      case "warn":
        this.logger.warn(fields, text);
        return;
      case "error":
        this.logger.error(fields, text, message instanceof Error ? message : undefined);
    }
  }
}

function nestContext(optionalParams: LogValue[], isError: boolean): string | undefined {
  const lastParam = optionalParams.at(-1);
  if (!isStringValue(lastParam)) return undefined;
  if (!isError || optionalParams.length > 1 || !isStack(lastParam)) return lastParam;
  return undefined;
}

function isStringValue(value: LogValue | undefined): value is string {
  return Object.prototype.toString.call(value) === "[object String]";
}

function isStack(value: string): boolean {
  return /^(.)+\n\s+at .+:\d+:\d+/.test(value);
}
