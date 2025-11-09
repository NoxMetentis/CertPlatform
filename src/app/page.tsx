"use client";

import Link from "next/link";

import heroImage from "@/assets/hero-bg.jpg";
import bg from "@/assets/NetworkEngineer.png";
import { StatsGrid } from "@/components/statsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ArrowDown,
  ArrowRight,
  Award,
  BadgeCheck,
  ClipboardCheck,
  FilePlus,
  Globe,
  Layers,
  ThumbsUp,
} from "lucide-react";
export default function Home() {
  const features = [
    {
      icon: Globe,
      title: "Globally Recognized",
      description:
        "Internationally accepted certification standards recognized by industry leaders worldwide.",
    },
    {
      icon: Award,
      title: "Professional Excellence",
      description:
        "Advance your career with industry-leading certification programs designed by experts.",
    },
    {
      icon: Layers,
      title: "Wide range of specializations",
      description:
        "20+ accredited courses & certifications spanning IPv6 Network Engineering, Security, Programming, IoT, and 5G.",
    },
  ];

  const stats = [
    { number: "1700+", label: "Certified Professionals" },
    { number: "140+", label: "Countries Worldwide" },
    { number: "20+", label: "International Institutional Partners" },
    { number: "20+", label: "Accredited Courses" },
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section
        className="relative min-h-[70vh] flex items-center justify-center text-center px-4 sm:px-6 lg:px-8"
        style={{
          backgroundImage: `linear-gradient(rgba(67,56,202,.8), rgba(67,56,202,.6)), url(${heroImage.src})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-hero-text mb-6 leading-tight">
            Globally Recognized
            <span className="block text-sky-400">Certification Program</span>
          </h1>
          <p className="text-xl sm:text-2xl text-hero-text/90 mb-8 max-w-3xl mx-auto">
            Advance your career with industry-leading certifications ranging
            from certifications for IPV6 to 5G Courses. Get your certification
            today and join thousands of professionals worldwide.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link href="/register">
              <Button
                variant="cta"
                size="lg"
                className="min-w-[200px] bg-sky-600 hover:bg-sky-700 border-2 border-white shadow-lg"
              >
                Register Here
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
            <span className="text-hero-text/70 text-sm ">OR</span>
            <Link href="/login">
              <Button
                variant="hero"
                size="lg"
                className="min-w-[200px] text-white bg-sky-600 hover:bg-sky-700 border-2 border-white shadow-lg"
              >
                Login Here
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <StatsGrid stats={stats} />
        </div>
      </section>

      {/* Program Overview */}
      <section className="relative py-20 overflow-hidden">
        {/* Background layers */}
        <div className="absolute inset-0 -z-20 opacity-80">
          {/* Full-bleed image */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `url(${bg.src})`,
              backgroundSize: "cover",
              backgroundPosition: "center ",
            }}
          />

          {/* Diagonal colored panel on the LEFT */}
          <div
            className="absolute inset-0 bg-gradient-to-br from-blue-800 via-sky-800 to-blue-700 opacity-80"
            style={{
              // Adjust the percentages to tune the angle/coverage
              clipPath: "polygon(0 0, 55% 0, 25% 100%, 0% 100%)",
            }}
          />
        </div>

        {/* Content */}
        <div className="relative container mx-auto px-4 sm:px-6 lg:px-8 ">
          <div className="mx-auto mb-16 max-w-3xl text-center px-6 py-10 shadow-sm bg-white rounded-xl">
            <h2 className="text-3xl lg:text-4xl font-bold mb-6 text-slate-800">
              Education Certification Program
            </h2>
            <p className="text-lg leading-relaxed text-slate-700">
              Our mission is to accelerate practical education on modern network
              standards. We offer hands-on IPv6 and 5G courses with labs,
              real-world scenarios, and clear certification paths for
              individuals and institutions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 mb-16">
            {features.map((feature, index) => (
              <Card key={index} className="shadow-card border-card-border">
                <CardContent className="p-8 text-center">
                  <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                    <feature.icon className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-4">
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Certification Flow */}
      <section className="py-20 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl lg:text-4xl font-bold mb-4">
              Steps to Certification
            </h2>
            <p className="text-lg text-muted-foreground">
              From application to credentials in four clear steps.
            </p>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Step 1 */}
            <li className="relative rounded-xl border border-card-border bg-card p-6 text-center shadow-card ">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <FilePlus className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-1">1. Apply</h3>
              <p className="text-sm text-muted-foreground">
                Create an account and choose your specialization.
              </p>

              {/* Arrow to next (desktop) */}
              <div
                className="pointer-events-none absolute inset-y-0 right-[-24px] hidden md:flex items-center"
                aria-hidden="true"
              >
                <ArrowRight className="h-5 w-5 text-blue-600" />
              </div>
              {/* Arrow to next (mobile) */}
              <ArrowDown
                className="mx-auto mt-4 block md:hidden text-blue-600"
                aria-hidden="true"
              />
            </li>

            {/* Step 2 */}
            <li className="relative rounded-xl border border-card-border bg-card p-6 text-center shadow-card ">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <ClipboardCheck className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-1">2. Review</h3>
              <p className="text-sm text-muted-foreground">
                We verify eligibility and prerequisites based on your
                experience.
              </p>

              <div
                className="pointer-events-none absolute inset-y-0 right-[-24px] hidden md:flex items-center"
                aria-hidden="true"
              >
                <ArrowRight className="h-5 w-5 text-blue-600" />
              </div>
              <ArrowDown
                className="mx-auto mt-4 block md:hidden text-blue-600"
                aria-hidden="true"
              />
            </li>

            {/* Step 3 */}
            <li className="relative rounded-xl border border-card-border bg-card p-6 text-center shadow-card ">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <ThumbsUp className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-1">3. Accept</h3>
              <p className="text-sm text-muted-foreground">
                We notify you of acceptance and next steps.
              </p>

              <div
                className="pointer-events-none absolute inset-y-0 right-[-24px] hidden md:flex items-center"
                aria-hidden="true"
              >
                <ArrowRight className="h-5 w-5 text-blue-600" />
              </div>
              <ArrowDown
                className="mx-auto mt-4 block md:hidden text-blue-600"
                aria-hidden="true"
              />
            </li>

            {/* Step 4 (no arrow after) */}
            <li className="rounded-xl border border-card-border bg-card p-6 text-center shadow-card ">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <BadgeCheck className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-1">4. Certified</h3>
              <p className="text-sm text-muted-foreground">
                Earn your credentials and advance your career.
              </p>
            </li>
          </ol>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-l from-blue-800 to-sky-600 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl lg:text-4xl font-bold mb-6 ">
            Ready to Start Your Certification Journey?
          </h2>
          <p className="text-lg text-white mb-8 max-w-2xl mx-auto ">
            Join the global community of certified professionals and take your
            career to the next level.
          </p>
          <Link href="/register">
            <Button
              variant="cta"
              size="lg"
              className="bg-sky-600 hover:bg-sky-700 shadow-lg border-2 border-white"
            >
              Get Started Today
              <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
