"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Ticket,
  User,
  Zap,
} from "lucide-react";
import {
  passwordStrength,
  safeNextPath,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from "@/lib/validation";

type Mode = "login" | "register";
type Fields = "name" | "phone" | "email" | "password";
type FieldErrors = Partial<Record<Fields, string>>;

const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;

/* ------------------------------------------------------------------ */
/* Animated brand panel                                                */
/* ------------------------------------------------------------------ */
function BrandPanel({ mode }: { mode: Mode }) {
  const perks = [
    { icon: Eye, text: "See the pitch from your exact seat before you pay" },
    { icon: Ticket, text: "QR e-tickets saved to your account" },
    { icon: ShieldCheck, text: "Click & Payme ready, reservations held 15 min" },
  ];
  return (
    <div className="relative hidden overflow-hidden lg:block">
      <div className="absolute inset-0 bg-gradient-to-br from-[#06231b] via-[#071a33] to-[#050b18]" />
      <motion.div
        aria-hidden
        className="absolute -top-24 -left-20 h-96 w-96 rounded-full bg-emerald-500/25 blur-[110px]"
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="absolute right-0 bottom-0 h-96 w-96 rounded-full bg-yellow-400/15 blur-[120px]"
        animate={{ x: [0, -30, 0], y: [0, -40, 0] }}
        transition={{ duration: 17, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* drawn pitch lines */}
      <svg
        aria-hidden
        viewBox="0 0 400 260"
        className="absolute inset-x-10 top-1/2 w-[calc(100%-5rem)] -translate-y-[62%] opacity-[0.12]"
      >
        {[
          "M10 10 H390 V250 H10 Z",
          "M200 10 V250",
          "M10 80 H70 V180 H10",
          "M390 80 H330 V180 H390",
        ].map((d, i) => (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke="#fff"
            strokeWidth="2"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 2.2, delay: 0.2 + i * 0.25, ease: "easeInOut" }}
          />
        ))}
        <motion.circle
          cx="200"
          cy="130"
          r="36"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.8, delay: 0.9, ease: "easeInOut" }}
        />
      </svg>

      <div className="relative flex h-full flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-yellow-400 via-amber-400 to-emerald-500 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/30">
            PN
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold tracking-wide text-white uppercase">
              Navbahor 3D
            </div>
            <div className="text-[10px] font-semibold tracking-widest text-emerald-400 uppercase">
              Markaziy Stadium
            </div>
          </div>
        </div>

        <div>
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
            >
              <h2 className="text-4xl leading-tight font-black text-white">
                {mode === "login" ? (
                  <>
                    Welcome back,
                    <br />
                    <span className="bg-gradient-to-r from-yellow-300 to-emerald-300 bg-clip-text text-transparent">
                      Lochinlar fan.
                    </span>
                  </>
                ) : (
                  <>
                    Your seat is
                    <br />
                    <span className="bg-gradient-to-r from-yellow-300 to-emerald-300 bg-clip-text text-transparent">
                      waiting for you.
                    </span>
                  </>
                )}
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-300">
                {mode === "login"
                  ? "Pick up where you left off — your tickets and reservations are one tap away."
                  : "Create a free account to reserve seats, pay with Click or Payme and keep every ticket in one place."}
              </p>
            </motion.div>
          </AnimatePresence>

          <ul className="mt-8 space-y-3">
            {perks.map((p, i) => (
              <motion.li
                key={p.text}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.12, ...SPRING }}
                className="flex items-center gap-3 text-sm text-slate-200"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                  <p.icon className="h-4 w-4 text-emerald-400" />
                </span>
                {p.text}
              </motion.li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-500">
          PFC Navbahor Namangan • Markaziy Stadium • Uzbekistan Super League
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form field                                                          */
/* ------------------------------------------------------------------ */
interface FieldProps {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string;
  placeholder?: string;
  autoComplete?: string;
  optional?: boolean;
  right?: React.ReactNode;
  onKeyUp?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoFocus?: boolean;
}

function Field({
  id,
  label,
  icon: Icon,
  type = "text",
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  autoComplete,
  optional,
  right,
  onKeyUp,
  inputMode,
  autoFocus,
}: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
        <span>{label}</span>
        {optional && <span className="font-normal text-slate-500">Optional</span>}
      </label>
      <div className="group relative">
        <Icon
          className={`pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 transition-colors duration-200 ${
            error ? "text-red-400" : "text-slate-500 group-focus-within:text-emerald-400"
          }`}
        />
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          autoFocus={autoFocus}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          onKeyUp={onKeyUp}
          className={`w-full rounded-xl border bg-slate-950/60 py-3 pl-10 text-sm text-white placeholder:text-slate-600 outline-none transition-all duration-200 ${
            right ? "pr-11" : "pr-3.5"
          } ${
            error
              ? "border-red-500/60 focus:border-red-400 focus:ring-4 focus:ring-red-500/10"
              : "border-white/12 hover:border-white/25 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/10"
          }`}
        />
        {right && <div className="absolute top-1/2 right-2 -translate-y-1/2">{right}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-1.5 flex items-center gap-1.5 overflow-hidden text-xs text-red-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function StrengthMeter({ password }: { password: string }) {
  const { score, label } = passwordStrength(password);
  const colors = ["bg-white/10", "bg-red-500", "bg-orange-400", "bg-yellow-400", "bg-emerald-400"];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((i) => (
          <motion.div
            key={i}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
          >
            <motion.div
              className={`h-full rounded-full ${colors[score]}`}
              initial={false}
              animate={{ width: score >= i ? "100%" : "0%" }}
              transition={{ duration: 0.3 }}
            />
          </motion.div>
        ))}
      </div>
      <div className="mt-1 h-4 text-[11px] text-slate-400">
        {label && (
          <>
            Password strength: <span className="font-semibold text-slate-200">{label}</span>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
function LoginFormInner() {
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next");
  const nextUrl = safeNextPath(requestedNext);

  const [mode, setMode] = useState<Mode>(
    searchParams.get("mode") === "register" ? "register" : "login"
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<Fields, boolean>>>({});
  const shakeControls = useAnimationControls();
  const setShake = useCallback(
    (_: unknown) => {
      shakeControls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.45 } });
    },
    [shakeControls]
  );
  const [welcome, setWelcome] = useState<string | null>(null);
  const redirecting = useRef(false);

  const validateField = useCallback(
    (field: Fields, value: string): string | undefined => {
      switch (field) {
        case "name":
          return validateName(value) ?? undefined;
        case "phone":
          return validatePhone(value) ?? undefined;
        case "email":
          return validateEmail(value) ?? undefined;
        case "password":
          return validatePassword(value, mode === "register") ?? undefined;
      }
    },
    [mode]
  );

  const touch = (field: Fields, value: string) => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors((e) => ({ ...e, [field]: validateField(field, value) }));
  };

  // re-validate touched fields live so errors vanish the moment they're fixed
  const update = (field: Fields, value: string, setter: (v: string) => void) => {
    setter(value);
    setFormError(null);
    if (touched[field]) {
      setErrors((e) => ({ ...e, [field]: validateField(field, value) }));
    }
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setErrors({});
    setTouched({});
    setFormError(null);
    setShowPassword(false);
  };

  const submit = async (override?: { email: string; password: string }) => {
    if (busy || redirecting.current) return;
    const em = override?.email ?? email;
    const pw = override?.password ?? password;

    const nextErrors: FieldErrors = {
      email: validateEmail(em) ?? undefined,
      password: validatePassword(pw, mode === "register" && !override) ?? undefined,
    };
    if (mode === "register" && !override) {
      nextErrors.name = validateName(name) ?? undefined;
      nextErrors.phone = validatePhone(phone) ?? undefined;
    }
    const hasError = Object.values(nextErrors).some(Boolean);
    if (hasError) {
      setErrors(nextErrors);
      setTouched({ name: true, phone: true, email: true, password: true });
      setShake(0);
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const endpoint = mode === "login" || override ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" || override
          ? { email: em, password: pw }
          : { name, phone, email: em, password: pw };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Something went wrong. Please try again.");
        if (data.fieldErrors) {
          setErrors((e) => ({ ...e, ...data.fieldErrors }));
          setTouched({ name: true, phone: true, email: true, password: true });
        }
        setShake(0);
        return;
      }

      redirecting.current = true;
      setWelcome(data.user?.name?.split(" ")[0] || "fan");
      const target =
        data.user?.role === "ADMIN" && !requestedNext ? "/admin" : nextUrl;
      // Hard navigation: guarantees the fresh session cookie is used and drops any cached
      // "redirect to /login" prefetches that the router made while we were signed out.
      window.setTimeout(() => {
        window.location.assign(target);
      }, 1100);
    } catch {
      setFormError("Network error. Check your connection and try again.");
      setShake(0);
    } finally {
      setBusy(false);
    }
  };

  // submit on Enter is handled by the <form>; also clear caps-lock hint on blur
  useEffect(() => {
    setCapsLock(false);
  }, [mode]);

  const isRegister = mode === "register";

  return (
    <main className="grid min-h-[calc(100vh-4rem)] bg-[#050b18] lg:grid-cols-2">
      <BrandPanel mode={mode} />

      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="pointer-events-none absolute inset-0 lg:hidden">
          <div className="absolute -top-20 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-emerald-500/15 blur-[90px]" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-md"
        >
          <motion.div animate={shakeControls}>
          <div className="rounded-3xl border border-white/12 bg-[#09142b]/90 p-7 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
            <div className="lg:hidden">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-400 to-emerald-500 text-base font-black text-slate-950">
                PN
              </div>
            </div>

            <div className="mt-4 text-center lg:mt-0 lg:text-left">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <h1 className="text-2xl font-black text-white">
                    {isRegister ? "Create your account" : "Sign in to your account"}
                  </h1>
                  <p className="mt-1 text-sm text-slate-400">
                    {isRegister
                      ? "It takes less than a minute."
                      : "Access your tickets and reservations."}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Tabs */}
            <div
              role="tablist"
              className="relative mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-slate-950/60 p-1"
            >
              {(["login", "register"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => switchMode(m)}
                  className="relative z-10 rounded-lg py-2 text-xs font-bold transition-colors"
                >
                  {mode === m && (
                    <motion.span
                      layoutId="auth-tab"
                      transition={SPRING}
                      className="absolute inset-0 -z-10 rounded-lg bg-emerald-500"
                    />
                  )}
                  <span className={mode === m ? "text-slate-950" : "text-slate-300 hover:text-white"}>
                    {m === "login" ? "Sign In" : "Create Account"}
                  </span>
                </button>
              ))}
            </div>

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="mt-5"
            >
              <motion.div layout transition={SPRING} className="space-y-4">
                <AnimatePresence initial={false}>
                  {isRegister && (
                    <motion.div
                      key="register-fields"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="-mx-1 space-y-4 overflow-hidden px-1 pb-0.5"
                    >
                      <Field
                        id="name"
                        label="Full name"
                        icon={User}
                        value={name}
                        autoComplete="name"
                        placeholder="Azizbek Karimov"
                        onChange={(v) => update("name", v, setName)}
                        onBlur={() => touch("name", name)}
                        error={errors.name}
                      />
                      <Field
                        id="phone"
                        label="Phone number"
                        icon={Phone}
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        autoComplete="tel"
                        placeholder="+998 90 123 45 67"
                        optional
                        onChange={(v) => update("phone", v, setPhone)}
                        onBlur={() => touch("phone", phone)}
                        error={errors.phone}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <Field
                  id="email"
                  label="Email address"
                  icon={Mail}
                  type="email"
                  inputMode="email"
                  value={email}
                  autoComplete="email"
                  placeholder="you@example.com"
                  autoFocus
                  onChange={(v) => update("email", v, setEmail)}
                  onBlur={() => touch("email", email)}
                  error={errors.email}
                />

                <div>
                  <Field
                    id="password"
                    label="Password"
                    icon={Lock}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    placeholder={isRegister ? "At least 8 characters" : "Your password"}
                    onChange={(v) => update("password", v, setPassword)}
                    onBlur={() => {
                      touch("password", password);
                      setCapsLock(false);
                    }}
                    onKeyUp={(e) => setCapsLock(e.getModifierState("CapsLock"))}
                    error={errors.password}
                    right={
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                  />
                  <AnimatePresence initial={false}>
                    {capsLock && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-1.5 overflow-hidden text-xs text-amber-300"
                      >
                        Caps Lock is on.
                      </motion.p>
                    )}
                  </AnimatePresence>
                  {isRegister && <StrengthMeter password={password} />}
                </div>
              </motion.div>

              <AnimatePresence initial={false}>
                {formError && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: "auto", marginTop: 16 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {formError}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={busy || Boolean(welcome)}
                whileHover={{ scale: busy ? 1 : 1.015 }}
                whileTap={{ scale: 0.97 }}
                className="group mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-400 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isRegister ? "Creating account…" : "Signing in…"}
                  </>
                ) : (
                  <>
                    {isRegister ? "Create account" : "Sign in"}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </motion.button>
            </form>

            <p className="mt-4 text-center text-xs text-slate-400">
              {isRegister ? "Already have an account?" : "New to Navbahor Tickets?"}{" "}
              <button
                type="button"
                onClick={() => switchMode(isRegister ? "login" : "register")}
                className="font-bold text-emerald-400 transition hover:text-emerald-300"
              >
                {isRegister ? "Sign in" : "Create one"}
              </button>
            </p>

            {/* Demo accounts */}
            <AnimatePresence initial={false}>
              {!isRegister && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                      <Zap className="h-3.5 w-3.5 text-yellow-300" />
                      Quick demo sign-in
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      {[
                        {
                          label: "Supporter",
                          sub: "fan@navbahor.uz",
                          email: "fan@navbahor.uz",
                          password: "NavbahorFan2026!",
                          tone: "hover:border-emerald-400/70 text-emerald-300",
                        },
                        {
                          label: "Stadium Admin",
                          sub: "admin@navbahor.uz",
                          email: "admin@navbahor.uz",
                          password: "NavbahorAdmin2026!",
                          tone: "hover:border-yellow-400/70 text-yellow-300",
                        },
                      ].map((acc) => (
                        <motion.button
                          key={acc.email}
                          type="button"
                          disabled={busy || Boolean(welcome)}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            setEmail(acc.email);
                            setPassword(acc.password);
                            setErrors({});
                            submit({ email: acc.email, password: acc.password });
                          }}
                          className={`rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-left text-xs transition disabled:opacity-60 ${acc.tone.split(" ")[0]}`}
                        >
                          <div className={`font-bold ${acc.tone.split(" ")[1]}`}>{acc.label}</div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-400">{acc.sub}</div>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          </motion.div>
        </motion.div>

        {/* Success overlay */}
        <AnimatePresence>
          {welcome && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#050b18]/92 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 18 }}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 ring-8 ring-emerald-500/10"
              >
                <motion.div
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                >
                  <CheckCircle2 className="h-11 w-11 text-emerald-400" />
                </motion.div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-center"
              >
                <p className="text-xl font-black text-white">
                  {isRegister ? `Welcome, ${welcome}!` : `Welcome back, ${welcome}!`}
                </p>
                <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-slate-400">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Taking you to the stadium…
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#050b18]">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
