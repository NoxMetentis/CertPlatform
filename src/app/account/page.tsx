"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useAuth } from "@/contexts/AuthContext";
import { COUNTRIES } from "@/lib/countries";

import { Badge } from "@/components/ui/badge";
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

import {
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Fingerprint,
  Globe2,
  IdCard,
  Landmark,
  Layers,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  User,
  UserCircle2,
} from "lucide-react";

/* ----------------------------- Constants ----------------------------- */
const salutationOptions = ["Mr.", "Ms.", "Mrs.", "Dr.", "Prof."] as const;
const orgStrength = [
  "Less than 10",
  "10 - 50",
  "51 - 200",
  "201 - 500",
  "501 - 1000",
  "1000+",
] as const;
const ipv6Experience = [
  "1 year",
  "2-3 years",
  "4-6 years",
  "7-10 years",
  "10+ years",
] as const;

/* ---------------------------- Validation ----------------------------- */
const profileSchema = z.object({
  salutation: z.string().optional().nullable(),
  name: z.string().min(2, "Name must be at least 2 characters").max(250),
  email: z.string().email("Invalid email address").max(50),
  mobile: z.string().optional().nullable(),
  telephone: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  zip: z.string().optional().nullable(),
  scale: z.string().optional().nullable(),
  prodexp: z.string().optional().nullable(),
  profile: z.string().optional().nullable(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

/* --------------------------- Small helpers --------------------------- */
function roleBadge(role?: string) {
  const r = (role || "").toLowerCase();
  if (r === "admin")
    return "bg-rose-100 text-rose-800 hover:bg-rose-200 hover:text-rose-900";
  if (r === "engineer")
    return "bg-sky-100 text-sky-800 hover:bg-sky-200 hover:text-sky-900";
  if (r === "atp")
    return "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 hover:text-emerald-900";
  return "bg-zinc-100 text-zinc-800 hover:bg-zinc-200 hover:text-zinc-900";
}
function statusBadge(status?: number) {
  return status === 1
    ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 hover:text-emerald-900"
    : "bg-zinc-200 text-zinc-800 hover:bg-zinc-300 hover:text-zinc-900";
}
/** Cache-bust avatar only when path changes */
function bust(url?: string | null) {
  if (!url) return "";
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}v=${encodeURIComponent(url.slice(-16))}`;
}

/* ==================================================================== */
/*                                 Page                                  */
/* ==================================================================== */
export default function AccountPage() {
  const { user, refreshUser } = useAuth() as {
    user?: any;
    refreshUser?: () => Promise<void> | void;
  };
  const userId = user?.id;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [showPwd, setShowPwd] = useState({ cur: false, nw: false, cf: false });

  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      salutation: "",
      name: "",
      email: "",
      mobile: "",
      telephone: "",
      company: "",
      country: "",
      department: "",
      designation: "",
      address: "",
      zip: "",
      scale: "",
      prodexp: "",
      profile: "",
    },
  });

  const pwdForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!userId) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/account/profile?userId=${userId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!mounted) return;
        if (res.ok && json?.ok) {
          setData(json.data);
          profileForm.reset({
            salutation: json.data.salutation || "",
            name: json.data.name || "",
            email: json.data.email || "",
            mobile: json.data.mobile || "",
            telephone: json.data.telephone || "",
            company: json.data.company || "",
            country: json.data.country || "",
            department: json.data.department || "",
            designation: json.data.designation || "",
            address: json.data.address || "",
            zip: json.data.zip || "",
            scale: json.data.scale || "",
            prodexp: json.data.prodexp || "",
            profile: json.data.profile || "",
          });
        } else {
          toast.error("Failed to load profile", {
            description: json?.error || "Try again later",
          });
        }
      } catch (e: any) {
        toast.error("Failed to load profile", {
          description: e?.message || "Try again later",
        });
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [userId, profileForm]);

  const memberSince = useMemo(() => {
    if (!data?.memberSince) return "—";
    try {
      const d = new Date(data.memberSince);
      return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
      });
    } catch {
      return "—";
    }
  }, [data]);

  const onSaveProfile = profileForm.handleSubmit(async (form) => {
    if (!userId) return;

    const payload = {
      ...form,
      userId,
      salutation: form.salutation?.trim() || null,
      name: form.name.trim(),
      email: form.email.trim(),
      mobile: form.mobile?.trim() || "",
      telephone: form.telephone?.trim() || "",
      company: form.company?.trim() || "",
      country: form.country?.trim() || "",
      department: form.department?.trim() || "",
      designation: form.designation?.trim() || "",
      address: form.address?.trim() || "",
      zip: form.zip?.trim() || "",
      scale: form.scale?.trim() || "",
      prodexp: form.prodexp?.trim() || "",
      profile: (form.profile ?? "").trim(),
    };

    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        toast.success("Profile updated", {
          description: "Your details have been saved.",
        });
        setData((prev: any) => ({ ...prev, ...payload, name: payload.name }));
        setEditOpen(false);
        await refreshUser?.();
      } else {
        const msg = json?.details?.fieldErrors
          ? Object.values(json.details.fieldErrors).flat().join(", ")
          : json?.error || "Update failed.";
        toast.error("Could not update profile", { description: msg });
      }
    } catch (e: any) {
      toast.error("Could not update profile", {
        description: e?.message || "Try again later.",
      });
    }
  });

  const onChangePassword = pwdForm.handleSubmit(async (form) => {
    if (!userId) return;
    try {
      const res = await fetch("/api/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        toast.success("Password changed", {
          description: "Your password has been updated.",
        });
        setPasswordOpen(false);
        pwdForm.reset();
      } else {
        toast.error("Could not change password", {
          description: json?.error || "Try again later.",
        });
      }
    } catch (e: any) {
      toast.error("Could not change password", {
        description: e?.message || "Try again later.",
      });
    }
  });

  /* ---------------------------- Avatar upload ---------------------------- */
  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    if (!userId) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Max file size is 3MB");
      return;
    }
    setAvatarUploading(true);
    try {
      // 1) upload raw file
      const fd = new FormData();
      fd.append("file", file);
      fd.append("userId", String(userId));
      const up = await fetch("/api/account/profile/avatar", {
        method: "POST",
        body: fd,
      });
      const uj = await up.json();
      if (!up.ok || !uj?.ok || !uj?.url) {
        toast.error(uj?.error || "Upload failed");
        return;
      }

      // 2) persist path on unified profile route (forces users.profile update too)
      const path: string = uj.url;
      const save = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          // minimal payload to satisfy schema
          name: profileForm.getValues("name") || data?.name || "",
          email: profileForm.getValues("email") || data?.email || "",
          mobile: profileForm.getValues("mobile") || data?.mobile || "",
          telephone:
            profileForm.getValues("telephone") || data?.telephone || "",
          company: profileForm.getValues("company") || data?.company || "",
          country: profileForm.getValues("country") || data?.country || "",
          department:
            profileForm.getValues("department") || data?.department || "",
          designation:
            profileForm.getValues("designation") || data?.designation || "",
          address: profileForm.getValues("address") || data?.address || "",
          zip: profileForm.getValues("zip") || data?.zip || "",
          scale: profileForm.getValues("scale") || data?.scale || "",
          prodexp: profileForm.getValues("prodexp") || data?.prodexp || "",
          salutation:
            profileForm.getValues("salutation") || data?.salutation || null,
          profile: path, // <- critical
        }),
      });
      const sj = await save.json();
      if (!save.ok || !sj?.ok) {
        toast.error(sj?.error || "Failed to save avatar path");
        return;
      }

      // 3) Update UI + header auth state
      profileForm.setValue("profile", path, { shouldDirty: true });
      setData((d: any) => ({ ...d, profile: path }));
      await refreshUser?.();
      toast.success("Profile photo updated");
    } catch (err: any) {
      toast.error("Upload failed", { description: err?.message });
    } finally {
      setAvatarUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(60%_60%_at_50%_0%,rgba(56,189,248,0.10),transparent),linear-gradient(to_bottom,rgba(99,102,241,0.06),transparent)]">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mx-auto max-w-6xl">
          {/* Header */}
          <div className="mb-8 rounded-2xl p-[1.5px] bg-gradient-to-r from-sky-400/60 via-indigo-400/60 to-fuchsia-400/60 shadow-sm">
            <div className="rounded-2xl bg-background/60 backdrop-blur px-5 py-6 sm:px-8">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Account</h1>
                  <p className="text-sm text-muted-foreground">
                    Your profile at a glance
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <Badge className="bg-sky-100 hover:bg-sky-200 select-none text-sky-800 ring-1 ring-sky-300/40">
                    Profile
                  </Badge>
                  <Badge className="bg-indigo-100 hover:bg-indigo-200 select-none text-indigo-800 ring-1 ring-indigo-300/40">
                    Security
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Overview */}
            <Card className="lg:col-span-1 shadow-md border-transparent bg-gradient-to-br from-white/70 to-white/40 backdrop-blur">
              <CardHeader className="border-b border-border/50">
                <CardTitle className="flex items-center gap-2">
                  <div className="h-5 w-5 text-primary" />
                  Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                {/* Avatar */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="relative group"
                    onClick={() => fileRef.current?.click()}
                    title="Change profile photo"
                  >
                    <img
                      src={bust(data?.profile) || "/images/profile/dpic.jpg"}
                      alt="avatar"
                      className="h-12 w-12 rounded-full object-cover ring-2 ring-primary/20 shadow-sm"
                    />
                    <div className="absolute inset-0 rounded-full bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                      {avatarUploading ? (
                        <span className="text-[10px] text-white">
                          Uploading…
                        </span>
                      ) : (
                        <Camera className="h-4 w-4 text-white" />
                      )}
                    </div>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={onPickAvatar}
                  />

                  <div>
                    <div className="text-base font-semibold flex items-center gap-2">
                      <UserCircle2 className="h-4 w-4 text-primary" />
                      {data?.salutation
                        ? `${data.salutation} ${data?.name}`
                        : data?.name || "—"}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5" />
                      {data?.email || "—"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary select-none" />
                  <Badge className={roleBadge(data?.role)}>
                    {(data?.role || "USER").toUpperCase()}
                  </Badge>
                </div>

                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarDays className="h-4 w-4 stroke-blue-800" />
                  <div className="text-slate-700 text-sm">
                    Member since: {memberSince}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Fingerprint className="h-4 w-4 text-primary" />
                  <div className="text-sm">
                    Username:{" "}
                    <span className="font-medium">{data?.username || "—"}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge className={statusBadge(data?.status)}>
                    {data?.status === 1 ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <div className="pt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-sky-200/60 hover:bg-sky-50"
                    onClick={() => setEditOpen((s) => !s)}
                  >
                    {editOpen ? (
                      <ChevronUp className="mr-2 h-4 w-4" />
                    ) : (
                      <ChevronDown className="mr-2 h-4 w-4" />
                    )}
                    {editOpen ? "Close Edit Profile" : "Edit Profile"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-indigo-200/60 hover:bg-indigo-50"
                    onClick={() => setPasswordOpen((s) => !s)}
                  >
                    {passwordOpen ? (
                      <ChevronUp className="mr-2 h-4 w-4" />
                    ) : (
                      <Lock className="mr-2 h-4 w-4" />
                    )}
                    {passwordOpen ? "Close Change Password" : "Change Password"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Details + Editors */}
            <div className="lg:col-span-2 space-y-10">
              {/* Read-only Details */}
              <Card className="shadow-md border-transparent bg-gradient-to-br from-white/70 to-white/40 backdrop-blur">
                <CardHeader className="border-b border-border/50">
                  <CardTitle className="flex items-center gap-2">
                    <IdCard className="h-5 w-5 text-primary" />
                    Personal & Organization Details
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <div key={i} className="space-y-2 animate-pulse">
                          <div className="h-3 w-24 bg-muted/60 rounded" />
                          <div className="h-4 w-3/4 bg-muted/40 rounded" />
                        </div>
                      ))}
                      <div className="sm:col-span-2 space-y-2 animate-pulse">
                        <div className="h-3 w-20 bg-muted/60 rounded" />
                        <div className="h-16 w-full bg-muted/40 rounded" />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mt-4">
                      <DetailRow
                        icon={<IdCard className="h-4 w-4" />}
                        label="Salutation"
                        value={data?.salutation}
                      />
                      <DetailRow
                        icon={<User className="h-4 w-4" />}
                        label="Full Name"
                        value={data?.name}
                      />
                      <DetailRow
                        icon={<Mail className="h-4 w-4" />}
                        label="Email"
                        value={data?.email}
                      />
                      <DetailRow
                        icon={<Phone className="h-4 w-4" />}
                        label="Mobile"
                        value={data?.mobile}
                      />
                      <DetailRow
                        icon={<Phone className="h-4 w-4" />}
                        label="Telephone"
                        value={data?.telephone}
                      />
                      <DetailRow
                        icon={<Building2 className="h-4 w-4" />}
                        label="Company"
                        value={data?.company}
                      />
                      <DetailRow
                        icon={<Globe2 className="h-4 w-4" />}
                        label="Country"
                        value={data?.country}
                      />
                      <DetailRow
                        icon={<Briefcase className="h-4 w-4" />}
                        label="Department"
                        value={data?.department}
                      />
                      <DetailRow
                        icon={<Landmark className="h-4 w-4" />}
                        label="Designation"
                        value={data?.designation}
                      />
                      <DetailRow
                        icon={<MapPin className="h-4 w-4" />}
                        label="ZIP"
                        value={data?.zip}
                      />
                      <DetailRow
                        icon={<Layers className="h-4 w-4" />}
                        label="Organization Strength"
                        value={data?.scale}
                      />
                      <DetailRow
                        icon={<Layers className="h-4 w-4" />}
                        label="Years familiar with IPv6"
                        value={data?.prodexp}
                      />
                      <DetailRow
                        icon={<MapPin className="h-4 w-4" />}
                        label="Address"
                        value={data?.address || "—"}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Edit Profile */}
              {editOpen && (
                <Card className="shadow-md border-transparent bg-gradient-to-br from-white/70 to-white/40 backdrop-blur">
                  <CardHeader className="border-b border-border/50">
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5 text-primary" />
                      Edit Profile
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form
                      onSubmit={onSaveProfile}
                      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                    >
                      {/* Salutation */}
                      <div className="space-y-1.5">
                        <Label htmlFor="salutation">Salutation</Label>
                        <Select
                          defaultValue={
                            profileForm.getValues("salutation") || undefined
                          }
                          onValueChange={(v) =>
                            profileForm.setValue("salutation", v)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select salutation" />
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

                      <Field
                        id="name"
                        label="Full Name"
                        register={profileForm.register("name")}
                        error={profileForm.formState.errors.name?.message}
                      />
                      <Field
                        id="email"
                        label="Email"
                        type="email"
                        register={profileForm.register("email")}
                        error={profileForm.formState.errors.email?.message}
                      />
                      <Field
                        id="mobile"
                        label="Mobile"
                        register={profileForm.register("mobile")}
                      />
                      <Field
                        id="telephone"
                        label="Telephone"
                        register={profileForm.register("telephone")}
                      />
                      <Field
                        id="company"
                        label="Company"
                        register={profileForm.register("company")}
                      />

                      {/* Country */}
                      <div className="space-y-1.5">
                        <Label>Country</Label>
                        <Select
                          defaultValue={
                            profileForm.getValues("country") || undefined
                          }
                          onValueChange={(v) =>
                            profileForm.setValue("country", v)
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
                      </div>

                      <Field
                        id="department"
                        label="Department"
                        register={profileForm.register("department")}
                      />
                      <Field
                        id="designation"
                        label="Designation"
                        register={profileForm.register("designation")}
                      />
                      <Field
                        id="zip"
                        label="ZIP"
                        register={profileForm.register("zip")}
                      />

                      {/* Org Strength */}
                      <div className="space-y-1.5">
                        <Label>Organization Strength</Label>
                        <Select
                          defaultValue={
                            profileForm.getValues("scale") || undefined
                          }
                          onValueChange={(v) =>
                            profileForm.setValue("scale", v)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent>
                            {orgStrength.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* IPv6 Years */}
                      <div className="space-y-1.5">
                        <Label>Years familiar with IPv6</Label>
                        <Select
                          defaultValue={
                            profileForm.getValues("prodexp") || undefined
                          }
                          onValueChange={(v) =>
                            profileForm.setValue("prodexp", v)
                          }
                        >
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
                      </div>

                      {/* Address */}
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="address">Address</Label>
                        <Textarea
                          id="address"
                          rows={3}
                          {...profileForm.register("address")}
                          className="bg-background/70"
                        />
                      </div>

                      {/* Hidden profile (kept in sync after avatar upload) */}
                      <input
                        type="hidden"
                        {...profileForm.register("profile")}
                      />

                      <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="hover:bg-rose-50"
                          onClick={() => setEditOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={profileForm.formState.isSubmitting}
                          className="shadow-[0_8px_24px_-8px_rgba(99,102,241,0.45)]"
                        >
                          <Save className="mr-2 h-4 w-4" />
                          {profileForm.formState.isSubmitting
                            ? "Saving..."
                            : "Save Changes"}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {/* Change Password */}
              {passwordOpen && (
                <Card className="shadow-md border-transparent bg-gradient-to-br from-white/70 to-white/40 backdrop-blur">
                  <CardHeader className="border-b border-border/50">
                    <CardTitle className="flex items-center gap-2">
                      <Lock className="h-5 w-5 text-primary" />
                      Change Password
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form
                      onSubmit={onChangePassword}
                      className="grid grid-cols-1 gap-4 sm:max-w-md"
                    >
                      <PasswordField
                        id="cur"
                        label="Current Password"
                        valueKey="currentPassword"
                        show={showPwd.cur}
                        toggle={() =>
                          setShowPwd((p) => ({ ...p, cur: !p.cur }))
                        }
                        register={pwdForm.register("currentPassword")}
                        error={
                          pwdForm.formState.errors.currentPassword?.message
                        }
                      />
                      <PasswordField
                        id="nw"
                        label="New Password"
                        valueKey="newPassword"
                        show={showPwd.nw}
                        toggle={() => setShowPwd((p) => ({ ...p, nw: !p.nw }))}
                        register={pwdForm.register("newPassword")}
                        error={pwdForm.formState.errors.newPassword?.message}
                      />
                      <PasswordField
                        id="cf"
                        label="Confirm New Password"
                        valueKey="confirmPassword"
                        show={showPwd.cf}
                        toggle={() => setShowPwd((p) => ({ ...p, cf: !p.cf }))}
                        register={pwdForm.register("confirmPassword")}
                        error={
                          pwdForm.formState.errors.confirmPassword?.message
                        }
                      />

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="hover:bg-rose-50"
                          onClick={() => setPasswordOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={pwdForm.formState.isSubmitting}
                          className="shadow-[0_8px_24px_-8px_rgba(99,102,241,0.45)]"
                        >
                          <Lock className="mr-2 h-4 w-4" />
                          {pwdForm.formState.isSubmitting
                            ? "Changing..."
                            : "Change Password"}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Presentational bits ------------------------ */
function DetailRow({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value?: string | number | null;
}) {
  return (
    <div>
      <Label className="flex items-center gap-2 text-xs text-muted-foreground">
        {icon}
        {label}
      </Label>
      <div className="mt-0.5 text-sm">{value ? String(value) : "—"}</div>
    </div>
  );
}

function Field({
  id,
  label,
  register,
  error,
  type = "text",
  placeholder,
}: {
  id: string;
  label: string;
  register: any;
  error?: string;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        placeholder={placeholder}
        {...register}
        className="bg-background/70 focus-visible:ring-2 focus-visible:ring-sky-300"
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function PasswordField({
  id,
  label,
  valueKey,
  register,
  error,
  show,
  toggle,
}: {
  id: string;
  label: string;
  valueKey: "currentPassword" | "newPassword" | "confirmPassword";
  register: any;
  error?: string;
  show: boolean;
  toggle: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          {...register}
          className={`${error ? "border-destructive" : ""} pr-9 bg-background/70 focus-visible:ring-2 focus-visible:ring-indigo-300`}
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 hover:bg-muted/60"
          onClick={toggle}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
