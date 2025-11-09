// Maps (name, type) → code prefix. If certificates.code exists, prefer that.
export function inferCertPrefix(name: string, type?: string | null): string {
  const n = (name || "").toLowerCase().trim();
  const t = (type || "").toUpperCase().trim();

  // NPE / IPv6 Network Engineer
  if (n.includes("certified network engineer")) {
    if (t === "GOLD") return "CNEG";
    if (t === "SILVER") return "CNES";
    if (t === "TRAINER") return "CNET";
  }

  // Security Engineer
  if (n.includes("certified security engineer")) {
    if (t === "GOLD") return "CSEG";
    if (t === "SILVER") return "CSES";
    if (t === "TRAINER") return "CSET";
  }

  // Network Programmer
  if (n.includes("network programmer") || n.includes("cnp6")) {
    if (t === "GOLD") return "CNPG";
    if (t === "SILVER") return "CNPS";
    if (t === "TRAINER") return "CNPT";
  }

  // System Admin
  if (n.includes("system administrator")) {
    if (t === "GOLD") return "CSAG";
    if (t === "SILVER") return "CSAS";
    if (t === "TRAINER") return "CSAT";
  }

  // Train the Trainer
  if (n.includes("train the trainer") || n.includes("certified trainer"))
    return "TTTG";

  // IoT Fundamental
  if (n.includes("iot fundamental")) {
    if (t === "SILVER") return "CIOTFS";
    if (t === "TRAINER") return "CIOTFT";
  }

  // 5G family (examples)
  if (n.includes("5g network deployment")) return "C5GNDS";
  if (n.includes("5g network engineer") && t === "SILVER") return "C5GNES";
  if (n.includes("ipv6 for management")) return "CIPV6M";
  if (n.includes("5g for management")) return "C5GM";
  if (n.includes("5g for business")) return "C5GBP";
  if (n.includes("5g for enterprise engineer")) return "C5GEE";
  if (n.includes("migration strategy for regulators")) return "CMS";

  // fallback
  return "CERT";
}

/** Build serial like: CNEG-10000000+issuedId-25 */
export function buildSerial(prefix: string, issuedId: number, issueDate: Date) {
  const yy = String(issueDate.getFullYear()).slice(-2);
  const middle = 10_000_000 + issuedId; // mimic legacy long number style
  return `${prefix}-${middle}-${yy}`;
}
