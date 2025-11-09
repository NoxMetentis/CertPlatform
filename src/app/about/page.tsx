"use client";

import bg from "@/assets/Mission.png";
import { CheckCircle } from "lucide-react";
export default function About() {
  const stats = [
    { number: "1700+", label: "Certified Professionals" },
    { number: "140+", label: "Countries Worldwide" },
    { number: "20+", label: "International Institutional Partners" },
    { number: "20+", label: "Accredited Courses" },
  ];
  {
  }

  return (
    <div className="min-h-screen pt-16">
      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-br from-sky-700 to-blue-800 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-5">
              About Our Certification Program
            </h1>
            <p className="text-lg md:text-xl text-white leading-relaxed">
              We deliver accredited IPv6 and 5G training and certifications that
              turn open standards into practical skills. In partnership with
              universities, research networks, vendors, and training
              specialists, we offer 20+ courses and recognize engineers with
              globally trusted credentials.
            </p>
          </div>
        </div>
      </section>

      {/* Mission Statement */}
      <section className="relative py-20 overflow-hidden">
        {/* background: right-side masked image + soft brand tint */}
        <div
          className="absolute inset-y-0 right-0 w-1/2 opacity-80 rounded-sm"
          style={{
            backgroundImage: `url(${bg.src})`,
            backgroundSize: "cover",
            backgroundPosition: "right",
            // Fallback shape (works everywhere)
            clipPath: "polygon(5% 0, 100% 0, 100% 100%, 5% 100%)",
            // Prefer mask when available (smoother edge)

            filter: "grayscale(10%)",
          }}
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-l from-background via-background/95 to-transparent" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            {/* heading with subtle accent */}

            {/* two-column layout on lg, readable single column on mobile */}
            <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
              <div>
                <h2 className="relative text-center text-3xl lg:text-4xl font-bold mb-12">
                  <span className="relative inline-block px-4 py-2 bg-white shadow-sm rounded-sm">
                    Our Mission
                  </span>
                </h2>
                <div className="bg-white shadow-sm p-4 relative rounded-md">
                  <p className="text-lg text-muted-foreground leading-relaxed mb-4">
                    The IPv6 Forum Education Program is a non-profit initiative
                    advancing IPv6 and 5G adoption through accredited training,
                    certifications, and deployment guides. Backed by global
                    vendors, experts, and research networks, our mission is to
                    build a secure next-generation Internet and expand access to
                    knowledge worldwide.
                  </p>
                  <p className="text-lg text-muted-foreground leading-relaxed mb-4">
                    Through our Education Logo Program, we support Authorised
                    Training Providers and certify engineers with thousands
                    already recognized globally.
                  </p>
                  <ul className="mt-4 space-y-2 text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>
                        20+ courses covering IPv6 networking, security,
                        programming, IoT, and 5G.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>
                        Programs led by seasoned industry and academic
                        professionals.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              <div></div>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      {/* <section className="py-20 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold mb-6">
              Our Core Values
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              The principles that guide our mission to advance professional
              education worldwide.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {values.map((value, index) => (
              <Card
                key={index}
                className="shadow-card border-card-border text-center"
              >
                <CardContent className="p-8">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <value.icon className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-4">{value.title}</h3>
                  <p className="text-muted-foreground">{value.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section> */}
      {/*Divider*/}
      <div className="relative h-[2px] my-1">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-sky-600/30 to-transparent" />
      </div>
      {/* Impact & Statistics */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold mb-6">Our Impact</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              The numbers that demonstrate our commitment to professional
              excellence and global reach.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h3 className="text-2xl font-bold mb-6">
                Growing Global Network
              </h3>
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <CheckCircle className="w-6 h-6 text-success mt-0.5" />
                  <div>
                    <h4 className="font-semibold">Industry Recognition</h4>
                    <p className="text-muted-foreground">
                      Our certifications are recognized by leading technology
                      companies and organizations worldwide.
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <CheckCircle className="w-6 h-6 text-success mt-0.5" />
                  <div>
                    <h4 className="font-semibold">Academic Partnerships</h4>
                    <p className="text-muted-foreground">
                      Collaborating with certified training partners and
                      institutions for course delivery.
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <CheckCircle className="w-6 h-6 text-success mt-0.5" />
                  <div>
                    <h4 className="font-semibold">
                      Wide Range of Certification Options
                    </h4>
                    <p className="text-muted-foreground">
                      Our program offers multiple certification paths to suit
                      different career goals and expertise levels.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl p-8 shadow-md">
              <h3 className="text-2xl font-bold mb-6 text-center">
                Key Statistics
              </h3>
              <section className="py-16 ">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-8">
                    {stats.map((stat) => (
                      <div key={stat.label} className="text-center">
                        <div className="text-3xl lg:text-4xl font-bold text-primary mb-2">
                          {stat.number}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </section>

      {/* Timeline */}
      {/* <section className="py-20 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold mb-6">Our Journey</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Key milestones in our mission to advance professional education
              and certification standards.
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            <div className="relative">
              
              <div className="absolute left-1/2 transform -translate-x-0.5 w-0.5 h-full bg-border"></div>

              <div className="space-y-12">
                {milestones.map((milestone, index) => (
                  <div
                    key={index}
                    className={`flex items-center ${
                      index % 2 === 0 ? "justify-start" : "justify-end"
                    }`}
                  >
                    <div
                      className={`w-full max-w-md ${
                        index % 2 === 0 ? "pr-8 text-right" : "pl-8"
                      }`}
                    >
                      <Card className="shadow-card">
                        <CardContent className="p-6">
                          <div className="text-2xl font-bold text-primary mb-2">
                            {milestone.year}
                          </div>
                          <h3 className="text-lg font-semibold mb-2">
                            {milestone.achievement}
                          </h3>
                          <p className="text-muted-foreground">
                            {milestone.description}
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                   
                    <div className="absolute left-1/2 transform -translate-x-1/2 w-4 h-4 bg-primary rounded-full border-4 border-background"></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section> */}
    </div>
  );
}
