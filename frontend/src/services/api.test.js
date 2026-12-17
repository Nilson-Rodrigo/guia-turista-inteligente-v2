import { afterEach, expect, it, vi } from "vitest";
import { api } from "./api";

afterEach(() => vi.unstubAllGlobals());

it("envia JWT Bearer e nunca X-User-Id", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await api("/api/v1/auth/me", { user: { id: "usuario", accessToken: "token-teste" } });
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token-teste");
  expect(fetchMock.mock.calls[0][1].headers["X-User-Id"]).toBeUndefined();
});
