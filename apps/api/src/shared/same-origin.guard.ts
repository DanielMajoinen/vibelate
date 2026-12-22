// >>> module:mcp
import { McpController } from "@app/nestjs-mcp";
// <<< module:mcp
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Refuses changes sent by another website. There is no sign-in, so any page open
 * on a tailnet device could otherwise post to the API without being able to read
 * the answer. Guards every controller, so a new one is covered without asking.
 */
@Injectable()
export class SameOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    // >>> module:mcp
    // MCP needs a bearer token and checks origins against its own list.
    if (context.getClass() === McpController) return true;
    // <<< module:mcp
    const request = context.switchToHttp().getRequest<Request>();
    if (safeMethods.has(request.method) || isSameOrigin(request)) return true;
    throw new ForbiddenException("Requests from other websites are not allowed");
  }
}

/** A page cannot set or remove these headers. Clients that are not browsers send neither. */
function isSameOrigin(request: Request): boolean {
  const site = request.get("sec-fetch-site");
  // "same-site" is not enough: every tailnet service shares a site. "none" is the user's own doing.
  if (site !== undefined) return site === "same-origin" || site === "none";

  // Browsers leave Sec-Fetch-Site out over plain HTTP. The proxies in front keep the Host but end
  // TLS, so only hosts are compared. "Origin: null" has no host and is refused.
  const origin = request.get("origin");
  if (origin === undefined) return true;
  return URL.canParse(origin) && new URL(origin).host === request.get("host");
}
