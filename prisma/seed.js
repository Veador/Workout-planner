const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const SEED_CONFIRM_ENV = "SEED_ALLOW_RUN";
const SEED_PRODUCTION_OVERRIDE_ENV = "SEED_ALLOW_PRODUCTION";
const SEED_REMOTE_DATABASE_OVERRIDE_ENV = "SEED_ALLOW_REMOTE_DATABASE";
const SEED_TRAINER_LOGIN_ENV = "SEED_TRAINER_LOGIN";
const SEED_RESET_ENV = "SEED_RESET_TRAINER_DATA";

function isTruthy(value) {
  return typeof value === "string" && value.trim().toLowerCase() === "true";
}

function assertSeedIsAllowed() {
  if (!isTruthy(process.env[SEED_CONFIRM_ENV])) {
    throw new Error(
      `Refusing to run seed. Set ${SEED_CONFIRM_ENV}=true to confirm explicit local seeding.`,
    );
  }

  if (process.env.NODE_ENV === "production" && !isTruthy(process.env[SEED_PRODUCTION_OVERRIDE_ENV])) {
    throw new Error(
      `Refusing to run seed in production. Set ${SEED_PRODUCTION_OVERRIDE_ENV}=true only if you intentionally want this.`,
    );
  }
}

function isLocalDatabaseHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function assertDatabaseTargetIsAllowed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (typeof databaseUrl !== "string" || !databaseUrl.trim()) {
    throw new Error("DATABASE_URL must be set before running seed.");
  }

  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL.");
  }

  if (isLocalDatabaseHost(parsed.hostname)) {
    return;
  }

  if (!isTruthy(process.env[SEED_REMOTE_DATABASE_OVERRIDE_ENV])) {
    throw new Error(
      `Refusing to seed non-local database host "${parsed.hostname}". Set ${SEED_REMOTE_DATABASE_OVERRIDE_ENV}=true only if this is intentional.`,
    );
  }
}

function resolveSeedTrainerLogin() {
  const login = process.env[SEED_TRAINER_LOGIN_ENV];
  if (typeof login !== "string" || !login.trim()) {
    throw new Error(
      `Missing ${SEED_TRAINER_LOGIN_ENV}. Create a trainer manually first and provide the login for seeded data ownership.`,
    );
  }

  return login.trim();
}

async function maybeResetTrainerData(trainerId) {
  if (!isTruthy(process.env[SEED_RESET_ENV])) {
    return;
  }

  await prisma.workoutPlan.deleteMany({
    where: { trainerId },
  });

  await prisma.exercise.deleteMany({
    where: { trainerId },
  });

  await prisma.client.deleteMany({
    where: { trainerId },
  });
}

async function main() {
  assertSeedIsAllowed();
  assertDatabaseTargetIsAllowed();
  const trainerLogin = resolveSeedTrainerLogin();

  const trainer = await prisma.trainer.findUnique({
    where: { login: trainerLogin },
    select: { id: true, login: true },
  });

  if (!trainer) {
    throw new Error(
      `Trainer "${trainerLogin}" not found. Create it with "npm run user:create -- --login=<login> --password=<password>" first.`,
    );
  }

  await maybeResetTrainerData(trainer.id);

  const createdClients = await prisma.client.createMany({
    data: [
      {
        trainerId: trainer.id,
        fullName: "Anna Kowalska",
        birthDate: new Date("1991-03-12"),
        startDate: new Date("2025-01-10"),
        additionalInfo: "Knee mobility focus",
      },
      {
        trainerId: trainer.id,
        fullName: "Piotr Nowak",
        birthDate: new Date("1987-07-21"),
        startDate: new Date("2024-11-05"),
        additionalInfo: "Prefers morning sessions",
      },
    ],
  });

  const createdExercises = await prisma.exercise.createMany({
    data: [
      {
        trainerId: trainer.id,
        name: "Treadmill",
        defaultSingleSet: 1,
        defaultReps: "8 min",
        restTimeSeconds: 0,
        videoUrl: null,
        isWarmupDefault: true,
        additionalInfo: "Easy pace",
      },
      {
        trainerId: trainer.id,
        name: "Rowing Machine",
        defaultSingleSet: 1,
        defaultReps: "5 min",
        restTimeSeconds: 0,
        videoUrl: null,
        isWarmupDefault: true,
        additionalInfo: "Moderate pace",
      },
      {
        trainerId: trainer.id,
        name: "Goblet Squat",
        defaultSingleSet: 3,
        defaultReps: "3x12",
        restTimeSeconds: 60,
        videoUrl: "https://example.com/goblet-squat",
        isWarmupDefault: false,
        additionalInfo: "Keep torso upright",
      },
      {
        trainerId: trainer.id,
        name: "Push-up",
        defaultSingleSet: 3,
        defaultReps: "3x10",
        restTimeSeconds: 45,
        videoUrl: "https://example.com/push-up",
        isWarmupDefault: false,
        additionalInfo: "Neutral neck",
      },
      {
        trainerId: trainer.id,
        name: "Plank",
        defaultSingleSet: 3,
        defaultReps: "3x45 sec",
        restTimeSeconds: 30,
        videoUrl: "https://example.com/plank",
        isWarmupDefault: false,
        additionalInfo: "Brace core",
      },
    ],
  });

  console.log("Seed completed.");
  console.log(`Trainer: ${trainer.login} (${trainer.id})`);
  console.log(`Reset existing trainer data: ${isTruthy(process.env[SEED_RESET_ENV]) ? "yes" : "no"}`);
  console.log(`Clients created: ${createdClients.count}`);
  console.log(`Exercises created: ${createdExercises.count}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
