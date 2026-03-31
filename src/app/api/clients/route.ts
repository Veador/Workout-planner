import { NextResponse } from "next/server";

import {
  internalServerError,
  jsonApiError,
  parseJsonBody,
  requireTrainerId,
} from "@/server/api/api-route";
import {
  type ClientApiModel,
  type ClientListItemApiModel,
  parseCreateClientInput,
  toClientApiModel,
  toClientListItemApiModel,
} from "@/server/api/clients-api";
import { prisma } from "@/server/db/prisma";

type GetClientsResponse = ClientListItemApiModel[];
type CreateClientResponse = ClientApiModel;

export async function GET() {
  try {
    const trainerIdResult = await requireTrainerId();
    if (!trainerIdResult.ok) {
      return trainerIdResult.response;
    }
    const { trainerId } = trainerIdResult;

    const clients = await prisma.client.findMany({
      where: { trainerId },
      orderBy: { createdAt: "desc" },
      include: {
        workoutPlans: {
          select: {
            id: true,
            title: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return NextResponse.json<GetClientsResponse>(clients.map(toClientListItemApiModel), { status: 200 });
  } catch (error) {
    return internalServerError("GET /api/clients", error);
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

    const parsed = parseCreateClientInput(payload);
    if (!parsed.ok) {
      return jsonApiError(parsed.error, 400);
    }

    const createdClient = await prisma.client.create({
      data: {
        trainerId,
        ...parsed.data,
      },
    });

    return NextResponse.json<CreateClientResponse>(toClientApiModel(createdClient), { status: 201 });
  } catch (error) {
    return internalServerError("POST /api/clients", error);
  }
}
