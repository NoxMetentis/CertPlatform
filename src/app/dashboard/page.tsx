// app/dashboard/page.tsx
"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowRight,
  Award,
  Building2,
  Clock,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import useSWR from "swr";

const fetcher = (url: string) =>
  fetch(url, { cache: "no-store" }).then((r) => r.json());

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, isLoading } = useSWR("/api/dashboard/summary", fetcher, {
    revalidateOnFocus: true,
  });

  const role = (data?.role ?? user?.role ?? "user").toLowerCase();
  const isAdmin = role === "admin";
  const isATP = role === "atp";

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">
              Welcome{user?.name ? `, ${user.name}` : ""}!
            </h1>
            <p className="text-muted-foreground mt-1">
              {isAdmin
                ? "Admin overview"
                : isATP
                  ? "Institute overview"
                  : "Your certifications"}
            </p>
          </div>
          <RoleBadge role={role} />
        </div>

        {isLoading && <SkeletonRow />}
        {error && (
          <Card className="shadow-sm mb-8">
            <CardContent className="p-6 text-sm text-red-600">
              Failed to load dashboard.
            </CardContent>
          </Card>
        )}

        {!isLoading && data?.ok && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* MAIN COLUMN */}
            <div className="lg:col-span-2 space-y-8">
              {/* STATS */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {isAdmin && (
                  <>
                    <StatCard
                      icon={Users}
                      title="Users"
                      value={String(data?.stats?.totalUsers ?? 0)}
                      desc="Total registered"
                    />
                    <StatCard
                      icon={Building2}
                      title="Partners"
                      value={String(data?.stats?.partners ?? 0)}
                      desc="ATP/ATeP"
                    />
                    <StatCard
                      icon={ShieldCheck}
                      title="Pending"
                      value={String(data?.stats?.pendingRequests ?? 0)}
                      desc="Requests"
                    />
                  </>
                )}
                {isATP && (
                  <>
                    <StatCard
                      icon={Building2}
                      title="Institutes"
                      value={String(data?.atp?.institutes?.length ?? 0)}
                      desc="You manage"
                    />
                    <StatCard
                      icon={ShieldCheck}
                      title="Issuance Rights"
                      value={String(data?.atp?.rightsCount ?? 0)}
                      desc="Certificates enabled"
                    />
                    <StatCard
                      icon={Clock}
                      title="Expiring (30d)"
                      value={String(data?.atp?.expiringUsers?.length ?? 0)}
                      desc="In your institutes"
                    />
                  </>
                )}
                {!isAdmin && !isATP && (
                  <>
                    <StatCard
                      icon={Award}
                      title="Certificates"
                      value={String(data?.user?.myCertificates?.length ?? 0)}
                      desc="Issued to you"
                    />
                    <StatCard
                      icon={Clock}
                      title="Expiring Soon"
                      value={String(data?.user?.expiringSoon?.length ?? 0)}
                      desc="Within 30 days"
                    />
                    <div />
                  </>
                )}
              </div>

              {/* MAIN LISTS */}
              {isAdmin && (
                <Card className="shadow-sm">
                  <CardHeader className="flex items-center justify-between">
                    <CardTitle>Recent Certificate Requests</CardTitle>
                    <Link href="/dashboard/certificates">
                      <Button variant="outline" size="sm">
                        Manage <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {data?.admin?.recentRequests?.length ? (
                      data.admin.recentRequests.map((r: any) => (
                        <div
                          key={r.id}
                          className="border rounded-lg p-4 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-medium">{r.applicant}</div>
                            <div className="text-sm text-muted-foreground">
                              {r.certificateName} • {r.instituteName} • Applied{" "}
                              {r.submitted} • Status {r.status || "—"}
                            </div>
                          </div>
                          <Badge variant="outline">ID #{r.id}</Badge>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        No recent requests.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {isATP && (
                <Card className="shadow-sm">
                  <CardHeader className="flex items-center justify-between">
                    <CardTitle>Certificates Linked With ATP/ATeP</CardTitle>
                    <Link href="/dashboard/atp-rights?sortBy=appliedAt&order=desc&size=10">
                      <Button variant="outline" size="sm">
                        Manage Rights <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {data?.atp?.issuanceRights?.length ? (
                      data.atp.issuanceRights.map((r: any) => (
                        <div
                          key={r.id}
                          className="border rounded-lg p-4 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-medium">
                              {r.certificateName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {r.certificateType || "—"} • {r.instituteName} •{" "}
                              {r.appliedAt
                                ? `Applied ${new Date(r.appliedAt).toLocaleDateString()}`
                                : "—"}
                              {r.reviewedAt
                                ? ` • Reviewed ${new Date(r.reviewedAt).toLocaleDateString()}`
                                : ""}
                            </div>
                          </div>
                          <Badge variant="outline">{r.statusLabel}</Badge>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        No issuance rights yet.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {!isAdmin && !isATP && (
                <Card className="shadow-sm">
                  <CardHeader className="flex items-center justify-between">
                    <CardTitle>My Certificates</CardTitle>
                    <Link href="/dashboard/certificates">
                      <Button variant="outline" size="sm">
                        View All <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {data?.user?.myCertificates?.length ? (
                      data.user.myCertificates.map((c: any) => (
                        <div
                          key={c.id}
                          className="border rounded-lg p-4 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-medium">
                              {c.certificateName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Issued {c.issueDate || "—"} • Expires{" "}
                              {c.expiryDate || "—"}
                            </div>
                          </div>
                          <Badge variant="outline">{c.status || "—"}</Badge>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        No certificates yet.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* RIGHT SIDEBAR (SCROLLABLE LISTS) */}
            <div className="space-y-8">
              {isAdmin && (
                <Card className="shadow-sm">
                  <CardHeader className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Expiring Users (30 days)
                    </CardTitle>
                    <Link href="/dashboard/certificates">
                      <Button variant="outline" size="sm">
                        Review
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3 max-h-[28rem] overflow-y-auto pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-slate-300/70">
                    {data?.admin?.expiringUsers?.length ? (
                      data.admin.expiringUsers.map((e: any) => (
                        <div
                          key={e.id}
                          className="border-l-4 pl-3 py-2 border-l-amber-500"
                        >
                          <div className="text-sm font-medium">
                            {e.userName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {e.certificateName} • {e.instituteName} • Expires{" "}
                            {e.expiryDate || "—"} • {e.status || "—"}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        No users expiring in the next 30 days.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {isATP && (
                <Card className="shadow-sm">
                  <CardHeader className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      My Institutes: Expiring (30 days)
                    </CardTitle>
                    <Link href="/dashboard/certificates">
                      <Button variant="outline" size="sm">
                        Review
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3 max-h-[28rem] overflow-y-auto pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-slate-300/70">
                    {data?.atp?.expiringUsers?.length ? (
                      data.atp.expiringUsers.map((e: any) => (
                        <div
                          key={e.id}
                          className="border-l-4 pl-3 py-2 border-l-amber-500"
                        >
                          <div className="text-sm font-medium">
                            {e.userName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {e.certificateName} • Expires {e.expiryDate || "—"}{" "}
                            • {e.status || "—"}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        Nothing expiring soon.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {!isAdmin && !isATP && (
                <Card className="shadow-sm">
                  <CardHeader className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Expiring Soon
                    </CardTitle>
                    <Link href="/dashboard/certificates">
                      <Button variant="outline" size="sm">
                        Renew
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3 max-h-[28rem] overflow-y-auto pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-slate-300/70">
                    {data?.user?.expiringSoon?.length ? (
                      data.user.expiringSoon.map((e: any) => (
                        <div
                          key={e.id}
                          className="border-l-4 pl-3 py-2 border-l-amber-500"
                        >
                          <div className="text-sm">{e.certificateName}</div>
                          <div className="text-xs text-muted-foreground">
                            Expires {e.expiryDate || "—"}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-muted-foreground text-center py-6">
                        Nothing expiring soon.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const color =
    role === "admin"
      ? "bg-red-100 text-red-800"
      : role === "atp"
        ? "bg-green-100 text-green-800"
        : "bg-blue-100 text-blue-800";
  return <Badge className={color}>{role.toUpperCase()}</Badge>;
}

function StatCard({
  icon: Icon,
  title,
  value,
  desc,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
  desc: string;
}) {
  return (
    <Card className="shadow-card">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </div>
          <Icon className="w-8 h-8 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}

function SkeletonRow() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      {Array.from({ length: 3 }).map((_, i) => (
        <Card key={i} className="shadow-card">
          <CardContent className="p-6 animate-pulse">
            <div className="h-4 w-24 bg-slate-200 rounded mb-3" />
            <div className="h-8 w-16 bg-slate-200 rounded mb-2" />
            <div className="h-3 w-28 bg-slate-200 rounded" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
