// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { authorizeAdminToken, issueAdminSession } from "../../supabase/functions/_shared/adminAuthorization";

const admin = "fixture-admin-id";
function fixture(individualOnly: boolean, user = { id: admin, app_metadata: { aurora_admin: true } }, status = 200, extra: Record<string, string> = {}) {
  const values: Record<string, string> = { AURORA_ADMIN_MFA_ONLY: String(individualOnly), ADMIN_SECRET: "legacy-fixture", SUPABASE_URL: "https://local.invalid", SUPABASE_ANON_KEY: "key", SUPABASE_SERVICE_ROLE_KEY: "service-fixture", ...extra };
  vi.stubGlobal("Deno", { env: { get: (key: string) => values[key] } });
  const fetch = vi.fn(async (_url: URL, _options: { headers: Record<string, string> }) => Response.json(user, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
const session = (aal: string) => ["fixture", Buffer.from(JSON.stringify({ aal, role: "authenticated", sub: admin })).toString("base64url"), "fixture"].join(".");
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
describe("individual admin sessions", () => {
  it("accepts verified individual membership and the second factor", async () => {
    const auth = fixture(true); const token = session("aal2");
    expect(await authorizeAdminToken(token)).toBe(true);
    expect(auth.mock.calls[0]?.[1].headers.Authorization).toBe(`Bearer ${token}`);
  });
  it("requires current app membership, authentication and identity agreement", async () => {
    fixture(true, { id: admin, app_metadata: { aurora_admin: false } });
    expect(await authorizeAdminToken(session("aal2"))).toBe(false);
    fixture(true, { id: "different", app_metadata: { aurora_admin: true } });
    expect(await authorizeAdminToken(session("aal2"))).toBe(false);
    fixture(true, undefined, 401);
    expect(await authorizeAdminToken(session("aal2"))).toBe(false);
    expect(await authorizeAdminToken(session("aal1"))).toBe(false);
  });
  it("allows the dedicated legacy credential only during transition", async () => {
    fixture(false); expect(await authorizeAdminToken("legacy-fixture")).toBe(true);
    fixture(true); expect(await authorizeAdminToken("legacy-fixture")).toBe(false);
  });
  it("swaps the password for a session that ends", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-29T18:00:00Z") });
    fixture(false);
    const short = await issueAdminSession("legacy-fixture", false);
    const long = await issueAdminSession("legacy-fixture", true);
    expect(await authorizeAdminToken(short!.token)).toBe(true);
    vi.setSystemTime(new Date("2026-12-30T07:00:00Z"));
    expect(await authorizeAdminToken(short!.token)).toBe(false);
    expect(await authorizeAdminToken(long!.token)).toBe(true);
    vi.setSystemTime(new Date("2027-01-12T19:00:00Z"));
    expect(await authorizeAdminToken(long!.token)).toBe(false);
  });
  it("refuses wrong passwords, altered sessions and renewal from a session", async () => {
    fixture(false);
    expect(await issueAdminSession("wrong", true)).toBeNull();
    expect(await issueAdminSession("", true)).toBeNull();
    const { token, expires } = (await issueAdminSession("legacy-fixture", false))!;
    expect(await issueAdminSession(token, true)).toBeNull();
    expect(await authorizeAdminToken(token.replace(String(expires), String(expires + 1)))).toBe(false);
    expect(await authorizeAdminToken(token.slice(0, -1) + (token.endsWith("0") ? "1" : "0"))).toBe(false);
    expect(await authorizeAdminToken(`am1:${expires}:`)).toBe(false);
  });
  it("ends sessions when a secret changes or personal accounts become mandatory", async () => {
    fixture(false);
    const { token } = (await issueAdminSession("legacy-fixture", true))!;
    fixture(false, undefined, 200, { ADMIN_SECRET: "changed" });
    expect(await authorizeAdminToken(token)).toBe(false);
    fixture(false, undefined, 200, { SUPABASE_SERVICE_ROLE_KEY: "changed" });
    expect(await authorizeAdminToken(token)).toBe(false);
    fixture(false, undefined, 200, { SUPABASE_SERVICE_ROLE_KEY: "" });
    expect(await authorizeAdminToken(token)).toBe(false);
    expect(await issueAdminSession("legacy-fixture", true)).toBeNull();
    fixture(true);
    expect(await authorizeAdminToken(token)).toBe(false);
  });
  it("carries no dot, so the store still demands a personal two-step session", async () => {
    fixture(false);
    expect((await issueAdminSession("legacy-fixture", true))!.token).not.toContain(".");
  });
});
