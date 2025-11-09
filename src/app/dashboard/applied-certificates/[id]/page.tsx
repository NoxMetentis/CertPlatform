"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Award, Building2, Mail, User2 } from "lucide-react";

type AppData = {
  id: number;
  status: string;
  applyDate: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  serial: string | null;
  fileUrl: string | null;
  viewerComment: string | null;
  user: {
    id: number;
    name: string | null;
    email: string | null;
    company: string | null;
    mobile: string | null;
  };
  certificate: {
    id: number;
    name: string;
    type: string | null;
    code: string | null;
    institute: string | null;
  };
  docs: Array<{
    id: number;
    name: string | null;
    validity: string | null;
    file: string | null;
  }>;
  templates: {
    issuedHtml: string;
    rejectHtml: string;
    requestDocsHtml: string;
  };
};

const fetcher = (u: string) =>
  fetch(u, { cache: "no-store" }).then(async (r) => {
    const j = await r.json();
    if (!r.ok || !j?.ok) throw new Error(j?.error || "Failed");
    return j;
  });

// Broad permission: allow actions even for Rejected/Pending/Issued
function canReview(status: string) {
  const s = (status || "").toLowerCase();
  return (
    s === "applied" ||
    s === "completed" ||
    s === "review" ||
    s === "hold" || // legacy
    s === "pending documents" || // new
    s === "rejected" ||
    s === "issued"
  );
}

export default function ReviewAppliedCertificatePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const viewerId = Number(user?.id || 0);

  const api = useMemo(() => `/api/applications/${id}`, [id]);
  const { data, isLoading } = useSWR<{ ok: boolean; data: AppData }>(
    api,
    fetcher
  );
  const app = data?.data;

  // Reject / Pending Docs email editor (HTML allowed)
  const [rejectHtml, setRejectHtml] = useState("");
  const [pendingHtml, setPendingHtml] = useState("");

  useEffect(() => {
    if (!app) return;
    setRejectHtml(app.templates?.rejectHtml || "");
    // wording update: Pending Documents
    setPendingHtml(
      app.templates?.requestDocsHtml ||
        "<p>Your application is marked as <b>Pending Documents</b>. Please provide the requested documents.</p>"
    );
  }, [app]);

  const busy = isLoading || !app;
  const allowActions = true; // always allow on this page

  const backToList = () =>
    router.push("/dashboard/applied-certificates?page=1");

  const onReject = async () => {
    if (!app) return;
    if (!viewerId) {
      toast.error("Missing viewer/admin id.");
      return;
    }
    try {
      const res = await fetch(`/api/applications/${app.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          viewerId,
          commentHtml: rejectHtml || "<p>Application rejected.</p>",
          sendEmail: true,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Reject failed");
      toast.success("Application rejected and email sent.");
      backToList();
    } catch (e: any) {
      toast.error(e?.message || "Reject failed");
    }
  };

  const onMarkPending = async () => {
    if (!app) return;
    if (!viewerId) {
      toast.error("Missing viewer/admin id.");
      return;
    }
    try {
      const res = await fetch(`/api/applications/${app.id}/request-docs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          viewerId,
          commentHtml:
            pendingHtml ||
            "<p>Your application is marked as <b>Pending Documents</b>.</p>",
          sendEmail: true,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Request failed");
      toast.success("Marked as Pending Documents and email sent.");
      backToList();
    } catch (e: any) {
      toast.error(e?.message || "Request failed");
    }
  };

  const goGenerate = (mode: "email" | "noemail") => {
    router.push(`/dashboard/applied-certificates/${id}/generate?mode=${mode}`);
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
        <div className="mb-4">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-primary" />
              Review Application
            </CardTitle>
          </CardHeader>
          <CardContent>
            {busy ? (
              <div className="space-y-3">
                <div className="h-5 w-1/3 bg-muted rounded animate-pulse" />
                <div className="h-4 w-2/3 bg-muted rounded animate-pulse" />
                <div className="h-4 w-1/2 bg-muted rounded animate-pulse" />
              </div>
            ) : (
              <>
                {/* Summary */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <div>
                      <Label>Applicant</Label>
                      <div className="mt-1 text-sm">
                        <div className="flex items-start gap-2">
                          <User2 className="w-4 h-4 text-muted-foreground mt-0.5" />
                          <div>
                            <div className="font-medium">
                              {app?.user.name || "—"}
                            </div>
                            <div className="text-muted-foreground">
                              {app?.user.company || "—"}
                            </div>
                            <div className="flex items-start gap-1 text-muted-foreground">
                              <Mail className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                              <span className="break-words">
                                {app?.user.email || "—"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <Label>Certificate</Label>
                      <div className="mt-1 text-sm">
                        <div className="font-medium">
                          {app?.certificate.name}
                          {app?.certificate.type
                            ? ` (${app.certificate.type})`
                            : ""}
                        </div>
                        <div className="text-muted-foreground flex items-center gap-2">
                          <Building2 className="w-4 h-4" />
                          {app?.certificate.institute || "—"}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Code:{" "}
                          <span className="font-mono">
                            {app?.certificate.code || "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <Label>Status</Label>
                        <div className="mt-1">
                          {app?.status === "HOLD"
                            ? "Pending Documents"
                            : app?.status || "—"}
                        </div>
                      </div>
                      <div>
                        <Label>Applied</Label>
                        <div className="mt-1">{app?.applyDate || "—"}</div>
                      </div>
                      <div>
                        <Label>Issued</Label>
                        <div className="mt-1">{app?.issueDate || "—"}</div>
                      </div>
                      <div>
                        <Label>Expiry</Label>
                        <div className="mt-1">{app?.expiryDate || "—"}</div>
                      </div>
                      <div className="col-span-2">
                        <Label>Viewer Comment</Label>
                        <div className="mt-1 text-sm break-words">
                          {app?.viewerComment ? (
                            <div
                              className="prose prose-sm max-w-none"
                              dangerouslySetInnerHTML={{
                                __html: app.viewerComment,
                              }}
                            />
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <Separator className="my-6" />

                {/* Reject & Pending editors */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Reject — Email to applicant
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Label htmlFor="reject-subject">Subject</Label>
                      <Input
                        id="reject-subject"
                        value={
                          "Application Rejected — IPv6 Education Certification"
                        }
                        readOnly
                      />

                      <Label htmlFor="reject-html">
                        Email body (HTML allowed)
                      </Label>
                      <Textarea
                        id="reject-html"
                        className="min-h-[160px]"
                        value={rejectHtml}
                        onChange={(e) => setRejectHtml(e.target.value)}
                        placeholder="<p>Your application was not accepted...</p>"
                      />

                      <div className="flex justify-end">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="destructive"
                              disabled={!allowActions}
                            >
                              Reject & send email
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Reject this application?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                The status will become <b>Rejected</b> and the
                                email will be sent to the applicant.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={onReject}>
                                Reject
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Request additional documents (Pending Documents) — Email
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Label htmlFor="pending-subject">Subject</Label>
                      <Input
                        id="pending-subject"
                        value={
                          "Additional documents requested — IPv6 Education Certification"
                        }
                        readOnly
                      />

                      <Label htmlFor="pending-html">
                        Email body (HTML allowed)
                      </Label>
                      <Textarea
                        id="pending-html"
                        className="min-h-[160px]"
                        value={pendingHtml}
                        onChange={(e) => setPendingHtml(e.target.value)}
                        placeholder="<p>Your application is marked as <b>Pending Documents</b>…</p>"
                      />

                      <div className="flex justify-end">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" disabled={!allowActions}>
                              Mark Pending Documents & send email
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Mark application as <b>Pending Documents</b>?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                The status will become <b>Pending Documents</b>{" "}
                                and the email will be sent to the applicant.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={onMarkPending}>
                                Confirm
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Separator className="my-6" />

                {/* Issue routing only (go to generator page) */}
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                  <div className="text-sm text-muted-foreground">
                    Issuing will open the <b>Generate Certificate</b> page where
                    you’ll compose the layout, render to PDF, and finalize
                    issuance.
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => goGenerate("noemail")}
                      disabled={!allowActions}
                    >
                      Proceed To Issuance
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
