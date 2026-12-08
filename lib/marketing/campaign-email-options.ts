export const CAMPAIGN_SENDER_EMAILS = [
  { email: "connect@vouchins.com", label: "connect@vouchins.com (Default)" },
  { email: "taher@vouchins.com", label: "taher@vouchins.com" },
  { email: "ashwaq@vouchins.com", label: "ashwaq@vouchins.com" },
] as const;

export const DEFAULT_CAMPAIGN_SENDER_EMAIL = "connect@vouchins.com";

const ALLOWED_SENDER_SET = new Set<string>(
  CAMPAIGN_SENDER_EMAILS.map((entry) => entry.email)
);

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isAllowedCampaignSender(email?: string | null): boolean {
  if (!email) return false;
  return ALLOWED_SENDER_SET.has(email.trim().toLowerCase());
}

export function resolveCampaignSenderEmail(
  requested?: string | null,
  fallback: string = DEFAULT_CAMPAIGN_SENDER_EMAIL
): string {
  const normalized = requested?.trim().toLowerCase();
  if (normalized && ALLOWED_SENDER_SET.has(normalized)) {
    return normalized;
  }
  const normalizedFallback = fallback?.trim().toLowerCase();
  if (normalizedFallback && ALLOWED_SENDER_SET.has(normalizedFallback)) {
    return normalizedFallback;
  }
  return DEFAULT_CAMPAIGN_SENDER_EMAIL;
}

export function parseCampaignEmailList(input?: string | string[] | null): {
  emails: string[];
  invalid: string[];
} {
  if (!input) return { emails: [], invalid: [] };
  const rawItems = Array.isArray(input)
    ? input
    : input.split(/[,;\n]+/);

  const validSet = new Set<string>();
  const invalid: string[] = [];

  for (const raw of rawItems) {
    const trimmed = String(raw || "").trim().toLowerCase();
    if (!trimmed) continue;
    if (SIMPLE_EMAIL_REGEX.test(trimmed)) {
      validSet.add(trimmed);
    } else {
      invalid.push(trimmed);
    }
  }

  return {
    emails: Array.from(validSet),
    invalid,
  };
}
