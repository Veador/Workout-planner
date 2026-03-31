import { redirect } from "next/navigation";
import { isTranslationKeyPreviewMode, withTranslationKeyPreview } from "@/lib/locale";

type RootEntryRedirectPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RootEntryRedirectPage({ searchParams }: RootEntryRedirectPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const isKeyPreviewMode = isTranslationKeyPreviewMode(resolvedSearchParams);
  redirect(withTranslationKeyPreview("/editor", isKeyPreviewMode));
}
