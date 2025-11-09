// app/register/page.tsx
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  MailCheck,
  Send,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { setRouteToast } from "@/components/RouteToastBridge";
import { COUNTRIES } from "@/lib/countries";

/* -------------------------- reCAPTCHA v2 hook -------------------------- */
declare global {
  interface Window {
    grecaptcha?: any;
    __recaptchaOnload__?: () => void;
  }
}

function useRecaptchaV2() {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<number | null>(null);
  const [token, setToken] = useState<string>("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>("");

  const reset = () => {
    setError("");
    setToken("");
    if (window.grecaptcha && widgetIdRef.current !== null) {
      window.grecaptcha.reset(widgetIdRef.current);
    }
  };

  useEffect(() => {
    if (!siteKey) {
      setError("Missing reCAPTCHA site key");
      return;
    }

    const ensureScript = () =>
      new Promise<void>((resolve) => {
        if (window.grecaptcha?.render) return resolve();

        window.__recaptchaOnload__ = () => resolve();

        const s = document.createElement("script");
        s.src =
          "https://www.google.com/recaptcha/api.js?onload=__recaptchaOnload__&render=explicit";
        s.async = true;
        s.defer = true;
        document.body.appendChild(s);
      });

    (async () => {
      await ensureScript();

      if (!containerRef.current) return;
      if (widgetIdRef.current !== null) return; // already rendered

      const id = window.grecaptcha.render(containerRef.current, {
        sitekey: siteKey,
        callback: (tok: string) => {
          setToken(tok);
          setError("");
        },
        "expired-callback": () => {
          setToken("");
          setError("Captcha expired. Please verify again.");
        },
        "error-callback": () => {
          setToken("");
          setError("Captcha error. Please refresh and try again.");
        },
        theme: "light",
        size: "normal",
      });
      widgetIdRef.current = id;
      setReady(true);
    })();
  }, [siteKey]);

  return {
    token,
    ready,
    error,
    reset,
    containerRef,
    isSolved: !!token,
  };
}

/* ------------------------------- Constants ------------------------------ */
const salutationOptions = ["Mr.", "Ms.", "Mrs.", "Dr.", "Prof."] as const;
const ipv6Experience = [
  "1 year",
  "2-3 years",
  "4-6 years",
  "7-10 years",
  "10+ years",
] as const;

const ENGINEER_TYPE = 3;
const ATP_TYPE = 2; // user_type for ATP/ATeP

type AccountType = "ATP" | "ATeP";

/* ------------------------------ Validation ----------------------------- */
const noAngleBrackets = (s: string) => !/[<>]/.test(s);
const USERNAME_RE = /^[a-z0-9._-]+$/i;

const baseSchema = z.object({
  salutation: z.string().trim().optional(),
  full_name: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(250)
    .refine(noAngleBrackets, "Invalid characters"),
  mobile: z.string().trim().min(5, "Enter a valid mobile").max(32),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  company: z
    .string()
    .trim()
    .min(2, "Enter your organization")
    .max(250)
    .refine(noAngleBrackets, "Invalid characters"),
  role: z.string().trim().max(15).optional(),
  country: z
    .string()
    .trim()
    .refine((v) => COUNTRIES.includes(v), "Select a valid country"),
  zip: z.string().trim().optional(),
  address: z.string().trim().max(2000).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 chars")
    .max(50)
    .regex(USERNAME_RE, "Only letters, numbers, dot, underscore, hyphen"),
  password: z
    .string()
    .min(8, "Min 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Need at least one uppercase letter")
    .regex(/[a-z]/, "Need at least one lowercase letter")
    .regex(/[0-9]/, "Need at least one number")
    .regex(/[^A-Za-z0-9]/, "Need at least one special character"),
  confirmPassword: z.string(),
  prodexp: z.string().trim().max(32).optional(),
});

const userSchema = baseSchema
  .extend({ user_type: z.literal(ENGINEER_TYPE) })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const atpSchema = baseSchema
  .extend({
    user_type: z.literal(ATP_TYPE),
    accountType: z.union([z.literal("ATP"), z.literal("ATeP")], {
      message: "Select account type",
    }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type UserForm = z.infer<typeof userSchema>;
type AtpForm = z.infer<typeof atpSchema>;
type RegisterForm = UserForm | AtpForm;

/* ------------------------------- UI bits -------------------------------- */
function RequiredLabel({ children }: { children: React.ReactNode }) {
  return (
    <Label className="inline-flex items-baseline gap-1">
      <span>{children}</span>
      <span className="text-red-600" aria-hidden="true">
        *
      </span>
    </Label>
  );
}
function OptionalHint({ children = "Optional" }: { children?: string }) {
  return <span className="text-xs text-slate-500 ml-1">({children})</span>;
}

/* -------------------------------- Page --------------------------------- */
export default function RegisterPage() {
  const router = useRouter();
  const params = useSearchParams();
  const typeParam = params.get("type");
  const isATP = typeParam === "atp";

  // reCAPTCHA
  const recaptcha = useRecaptchaV2();

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Post-submit email verification flow state
  const [postSubmitDialog, setPostSubmitDialog] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState<number>(0);
  const [emailVal, setEmailVal] = useState("");
  const [emailCode, setEmailCode] = useState("");

  // Generic dialog for notices
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTitle, setDialogTitle] = useState<string>("");
  const [dialogDesc, setDialogDesc] = useState<string>("");
  const showDialog = (title: string, description: string) => {
    setDialogTitle(title);
    setDialogDesc(description);
    setDialogOpen(true);
  };

  const resolver = zodResolver(isATP ? atpSchema : userSchema);

  const form = useForm<RegisterForm>({
    resolver,
    defaultValues: {
      user_type: isATP ? ATP_TYPE : ENGINEER_TYPE,
      salutation: "Mr.",
      full_name: "",
      mobile: "",
      email: "",
      company: "",
      role: "",
      country: "Malaysia",
      zip: "",
      address: "",
      username: "",
      password: "",
      confirmPassword: "",
      prodexp: "",
      ...(isATP ? { accountType: undefined } : {}),
    } as any,
    mode: "onTouched",
  });

  const { register, handleSubmit, setValue, getValues, watch, formState } =
    form;
  const { errors, isSubmitting } = formState;

  // cooldown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const openPostSubmitDialog = () => setPostSubmitDialog(true);
  const closePostSubmitDialog = () => setPostSubmitDialog(false);

  const sendVerification = async (email: string) => {
    try {
      setSendingCode(true);
      const res = await fetch("/api/register/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // IMPORTANT: include captchaToken
        body: JSON.stringify({ email, captchaToken: recaptcha.token }),
      });
      const j = await res.json();
      if (!res.ok) {
        if (res.status === 429 && j?.retryAfterSec) {
          setCooldown(j.retryAfterSec);
          showDialog(
            "Please wait",
            `You can resend a code in ${j.retryAfterSec} seconds.`
          );
        } else {
          showDialog(
            "Failed to send code",
            j?.error || "Could not send the code."
          );
        }
        return false;
      }
      setCooldown(j?.cooldownSec ?? 300);
      return true;
    } catch (e: any) {
      showDialog(
        "Failed to send code",
        e?.message || "Could not send the code."
      );
      return false;
    } finally {
      setSendingCode(false);
    }
  };

  const handleRegisterClick = async (data: RegisterForm) => {
    // Require captcha before hitting the API
    if (!recaptcha.isSolved) {
      showDialog("Verify you’re human", "Please complete the reCAPTCHA first.");
      return;
    }

    const email = data.email;
    setEmailVal(email);

    const ok = await sendVerification(email);
    if (!ok) return;

    setEmailCode("");
    openPostSubmitDialog();
  };

  const verifyAndCreate = async () => {
    const code = emailCode.trim();
    const email = emailVal || getValues("email");
    if (!email || !code) {
      showDialog("Missing details", "Please enter your email code.");
      return;
    }

    // Verify code
    try {
      setVerifying(true);
      const res = await fetch("/api/register/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        showDialog(
          "Verification failed",
          j?.error || "Invalid or expired code."
        );
        return;
      }
    } catch (e: any) {
      showDialog(
        "Verification failed",
        e?.message || "Invalid or expired code."
      );
      return;
    } finally {
      setVerifying(false);
    }

    // Create user
    try {
      const payload = getValues();
      const { confirmPassword, ...toSend } = payload as any;

      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toSend),
      });
      const j = await res.json();

      if (!res.ok) {
        setRouteToast({
          title: "Registration failed",
          description: j?.error || "Please try again.",
          variant: "destructive",
        });
        showDialog("Registration failed", j?.error || "Please try again.");
        return;
      }

      closePostSubmitDialog();
      setRouteToast({
        title: "Registration successful",
        description: "You can now sign in.",
        variant: "success",
      });
      router.push("/login?registered=1");
    } catch (e: any) {
      setRouteToast({
        title: "Registration failed",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
      showDialog("Registration failed", e?.message || "Please try again.");
    }
  };

  // Helpers for labels per mode
  const orgLabel = isATP ? "ATP/ATeP Organization Name" : "Organization Name";
  const pageSubtitle = isATP
    ? "ATP/ATeP Registration"
    : "Engineer/General User";
  const fullNameLabel = isATP
    ? "Full Name"
    : "Full Name (As Will Be Displayed In Certificates)";

  const wEmail = watch("email");

  return (
    <>
      {/* Generic Alert Dialog */}
      <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>{dialogDesc}</AlertDialogDescription>
          </AlertDialogHeader>
        </AlertDialogContent>
      </AlertDialog>

      {/* Post-submit Verify Dialog */}
      <AlertDialog open={postSubmitDialog} onOpenChange={setPostSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <MailCheck className="h-5 w-5 text-primary" />
              Verify your email
            </AlertDialogTitle>
            <AlertDialogDescription>
              We sent a 6-digit code to <b>{emailVal || wEmail}</b>. Enter it
              below to create your account.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-2">
            <Label htmlFor="code">Verification Code</Label>
            <Input
              id="code"
              value={emailCode}
              onChange={(e) => setEmailCode(e.target.value)}
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={sendingCode || cooldown > 0}
                onClick={async () => {
                  const email = emailVal || wEmail;
                  if (!email) {
                    showDialog(
                      "Missing email",
                      "Please provide your email in the form."
                    );
                    return;
                  }
                  await sendVerification(email);
                }}
              >
                {sendingCode ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="ml-2">
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                </span>
              </Button>

              <Button onClick={verifyAndCreate} disabled={verifying}>
                {verifying ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {verifying ? "Verifying…" : "Verify & Create Account"}
              </Button>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Page */}
      <div className="min-h-screen pt-16 bg-gradient-to-b from-slate-50 to-slate-100">
        <section className="py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
            <Card className="shadow-sm border border-slate-200/70 bg-white/90 backdrop-blur">
              <CardHeader className="border-b bg-gradient-to-r from-white to-slate-50">
                <div className="flex flex-col items-center">
                  <span className="font-bold text-xl text-primary">
                    IPv6Forum Education
                  </span>
                  <span className="font-bold text-md text-primary">
                    Register Account
                  </span>
                </div>

                <CardTitle className="text-2xl flex items-center gap-2">
                  <ShieldCheck className="h-6 w-6 text-primary" />
                  Create your account
                </CardTitle>
                <CardDescription>{pageSubtitle}</CardDescription>
              </CardHeader>

              <CardContent className="pt-6">
                <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                  <input
                    type="hidden"
                    {...register("user_type")}
                    value={isATP ? ATP_TYPE : ENGINEER_TYPE}
                  />

                  {isATP ? (
                    <div className="space-y-1 md:col-span-1">
                      <RequiredLabel>User Account</RequiredLabel>
                      <Select
                        onValueChange={(v) =>
                          setValue("accountType" as any, v as AccountType, {
                            shouldValidate: true,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ATeP">
                            Authorized Test/Exam Provider (ATeP)
                          </SelectItem>
                          <SelectItem value="ATP">
                            Authorized Training Provider (ATP)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      {"accountType" in errors && (
                        <p className="text-xs text-red-600">
                          {(errors as any).accountType?.message ||
                            "Select account type"}
                        </p>
                      )}
                    </div>
                  ) : null}

                  <div className="flex items-center gap-2">
                    <MailCheck className="h-4 w-4" />
                    <span className="font-medium">
                      Email verification required
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Globe2 className="h-4 w-4" />
                    <span className="text-slate-600">Global access</span>
                  </div>
                </div>

                <form
                  onSubmit={handleSubmit(handleRegisterClick)}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6"
                >
                  {/* Salutation (optional) */}
                  <div className="space-y-1">
                    <Label>Salutation</Label>
                    <Select
                      defaultValue={salutationOptions[0]}
                      onValueChange={(v) => setValue("salutation", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {salutationOptions.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Full name (dynamic label) */}
                  <div className="space-y-1">
                    <RequiredLabel>{fullNameLabel}</RequiredLabel>
                    <Input {...register("full_name")} />
                    {errors.full_name && (
                      <p className="text-xs text-red-600">
                        {errors.full_name.message as string}
                      </p>
                    )}
                  </div>

                  {/* Username */}
                  <div className="space-y-1">
                    <RequiredLabel>Username</RequiredLabel>
                    <Input {...register("username")} />
                    {errors.username && (
                      <p className="text-xs text-red-600">
                        {errors.username.message as string}
                      </p>
                    )}
                  </div>

                  {/* Mobile */}
                  <div className="space-y-1">
                    <RequiredLabel>Mobile No.</RequiredLabel>
                    <Input {...register("mobile")} />
                    {errors.mobile && (
                      <p className="text-xs text-red-600">
                        {errors.mobile.message as string}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div className="space-y-1">
                    <RequiredLabel>Email</RequiredLabel>
                    <Input
                      type="email"
                      {...register("email")}
                      onChange={(e) => {
                        setValue("email", e.target.value);
                        setEmailVal(e.target.value);
                      }}
                    />
                    {errors.email && (
                      <p className="text-xs text-red-600">
                        {errors.email.message as string}
                      </p>
                    )}
                  </div>

                  {/* Organization Name */}
                  <div className="space-y-1">
                    <RequiredLabel>{orgLabel}</RequiredLabel>
                    <Input {...register("company")} />
                    {errors.company && (
                      <p className="text-xs text-red-600">
                        {errors.company.message as string}
                      </p>
                    )}
                  </div>

                  {/* Role in Organization (optional) */}
                  <div className="space-y-1">
                    <Label>Role in Organization</Label> <OptionalHint />
                    <Input {...register("role")} />
                    {errors.role && (
                      <p className="text-xs text-red-600">
                        {errors.role.message as string}
                      </p>
                    )}
                  </div>

                  {/* Country */}
                  <div className="space-y-1">
                    <RequiredLabel>Country</RequiredLabel>
                    <Select
                      defaultValue="Malaysia"
                      onValueChange={(v) => setValue("country", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select your country" />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {COUNTRIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.country && (
                      <p className="text-xs text-red-600">
                        {errors.country.message as string}
                      </p>
                    )}
                  </div>

                  {/* Address (optional) */}
                  <div className="space-y-1 md:col-span-2">
                    <Label>Address</Label> <OptionalHint />
                    <Textarea rows={3} {...register("address")} />
                    {errors.address && (
                      <p className="text-xs text-red-600">
                        {errors.address.message as string}
                      </p>
                    )}
                  </div>

                  {/* Zip */}
                  <div className="space-y-1">
                    <Label>Postcode/Zip</Label> <OptionalHint />
                    <Input {...register("zip")} />
                    {errors.zip && (
                      <p className="text-xs text-red-600">
                        {errors.zip.message as string}
                      </p>
                    )}
                  </div>

                  {/* IPv6 Experience (optional) */}
                  <div className="space-y-1">
                    <Label>Total years of Experience in IPv6</Label>
                    <OptionalHint />
                    <Select onValueChange={(v) => setValue("prodexp", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {ipv6Experience.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.prodexp && (
                      <p className="text-xs text-red-600">
                        {errors.prodexp.message as string}
                      </p>
                    )}
                  </div>

                  {/* Passwords */}
                  <div className="space-y-1">
                    <RequiredLabel>Password</RequiredLabel>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        {...register("password")}
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowPassword((s) => !s)}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs text-red-600">
                        {errors.password.message as string}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <RequiredLabel>Confirm Password</RequiredLabel>
                    <div className="relative">
                      <Input
                        type={showConfirm ? "text" : "password"}
                        {...register("confirmPassword")}
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowConfirm((s) => !s)}
                      >
                        {showConfirm ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-xs text-red-600">
                        {errors.confirmPassword.message as string}
                      </p>
                    )}
                  </div>

                  {/* reCAPTCHA */}
                  <div className="md:col-span-2">
                    <div className="space-y-2">
                      <Label> Verification</Label>
                      <div
                        ref={recaptcha.containerRef}
                        className="rounded-md border border-slate-200 p-3 bg-white"
                      />
                      {!!recaptcha.error && (
                        <p className="text-xs text-red-600">
                          {recaptcha.error}
                        </p>
                      )}
                      {!recaptcha.isSolved && (
                        <p className="text-xs text-muted-foreground">
                          Please tick the “I’m not a robot” box to continue.
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={recaptcha.reset}
                        >
                          Reset Captcha
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Submit */}
                  <div className="md:col-span-2">
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isSubmitting || !recaptcha.isSolved}
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      ) : null}
                      {isSubmitting ? "Preparing…" : "Register"}
                    </Button>
                    <p className="mt-4 text-center text-sm text-muted-foreground">
                      Already have an account?{" "}
                      <Link href="/login" className="text-primary underline">
                        Login here
                      </Link>
                    </p>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </>
  );
}
