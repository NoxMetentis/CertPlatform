// app/dashboard/issuance/page.tsx
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function IssuancePage() {
  const { user } = useAuth();
  // you can gate here too if needed: show 403 if role !== "atp-atep" && role !== "admin"

  return (
    <div className="min-h-screen pt-6 pb-12">
      <div className="mx-auto mb-6 max-w-5xl rounded-3xl bg-gradient-to-r from-emerald-600 via-green-600 to-sky-600 p-[2px] shadow">
        <div className="rounded-3xl bg-background px-5 py-6 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <BadgeCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Issue Certificates
              </h1>
              <p className="text-sm text-muted-foreground">
                Review APPLIED/PENDING applications submitted to your ATP/ATeP
                and issue certificates.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard">Back</Link>
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Coming Soon</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Wire this page to your API (e.g.{" "}
            <code>
              /api/applications?assignedTo=instituteId&amp;status=APPLIED
            </code>
            ), add filters, and an action to mark an application as{" "}
            <b>ISSUED</b> (set <code>issue_date</code>, <code>expiry_date</code>
            , <code>cert_serial_no</code>, upload <code>cert_file</code>, etc.).
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
