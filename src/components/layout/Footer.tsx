import logo from "@/assets/IPv6logo.jpg";
import { Mail } from "lucide-react"; // example icons if you use any
import Image from "next/image";
import Link from "next/link";

const navigation = [
  { name: "Home", href: "/" },
  { name: "About Us", href: "/about" },
  { name: "Courses", href: "/courses" },
  // { name: "Eligibility", href: "/eligibility" },
  { name: "Certified Engineers", href: "/certified-engineers" },
  { name: "Certified ATP/ATeP", href: "/certified-atp-atep" },
  { name: "Events", href: "/events" },
  { name: "Contact", href: "/contact" },
];

export function Footer() {
  return (
    <div className="border-t bg-slate-100">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 bg-slate-100 ">
        {/* Brand */}
        <div className="col-span-1 md:col-span-2">
          <Link href="/" className="mb-4 flex items-center space-x-2">
            <div
              className={`
              relative rounded-4xl overflow-hidden
              ring-1 ring-offset-2 ring-offset-background
              ring-sky-600
              bg-white/90
              h-11  w-11
            `}
            >
              <Image
                src={logo}
                alt="IPV6 Forum Education"
                fill
                priority
                className="object-contain"
              />
            </div>
            <span className="text-xl font-bold text-sky-700">
              IPv6Forum Education
            </span>
          </Link>
          <p className="text-sm text-muted-foreground">
            Advancing IPv6 education and certification standards worldwide.
          </p>
        </div>

        {/* Nav */}
        <div>
          <h4 className="mb-3 text-sm font-semibold">Navigation</h4>
          <ul className="space-y-2">
            {navigation.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-sm text-foreground hover:text-primary"
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact / Social (example) */}
        <div>
          <h4 className="mb-3 text-sm font-semibold">Get in touch</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <a
                href="mailto:v6edu.support@ipv6forum.com"
                className="hover:text-primary inline-flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                v6edu.support@ipv6forum.com
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} IPv6 Education Certification Logo
          Program . All rights reserved.
        </div>
      </div>
    </div>
  );
}
