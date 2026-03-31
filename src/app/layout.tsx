import type { Metadata } from "next";
import { cookies } from "next/headers";

import { LocaleProvider } from "@/components/providers/locale-provider";
import { getLocaleMessages, LOCALE_COOKIE_KEY, resolveAppLocale } from "@/lib/locale";

import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const locale = resolveAppLocale(cookieStore.get(LOCALE_COOKIE_KEY)?.value);
  const messages = getLocaleMessages(locale);

  return {
    title: messages.header.appTitle,
    description: messages.pages.editorDescription,
    manifest: "/site.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      ],
      shortcut: [{ url: "/favicon.ico" }],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialLocale = resolveAppLocale(cookieStore.get(LOCALE_COOKIE_KEY)?.value);

  return (
    <html lang={initialLocale}>
      <body>
        <LocaleProvider initialLocale={initialLocale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
