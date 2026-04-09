// @vitest-environment node
import { test, expect, vi, beforeEach } from "vitest";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockCookieStore = {
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
};

vi.mock("next/headers", () => ({
    cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

beforeEach(() => {
    vi.clearAllMocks();
});

const JWT_SECRET = new TextEncoder().encode("development-secret-key");

async function importAuth() {
    return await import("@/lib/auth");
}

test("createSession sets an httpOnly cookie with a valid JWT", async () => {
    const { createSession } = await importAuth();

    await createSession("user-123", "test@example.com");

    expect(mockCookieStore.set).toHaveBeenCalledOnce();

    const [name, token, options] = mockCookieStore.set.mock.calls[0];
    expect(name).toBe("auth-token");
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
    expect(options.expires).toBeInstanceOf(Date);

    const { payload } = await jwtVerify(token, JWT_SECRET);
    expect(payload.userId).toBe("user-123");
    expect(payload.email).toBe("test@example.com");
});

test("createSession sets cookie expiry ~7 days in the future", async () => {
    const { createSession } = await importAuth();
    const before = Date.now();

    await createSession("user-123", "test@example.com");

    const [, , options] = mockCookieStore.set.mock.calls[0];
    const expiresMs = options.expires.getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    expect(expiresMs).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(before + sevenDaysMs + 1000);
});

test("getSession returns null when no cookie is present", async () => {
    mockCookieStore.get.mockReturnValue(undefined);
    const { getSession } = await importAuth();

    const session = await getSession();

    expect(session).toBeNull();
});

test("getSession returns session payload for a valid token", async () => {
    const { createSession, getSession } = await importAuth();

    await createSession("user-456", "hello@example.com");
    const token = mockCookieStore.set.mock.calls[0][1];
    mockCookieStore.get.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).not.toBeNull();
    expect(session!.userId).toBe("user-456");
    expect(session!.email).toBe("hello@example.com");
});

test("getSession returns null for an invalid token", async () => {
    mockCookieStore.get.mockReturnValue({ value: "not-a-valid-jwt" });
    const { getSession } = await importAuth();

    const session = await getSession();

    expect(session).toBeNull();
});

test("deleteSession removes the auth-token cookie", async () => {
    const { deleteSession } = await importAuth();

    await deleteSession();

    expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
});

test("verifySession returns null when request has no auth cookie", async () => {
    const { verifySession } = await importAuth();
    const request = new NextRequest("http://localhost/api/projects");

    const session = await verifySession(request);

    expect(session).toBeNull();
});

test("verifySession returns session for a request with a valid token", async () => {
    const { createSession, verifySession } = await importAuth();

    await createSession("user-789", "req@example.com");
    const token = mockCookieStore.set.mock.calls[0][1];

    const request = new NextRequest("http://localhost/api/projects", {
        headers: { cookie: `auth-token=${token}` },
    });

    const session = await verifySession(request);

    expect(session).not.toBeNull();
    expect(session!.userId).toBe("user-789");
    expect(session!.email).toBe("req@example.com");
});

test("verifySession returns null for a request with an invalid token", async () => {
    const { verifySession } = await importAuth();
    const request = new NextRequest("http://localhost/api/projects", {
        headers: { cookie: "auth-token=garbage" },
    });

    const session = await verifySession(request);

    expect(session).toBeNull();
});

test("verifySession returns null for an expired token", async () => {
    const { verifySession } = await importAuth();

    const expiredToken = await new SignJWT({ userId: "user-exp", email: "exp@example.com" })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("-1s")
        .setIssuedAt()
        .sign(JWT_SECRET);

    const request = new NextRequest("http://localhost/api/projects", {
        headers: { cookie: `auth-token=${expiredToken}` },
    });

    const session = await verifySession(request);

    expect(session).toBeNull();
});

test("verifySession returns null for a token signed with the wrong secret", async () => {
    const { verifySession } = await importAuth();
    const wrongSecret = new TextEncoder().encode("wrong-secret");

    const token = await new SignJWT({ userId: "user-bad", email: "bad@example.com" })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("7d")
        .setIssuedAt()
        .sign(wrongSecret);

    const request = new NextRequest("http://localhost/api/projects", {
        headers: { cookie: `auth-token=${token}` },
    });

    const session = await verifySession(request);

    expect(session).toBeNull();
});

test("verifySession ignores unrelated cookies", async () => {
    const { verifySession } = await importAuth();
    const request = new NextRequest("http://localhost/api/projects", {
        headers: { cookie: "session-id=abc123; theme=dark" },
    });

    const session = await verifySession(request);

    expect(session).toBeNull();
});
