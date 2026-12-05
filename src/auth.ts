import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/db";
import { accounts, users } from "@/db/schema";
import { isAdminEmail } from "@/lib/auth-utils";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
  }),
  session: {
    strategy: "jwt",
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/auth/error",
  },
  callbacks: {
    signIn({ user, account, profile }) {
      const candidateEmail = (
        account?.provider === "google"
          ? profile?.email
          : user.email
      )?.trim();

      if (
        account?.provider === "google" &&
        profile?.email_verified !== true
      ) {
        const params = new URLSearchParams({
          error: "UnverifiedEmail",
        });

        if (candidateEmail) params.set("email", candidateEmail);

        return `/auth/error?${params.toString()}`;
      }

      if (!isAdminEmail(candidateEmail)) {
        const params = new URLSearchParams({
          error: "AccessDenied",
        });

        if (candidateEmail) params.set("email", candidateEmail);

        return `/auth/error?${params.toString()}`;
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
