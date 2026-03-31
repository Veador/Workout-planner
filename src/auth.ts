import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { verifyPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/prisma";
import { runtimeDebugLog, serializeRuntimeDebugError } from "@/server/diagnostics/runtime-debug";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        login: { label: "Login", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const login = (credentials?.login as string | undefined)?.trim();
        const password = credentials?.password as string | undefined;
        const hasPassword = Boolean(password);

        runtimeDebugLog("auth.credentials.authorize.start", {
          login: login || null,
          hasLogin: Boolean(login),
          hasPassword,
        });

        if (!login || !password) {
          runtimeDebugLog("auth.credentials.authorize.missing_credentials", {
            hasLogin: Boolean(login),
            hasPassword,
          });
          return null;
        }

        try {
          runtimeDebugLog("auth.credentials.prisma_lookup.start", { login });

          const trainer = await prisma.trainer.findUnique({
            where: { login },
            select: {
              id: true,
              login: true,
              passwordHash: true,
            },
          });

          runtimeDebugLog("auth.credentials.prisma_lookup.result", {
            login,
            trainerFound: Boolean(trainer),
          });

          if (!trainer) {
            return null;
          }

          runtimeDebugLog("auth.credentials.password_check.start", { login });
          const isValidPassword = await verifyPassword(password, trainer.passwordHash);
          runtimeDebugLog("auth.credentials.password_check.result", {
            login,
            isValidPassword,
          });

          if (!isValidPassword) {
            return null;
          }

          runtimeDebugLog("auth.credentials.authorize.success", {
            login,
            trainerId: trainer.id,
          });

          return {
            id: trainer.id,
            name: trainer.login,
          };
        } catch (error) {
          runtimeDebugLog("auth.credentials.authorize.error", {
            login,
            error: serializeRuntimeDebugError(error),
          });
          throw error;
        }
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      const userId = typeof user?.id === "string" ? user.id.trim() : "";
      if (userId) {
        token.trainerId = userId;
      } else if (!token.trainerId && typeof token.sub === "string" && token.sub.trim()) {
        token.trainerId = token.sub;
      }

      return token;
    },
    async session({ session, token }) {
      const trainerId =
        typeof token.trainerId === "string" && token.trainerId.trim()
          ? token.trainerId
          : typeof token.sub === "string" && token.sub.trim()
            ? token.sub
            : null;

      if (session.user && trainerId) {
        session.user.id = trainerId;
      }

      return session;
    },
  },
});
