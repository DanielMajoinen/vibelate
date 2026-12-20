import { isSpanContextValid, trace, type SpanContext } from "@opentelemetry/api";

export type LogValue =
  | string
  | number
  | boolean
  | bigint
  | null
  | undefined
  | Error
  | readonly LogValue[]
  | { readonly [key: string]: LogValue };
export type LogFields = Record<string, LogValue>;
export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LoggerOptions {
  service: string;
  write?: (line: string) => void;
}

const REDACTED = "[REDACTED]";
const CIRCULAR = "[Circular]";
const SENSITIVE_KEY = /(body|secret|token|password|authorization|description|reference)/i;

export class StructuredLogger {
  private readonly write: (line: string) => void;

  constructor(
    private readonly service: string,
    write?: (line: string) => void,
  ) {
    this.write = write ?? ((line) => process.stdout.write(`${line}\n`));
  }

  debug(fields: LogFields, message: string): void {
    this.log("debug", fields, message);
  }

  info(fields: LogFields, message: string): void {
    this.log("info", fields, message);
  }

  warn(fields: LogFields, message: string): void {
    this.log("warn", fields, message);
  }

  error(fields: LogFields, message: string, error?: LogValue): void {
    this.log("error", fields, message, error);
  }

  private log(level: LogLevel, fields: LogFields, message: string, error?: LogValue): void {
    const spanContext = trace.getActiveSpan()?.spanContext();
    const errorFields = error === undefined ? {} : { error: serializeError(error) };
    const entry = {
      ts: new Date().toISOString(),
      level,
      service: this.service,
      ...traceFields(spanContext),
      ...sanitizeFields(fields),
      ...errorFields,
      msg: message,
    } satisfies LogFields;

    this.write(JSON.stringify(entry));
  }
}

function traceFields(spanContext: SpanContext | undefined) {
  if (!spanContext || !isSpanContextValid(spanContext)) {
    return {};
  }

  return {
    trace_id: spanContext.traceId,
    span_id: spanContext.spanId,
  };
}

function sanitizeFields(fields: LogFields): LogFields {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, sanitize(value, key)]),
  );
}

function sanitize(value: LogValue, key?: string, seen: Set<LogValue> = new Set()): LogValue {
  if (key && SENSITIVE_KEY.test(key)) {
    return REDACTED;
  }
  if (value instanceof Error) {
    return serializeError(value);
  }
  if (isBigInt(value)) {
    return value.toString();
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return CIRCULAR;
    seen.add(value);
    try {
      return value.map((item) => sanitize(item, undefined, seen));
    } finally {
      seen.delete(value);
    }
  }
  if (isLogRecord(value)) {
    if (seen.has(value)) return CIRCULAR;
    seen.add(value);
    try {
      return Object.fromEntries(
        Object.entries(value).map(([entryKey, entryValue]) => [
          entryKey,
          sanitize(entryValue, entryKey, seen),
        ]),
      );
    } finally {
      seen.delete(value);
    }
  }
  return value;
}

function isBigInt(value: LogValue): value is bigint {
  return Object.prototype.toString.call(value) === "[object BigInt]";
}

function isLogRecord(value: LogValue): value is { readonly [key: string]: LogValue } {
  return value instanceof Object && !Array.isArray(value) && !(value instanceof Error);
}

function serializeError(error: LogValue) {
  if (error instanceof Error) {
    return { kind: error.name };
  }
  return { kind: "UnknownError" };
}
