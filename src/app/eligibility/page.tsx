"use client";

import { CheckCircle, XCircle, AlertCircle, Clock, Users, Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Eligibility() {
  const engineerRequirements = [
    {
      category: "Education",
      required: true,
      items: [
        "Bachelor's degree in Computer Science, Information Technology, or related field",
        "OR equivalent professional experience (5+ years in networking)",
        "Basic understanding of network protocols and concepts"
      ]
    },
    {
      category: "Professional Experience",
      required: true,
      items: [
        "Minimum 2 years of hands-on networking experience",
        "Experience with network configuration and troubleshooting",
        "Familiarity with enterprise network environments"
      ]
    },
    {
      category: "Prerequisites",
      required: true,
      items: [
        "Complete Network Protocol Fundamentals course",
        "Pass prerequisite assessment (70% minimum score)",
        "Demonstrate basic IPv4/IPv6 knowledge"
      ]
    },
    {
      category: "Recommended",
      required: false,
      items: [
        "Industry certifications (CCNA, JNCIA, or equivalent)",
        "Experience with network security principles",
        "Familiarity with routing and switching concepts"
      ]
    }
  ];

  const atpRequirements = [
    {
      category: "Organizational Requirements",
      required: true,
      items: [
        "Legally established training organization or educational institution",
        "Minimum 3 years in operation providing technical training",
        "Qualified training facility with appropriate equipment",
        "Liability insurance coverage for training activities"
      ]
    },
    {
      category: "Instructor Qualifications",
      required: true,
      items: [
        "Lead instructor must hold Certified Engineer certification",
        "Minimum 5 years of professional networking experience",
        "Proven track record in technical instruction",
        "Fluency in local language and English (for international partners)"
      ]
    },
    {
      category: "Infrastructure",
      required: true,
      items: [
        "Dedicated training lab with modern networking equipment",
        "High-speed internet connectivity for remote participants",
        "Audio/visual equipment for effective instruction",
        "Learning management system or equivalent platform"
      ]
    },
    {
      category: "Business Requirements",
      required: true,
      items: [
        "Business license and good standing in jurisdiction",
        "Student support and administrative capabilities",
        "Quality assurance and feedback collection processes",
        "Commitment to maintain program standards and updates"
      ]
    }
  ];

  const applicationProcess = [
    {
      step: 1,
      title: "Initial Assessment",
      description: "Complete our online eligibility questionnaire and submit required documentation.",
      duration: "1-2 weeks"
    },
    {
      step: 2,
      title: "Technical Review",
      description: "Our technical team reviews your qualifications and experience.",
      duration: "2-3 weeks"
    },
    {
      step: 3,
      title: "Interview Process",
      description: "Video interview with certification committee to discuss goals and background.",
      duration: "1 week"
    },
    {
      step: 4,
      title: "Final Approval",
      description: "Receive certification eligibility decision and next steps.",
      duration: "1 week"
    }
  ];

  const exemptions = [
    {
      title: "Academic Exemption",
      description: "Advanced degree holders (Master's/PhD) in relevant fields may qualify for reduced experience requirements.",
      criteria: ["Master's degree in Computer Science, IT, or Engineering", "Academic research in networking or protocols", "Published papers or presentations in relevant areas"]
    },
    {
      title: "Industry Veteran",
      description: "Professionals with extensive experience may bypass certain prerequisite courses.",
      criteria: ["10+ years in senior networking roles", "Multiple industry certifications", "Demonstrated expertise through work portfolio"]
    },
    {
      title: "Military Experience",
      description: "Military personnel with relevant technical experience receive special consideration.",
      criteria: ["Military occupational specialty in IT/networking", "Security clearance experience", "Training or leadership roles in technical capacity"]
    }
  ];

  return (
    <div className="min-h-screen pt-16">
      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-br from-primary/5 to-accent/5">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl lg:text-5xl font-bold mb-6">
              Certification Eligibility
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Review the requirements and qualifications needed for our certification programs. 
              We ensure all candidates are well-prepared for success.
            </p>
          </div>
        </div>
      </section>

      {/* Overview Alert */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Alert className="max-w-4xl mx-auto">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Important:</strong> All requirements must be met before beginning certification programs. 
              We offer preparatory courses for candidates who need additional background knowledge.
            </AlertDescription>
          </Alert>
        </div>
      </section>

      {/* Certified Engineer Requirements */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <div className="flex items-center justify-center space-x-3 mb-4">
                <Award className="w-8 h-8 text-primary" />
                <h2 className="text-3xl lg:text-4xl font-bold">Certified Engineer</h2>
              </div>
              <p className="text-lg text-muted-foreground">
                Requirements for individual professional certification
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {engineerRequirements.map((requirement, index) => (
                <Card key={index} className="shadow-card">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center space-x-2">
                        {requirement.required ? (
                          <CheckCircle className="w-5 h-5 text-success" />
                        ) : (
                          <AlertCircle className="w-5 h-5 text-warning" />
                        )}
                        <span>{requirement.category}</span>
                      </CardTitle>
                      <Badge variant={requirement.required ? "default" : "secondary"}>
                        {requirement.required ? "Required" : "Recommended"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {requirement.items.map((item, itemIndex) => (
                        <li key={itemIndex} className="flex items-start space-x-2 text-sm">
                          <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ATP/ATeP Requirements */}
      <section className="py-20 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <div className="flex items-center justify-center space-x-3 mb-4">
                <Users className="w-8 h-8 text-primary" />
                <h2 className="text-3xl lg:text-4xl font-bold">Authorized Training Partner (ATP/ATeP)</h2>
              </div>
              <p className="text-lg text-muted-foreground">
                Requirements for organizational certification and training authorization
              </p>
            </div>

            <div className="space-y-6">
              {atpRequirements.map((requirement, index) => (
                <Card key={index} className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <CheckCircle className="w-5 h-5 text-success" />
                      <span>{requirement.category}</span>
                      <Badge variant="default">Required</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {requirement.items.map((item, itemIndex) => (
                        <div key={itemIndex} className="flex items-start space-x-2 text-sm">
                          <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Application Process */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl lg:text-4xl font-bold mb-6">Application Process</h2>
              <p className="text-lg text-muted-foreground">
                Our streamlined process ensures thorough evaluation while minimizing time to certification.
              </p>
            </div>

            <div className="space-y-8">
              {applicationProcess.map((step, index) => (
                <div key={index} className="flex items-start space-x-6">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold text-lg">
                      {step.step}
                    </div>
                  </div>
                  <div className="flex-1">
                    <Card className="shadow-card">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-xl font-semibold">{step.title}</h3>
                          <div className="flex items-center space-x-1 text-sm text-muted-foreground">
                            <Clock className="w-4 h-4" />
                            <span>{step.duration}</span>
                          </div>
                        </div>
                        <p className="text-muted-foreground">{step.description}</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Exemptions & Special Cases */}
      <section className="py-20 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl lg:text-4xl font-bold mb-6">Exemptions & Special Considerations</h2>
              <p className="text-lg text-muted-foreground">
                We recognize diverse backgrounds and may offer alternative pathways for qualified candidates.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {exemptions.map((exemption, index) => (
                <Card key={index} className="shadow-card">
                  <CardHeader>
                    <CardTitle className="text-lg">{exemption.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">{exemption.description}</p>
                    <div className="space-y-2">
                      <h4 className="font-semibold text-sm">Criteria:</h4>
                      <ul className="space-y-1">
                        {exemption.criteria.map((criterion, criterionIndex) => (
                          <li key={criterionIndex} className="flex items-start space-x-2 text-xs">
                            <div className="w-1 h-1 bg-primary rounded-full mt-1.5 flex-shrink-0"></div>
                            <span>{criterion}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

