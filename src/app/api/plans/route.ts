import { NextResponse } from "next/server";

import {
  internalServerError,
  jsonApiError,
  parseJsonBody,
  requireTrainerId,
} from "@/server/api/api-route";
import {
  type PlanApiModel,
  type PlanSummaryApiModel,
  createPlanTitle,
  parseCreatePlanInput,
  parseGetPlansQuery,
  toPlanApiModel,
  toPlanDataInputJson,
  toPlanSummaryApiModel,
} from "@/server/api/plans-api";
import { prisma } from "@/server/db/prisma";

type GetPlansResponse = PlanSummaryApiModel[];
type CreatePlanResponse = PlanApiModel;

export async function GET(request: Request) {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const { searchParams } = new URL(request.url);
    const parsedQuery = parseGetPlansQuery(searchParams);
    if (!parsedQuery.ok) {
      return jsonApiError(parsedQuery.error, 400);
    }

    const client = await prisma.client.findFirst({
      where: {
        id: parsedQuery.data.clientId,
        trainerId,
      },
      select: { id: true },
    });

    if (!client) {
      return jsonApiError("Client not found.", 404);
    }

    const plans = await prisma.workoutPlan.findMany({
      where: {
        trainerId,
        clientId: client.id,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        createdAt: true,
      },
    });

    return NextResponse.json<GetPlansResponse>(plans.map(toPlanSummaryApiModel), { status: 200 });
  } catch (error) {
    return internalServerError("GET /api/plans", error);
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

    const parsed = parseCreatePlanInput(payload);
    if (!parsed.ok) {
      return jsonApiError(parsed.error, 400);
    }

    const client = await prisma.client.findFirst({
      where: {
        id: parsed.data.clientId,
        trainerId,
      },
      select: { id: true },
    });

    if (!client) {
      return jsonApiError("Client not found.", 404);
    }

    const createdPlan = await prisma.workoutPlan.create({
      data: {
        trainerId,
        clientId: client.id,
        title: createPlanTitle(new Date()),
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

    return NextResponse.json<CreatePlanResponse>(toPlanApiModel(createdPlan), { status: 201 });
  } catch (error) {
    return internalServerError("POST /api/plans", error);
  }
}
