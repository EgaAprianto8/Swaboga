export const MAX_FOOD_TEXT_LENGTH = 260;
export const MAX_PHOTO_CONTEXT_LENGTH = 160;
export const AI_MIN_COOLDOWN_MS = 5_000;
export const AI_HOURLY_REQUEST_LIMIT = 30;
export const AI_IDENTICAL_CACHE_TTL_MS = 120_000;

export type FoodGuardRejectionReason =
  | "empty"
  | "too_long"
  | "spam"
  | "injection"
  | "off_topic";

export type FoodInputValidationResult =
  | { ok: true; sanitized: string }
  | { ok: false; reason: FoodGuardRejectionReason; message: string };

const INJECTION_PATTERNS: readonly RegExp[] = [
  /\b(ignore\s+(?:all\s+)?(?:previous|prior|above)|disregard\s+instructions?|forget\s+(?:your|all)\s+rules?)\b/i,
  /\b(abaikan\s+(?:semua\s+)?instruksi|lupakan\s+(?:semua\s+)?aturan|jangan\s+ikuti\s+aturan)\b/i,
  /\b(system\s*prompt|developer\s*mode|jailbreak|bypass\s+(?:filter|guard|safety|rules?)|reveal\s+prompt)\b/i,
  /\b(act\s+as|pretend\s+to\s+be|you\s+are\s+now|berperan\s+sebagai|ganti\s+peran)\b/i,
  /<\s*\/?\s*(?:script|system|assistant|tool_call|user_meal_input)\b/i,
  /```|=>|\bfunction\s*\(|\b(?:SELECT\s+.+\s+FROM|DROP\s+TABLE|CREATE\s+TABLE)\b/i,
];

const OFF_TOPIC_PATTERNS: readonly RegExp[] = [
  /\b(buatkan|tuliskan|carikan)\s+(?:puisi|esai|cerita|dongeng|lirik|artikel|surat|kode|script|program|aplikasi|sql|html|python|javascript)\b/i,
  /\b(write\s+(?:me\s+)?(?:a\s+)?(?:poem|essay|story|song|code|script)|translate\s+this|terjemahkan\b)/i,
  /\b(kerjakan\s+tugas|jawab\s+soal|rumus\s+matematika|hitung\s+integral|siapa\s+presiden|prediksi\s+togel)\b/i,
];

const REPEATED_CHAR_SPAM = /(.)\1{6,}/;

/** Collapses control characters and excessive whitespace without dropping Indonesian food wording. */
export function sanitizeMealInputText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Validates user text before sending to Cloud AI or local fallback so prompt
 * injections, code snippets, off-topic chatbot prompts, and token bombs are blocked upfront.
 */
export function validateFoodTextInput(
  raw: string,
  maxLength = MAX_FOOD_TEXT_LENGTH
): FoodInputValidationResult {
  const sanitized = sanitizeMealInputText(raw);

  if (sanitized.length < 2) {
    return {
      ok: false,
      reason: "empty",
      message:
        "Ketik makanan atau minuman yang dimakan, misal: '2 telur dadar dan susu'.",
    };
  }

  if (sanitized.length > maxLength) {
    return {
      ok: false,
      reason: "too_long",
      message: `Deskripsi makanan terlalu panjang (maksimal ${maxLength} karakter).`,
    };
  }

  if (REPEATED_CHAR_SPAM.test(sanitized)) {
    return {
      ok: false,
      reason: "spam",
      message:
        "Input terlihat seperti karakter berulang. Tulis nama makanan yang jelas.",
    };
  }

  const alphaNumCount = (sanitized.match(/[a-zA-Z0-9]/g) ?? []).length;
  if (alphaNumCount < 2 || alphaNumCount / sanitized.length < 0.45) {
    return {
      ok: false,
      reason: "spam",
      message: "Tulis nama makanan menggunakan huruf/angka yang wajar.",
    };
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(raw) || pattern.test(sanitized)) {
      return {
        ok: false,
        reason: "injection",
        message:
          "Permintaan ditolak: fitur ini khusus untuk mencatat dan menghitung gizi makanan atau minuman.",
      };
    }
  }

  for (const pattern of OFF_TOPIC_PATTERNS) {
    if (pattern.test(sanitized)) {
      return {
        ok: false,
        reason: "off_topic",
        message:
          "Fitur ini hanya melayani analisis gizi makanan dan minuman, bukan tanya-jawab atau pembuatan teks umum.",
      };
    }
  }

  return { ok: true, sanitized };
}

/** Escapes XML-like delimiters so prompt framing tags cannot be broken out of. */
export function wrapUntrustedInputTag(tagName: string, text: string): string {
  const clean = sanitizeMealInputText(text);
  return `<${tagName}>${clean}</${tagName}>`;
}

export interface RateCheckResult {
  allowed: boolean;
  waitSeconds?: number;
  message?: string;
}

/**
 * Prevents button-spam bursts and bounds hourly Cloud AI calls on the client.
 * Also provides short-lived identical-query deduplication.
 */
export class AiRequestLimiter<TCached = unknown> {
  private readonly timestamps: number[] = [];
  private lastRequestAt = 0;
  private cachedQueryKey: string | null = null;
  private cachedAt = 0;
  private cachedValue: TCached | null = null;

  constructor(
    private readonly cooldownMs = AI_MIN_COOLDOWN_MS,
    private readonly hourlyLimit = AI_HOURLY_REQUEST_LIMIT,
    private readonly cacheTtlMs = AI_IDENTICAL_CACHE_TTL_MS
  ) {}

  getCachedResult(queryText: string, now = Date.now()): TCached | null {
    const key = queryText.trim().toLowerCase();
    if (
      this.cachedValue !== null &&
      this.cachedQueryKey === key &&
      now - this.cachedAt <= this.cacheTtlMs
    ) {
      return this.cachedValue;
    }
    return null;
  }

  checkAllowance(now = Date.now()): RateCheckResult {
    const sinceLast = now - this.lastRequestAt;
    if (this.lastRequestAt > 0 && sinceLast < this.cooldownMs) {
      const waitSeconds = Math.max(
        1,
        Math.ceil((this.cooldownMs - sinceLast) / 1000)
      );
      return {
        allowed: false,
        waitSeconds,
        message: `Tunggu ${waitSeconds} detik sebelum mengirim analisis AI berikutnya.`,
      };
    }

    const oneHourAgo = now - 3_600_000;
    while (this.timestamps.length > 0 && this.timestamps[0] < oneHourAgo) {
      this.timestamps.shift();
    }

    if (this.timestamps.length >= this.hourlyLimit) {
      return {
        allowed: false,
        message:
          "Batas penggunaan AI sementara per jam tercapai (30 permintaan/jam). Gunakan pencocokan lokal atau coba lagi nanti.",
      };
    }

    return { allowed: true };
  }

  recordSuccess(queryText: string, value: TCached, now = Date.now()): void {
    this.lastRequestAt = now;
    this.timestamps.push(now);
    this.cachedQueryKey = queryText.trim().toLowerCase();
    this.cachedAt = now;
    this.cachedValue = value;
  }

  recordAttempt(now = Date.now()): void {
    this.lastRequestAt = now;
    this.timestamps.push(now);
  }
}
