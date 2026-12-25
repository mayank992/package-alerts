import type { Availability, Config, Package, Result } from "./types.ts";

const trimSlash = (url: string): string => url.replace(/\/+$/, "");

/** "@babel/core" -> "@babel%2Fcore" */
const escapeName = (name: string): string =>
  name.startsWith("@") ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name);

export const tarballUrl = (pkg: Package, registry: string): string => {
  const baseName = pkg.name.startsWith("@") ? pkg.name.split("/")[1] : pkg.name;
  return `${trimSlash(registry)}/${escapeName(pkg.name)}/-/${baseName}-${pkg.version}.tgz`;
};

export const packageUrl = (name: string, registry: string): string =>
  `${trimSlash(registry)}/${escapeName(name)}`;

const exists = async (url: string, authorization?: string): Promise<Availability> => {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      headers: authorization ? { authorization } : {},
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return "yes";
    return response.status === 404 ? "no" : "unknown";
  } catch {
    return "unknown";
  }
};

export const checkPackage = async (pkg: Package, config: Config): Promise<Result> => {
  const inPrivate = (): Promise<Availability> =>
    config.privateRegistry
      ? exists(tarballUrl(pkg, config.privateRegistry), config.privateAuth)
      : Promise.resolve("skipped");

  if (pkg.private) {
    const [privateResult, nameClaimedPublicly] = await Promise.all([
      inPrivate(),
      exists(packageUrl(pkg.name, config.publicRegistry)),
    ]);
    return { pkg, public: "skipped", private: privateResult, nameClaimedPublicly };
  }

  const [publicResult, privateResult] = await Promise.all([
    exists(tarballUrl(pkg, config.publicRegistry)),
    inPrivate(),
  ]);
  return { pkg, public: publicResult, private: privateResult, nameClaimedPublicly: "skipped" };
};

export const problemWith = (result: Result): string | undefined => {
  if (result.pkg.private) {
    if (result.nameClaimedPublicly === "yes") return "private name also exists on the public registry";
    if (result.private === "no") return "missing from the private registry";
    return undefined;
  }
  if (result.public !== "no") return undefined;
  return result.private === "yes"
    ? "only in the private registry"
    : "missing from the public registry";
};

export const isInconclusive = (result: Result): boolean =>
  result.pkg.private
    ? result.private === "unknown" || result.nameClaimedPublicly === "unknown"
    : result.public === "unknown";
