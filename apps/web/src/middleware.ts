import { NextResponse, type NextRequest } from "next/server";

const RESERVED_SUBDOMAINS = new Set(["www", "app", "api", "admin"]);

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(":")[0]?.toLowerCase() ?? "";
  const pathname = req.nextUrl.pathname;

  // Skip Next internals, static assets, and already-rewritten storefront paths
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/s/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  let subdomain: string | null = null;

  // Local dev: <slug>.localhost
  if (host.endsWith(".localhost")) {
    const candidate = host.slice(0, -".localhost".length);
    if (candidate && !candidate.includes(".") && !RESERVED_SUBDOMAINS.has(candidate)) {
      subdomain = candidate;
    }
  } else {
    // Production: <slug>.vendora.az (3+ labels)
    const parts = host.split(".");
    if (parts.length >= 3 && parts[0] && !RESERVED_SUBDOMAINS.has(parts[0])) {
      subdomain = parts[0];
    }
  }

  if (subdomain && pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = `/s/${subdomain}`;
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
