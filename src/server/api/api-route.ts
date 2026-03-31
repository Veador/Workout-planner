import { NextResponse } from "next/server";

import { getAuthenticatedTrainerId } from "@/server/api/api-auth";

export type ApiErrorResponse = {
  error: string;
};

type TrainerIdResult =
  | {
      ok: true;
      trainerId: string;
    }
  | {
      ok: false;
      response: NextResponse<ApiErrorResponse>;
    };

type JsonBodyResult<T> =
  | {
      ok: true;
      payload: T;
    }
  | {
      ok: false;
      response: NextResponse<ApiErrorResponse>;
    };

export function jsonApiError(error: string, status: number): NextResponse<ApiErrorResponse> {
  return NextResponse.json<ApiErrorResponse>({ error }, { status });
}

export function unauthorizedError(): NextResponse<ApiErrorResponse> {
  return jsonApiError("Unauthorized", 401);
}

export function internalServerError(routeLabel: string, error: unknown): NextResponse<ApiErrorResponse> {
  console.error(`${routeLabel} failed:`, error);
  return jsonApiError("Internal server error", 500);
}

export async function requireTrainerId(): Promise<TrainerIdResult> {
  const trainerId = await getAuthenticatedTrainerId();
  if (!trainerId) {
    return {
      ok: false,
      response: unauthorizedError(),
    };
  }

  return {
    ok: true,
    trainerId,
  };
}

export async function parseJsonBody<T = unknown>(request: Request): Promise<JsonBodyResult<T>> {
  try {
    const payload = (await request.json()) as T;
    return {
      ok: true,
      payload,
    };
  } catch {
    return {
      ok: false,
      response: jsonApiError("Request body must be valid JSON.", 400),
    };
  }
}
