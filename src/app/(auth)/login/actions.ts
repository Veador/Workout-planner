"use server";

import { AuthError } from "next-auth";

import { signIn } from "@/auth";
import {
  TRANSLATION_KEYS_ENABLED_VALUE,
  TRANSLATION_KEYS_QUERY_PARAM,
  withTranslationKeyPreview,
} from "@/lib/locale";
import { runtimeDebugLog, serializeRuntimeDebugError } from "@/server/diagnostics/runtime-debug";

export type LoginActionState = {
  ok: boolean;
  redirectTo: string | null;
  errorCode: "missingCredentials" | "invalidCredentials" | null;
};

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const loginValue = formData.get("login");
  const passwordValue = formData.get("password");

  const login = typeof loginValue === "string" ? loginValue.trim() : "";
  const password = typeof passwordValue === "string" ? passwordValue : "";

  runtimeDebugLog("login.action.start", {
    login: login || null,
    hasLogin: Boolean(login),
    hasPassword: Boolean(password),
  });

  if (!login || !password) {
    runtimeDebugLog("login.action.missing_credentials", {
      hasLogin: Boolean(login),
      hasPassword: Boolean(password),
    });

    return {
      ok: false,
      redirectTo: null,
      errorCode: "missingCredentials",
    };
  }

  try {
    const translationKeysValue = formData.get(TRANSLATION_KEYS_QUERY_PARAM);
    const isPreviewMode = translationKeysValue === TRANSLATION_KEYS_ENABLED_VALUE;

    runtimeDebugLog("login.action.sign_in_attempt", {
      login,
      isPreviewMode,
    });

    const redirectTo = withTranslationKeyPreview("/editor", isPreviewMode);
    const signInResult = await signIn("credentials", {
      login,
      password,
      redirect: false,
      redirectTo,
    });

    const signInResultUrl =
      typeof signInResult === "string"
        ? signInResult
        : signInResult &&
            typeof signInResult === "object" &&
            "url" in signInResult &&
            typeof signInResult.url === "string"
          ? signInResult.url
          : null;

    if (signInResultUrl) {
      const parsedResultUrl = new URL(signInResultUrl, "http://localhost");
      const authError = parsedResultUrl.searchParams.get("error");
      if (authError) {
        runtimeDebugLog("login.action.sign_in_invalid_credentials", {
          login,
          authError,
        });
        return {
          ok: false,
          redirectTo: null,
          errorCode: "invalidCredentials",
        };
      }
    }

    runtimeDebugLog("login.action.sign_in_success", { login, redirectTo });
    return {
      ok: true,
      redirectTo,
      errorCode: null,
    };
  } catch (error) {
    if (error instanceof AuthError) {
      runtimeDebugLog("login.action.auth_error", {
        login,
        errorType: error.type,
      });

      return {
        ok: false,
        redirectTo: null,
        errorCode: "invalidCredentials",
      };
    }

    runtimeDebugLog("login.action.unexpected_error", {
      login,
      error: serializeRuntimeDebugError(error),
    });

    throw error;
  }

  return {
    ok: false,
    redirectTo: null,
    errorCode: null,
  };
}
