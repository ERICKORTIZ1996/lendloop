import type { AuthConfig } from "convex/server";

const clerkIssuer =
  process.env.CLERK_JWT_ISSUER_DOMAIN ?? process.env.CLERK_FRONTEND_API_URL;

export default {
  providers: clerkIssuer
    ? [
        {
          domain: clerkIssuer,
          applicationID: "convex",
        },
      ]
    : [],
} satisfies AuthConfig;
