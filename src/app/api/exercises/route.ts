import { NextResponse } from "next/server";

import {
  internalServerError,
  jsonApiError,
  parseJsonBody,
  requireTrainerId,
} from "@/server/api/api-route";
import { prisma } from "@/server/db/prisma";
import {
  type ExerciseApiModel,
  parseCreateExerciseInput,
  toExerciseApiModel,
} from "@/server/api/exercises-api";

type GetExercisesResponse = ExerciseApiModel[];
type CreateExerciseResponse = ExerciseApiModel;

export async function GET() {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const exercises = await prisma.exercise.findMany({
      where: { trainerId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json<GetExercisesResponse>(exercises.map(toExerciseApiModel), {
      status: 200,
    });
  } catch (error) {
    return internalServerError("GET /api/exercises", error);
  }
}

export async function POST(request: Request) {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const payloadResult = await parseJsonBody(request);
    if (!payloadResult.ok) {
      return payloadResult.response;
    }
    const { payload } = payloadResult;

    const parsed = parseCreateExerciseInput(payload);
    if (!parsed.ok) {
      return jsonApiError(parsed.error, 400);
    }

    const createdExercise = await prisma.exercise.create({
      data: {
        trainerId,
        ...parsed.data,
      },
    });

    return NextResponse.json<CreateExerciseResponse>(toExerciseApiModel(createdExercise), { status: 201 });
  } catch (error) {
    return internalServerError("POST /api/exercises", error);
  }
}
