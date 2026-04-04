import { md5 } from "js-md5";
import type { HashService } from "./interfaces";

/**
 * Builds a canonical string representation of record content for hashing.
 * Format: sender|content|timestamp
 */
export function buildCanonicalString(
  sender: string,
  content: string,
  timestamp: number
): string {
  return `${sender}|${content}|${timestamp}`;
}

class HashServiceImpl implements HashService {
  computeMD5(content: string): string {
    return md5(content);
  }

  async computeSHA256(content: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
}

export const hashService = new HashServiceImpl();
export { HashServiceImpl };
