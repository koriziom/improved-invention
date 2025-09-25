// middleware.ts
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

let cachedSecret: string | null = null;
let cachedKeyPromise: Promise<CryptoKey> | null = null;

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET ?? "";
  if (secret.length < 16) {
    throw new Error("AUTH_SECRET is missing or too short (min 16 chars).");
  }
  return secret;
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function getHmacKey(secret: string) {
  if (!cachedKeyPromise || cachedSecret !== secret) {
    cachedSecret = secret;
    cachedKeyPromise = crypto.subtle
      .importKey("raw", textEncoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      .catch((err) => {
        cachedKeyPromise = null;
        throw err;
      });
  }
  return cachedKeyPromise;
}

async function isValidSessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [header, payload, signature] = parts;

  try {
    const secret = getAuthSecret();
    const key = await getHmacKey(secret);
    const expected = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, textEncoder.encode(`${header}.${payload}`))
    );
    const provided = base64UrlToBytes(signature);
    if (!timingSafeEqual(provided, expected)) return false;

    const payloadJson = JSON.parse(textDecoder.decode(base64UrlToBytes(payload))) as {
      exp?: number;
    };
    if (typeof payloadJson.exp === "number" && Math.floor(Date.now() / 1000) > payloadJson.exp) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Public routes (allowlist)
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/api/login") ||
    pathname.startsWith("/api/logout") ||
    pathname.startsWith("/api/auth/register") ||
    pathname.startsWith("/api/geocode") ||
    pathname.startsWith("/api/env-check")
  ) {
    return NextResponse.next();
  }

  // Check both prod and dev cookie names without importing Node-only modules
  const token =
    req.cookies.get("__Host-reablement")?.value ||
    req.cookies.get("reablement_session")?.value;
  if (!(await isValidSessionToken(token))) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|api|favicon.ico).*)"],
};
