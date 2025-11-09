"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { COUNTRIES } from "@/lib/countries";

// --- normalizers ---
const t = (s?: string | null) => (s ?? "").trim();
const opt = (s?: string | null) => (t(s) ? t(s) : undefined); // omit if blank
const nul = (s?: string | null) => (t(s) ? t(s) : null); // null if blank
const stripUndef = <T extends Record<string, any>>(obj: T) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as Partial<T>;

const USERNAME_RE = /^[a-z0-9._-]+$/i;

const ORG_STRENGTHS = [
  "less than 10",
  "10-100",
  "100-500",
  "500-1000",
  "1000-5000",
  "5000-10000",
  "over 10000",
] as const;

const IPV6_YEARS = [
  "1 year",
  "2 years",
  "3 years",
  "4 years",
  "5 years",
  "6 years",
  "7 years",
  "8 years",
  "9 years",
  "10+ years",
] as const;

const schema = z
  .object({
    salutation: z.string().trim().max(32).optional().nullable(),
    full_name: z.string().trim().min(2, "Full name is required").max(250),
    mobile: z.string().trim().min(5, "Enter a valid mobile").max(32),
    telephone: z.string().trim().max(32).optional().nullable(),
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters")
      .max(50)
      .regex(USERNAME_RE, "Only letters, numbers, dot, underscore, hyphen"),
    email: z.string().trim().email("Enter a valid email"),
    password: z.string().min(8, "Min 8 characters").max(128),
    company: z.string().trim().min(2, "ATP/ATeP Name is required").max(250),
    country: z
      .string()
      .trim()
      .refine((v) => COUNTRIES.includes(v), "Select a valid country"),
    department: z.string().trim().max(255).optional(),
    designation: z.string().trim().max(255).optional(),
    type_2: z.string().trim().max(255).optional(),
    scale: z.string().trim().min(1, "Select organization strength").max(32),
    prodexp: z.string().trim().min(1, "Select IPv6 experience").max(32),
    address: z.string().trim().min(5, "Enter your address").max(2000),
    zip: z.string().trim().min(2, "Enter your postcode/zip").max(32),
    status: z.coerce
      .number()
      .int()
      .refine((v) => v === 0 || v === 1, "Status must be Active or Inactive"),
    role: z.string().trim().max(32).default("user"),
  })
  .strict();

type FormValues = z.infer<typeof schema>;

function ErrorText({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-xs text-red-600">{msg}</p>;
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="mb-4">
        <div className="text-sm font-semibold">{title}</div>
        {subtitle ? (
          <div className="text-xs text-muted-foreground">{subtitle}</div>
        ) : null}
      </div>
      {children}
    </div>
  );
}
function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid gap-1.5 ${className || ""}`}>
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function parseUniqueMessage(msg?: string) {
  if (!msg) return [];
  const m = msg.match(/Unique constraint failed:\s*(.+)$/i);
  if (!m) return [];
  return m[1]
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export default function NewUserPage() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    mode: "onTouched",
    defaultValues: {
      salutation: "Mr.",
      full_name: "",
      mobile: "",
      telephone: null,
      username: "",
      email: "",
      password: "",
      company: "",
      country: "Malaysia",
      department: "",
      designation: "",
      type_2: "",
      scale: "",
      prodexp: "",
      address: "",
      zip: "",
      status: 1,
      role: "user",
    },
  });

  // Controlled Selects so value is never undefined
  const scaleVal = watch("scale") ?? "";
  const prodexpVal = watch("prodexp") ?? "";
  const countryVal = watch("country") ?? "Malaysia";

  const onSubmit = async (data: FormValues) => {
    try {
      // Clean + normalize payload
      const payload = stripUndef({
        salutation: nul(data.salutation), // nullable
        full_name: t(data.full_name),
        mobile: t(data.mobile),
        telephone: nul(data.telephone), // nullable
        username: t(data.username),
        email: t(data.email),
        password: data.password, // keep as-is
        company: t(data.company),
        country: t(data.country),
        address: t(data.address),
        zip: t(data.zip),

        // optional fields -> omit if blank
        department: opt(data.department),
        designation: opt(data.designation),
        type_2: opt(data.type_2),
        role: opt(data.role) ?? "user",

        // required selects (schema enforces non-empty)
        scale: t(data.scale),
        prodexp: t(data.prodexp),

        // numeric status
        status:
          typeof data.status === "number" &&
          (data.status === 0 || data.status === 1)
            ? data.status
            : 1,
      });

      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();

      if (!res.ok || j?.ok === false) {
        if (res.status === 409) {
          const uniq = parseUniqueMessage(j?.error);
          if (uniq.includes("username"))
            setError("username", { message: "Username already exists." });
          if (uniq.includes("email"))
            setError("email", { message: "Email already exists." });
          if (uniq.includes("mobile"))
            setError("mobile", { message: "Mobile already exists." });
          toast.error(j?.error || "Duplicate value.");
          return;
        }
        // If backend returns zod-style fieldErrors
        if (res.status === 422 && j?.details?.fieldErrors) {
          const fe = j.details.fieldErrors as Record<string, string[]>;
          Object.entries(fe).forEach(([k, v]) => {
            setError(k as keyof FormValues, {
              type: "server",
              message: v?.[0] || "Invalid value",
            });
          });
        }
        toast.error(j?.error || "Failed to create user.");
        return;
      }

      toast.success("User created.");
      router.push("/dashboard/users");
    } catch (e: any) {
      toast.error(e?.message || "Failed to create user.");
    }
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-6 max-w-4xl">
      <div className="mb-4 flex items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/users">← Back to Users</Link>
        </Button>
        <span className="text-sm text-muted-foreground">Create User</span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">New User</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-8"
            noValidate
          >
            {/* Identity */}
            <Section title="Identity" subtitle="Basic account information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Salutation">
                  <Input {...register("salutation")} placeholder="Mr." />
                </Field>
                <Field label="Full Name *">
                  <Input {...register("full_name")} />
                  <ErrorText msg={errors.full_name?.message} />
                </Field>
                <Field label="Username *">
                  <Input {...register("username")} />
                  <ErrorText msg={errors.username?.message} />
                </Field>
                <Field label="Email *">
                  <Input type="email" {...register("email")} />
                  <ErrorText msg={errors.email?.message} />
                </Field>
                <Field label="Password *">
                  <Input type="password" {...register("password")} />
                  <ErrorText msg={errors.password?.message} />
                </Field>
              </div>
            </Section>

            {/* Organization */}
            <Section
              title="Organization"
              subtitle="Work details and experience"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="ATP/ATeP Name *">
                  <Input {...register("company")} />
                  <ErrorText msg={errors.company?.message} />
                </Field>

                <Field label="Organization Strength *">
                  <Select
                    value={scaleVal}
                    onValueChange={(v) =>
                      setValue("scale", v, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select organization size" />
                    </SelectTrigger>
                    <SelectContent>
                      {ORG_STRENGTHS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <ErrorText msg={errors.scale?.message} />
                </Field>

                <Field label="Role in Organization (optional)">
                  <Input {...register("type_2")} />
                </Field>

                <Field label="Total Years of Experience in IPv6 *">
                  <Select
                    value={prodexpVal}
                    onValueChange={(v) =>
                      setValue("prodexp", v, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select years" />
                    </SelectTrigger>
                    <SelectContent>
                      {IPV6_YEARS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <ErrorText msg={errors.prodexp?.message} />
                </Field>

                <Field label="Department (optional)">
                  <Input {...register("department")} />
                </Field>
                <Field label="Designation (optional)">
                  <Input {...register("designation")} />
                </Field>
              </div>
            </Section>

            {/* Contact & Address */}
            <Section
              title="Contact & Address"
              subtitle="Where we can reach this user"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Mobile No. *">
                  <Input {...register("mobile")} />
                  <ErrorText msg={errors.mobile?.message} />
                </Field>
                <Field label="Telephone (optional)">
                  <Input {...register("telephone")} />
                  <ErrorText msg={errors.telephone?.message} />
                </Field>

                <Field label="Country *">
                  <Select
                    value={countryVal}
                    onValueChange={(v) =>
                      setValue("country", v, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <ErrorText msg={errors.country?.message} />
                </Field>

                <Field label="Postcode/Zip *">
                  <Input {...register("zip")} />
                  <ErrorText msg={errors.zip?.message} />
                </Field>

                <Field label="Address" className="md:col-span-2">
                  <Textarea rows={4} {...register("address")} />
                  <ErrorText msg={errors.address?.message} />
                </Field>

                <Field label="Status">
                  <select
                    className="h-9 rounded-md border px-3 text-sm bg-background"
                    {...register("status", { valueAsNumber: true })}
                    defaultValue={1}
                  >
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
                  <ErrorText msg={errors.status?.message} />
                </Field>

                <Field label="App Role">
                  <Input
                    {...register("role")}
                    placeholder="user | admin | atp"
                  />
                  <ErrorText msg={errors.role?.message} />
                </Field>
              </div>
            </Section>

            <div className="flex gap-2 justify-end">
              <Button asChild variant="outline">
                <Link href="/dashboard/users">Cancel</Link>
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating…" : "Create"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
