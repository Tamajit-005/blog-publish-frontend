jest.mock("next/headers", () => ({ cookies: jest.fn() }));
jest.mock("iron-session", () => ({ getIronSession: jest.fn() }));
jest.mock("@/lib/mongoose", () => jest.fn());
jest.mock("@/models/User", () => ({ findOne: jest.fn() }));

import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import User from "@/models/User";
import { checkAdminAuth, checkUserAuth } from "./adminAuth";

const cookiesMock = jest.mocked(cookies);
const getIronSessionMock = jest.mocked(getIronSession);
const findOneMock = jest.mocked(User.findOne);

function session(user?: { sub?: string; email?: string }, isLoggedIn = true) {
  return { user, isLoggedIn };
}

beforeEach(() => {
  jest.clearAllMocks();
  cookiesMock.mockResolvedValue({} as never);
});

describe("checkAdminAuth", () => {
  it("rejects a missing session", async () => {
    getIronSessionMock.mockResolvedValue(session() as never);
    await expect(checkAdminAuth()).resolves.toMatchObject({ authorized: false, status: 401 });
    expect(findOneMock).not.toHaveBeenCalled();
  });

  it("rejects a user that is not in the database", async () => {
    getIronSessionMock.mockResolvedValue(session({ sub: "auth0|1" }) as never);
    findOneMock.mockResolvedValue(null);
    await expect(checkAdminAuth()).resolves.toMatchObject({ authorized: false, status: 404 });
  });

  it("rejects a normal user", async () => {
    getIronSessionMock.mockResolvedValue(session({ sub: "auth0|1" }) as never);
    findOneMock.mockResolvedValue({ role: "user", username: "u" });
    await expect(checkAdminAuth()).resolves.toMatchObject({ authorized: false, status: 403 });
  });

  it("accepts an admin and returns the user shape", async () => {
    getIronSessionMock.mockResolvedValue(
      session({ sub: "auth0|1", email: "a@b.dev" }) as never,
    );
    findOneMock.mockResolvedValue({
      _id: "id-1",
      auth0Id: "auth0|1",
      username: "admin",
      email: "a@b.dev",
      role: "admin",
    });
    const result = await checkAdminAuth();
    expect(result.authorized).toBe(true);
    expect(result.user).toMatchObject({ role: "admin", username: "admin" });
  });

  it("requires a superadmin when asked", async () => {
    getIronSessionMock.mockResolvedValue(session({ sub: "auth0|1" }) as never);
    findOneMock.mockResolvedValue({ role: "admin" });
    await expect(checkAdminAuth(true)).resolves.toMatchObject({ authorized: false, status: 403 });

    findOneMock.mockResolvedValue({ role: "superadmin" });
    await expect(checkAdminAuth(true)).resolves.toMatchObject({ authorized: true });
  });
});

describe("checkUserAuth", () => {
  it("accepts any logged-in user regardless of role", async () => {
    getIronSessionMock.mockResolvedValue(session({ sub: "auth0|2" }) as never);
    findOneMock.mockResolvedValue({ role: "user", username: "reader" });
    const result = await checkUserAuth();
    expect(result).toMatchObject({ authorized: true, user: { username: "reader" } });
  });

  it("rejects a session without a sub", async () => {
    getIronSessionMock.mockResolvedValue(session({ email: "a@b.dev" }) as never);
    await expect(checkUserAuth()).resolves.toMatchObject({ authorized: false, status: 401 });
  });
});
