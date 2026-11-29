import type { AuthOptions } from "next-auth";
import type { AdapterAccount } from "next-auth/adapters";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import AzureADProvider from "next-auth/providers/azure-ad";
import GitHubProvider from "next-auth/providers/github";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
// Side effect: defaults process.env.NEXTAUTH_URL from APP_URL if unset,
// before NextAuth's own lazy env read ever runs. Also validates env.
import { env } from "@/lib/env";
import { isIdentityProviderEnabled } from "@/config/identity-providers";
import { writeAuditLog } from "@/core/audit";
import { limitMagicLinkRequest, magicLinkProvider } from "@/modules/identity/magic-link";
import { currentStaffSession } from "@/modules/identity/recovery";

const providers: AuthOptions["providers"] = [
  CredentialsProvider({
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      if (typeof credentials?.email !== "string" || !credentials.email.length || credentials.email.length > 254 ||
        typeof credentials.password !== "string" || !credentials.password.length || credentials.password.length > 200) return null;

      const user = await prisma.user.findUnique({
        where: { email: credentials.email.trim().toLowerCase() },
      });
      const isValid = await bcrypt.compare(credentials.password, user?.passwordHash ?? "$2b$12$ZHF3GTUs2e/h7xtunIUlOuU/pMHxQUsQh/S.eBgQjUKQkrrk3HeUq");
      if (!user?.passwordHash || !isValid) {
        console.info("[security]", { event: "staff_credentials_denied" });
        return null;
      }

      return { id: user.id, email: user.email, name: user.name, image: user.image, sessionVersion: user.sessionVersion };
    },
  }),
];

// Google OAuth is optional in local/dev — only registered when credentials are configured.
if (isIdentityProviderEnabled("google")) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      checks: ["pkce", "state", "nonce"],
      profile(profile) {
        return { id: profile.sub, email: profile.email?.trim().toLowerCase(), name: profile.name, image: null };
      },
    })
  );
}

if (isIdentityProviderEnabled("azure-ad")) {
  providers.push(AzureADProvider({
    clientId: process.env.MICROSOFT_IDENTITY_CLIENT_ID!,
    clientSecret: process.env.MICROSOFT_IDENTITY_CLIENT_SECRET!,
    tenantId: process.env.MICROSOFT_IDENTITY_TENANT_ID!,
    name: "Microsoft",
    idToken: true,
    checks: ["pkce", "state", "nonce"],
    profile(profile) {
      return { id: profile.sub, email: profile.email?.trim().toLowerCase() ?? null, name: profile.name, image: null };
    },
  }));
}

if (isIdentityProviderEnabled("github")) {
  providers.push(GitHubProvider({
    clientId: process.env.GITHUB_IDENTITY_CLIENT_ID!,
    clientSecret: process.env.GITHUB_IDENTITY_CLIENT_SECRET!,
    checks: ["pkce", "state"],
    authorization: { params: { scope: "read:user" } },
    userinfo: {
      url: "https://api.github.com/user",
      async request({ client, tokens }) { return client.userinfo(tokens.access_token!); },
    },
    profile(profile) {
      return { id: String(profile.id), name: profile.name ?? profile.login, email: null, image: null };
    },
  }));
}

const prismaAdapter = PrismaAdapter(prisma);
const magicLink = magicLinkProvider();
if (magicLink) providers.push(magicLink);

export const authOptions: AuthOptions = {
  adapter: {
    ...prismaAdapter,
    linkAccount: ({ userId, type, provider, providerAccountId }: AdapterAccount) => prisma.$transaction(async (tx) => {
      const account = await tx.account.create({ data: { userId, type, provider, providerAccountId } });
      await writeAuditLog({ organisationId: null, actorUserId: userId, action: "identity.provider_linked",
        resourceType: "Account", resourceId: account.id, metadata: { provider } }, tx);
      return account;
    }),
  },
  // NextAuth v4 otherwise auto-detects `process.env.NEXTAUTH_SECRET`, which
  // this app never sets (our own var is AUTH_SECRET) — passing it
  // explicitly is required, not optional. See docs/DECISION_LOG.md.
  secret: env.AUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers,
  logger: {
    error(code) { console.error("[auth]", code); },
  },
  callbacks: {
    async signIn({ account, profile, user, email }) {
      if (account?.type === "email") {
        if (!user.email) return false;
        if (email?.verificationRequest) {
          try {
            await limitMagicLinkRequest(user.email);
            return true;
          } catch {
            return false;
          }
        }
        return Boolean((await prisma.user.findUnique({ where: { email: user.email }, select: { emailVerified: true } }))?.emailVerified);
      }
      if (account?.type !== "oauth") return true;
      if (!isIdentityProviderEnabled(account.provider)) return false;
      if (account.provider === "google") return (profile as { email_verified?: boolean } | undefined)?.email_verified === true;
      if (account.provider === "azure-ad" || account.provider === "github") {
        // Entra email is mutable and optional. An unlinked identity must use
        // the explicit password-confirmed flow instead of registering by email.
        if (account.provider === "azure-ad" && (profile as { tid?: string } | undefined)?.tid !== process.env.MICROSOFT_IDENTITY_TENANT_ID) return false;
        return Boolean(await prisma.account.findUnique({
          where: { provider_providerAccountId: { provider: account.provider, providerAccountId: account.providerAccountId } },
          select: { id: true },
        }));
      }
      return false;
    },
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        const version = (user as { sessionVersion?: number }).sessionVersion;
        token.authVersion = version ?? (await prisma.user.findUnique({
          where: { id: user.id }, select: { sessionVersion: true },
        }))?.sessionVersion;
      } else if (typeof token.userId === "string" && !await currentStaffSession(token.userId, token.authVersion)) {
        return {};
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId as string;
      } else {
        return { expires: session.expires };
      }
      return session;
    },
  },
};

export async function getServerAuthSession() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ? session : null;
}
