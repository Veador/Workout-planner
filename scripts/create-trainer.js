const { PrismaClient } = require("@prisma/client");
const { randomBytes, scryptSync } = require("node:crypto");

const prisma = new PrismaClient();

function parseArgValue(argv, key) {
  const prefix = `--${key}=`;
  const matched = argv.find((item) => item.startsWith(prefix));
  if (!matched) {
    return null;
  }

  return matched.slice(prefix.length).trim();
}

function parseFlag(argv, key) {
  return argv.includes(`--${key}`);
}

function readLogin(argv) {
  const fromArg = parseArgValue(argv, "login");
  if (fromArg) {
    return fromArg;
  }

  const fromEnv = process.env.CREATE_TRAINER_LOGIN;
  if (typeof fromEnv === "string" && fromEnv.trim()) {
    return fromEnv.trim();
  }

  return null;
}

function readPassword(argv) {
  const fromArg = parseArgValue(argv, "password");
  if (fromArg) {
    return fromArg;
  }

  const fromEnv = process.env.CREATE_TRAINER_PASSWORD;
  if (typeof fromEnv === "string" && fromEnv.length > 0) {
    return fromEnv;
  }

  return null;
}

function readUpdateMode(argv) {
  if (parseFlag(argv, "update-existing")) {
    return true;
  }

  return String(process.env.CREATE_TRAINER_UPDATE_EXISTING || "").trim().toLowerCase() === "true";
}

function hashPassword(password) {
  // Keep hashing behavior aligned with src/server/auth/password.ts
  const salt = randomBytes(16).toString("hex");
  const hashBuffer = scryptSync(password, salt, 64);
  return `${salt}:${hashBuffer.toString("hex")}`;
}

function printUsageAndExit() {
  console.error("Usage:");
  console.error("  npm run user:create -- --login=<login> --password=<password>");
  console.error("Options:");
  console.error("  --update-existing   Update existing trainer password if login already exists");
  console.error("Env fallback:");
  console.error("  CREATE_TRAINER_LOGIN, CREATE_TRAINER_PASSWORD, CREATE_TRAINER_UPDATE_EXISTING=true");
  process.exit(1);
}

async function main() {
  const argv = process.argv.slice(2);
  const login = readLogin(argv);
  const password = readPassword(argv);
  const shouldUpdateExisting = readUpdateMode(argv);

  if (!login || !password) {
    printUsageAndExit();
    return;
  }

  const normalizedLogin = login.trim();
  if (!normalizedLogin) {
    throw new Error("Login cannot be empty.");
  }

  const existing = await prisma.trainer.findUnique({
    where: { login: normalizedLogin },
    select: { id: true, login: true },
  });

  const passwordHash = hashPassword(password);

  if (existing) {
    if (!shouldUpdateExisting) {
      throw new Error(
        `Trainer "${normalizedLogin}" already exists. Use --update-existing to rotate the password hash.`,
      );
    }

    const updated = await prisma.trainer.update({
      where: { login: normalizedLogin },
      data: { passwordHash },
      select: { id: true, login: true },
    });

    console.log(`Trainer password hash updated for: ${updated.login} (${updated.id})`);
    return;
  }

  const created = await prisma.trainer.create({
    data: {
      login: normalizedLogin,
      passwordHash,
    },
    select: { id: true, login: true },
  });

  console.log(`Trainer created: ${created.login} (${created.id})`);
}

main()
  .catch((error) => {
    console.error("Trainer creation failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
