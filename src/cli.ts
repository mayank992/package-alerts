#!/usr/bin/env node
import { readConfig } from "./config.ts";
import { listInstalledPackages } from "./packages.ts";
import { mapWithLimit } from "./pool.ts";
import { checkPackage, isInconclusive, problemWith } from "./registry.ts";

/** Exit code: 0 all fine, 1 problems found, 2 could not check everything. */
const main = async (): Promise<number> => {
  const config = readConfig(process.env);
  const packages = listInstalledPackages(process.argv[2] ?? process.cwd(), config.privatePrefixes);
  if (packages.length === 0) throw new Error("No npm packages found. Has `yarn install` been run?");

  console.log(`Checking ${packages.length} packages...`);
  const results = await mapWithLimit(packages, config.concurrency, (pkg) => checkPackage(pkg, config));
  const problems = results.filter((result) => problemWith(result));
  const inconclusive = results.filter((result) => !problemWith(result) && isInconclusive(result));

  for (const result of problems) {
    console.log(`  ✗ ${result.pkg.name}@${result.pkg.version}: ${problemWith(result)}`);
  }
  for (const { pkg } of inconclusive) {
    console.log(`  ? ${pkg.name}@${pkg.version}: could not check (registry error)`);
  }
  console.log(`${problems.length} problems, ${inconclusive.length} not checked`);

  if (problems.length > 0) return 1;
  return inconclusive.length > 0 ? 2 : 0;
};

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(`package-alerts: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 2;
  }
);
