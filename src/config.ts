import type { Config } from "./types.ts";

export const readConfig = (env: Record<string, string | undefined>): Config => {
  const concurrency = Number(env.CONCURRENCY || 10);
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("CONCURRENCY must be a positive integer");
  }

  const privatePrefixes = (env.PRIVATE_PREFIXES ?? "")
    .split(",")
    .map((prefix) => prefix.trim())
    .filter(Boolean);
  const privateRegistry = env.PRIVATE_REGISTRY_URL || undefined;

  if (privatePrefixes.length > 0 && !privateRegistry) {
    throw new Error("PRIVATE_PREFIXES is set, so PRIVATE_REGISTRY_URL is required");
  }

  return {
    publicRegistry: env.PUBLIC_REGISTRY_URL || "https://registry.npmjs.org",
    privateRegistry,
    privateAuth: env.PRIVATE_REGISTRY_AUTH || undefined,
    privatePrefixes,
    concurrency,
  };
};
