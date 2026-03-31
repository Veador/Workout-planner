const fs = require("node:fs");
const path = require("node:path");
const { PrismaClient } = require("@prisma/client");

function loadDotEnv() {
  const envPath = path.join(process.cwd(), ".env");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    if (!key || process.env[key]) {
      continue;
    }

    let value = line.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

const MISSING_GROUP_SET_COUNT_SQL = `
SELECT COUNT(*)::BIGINT AS missing_count
FROM (
  SELECT wp.id, valid_groups.group_id
  FROM "workout_plans" AS wp
  CROSS JOIN LATERAL (
    WITH grouped AS (
      SELECT
        row_json->>'groupId' AS group_id,
        array_agg(row_order ORDER BY row_order) AS row_indices
      FROM jsonb_array_elements(COALESCE(wp."plan_data"->'workout', '[]'::jsonb))
      WITH ORDINALITY AS row_source(row_json, row_order)
      WHERE COALESCE(row_json->>'groupId', '') <> ''
      GROUP BY row_json->>'groupId'
    )
    SELECT group_id
    FROM grouped
    WHERE array_length(row_indices, 1) >= 2
      AND row_indices[array_length(row_indices, 1)] = row_indices[1] + array_length(row_indices, 1) - 1
  ) AS valid_groups
  WHERE NOT (
    COALESCE(wp."plan_data"->'setMeta'->valid_groups.group_id->>'groupSet', '') ~ '^[0-9]+$'
    AND (wp."plan_data"->'setMeta'->valid_groups.group_id->>'groupSet')::INTEGER >= 1
  )
) AS missing_groups;
`;

const BACKFILL_SQL = `
WITH repair_candidates AS (
  SELECT
    wp.id,
    COALESCE(
      (
        WITH grouped AS (
          SELECT
            row_json->>'groupId' AS group_id,
            array_agg(row_order ORDER BY row_order) AS row_indices
          FROM jsonb_array_elements(COALESCE(wp."plan_data"->'workout', '[]'::jsonb))
          WITH ORDINALITY AS row_source(row_json, row_order)
          WHERE COALESCE(row_json->>'groupId', '') <> ''
          GROUP BY row_json->>'groupId'
        )
        SELECT jsonb_object_agg(valid_groups.group_id, jsonb_build_object('groupSet', 1))
        FROM (
          SELECT group_id
          FROM grouped
          WHERE array_length(row_indices, 1) >= 2
            AND row_indices[array_length(row_indices, 1)] = row_indices[1] + array_length(row_indices, 1) - 1
        ) AS valid_groups
        WHERE NOT (
          COALESCE(wp."plan_data"->'setMeta'->valid_groups.group_id->>'groupSet', '') ~ '^[0-9]+$'
          AND (wp."plan_data"->'setMeta'->valid_groups.group_id->>'groupSet')::INTEGER >= 1
        )
      ),
      '{}'::jsonb
    ) AS missing_set_meta
  FROM "workout_plans" AS wp
),
updated AS (
  UPDATE "workout_plans" AS wp
  SET "plan_data" = jsonb_set(
    wp."plan_data",
    '{setMeta}',
    COALESCE(wp."plan_data"->'setMeta', '{}'::jsonb) || repair_candidates.missing_set_meta,
    TRUE
  )
  FROM repair_candidates
  WHERE wp.id = repair_candidates.id
    AND repair_candidates.missing_set_meta <> '{}'::jsonb
  RETURNING wp.id
)
SELECT COUNT(*)::BIGINT AS updated_count
FROM updated;
`;

async function main() {
  loadDotEnv();

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Add it to .env or your shell environment.");
  }

  const prisma = new PrismaClient();

  try {
    const beforeRows = await prisma.$queryRawUnsafe(MISSING_GROUP_SET_COUNT_SQL);
    const before = Number(beforeRows?.[0]?.missing_count ?? 0);

    const updatedRows = await prisma.$queryRawUnsafe(BACKFILL_SQL);
    const updated = Number(updatedRows?.[0]?.updated_count ?? 0);

    const afterRows = await prisma.$queryRawUnsafe(MISSING_GROUP_SET_COUNT_SQL);
    const after = Number(afterRows?.[0]?.missing_count ?? 0);

    console.log(`Missing groupSet entries before repair: ${before}`);
    console.log(`Workout plans updated: ${updated}`);
    console.log(`Missing groupSet entries after repair: ${after}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Backfill failed:", error.message);
  process.exitCode = 1;
});
