import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { readConfig } from "../src/config.ts";
import { parseYarnInfo } from "../src/packages.ts";
import { mapWithLimit } from "../src/pool.ts";
import { checkPackage, isInconclusive, problemWith, tarballUrl } from "../src/registry.ts";
import type { Config } from "../src/types.ts";

let server: Server;
let config: Config;
const present = new Set([
  "/public/ok/-/ok-1.0.0.tgz",
  "/public/@acme%2Fclaimed",
  "/private/@acme%2Fclaimed/-/claimed-1.0.0.tgz",
  "/private/@acme%2Fsafe/-/safe-1.0.0.tgz",
  "/private/internal/-/internal-1.0.0.tgz",
]);

before(async () => {
  server = createServer((req, res) => {
    const url = req.url!;
    if (url.includes("broken")) res.statusCode = 500;
    else if (url.startsWith("/private") && req.headers.authorization !== "Bearer t") res.statusCode = 401;
    else res.statusCode = present.has(url) ? 200 : 404;
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  config = readConfig({
    PUBLIC_REGISTRY_URL: `${base}/public/`,
    PRIVATE_REGISTRY_URL: `${base}/private`,
    PRIVATE_REGISTRY_AUTH: "Bearer t",
    PRIVATE_PREFIXES: "@acme/",
  });
});
after(() => server.close());

const check = (name: string, overrides: Partial<Config> = {}) =>
  checkPackage({ name, version: "1.0.0", private: name.startsWith("@acme/") }, { ...config, ...overrides });

test("reports each kind of problem", async () => {
  assert.equal(problemWith(await check("ok")), undefined);
  assert.equal(problemWith(await check("gone")), "missing from the public registry");
  assert.equal(problemWith(await check("internal")), "only in the private registry");
  assert.equal(problemWith(await check("@acme/safe")), undefined);
  assert.equal(problemWith(await check("@acme/gone")), "missing from the private registry");
  assert.equal(problemWith(await check("@acme/claimed")), "private name also exists on the public registry");
});

test("a registry error is inconclusive, not a missing package", async () => {
  for (const result of [await check("broken"), await check("@acme/safe", { privateAuth: undefined })]) {
    assert.equal(problemWith(result), undefined);
    assert.equal(isInconclusive(result), true);
  }
});

test("parses yarn output, skipping workspaces and duplicates", () => {
  const lines = ["react@npm:18.2.0", "react@npm:18.2.0", "@acme/ui@npm:1.0.0", "app@workspace:.", "p@virtual:ab12#npm:2.0.0"];
  assert.deepEqual(parseYarnInfo(lines.map((l) => JSON.stringify(l)).join("\n") + "\n", ["@acme/"]), [
    { name: "react", version: "18.2.0", private: false },
    { name: "@acme/ui", version: "1.0.0", private: true },
    { name: "p", version: "2.0.0", private: false },
  ]);
});

test("treats no package as private by default", () => {
  assert.deepEqual(readConfig({}).privatePrefixes, []);
});

test("rejects bad configuration", () => {
  assert.throws(() => readConfig({ PRIVATE_PREFIXES: "@acme/" }), /PRIVATE_REGISTRY_URL/);
  assert.throws(() => readConfig({ CONCURRENCY: "0" }), /CONCURRENCY/);
});

test("escapes scoped names in tarball URLs", () => {
  assert.equal(
    tarballUrl({ name: "@babel/core", version: "7.0.0", private: false }, "https://r.example/"),
    "https://r.example/@babel%2Fcore/-/core-7.0.0.tgz"
  );
});

test("limits concurrency and keeps order", async () => {
  let running = 0;
  let peak = 0;
  const out = await mapWithLimit([1, 2, 3, 4, 5], 2, async (n) => {
    peak = Math.max(peak, ++running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running--;
    return n * 2;
  });
  assert.deepEqual(out, [2, 4, 6, 8, 10]);
  assert.equal(peak, 2);
});
