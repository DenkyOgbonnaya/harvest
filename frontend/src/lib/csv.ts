import type { ImportFarmerRow } from "./types";

/** Parse CSV text into row objects keyed by (lowercased) header. */
function parseCsv(text: string): Record<string, string>[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"') {
          if (line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            quoted = false;
          }
        } else {
          cur += c;
        }
      } else if (c === ",") {
        out.push(cur);
        cur = "";
      } else if (c === '"') {
        quoted = true;
      } else {
        cur += c;
      }
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };

  const headers = parseLine(lines[0]).map((h) => h.toLowerCase().trim());
  return lines.slice(1).map((line) => {
    const cells = parseLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => (obj[h] = cells[i] ?? ""));
    return obj;
  });
}

/** Parse a farmers CSV into import rows, tolerating common header variants. */
export function parseFarmersCsv(text: string): ImportFarmerRow[] {
  return parseCsv(text)
    .map((r) => ({
      name: r["name"] ?? r["farmer"] ?? r["full name"] ?? "",
      phone: r["phone"] ?? r["phone number"] ?? r["msisdn"] ?? "",
      bank: r["bank"] ?? r["bank name"] ?? r["bankcode"] ?? r["bank code"] ?? "",
      accountNumber:
        r["accountnumber"] ??
        r["account number"] ??
        r["account"] ??
        r["acct"] ??
        "",
    }))
    .filter((r) => r.name || r.phone || r.accountNumber);
}

export const SAMPLE_FARMERS_CSV = `name,phone,bank,accountNumber
Amina Bello,+2348010000001,Guaranty Trust Bank,0123456781
Chidi Okoro,08020000002,Access Bank,0123456782
Funke Adeyemi,+2348010000003,Moniepoint Microfinance Bank,0123456783
`;

/** Trigger a client-side download of the sample template. */
export function downloadSampleFarmersCsv() {
  const blob = new Blob([SAMPLE_FARMERS_CSV], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "harvest-farmers-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}
