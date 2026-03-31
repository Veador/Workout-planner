"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";

import { useLocale } from "@/components/providers/locale-provider";
import {
  TRANSLATION_KEYS_ENABLED_VALUE,
  TRANSLATION_KEYS_QUERY_PARAM,
} from "@/lib/locale";
import { loginAction, type LoginActionState } from "./actions";

const INITIAL_STATE: LoginActionState = {
  ok: false,
  redirectTo: null,
  errorCode: null,
};

type LoginFormProps = {
  isTranslationKeyPreviewMode: boolean;
};

function SubmitButton() {
  const { pending } = useFormStatus();
  const { messages } = useLocale();

  return (
    <button
      type="submit"
      className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-base font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
      disabled={pending}
    >
      {pending ? messages.login.signingIn : messages.login.signIn}
    </button>
  );
}

export function LoginForm({ isTranslationKeyPreviewMode }: LoginFormProps) {
  const [state, formAction] = useActionState(loginAction, INITIAL_STATE);
  const router = useRouter();
  const { messages } = useLocale();

  useEffect(() => {
    if (state.ok && state.redirectTo) {
      router.replace(state.redirectTo);
      router.refresh();
    }
  }, [router, state.ok, state.redirectTo]);

  const errorMessage =
    state.errorCode === "missingCredentials"
      ? messages.login.errorMissingCredentials
      : state.errorCode === "invalidCredentials"
        ? messages.login.errorInvalidCredentials
        : null;

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <h1 className="text-2xl font-semibold text-card-foreground">{messages.pages.loginTitle}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{messages.pages.loginDescription}</p>

      <form action={formAction} className="mt-4 space-y-4">
        {isTranslationKeyPreviewMode ? (
          <input
            type="hidden"
            name={TRANSLATION_KEYS_QUERY_PARAM}
            value={TRANSLATION_KEYS_ENABLED_VALUE}
          />
        ) : null}
        <div>
          <label htmlFor="login" className="mb-1 block text-sm font-medium">
            {messages.login.loginLabel}
          </label>
          <input
            id="login"
            name="login"
            type="text"
            placeholder={messages.login.loginPlaceholder}
            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
            autoComplete="username"
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            {messages.login.passwordLabel}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder={messages.login.passwordPlaceholder}
            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
            autoComplete="current-password"
            required
          />
        </div>

        {errorMessage ? (
          <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <SubmitButton />
      </form>
    </section>
  );
}
