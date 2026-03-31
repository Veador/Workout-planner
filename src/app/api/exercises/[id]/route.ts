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
  parseUpdateExerciseInput,
  toExerciseApiModel,
} from "@/server/api/exercises-api";

type UpdateExerciseResponse = ExerciseApiModel;

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: Request, context: RouteContext) {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const { id } = await context.params;

    const payloadResult = await parseJsonBody(request);
    if (!payloadResult.ok) {
      return payloadResult.response;
    }
    const { payload } = payloadResult;

    const parsed = parseUpdateExerciseInput(payload);
    if (!parsed.ok) {
      return jsonApiError(parsed.error, 400);
    }

    const existingExercise = await prisma.exercise.findFirst({
      where: {
        id,
        trainerId,
      },
    });

    if (!existingExercise) {
      return jsonApiError("Exercise not found.", 404);
    }

    const updatedExercise = await prisma.exercise.update({
      where: { id: existingExercise.id },
      data: parsed.data,
    });

    return NextResponse.json<UpdateExerciseResponse>(toExerciseApiModel(updatedExercise), { status: 200 });
  } catch (error) {
    return internalServerError("PUT /api/exercises/[id]", error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const { id } = await context.params;

    const deleted = await prisma.exercise.deleteMany({
      where: {
        id,
        trainerId,
      },
    });

    if (deleted.count === 0) {
      return jsonApiError("Exercise not found.", 404);
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return internalServerError("DELETE /api/exercises/[id]", error);
  }
}
