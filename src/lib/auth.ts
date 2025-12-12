import { createClient, Errors } from "@farcaster/quick-auth";

const client = createClient();

/**
 * Verify a Farcaster Quick Auth JWT token
 * @param token JWT token from Authorization header
 * @param domain The domain the token was issued for
 * @returns Payload with fid (sub) and other claims
 */
export async function verifyJwt(token: string, domain: string) {
  try {
    const payload = await client.verifyJwt({ token, domain });
    return payload;
  } catch (e) {
    if (e instanceof Errors.InvalidTokenError) {
      throw new Error("Invalid token");
    }
    throw e;
  }
}

/**
 * Extract domain from URL
 */
export function getDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname;
  } catch {
    return "localhost:3000";
  }
}
