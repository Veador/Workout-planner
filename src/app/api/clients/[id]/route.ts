import { NextResponse } from "next/server";

import {
  internalServerError,
  jsonApiError,
  parseJsonBody,
  requireTrainerId,
} from "@/server/api/api-route";
import {
  type ClientApiModel,
  parseUpdateClientInput,
  toClientApiModel,
} from "@/server/api/clients-api";
import { prisma } from "@/server/db/prisma";

type UpdateClientResponse = ClientApiModel;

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

    const parsed = parseUpdateClientInput(payload);
    if (!parsed.ok) {
      return jsonApiError(parsed.error, 400);
    }

    const existingClient = await prisma.client.findFirst({
      where: {
        id,
        trainerId,
      },
    });

    if (!existingClient) {
      return jsonApiError("Client not found.", 404);
    }

    const updateData: {
      fullName?: string;
      birthDate?: Date | null;
      startDate?: Date | null;
      additionalInfo?: string | null;
    } = {};

    if (parsed.data.fullName !== undefined) {
      updateData.fullName = parsed.data.fullName;
    }

    if (parsed.data.birthDate !== undefined) {
      updateData.birthDate = parsed.data.birthDate;
    }

    if (parsed.data.startDate !== undefined) {
      updateData.startDate = parsed.data.startDate;
    }

    if (parsed.data.additionalInfo !== undefined) {
      updateData.additionalInfo = parsed.data.additionalInfo;
    }

    const updatedClient = await prisma.client.update({
      where: { id: existingClient.id },
      data: updateData,
    });

    return NextResponse.json<UpdateClientResponse>(toClientApiModel(updatedClient), { status: 200 });
  } catch (error) {
    return internalServerError("PUT /api/clients/[id]", error);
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

    const deleted = await prisma.client.deleteMany({
      where: {
        id,
        trainerId,
      },
    });

    if (deleted.count === 0) {
      return jsonApiError("Client not found.", 404);
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return internalServerError("DELETE /api/clients/[id]", error);
  }
}
