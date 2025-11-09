// app/contact/page.tsx
"use client";

import faq from "@/assets/FAQ.png";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Loader2, Mail, MapPin, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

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
      if (widgetIdRef.current !== null) return;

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

/* ------------------------------- Validation ----------------------------- */
const MESSAGE_MAX = 500;

// hp is REQUIRED (string). We allow "".
const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  subject: z.string().min(5, "Subject must be at least 5 characters"),
  message: z
    .string()
    .min(10, "Message must be at least 10 characters")
    .max(MESSAGE_MAX, `Message must be at most ${MESSAGE_MAX} characters`),
  hp: z.string(),
});
type ContactForm = z.infer<typeof contactSchema>;

/* -------------------------------- Page --------------------------------- */
export default function Contact() {
  const { toast } = useToast();
  const recaptcha = useRecaptchaV2();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", subject: "", message: "", hp: "" },
  });

  const messageLen = watch("message", "").length;

  const onSubmit = async (data: ContactForm) => {
    if (!recaptcha.isSolved) {
      toast({
        title: "Verify you’re human",
        description: "Please complete the reCAPTCHA first.",
        variant: "destructive",
      });
      return;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // IMPORTANT: include captchaToken
        body: JSON.stringify({ ...data, captchaToken: recaptcha.token }),
      });
      const json = await res.json();

      if (!res.ok || !json?.ok) {
        const details = json?.details?.fieldErrors as
          | Record<keyof ContactForm, string[] | undefined>
          | undefined;

        if (details) {
          (Object.keys(details) as (keyof ContactForm)[]).forEach((k) => {
            const msg = details[k]?.[0];
            if (msg) setError(k, { type: "server", message: msg });
          });
        }

        throw new Error(json?.error || "Failed to send message.");
      }

      toast({
        title: "Message sent successfully!",
        description: "We'll get back to you shortly.",
      });
      reset();
      recaptcha.reset();
    } catch (e: any) {
      toast({
        title: "Could not send message",
        description: e?.message || "Please try again later.",
        variant: "destructive",
      });
    }
  };

  const contactInfo = [
    {
      icon: Mail,
      title: "Email Us",
      content: "v6edu.support@ipv6forum.com",
      description: "Send us an email anytime",
    },
    {
      icon: MapPin,
      title: "Visit Us",
      content: "62, Persiaran Bayan Lepas",
      description: "11900 Penang, Malaysia",
    },
    {
      icon: Clock,
      title: "Business Hours",
      content: "Monday - Friday: 9am - 6pm",
      description: "Subject to public holidays",
    },
  ];

  const faqs = [
    {
      question: "How long does certification take?",
      answer:
        "Most certificates are issued within 2–4 weeks after completing the course training and passing the exam.",
    },
    {
      question: "Are the certifications internationally recognized?",
      answer:
        "Yes, our certifications are recognized globally by leading technology companies and organizations in over 100 countries.",
    },
    {
      question: "What support is available during training?",
      answer:
        "We provide dedicated mentors and comprehensive learning resources.",
    },
    {
      question: "How often do I have to renew my certificates?",
      answer:
        "Our certifications are typically valid for 2–3 years after issue. After that, you will need to renew your certification.",
    },
  ];

  return (
    <div className="min-h-screen pt-16">
      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-br from-sky-700 to-blue-800 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-5">
              Get in Touch
            </h1>
            <p className="text-lg md:text-xl leading-relaxed">
              Have questions about our certification programs? We're here to
              help you resolve any queries or issues.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Form & Info */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Contact Form */}
            <div>
              <h2 className="text-3xl font-bold mb-8">Send us a message</h2>
              <Card className="shadow-card">
                <CardContent className="p-8">
                  <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-6"
                    noValidate
                  >
                    {/* Honeypot (hidden) */}
                    <input
                      type="text"
                      aria-hidden
                      tabIndex={-1}
                      className="hidden"
                      autoComplete="off"
                      {...register("hp")}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          placeholder="Your full name"
                          {...register("name")}
                          className={errors.name ? "border-destructive" : ""}
                          aria-invalid={!!errors.name}
                          aria-describedby={
                            errors.name ? "name-err" : undefined
                          }
                        />
                        {errors.name && (
                          <p id="name-err" className="text-sm text-destructive">
                            {errors.name.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">Email Address</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="your.email@example.com"
                          {...register("email")}
                          className={errors.email ? "border-destructive" : ""}
                          aria-invalid={!!errors.email}
                          aria-describedby={
                            errors.email ? "email-err" : undefined
                          }
                        />
                        {errors.email && (
                          <p
                            id="email-err"
                            className="text-sm text-destructive"
                          >
                            {errors.email.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="subject">Subject</Label>
                      <Input
                        id="subject"
                        placeholder="What's this about?"
                        {...register("subject")}
                        className={errors.subject ? "border-destructive" : ""}
                        aria-invalid={!!errors.subject}
                        aria-describedby={
                          errors.subject ? "subject-err" : undefined
                        }
                      />
                      {errors.subject && (
                        <p
                          id="subject-err"
                          className="text-sm text-destructive"
                        >
                          {errors.subject.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="message">Message</Label>
                      <div className="relative">
                        <Textarea
                          id="message"
                          placeholder="Tell us more about your inquiry..."
                          rows={4}
                          maxLength={MESSAGE_MAX}
                          {...register("message")}
                          className={[
                            "pr-16 pb-8 resize-y",
                            errors.message ? "border-destructive" : "",
                          ].join(" ")}
                          aria-invalid={!!errors.message}
                          aria-describedby={
                            errors.message ? "message-err" : "message-help"
                          }
                        />
                        <div
                          id="message-help"
                          className="absolute bottom-2 left-3 text-xs text-muted-foreground pointer-events-none select-none"
                        >
                          {messageLen}/{MESSAGE_MAX}
                        </div>
                      </div>
                      {errors.message && (
                        <p
                          id="message-err"
                          className="text-sm text-destructive"
                        >
                          {errors.message.message}
                        </p>
                      )}
                    </div>

                    {/* reCAPTCHA */}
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

                    <div aria-live="polite" className="sr-only">
                      {isSubmitting ? "Sending…" : ""}
                    </div>

                    <Button
                      type="submit"
                      variant="default"
                      size="lg"
                      className="w-full"
                      disabled={isSubmitting || !recaptcha.isSolved}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          Sending…
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-2" />
                          Send Message
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Contact Information */}
            <div>
              <h2 className="text-3xl font-bold mb-8">Contact Information</h2>
              <div className="space-y-6">
                {[
                  {
                    icon: Mail,
                    title: "Email Us",
                    content: "v6edu.support@ipv6forum.com",
                    description: "Send us an email anytime",
                  },
                  {
                    icon: MapPin,
                    title: "Visit Us",
                    content: "62, Persiaran Bayan Lepas",
                    description: "11900 Penang, Malaysia",
                  },
                  {
                    icon: Clock,
                    title: "Business Hours",
                    content: "Monday - Friday: 9am - 6pm",
                    description: "Subject to public holidays",
                  },
                ].map((info, index) => (
                  <Card key={index} className="shadow-card">
                    <CardContent className="p-6">
                      <div className="flex items-start space-x-4">
                        <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                          <info.icon className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg mb-1">
                            {info.title}
                          </h3>
                          <p className="text-foreground mb-1">{info.content}</p>
                          <p className="text-sm text-muted-foreground">
                            {info.description}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="relative py-20 overflow-hidden flex flex-col justify-center items-center">
        <div className="text-center mb-16 bg-white flex-1 p-4 shadow-md rounded-lg ">
          <h2 className="text-3xl lg:text-4xl font-bold mb-6 ">
            Frequently Asked Questions
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Quick answers to common questions about our certification programs.
          </p>
        </div>

        <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none">
          <div
            className="absolute inset-0 bg-center bg-cover opacity-100"
            style={{ backgroundImage: `url(${faq.src})` }}
          />
        </div>

        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              {
                question: "How long does certification take?",
                answer:
                  "Most certificates are issued within 2–4 weeks after completing the course training and passing the exam.",
              },
              {
                question: "Are the certifications internationally recognized?",
                answer:
                  "Yes, our certifications are recognized globally by leading technology companies and organizations in over 100 countries.",
              },
              {
                question: "What support is available during training?",
                answer:
                  "We provide dedicated mentors and comprehensive learning resources.",
              },
              {
                question: "How often do I have to renew my certificates?",
                answer:
                  "Our certifications are typically valid for 2–3 years after issue. After that, you will need to renew your certification.",
              },
            ].map((faq, index) => (
              <Card key={index} className="shadow-card">
                <CardContent className="p-6">
                  <h3 className="font-semibold text-lg mb-3">{faq.question}</h3>
                  <p className="text-muted-foreground">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
