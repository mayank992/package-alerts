export type Package = { name: string; version: string; private: boolean };

/** "unknown" means the registry could not give an answer (network error, 401, 5xx…). */
export type Availability = "yes" | "no" | "unknown" | "skipped";

export type Config = {
  publicRegistry: string;
  privateRegistry?: string;
  privateAuth?: string;
  privatePrefixes: string[];
  concurrency: number;
};

export type Result = {
  pkg: Package;
  public: Availability;
  private: Availability;
  /** For private packages: is the same name registered on the public registry? */
  nameClaimedPublicly: Availability;
};
