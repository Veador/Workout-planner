import { NextResponse } from "next/server";

import {
  internalServerError,
  jsonApiError,
  parseJsonBody,
  requireTrainerId,
} from "@/server/api/api-route";
import {
  type PlanApiModel,
  parseUpdatePlanInput,
  tryToPlanApiModel,
  toPlanApiModel,
  toPlanDataInputJson,
} from "@/server/api/plans-api";
import { prisma } from "@/server/db/prisma";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type GetPlanResponse = PlanApiModel;
type UpdatePlanResponse = PlanApiModel;

export async function GET(_request: Request, context: RouteContext) {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const { id } = await context.params;

    const plan = await prisma.workoutPlan.findFirst({
      where: {
        id,
        trainerId,
      },
      select: {
        id: true,
        clientId: true,
        title: true,
        createdAt: true,
        planData: true,
      },
    });

    if (!plan) {
      return jsonApiError("Plan not found.", 404);
    }

    const mappedPlan = tryToPlanApiModel(plan);
    if (!mappedPlan.ok) {
      return jsonApiError(mappedPlan.error, 422);
    }

    return NextResponse.json<GetPlanResponse>(mappedPlan.data, { status: 200 });
  } catch (error) {
    return internalServerError("GET /api/plans/[id]", error);
  }
}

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

    const parsed = parseUpdatePlanInput(payload);
    if (!parsed.ok) {
      return jsonApiError(parsed.error, 400);
    }

    const existingPlan = await prisma.workoutPlan.findFirst({
      where: {
        id,
        trainerId,
      },
      select: {
        id: true,
      },
    });

    if (!existingPlan) {
      return jsonApiError("Plan not found.", 404);
    }

    const updatedPlan = await prisma.workoutPlan.update({
      where: { id: existingPlan.id },
      data: {
        planData: toPlanDataInputJson(parsed.data.planData),
      },
      select: {
        id: true,
        clientId: true,
        title: true,
        createdAt: true,
        planData: true,
      },
    });

    return NextResponse.json<UpdatePlanResponse>(toPlanApiModel(updatedPlan), { status: 200 });
  } catch (error) {
    return internalServerError("PUT /api/plans/[id]", error);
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

    const deleted = await prisma.workoutPlan.deleteMany({
      where: {
        id,
        trainerId,
      },
    });

    if (deleted.count === 0) {
      return jsonApiError("Plan not found.", 404);
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return internalServerError("DELETE /api/plans/[id]", error);
  }
}
