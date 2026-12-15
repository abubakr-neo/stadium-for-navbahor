/** Validation helpers shared by the sign-in / sign-up forms and the API routes. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "Email is required.";
  if (v.length > 120 || !EMAIL_RE.test(v)) return "Enter a valid email address.";
  return null;
}

export function validateName(value: string): string | null {
  const v = value.trim();
  if (v.length < 2) return "Please enter your full name.";
  if (v.length > 80) return "Name is too long.";
  return null;
}

/** Keeps digits and a leading +. Accepts Uzbek (+998 XX XXX XX XX) and other international numbers. */
export function normalizePhone(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/\D/g, "");
}

export function validatePhone(value: string): string | null {
  const v = normalizePhone(value);
  if (!v) return null; // optional
  const digits = v.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return "Enter a valid phone number.";
  return null;
}

export function validatePassword(value: string, strict = true): string | null {
  if (!value) return "Password is required.";
  if (!strict) return null;
  if (value.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return "Include at least one letter and one number.";
  }
  if (value.length > 128) return "Password is too long.";
  return null;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

export function passwordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: "" };
  let points = 0;
  if (value.length >= 8) points++;
  if (value.length >= 12) points++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points++;
  if (/\d/.test(value)) points++;
  if (/[^A-Za-z0-9]/.test(value)) points++;
  const score = Math.min(4, Math.max(1, points - (value.length < 8 ? 1 : 0))) as 1 | 2 | 3 | 4;
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  return { score, label: labels[score] };
}

/** Only allow same-site relative redirects (prevents open-redirect abuse of ?next=). */
export function safeNextPath(next: string | null | undefined, fallback = "/my-tickets"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
