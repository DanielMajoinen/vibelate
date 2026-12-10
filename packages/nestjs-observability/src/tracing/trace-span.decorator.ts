import { SpanStatusCode, trace } from "@opentelemetry/api";

const tracer = trace.getTracer("app");

type DecoratedReceiver = Record<PropertyKey, never>;
type DecoratedValue = object | string | number | bigint | boolean | symbol | null | undefined;
type AsyncMethod = (
  this: DecoratedReceiver,
  ...args: DecoratedValue[]
) => DecoratedValue | Promise<DecoratedValue>;

/** Wraps a method in an active OpenTelemetry span. */
export function TraceSpan(name: string): MethodDecorator {
  return (_target, _propertyKey, descriptor: PropertyDescriptor) => {
    // SAFETY: MethodDecorator descriptors carry the callable method under value.
    const original = descriptor.value as AsyncMethod | undefined;
    if (!original) throw new TypeError("@TraceSpan can only decorate methods");

    descriptor.value = function (this: DecoratedReceiver, ...args: DecoratedValue[]) {
      return tracer.startActiveSpan(name, async (span) => {
        try {
          const result = await original.apply(this, args);
          span.setStatus({ code: SpanStatusCode.OK });
          return result;
        } catch (error) {
          span.recordException(error instanceof Error ? error : new Error("method failed"));
          span.setStatus({ code: SpanStatusCode.ERROR });
          throw error;
        } finally {
          span.end();
        }
      });
    };
  };
}
