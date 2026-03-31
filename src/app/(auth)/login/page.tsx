import { redirect } from "next/navigation";

import { auth } from "@/auth";
import {
  isTranslationKeyPreviewMode,
  withTranslationKeyPreview,
} from "@/lib/locale";

import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { LoginForm } from "./login-form";

type LoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const isKeyPreviewMode = isTranslationKeyPreviewMode(resolvedSearchParams);

  if (session?.user) {
    redirect(withTranslationKeyPreview("/editor", isKeyPreviewMode));
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-3 flex justify-end">
          <LanguageSwitcher />
        </div>
        <LoginForm isTranslationKeyPreviewMode={isKeyPreviewMode} />
      </div>
    </div>
  );
}
