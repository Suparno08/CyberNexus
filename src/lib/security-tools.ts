/* Typed client-side security engines & server API wrappers for CyberNexus */

export type VerdictLevel = "safe" | "warn" | "bad";

export interface Finding {
  t: "ok" | "warn" | "bad";
  m: string;
}

export interface UrlCheckResult {
  err?: string;
  sc?: number;
  f?: Finding[];
  host?: string;
  rd?: string;
}

export interface IpCheckResult {
  err?: string;
  pub?: boolean;
  type?: string;
  desc?: string;
  rows?: [string, string][];
}

export interface PasswordResult {
  bits: number;
  level: string;
  color: string;
  crackTime: string;
  findings: Finding[];
}

export interface SslResult {
  host: string;
  ip: string;
  authorized: boolean;
  authError: string | null;
  protocol: string;
  cipher: string;
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  daysLeft: number;
  san: string[];
  fingerprint: string;
  bits?: number;
}

export interface DnsResult {
  name: string;
  records: Record<string, string[]>;
}

export interface HeadersResult {
  status: number;
  finalUrl: string;
  score: number;
  grade: string;
  checks: { label: string; why: string; present: boolean; value: string }[];
  leaks: string[];
}

export interface WhoisResult {
  name: string;
  handle?: string;
  registrar?: string;
  created?: string;
  expires?: string;
  updated?: string;
  ageDays: number | null;
  status: string[];
  nameservers: string[];
  country?: string;
  range: string | null;
}

export interface FileRepResult {
  hash: string;
  noKey?: boolean;
  found?: boolean;
  stats?: { malicious: number; suspicious: number; harmless: number; undetected: number };
  names?: string[];
  type?: string;
  size?: number;
}

export const TOOL_IDS = [
  "url",
  "ip",
  "pw",
  "ssl",
  "dns",
  "headers",
  "hash",
  "whois",
  "file",
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

/* ---------- 1. Phishing Link Checker (local) ---------- */
const BRANDS: Record<string, string> = {
  paypal: "paypal.com",
  google: "google.com",
  microsoft: "microsoft.com",
  apple: "apple.com",
  amazon: "amazon.com",
  facebook: "facebook.com",
  netflix: "netflix.com",
  instagram: "instagram.com",
  whatsapp: "whatsapp.com",
  linkedin: "linkedin.com",
  dropbox: "dropbox.com",
  binance: "binance.com",
  sbi: "sbi.co.in",
  hdfc: "hdfcbank.com",
  icici: "icicibank.com",
};
const SHORT = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly", "rb.gy", "shorturl.at"];
const BADTLD = ["zip", "mov", "xyz", "top", "tk", "ml", "ga", "cf", "gq", "click", "work", "support", "country", "kim", "loan", "icu", "buzz", "rest"];
const WORDS = ["login", "signin", "verify", "secure", "account", "update", "password", "confirm", "banking", "wallet", "suspend", "unlock", "invoice", "payment", "recover", "alert"];
const SLD = ["co", "com", "org", "net", "gov", "ac"];

function regDomain(h: string) {
  const p = h.split(".");
  if (p.length >= 3 && p[p.length - 1].length === 2 && SLD.includes(p[p.length - 2])) {
    return p.slice(-3).join(".");
  }
  return p.slice(-2).join(".");
}

export function checkUrl(raw: string): UrlCheckResult | null {
  let s = raw.trim();
  const f: Finding[] = [];
  let sc = 0;
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "http://" + s;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { err: "That doesn’t look like a valid link." };
  }
  const add = (pts: number, m: string, t: Finding["t"]) => {
    sc += pts;
    f.push({ t, m });
  };
  const h = u.hostname.toLowerCase();
  const rd = regDomain(h);
  const tld = h.split(".").pop() || "";

  if (u.protocol === "http:") add(15, "Uses plain HTTP, so traffic is not encrypted.", "warn");
  else if (u.protocol === "https:") f.push({ t: "ok", m: "Uses HTTPS (this alone does not prove a site is safe)." });
  else add(25, "Unusual protocol: " + u.protocol, "bad");

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":") || /^0x/i.test(h)) {
    add(35, "Host is a raw IP address instead of a domain name.", "bad");
  }
  if (h.includes("xn--")) add(30, "Punycode domain: may mimic another site with look-alike characters.", "bad");
  if (u.username || u.password || s.includes("@")) {
    add(30, "Contains “@” or credentials; the real destination may be hidden.", "bad");
  }
  const sub = h.split(".").length - rd.split(".").length;
  if (sub >= 3) add(15, `Many subdomains (${sub}) are a common way to bury the real domain.`, "warn");
  if ((rd.match(/-/g) || []).length >= 2) add(12, "Several hyphens in the domain name.", "warn");
  if (BADTLD.includes(tld)) add(15, `“.${tld}” is a TLD often abused in scams.`, "warn");
  if (SHORT.includes(rd)) add(20, "URL shortener hides the final destination.", "warn");
  if (u.port && !["80", "443"].includes(u.port)) add(12, `Non-standard port ${u.port}.`, "warn");
  if (s.length > 100) add(8, `Very long URL (${s.length} characters).`, "warn");
  if (/%[0-9a-f]{2}/i.test(u.pathname + u.search) && (s.match(/%[0-9a-f]{2}/gi) || []).length > 5) {
    add(8, "Heavy percent-encoding can hide content.", "warn");
  }
  const hit = WORDS.filter((w) => (h + u.pathname).toLowerCase().includes(w));
  if (hit.length) add(Math.min(20, 6 * hit.length), `Sensitive keywords: ${hit.slice(0, 4).join(", ")}.`, "warn");

  const norm = h.replace(/1/g, "l").replace(/0/g, "o").replace(/3/g, "e").replace(/5/g, "s");
  for (const [b, real] of Object.entries(BRANDS)) {
    if ((h.includes(b) || norm.includes(b)) && rd !== real && !rd.endsWith("." + real)) {
      add(35, `Mentions “${b}” but the real domain is ${rd}, not ${real}.`, "bad");
      break;
    }
  }
  const label = rd.split(".")[0];
  if (/(^|\.)(\d)/.test(label) && /[a-z]/.test(label) && /\d/.test(label) && f.every((x) => !x.m.includes("Mentions"))) {
    add(5, "Digits mixed into the domain name.", "warn");
  }

  return { sc: Math.min(100, sc), f, host: h, rd };
}

/* ---------- 2. IP Address Checker (local) ---------- */
export function parseIPv4(s: string): number[] | null {
  const m = s.split(".");
  if (m.length !== 4) return null;
  const o: number[] = [];
  for (const x of m) {
    if (!/^(0|[1-9]\d{0,2})$/.test(x) || +x > 255) return null;
    o.push(+x);
  }
  return o;
}

export function parseIPv6(s: string): number[] | null {
  if (!/^[0-9a-f:.]+$/i.test(s) || (s.match(/::/g) || []).length > 1) return null;
  if (s.includes(".")) {
    const i = s.lastIndexOf(":");
    const v = parseIPv4(s.slice(i + 1));
    if (!v) return null;
    s = s.slice(0, i + 1) + ((v[0] << 8) | v[1]).toString(16) + ":" + ((v[2] << 8) | v[3]).toString(16);
  }
  let g: string[];
  if (s.includes("::")) {
    const [a, b] = s.split("::");
    const A = a ? a.split(":") : [];
    const B = b ? b.split(":") : [];
    if (A.length + B.length > 7) return null;
    g = [...A, ...Array(8 - A.length - B.length).fill("0"), ...B];
  } else {
    g = s.split(":");
  }
  if (g.length !== 8 || g.some((x) => !/^[0-9a-f]{1,4}$/i.test(x))) return null;
  return g.map((x) => parseInt(x, 16));
}

function classifyIPv4(o: number[]): [string, string] {
  const [a, b] = o;
  if (a === 0) return ["“This network” (0.0.0.0/8)", "Not routable."];
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) {
    return ["Private (RFC 1918)", "Used inside home and office networks; not reachable from the internet."];
  }
  if (a === 127) return ["Loopback", "Refers to your own device (localhost)."];
  if (a === 169 && b === 254) return ["Link-local (APIPA)", "Self-assigned when DHCP fails."];
  if (a === 100 && b >= 64 && b <= 127) return ["Carrier-grade NAT (100.64/10)", "Shared address space used by ISPs."];
  if (a >= 224 && a <= 239) return ["Multicast", "Used for one-to-many delivery."];
  if (a >= 240) return ["Reserved / broadcast", "Not valid as a public host address."];
  if ((a === 192 && b === 0 && o[2] === 2) || (a === 198 && b === 51 && o[2] === 100) || (a === 203 && b === 0 && o[2] === 113)) {
    return ["Documentation range", "Reserved for examples and docs."];
  }
  if (a === 192 && b === 88 && o[2] === 99) return ["6to4 relay (deprecated)", ""];
  return ["Public", "Routable on the internet. Ownership and location need a WHOIS or geo lookup."];
}

export function inspectIp(raw: string): IpCheckResult | null {
  const s = raw.trim();
  if (!s) return null;
  const o = parseIPv4(s);
  if (o) {
    const [type, desc] = classifyIPv4(o);
    const n = ((o[0] * 256 + o[1]) * 256 + o[2]) * 256 + o[3];
    const rows: [string, string][] = [
      ["Version", "IPv4"],
      ["Type", type],
      ["Class", o[0] < 128 ? "A" : o[0] < 192 ? "B" : o[0] < 224 ? "C" : o[0] < 240 ? "D (multicast)" : "E (reserved)"],
      ["Integer", String(n)],
      ["Hex", "0x" + n.toString(16).toUpperCase().padStart(8, "0")],
      ["Binary", o.map((x) => x.toString(2).padStart(8, "0")).join(".")],
      ["Reverse DNS", o.slice().reverse().join(".") + ".in-addr.arpa"],
    ];
    return { pub: type === "Public", type, desc, rows };
  }
  const g = parseIPv6(s);
  if (!g) return { err: "Not a valid IPv4 or IPv6 address. IPv4 looks like 203.0.113.7." };
  const f = g.map((x) => x.toString(16).padStart(4, "0")).join(":");
  const type = g.every((x, i) => (i < 7 ? x === 0 : x === 1))
    ? "Loopback (::1)"
    : g.every((x) => x === 0)
    ? "Unspecified (::)"
    : (g[0] & 0xffc0) === 0xfe80
    ? "Link-local (fe80::/10)"
    : (g[0] & 0xfe00) === 0xfc00
    ? "Unique local (fc00::/7)"
    : g[0] >> 8 === 0xff
    ? "Multicast (ff00::/8)"
    : g[0] === 0x2001 && g[1] === 0x0db8
    ? "Documentation (2001:db8::/32)"
    : (g[0] & 0xe000) === 0x2000
    ? "Global unicast"
    : "Other / reserved";
  const pub = type === "Global unicast";
  return {
    pub,
    type,
    desc: pub ? "Routable on the internet." : "Not a public internet address.",
    rows: [
      ["Version", "IPv6"],
      ["Type", type],
      ["Expanded", f],
      ["Reverse DNS", f.replace(/:/g, "").split("").reverse().join(".") + ".ip6.arpa"],
    ],
  };
}

/* ---------- 3. Password Strength Tester (local) ---------- */
const COMMON = ["password", "123456", "qwerty", "letmein", "admin", "welcome", "iloveyou", "abc123", "monkey", "dragon", "football", "login", "passw0rd", "111111"];

export function evaluatePassword(v: string): PasswordResult | null {
  if (!v) return null;
  let pool = 0;
  if (/[a-z]/.test(v)) pool += 26;
  if (/[A-Z]/.test(v)) pool += 26;
  if (/\d/.test(v)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(v)) pool += 32;
  let bits = v.length * Math.log2(pool || 1);
  const findings: Finding[] = [];
  const low = v.toLowerCase();
  if (COMMON.some((c) => low.includes(c))) {
    bits = Math.min(bits, 20);
    findings.push({ t: "bad", m: "Contains a very common password or pattern." });
  }
  if (/(.)\1{2,}/.test(v)) {
    bits *= 0.8;
    findings.push({ t: "warn", m: "Repeated characters weaken it." });
  }
  if (/(abc|123|qwe|asd|789)/i.test(v)) {
    bits *= 0.85;
    findings.push({ t: "warn", m: "Contains a keyboard or number sequence." });
  }
  if (v.length < 12) findings.push({ t: "warn", m: "Shorter than 12 characters. Length matters most." });
  else findings.push({ t: "ok", m: `Good length (${v.length} characters).` });
  if (pool < 62) findings.push({ t: "warn", m: "Mix in upper, lower, digits and symbols, or use a long passphrase." });

  bits = Math.round(bits);
  const secs = Math.pow(2, bits) / 2 / 1e10;
  const crackTime =
    secs < 1
      ? "instantly"
      : secs < 60
      ? `${Math.round(secs)} seconds`
      : secs < 3600
      ? `${Math.round(secs / 60)} minutes`
      : secs < 86400
      ? `${Math.round(secs / 3600)} hours`
      : secs < 3.15e7
      ? `${Math.round(secs / 86400)} days`
      : secs < 3.15e9
      ? `${Math.round(secs / 3.15e7)} years`
      : "centuries+";

  const [level, color] =
    bits < 36 ? ["Weak", "#ff6478"] : bits < 60 ? ["Fair", "#ffb95a"] : bits < 80 ? ["Strong", "#6fe3a6"] : ["Excellent", "#6fe3a6"];
  return { bits, level, color, crackTime, findings };
}

/* ---------- 4. Cryptographic Hashing (local) ---------- */
export const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");

export function md5(bytes: Uint8Array): string {
  const K: number[] = [];
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  const n = bytes.length;
  const len = (((n + 8) >> 6) + 1) << 6;
  const b = new Uint8Array(len);
  b.set(bytes);
  b[n] = 128;
  const dv = new DataView(b.buffer);
  dv.setUint32(len - 8, (n << 3) >>> 0, true);
  dv.setUint32(len - 4, Math.floor(n / 536870912), true);
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  for (let o = 0; o < len; o += 64) {
    let A = a0,
      B = b0,
      C = c0,
      D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + dv.getUint32(o + g * 4, true)) >>> 0;
      A = D;
      D = C;
      C = B;
      const s = S[(i >> 4) * 4 + (i % 4)];
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }
  const out = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((v, i) => out.setUint32(i * 4, v, true));
  return toHex(out.buffer);
}

export async function computeHashes(text: string): Promise<[string, string][]> {
  const b = new TextEncoder().encode(text);
  const rows: [string, string][] = [["MD5", md5(b)]];
  for (const alg of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const) {
    rows.push([alg, toHex(await crypto.subtle.digest(alg, b))]);
  }
  return rows;
}

/* ---------- 5. Server-backed API helper ---------- */
export async function apiFetch<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/${endpoint}?${new URLSearchParams(params)}`);
  } catch {
    throw new Error("Can’t reach the CyberNexus server. Start it with “npm start”.");
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error || `Request failed (${r.status})`);
  return json as T;
}

export function extractHost(v: string) {
  try {
    return new URL(/^[a-z]+:\/\//i.test(v) ? v : "https://" + v).hostname;
  } catch {
    return v.trim();
  }
}

export const fmtDate = (d?: string) => (d ? new Date(d).toISOString().slice(0, 10) : "");
