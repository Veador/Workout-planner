import { readFileSync } from "node:fs";

import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool, type PoolConfig } from "pg";

import { runtimeDebugLog } from "@/server/diagnostics/runtime-debug";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaPool: Pool | undefined;
};

const SSL_QUERY_PARAMS = ["sslmode", "sslcert", "sslkey", "sslrootcert", "sslcrl"] as const;

function parseBooleanEnv(value: string | undefined): boolean | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalizedValue = value.trim().toLowerCase();
  if (!normalizedValue) {
    return undefined;
  }

  if (["1", "true", "yes", "on"].includes(normalizedValue)) {
    return true;
  }

  if (["0", "false", "no", "off"].includes(normalizedValue)) {
    return false;
  }

  return undefined;
}

function normalizeSslMode(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  return normalized || null;
}

function resolveSslModeFromConnectionString(databaseUrl: string | undefined): string | null {
  if (!databaseUrl) {
    return null;
  }

  try {
    const parsedUrl = new URL(databaseUrl);
    return normalizeSslMode(parsedUrl.searchParams.get("sslmode"));
  } catch {
    return null;
  }
}

function stripSslParamsFromConnectionString(connectionString: string): string {
  try {
    const parsedUrl = new URL(connectionString);
    for (const sslParam of SSL_QUERY_PARAMS) {
      parsedUrl.searchParams.delete(sslParam);
    }
    return parsedUrl.toString();
  } catch {
    return connectionString;
  }
}

function resolveSslCaFromEnv(): string | undefined {
  const rawInlineCa = process.env.DATABASE_SSL_CA;
  if (typeof rawInlineCa === "string" && rawInlineCa.trim()) {
    return rawInlineCa.replace(/\\n/g, "\n");
  }

  const caPath = process.env.DATABASE_SSL_CA_PATH;
  if (typeof caPath === "string" && caPath.trim()) {
    try {
      return readFileSync(caPath, "utf8");
    } catch (error) {
      runtimeDebugLog("prisma.pool.ssl.ca_path_read_failed", {
        hasPath: true,
        error:
          error instanceof Error
            ? {
                name: error.name,
                message: error.message,
              }
            : {
                name: "UnknownError",
                message: "Failed to read CA file path.",
              },
      });
    }
  }

  return undefined;
}

function buildPoolConfig(): PoolConfig | undefined {
  const rawConnectionString = process.env.DATABASE_URL;
  if (!rawConnectionString) {
    return undefined;
  }

  const sslMode = resolveSslModeFromConnectionString(rawConnectionString);
  const allowSelfSignedRequested = parseBooleanEnv(process.env.DATABASE_SSL_ALLOW_SELF_SIGNED) === true;
  const allowSelfSignedInCurrentEnv = allowSelfSignedRequested && process.env.NODE_ENV !== "production";
  const sslCa = resolveSslCaFromEnv();

  const shouldUseSsl =
    Boolean(sslCa) ||
    allowSelfSignedInCurrentEnv ||
    (sslMode !== null && !["disable", "allow", "prefer"].includes(sslMode));

  const connectionString = shouldUseSsl
    ? stripSslParamsFromConnectionString(rawConnectionString)
    : rawConnectionString;

  const config: PoolConfig = {
    connectionString,
  };

  if (shouldUseSsl) {
    config.ssl = {
      rejectUnauthorized: sslCa ? true : !allowSelfSignedInCurrentEnv,
      ...(sslCa ? { ca: sslCa } : {}),
    };

    runtimeDebugLog("prisma.pool.ssl.config", {
      enabled: true,
      sslMode,
      rejectUnauthorized: config.ssl.rejectUnauthorized,
      allowSelfSignedRequested,
      allowSelfSignedInCurrentEnv,
      hasCa: Boolean(sslCa),
      sslForcedByEnvInputs: Boolean(sslCa) || allowSelfSignedInCurrentEnv,
      strippedSslParamsFromUrl: rawConnectionString !== connectionString,
    });
  } else {
    runtimeDebugLog("prisma.pool.ssl.config", {
      enabled: false,
      sslMode,
      allowSelfSignedRequested,
      allowSelfSignedInCurrentEnv,
      hasCa: Boolean(sslCa),
    });
  }

  if (allowSelfSignedRequested && !allowSelfSignedInCurrentEnv) {
    runtimeDebugLog("prisma.pool.ssl.allow_self_signed_ignored", {
      nodeEnv: process.env.NODE_ENV ?? "unknown",
    });
  }

  return config;
}

const prismaPool =
  globalForPrisma.prismaPool ??
  new Pool(buildPoolConfig());

const prismaAdapter = new PrismaPg(prismaPool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: prismaAdapter,
    log: ["error", "warn"],
  });

runtimeDebugLog("prisma.client.ready", {
  nodeEnv: process.env.NODE_ENV ?? "unknown",
  reusedGlobalClient: Boolean(globalForPrisma.prisma),
  reusedPool: Boolean(globalForPrisma.prismaPool),
  engineType: "client",
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaPool = prismaPool;
}
