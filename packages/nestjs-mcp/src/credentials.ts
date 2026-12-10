import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

export const mcpCredentialSchema = z
  .object({
    token: z.string().min(32),
    subject: z.string().trim().min(1).max(200),
    scopes: z.array(z.string().trim().min(1)).min(1),
    /** Allowed on the public listener. Tailnet-only credentials are rejected there. */
    public: z.boolean().default(false),
  })
  .strict();

export type McpCredential = z.infer<typeof mcpCredentialSchema>;

/** Parses the MCP_CREDENTIALS JSON array: [{ token, subject, scopes, public? }]. */
export const mcpCredentialsSchema = z
  .string()
  .transform((value, context) => {
    try {
      return JSON.parse(value);
    } catch {
      context.addIssue({ code: "custom", message: "MCP_CREDENTIALS must be JSON" });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(mcpCredentialSchema)
      .min(1)
      .refine(
        (entries) => new Set(entries.map((entry) => entry.token)).size === entries.length,
        "Credential tokens must be unique",
      ),
  );

export function isPlaceholderToken(token: string): boolean {
  return /replace[-_]me/i.test(token);
}

/** Finds the caller for an Authorization header without leaking timing. */
export function authenticate(
  authorization: string | undefined,
  credentials: readonly McpCredential[],
): McpCredential | undefined {
  const header = authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  const digest = createHash("sha256").update(token).digest();
  let caller: McpCredential | undefined;
  for (const credential of credentials) {
    const expected = createHash("sha256").update(credential.token).digest();
    if (timingSafeEqual(digest, expected) && token !== "") caller ??= credential;
  }
  return caller;
}
