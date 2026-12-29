import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const DEVICE_COOKIE = "keeply_device";

function clientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = request.headers.get("x-real-ip")?.trim();
  const raw = (forwarded || real || "127.0.0.1").toLowerCase();
  const mapped = raw.startsWith("::ffff:") ? raw.slice(7) : raw;
  return mapped === "::1" || mapped === "localhost" ? "127.0.0.1" : mapped;
}

function deviceId(request: NextRequest) {
  const existing = request.cookies.get(DEVICE_COOKIE)?.value?.trim();
  if (existing && existing.length <= 80) return existing;
  return crypto.randomUUID();
}

export function middleware(request: NextRequest) {
  const device = deviceId(request);
  const headers = new Headers(request.headers);
  headers.set("x-keeply-client-ip", clientIp(request));
  headers.set("x-keeply-device", device);

  const response = NextResponse.next({ request: { headers } });
  if (request.cookies.get(DEVICE_COOKIE)?.value !== device) {
    response.cookies.set(DEVICE_COOKIE, device, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
