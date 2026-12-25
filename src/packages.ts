import { execFileSync } from "node:child_process";
import type { Package } from "./types.ts";

/**
 * Parses `yarn info --json --name-only`: one JSON string per line, such as
 * "@babel/core@npm:7.0.0". Workspaces, patches and git dependencies are ignored.
 */
export const parseYarnInfo = (output: string, privatePrefixes: string[]): Package[] => {
  const packages = new Map<string, Package>();

  for (const line of output.split("\n")) {
    if (!line.trim()) continue;
    const match = /^(@?[^@]+)@(?:virtual:[^#]+#)?npm:([^:]+)$/.exec(JSON.parse(line) as string);
    if (!match) continue;

    const [, name, version] = match;
    packages.set(`${name}@${version}`, {
      name,
      version,
      private: privatePrefixes.some((prefix) => name.startsWith(prefix)),
    });
  }

  return [...packages.values()];
};

/** Every npm package, direct and transitive, across all workspaces. */
export const listInstalledPackages = (cwd: string, privatePrefixes: string[]): Package[] =>
  parseYarnInfo(
    execFileSync("yarn", ["info", "--json", "--name-only", "--all", "--recursive"], {
      cwd,
      encoding: "utf-8",
      maxBuffer: 64 * 1024 * 1024,
    }),
    privatePrefixes
  );
