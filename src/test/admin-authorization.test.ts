// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { authorizeAdminToken } from "../../supabase/functions/_shared/adminAuthorization";

const admin = "fixture-admin-id";
function fixture(individualOnly: boolean, user = { id: admin, app_metadata: { aurora_admin: true } }, status = 200) {
  const values: Record<string, string> = { AURORA_ADMIN_MFA_ONLY: String(individualOnly), ADMIN_SECRET: "legacy-fixture", SUPABASE_URL: "https://local.invalid", SUPABASE_ANON_KEY: "key" };
  vi.stubGlobal("Deno", { env: { get: (key: string) => values[key] } });
  const fetch = vi.fn(async (_url: URL, _options: { headers: Record<string, string> }) => Response.json(user, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
const session = (aal: string) => ["fixture", Buffer.from(JSON.stringify({ aal, role: "authenticated", sub: admin })).toString("base64url"), "fixture"].join(".");
afterEach(() => vi.unstubAllGlobals());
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
});
