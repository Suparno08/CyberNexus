import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Link2,
  Globe,
  KeyRound,
  Lock,
  Compass,
  ShieldCheck,
  Hash,
  FileSearch,
  FolderSearch,
  CheckCircle2,
  AlertTriangle,
  OctagonX,
  Info,
  Copy,
  Check,
  ExternalLink,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { type AgentState } from "@/components/ui/particle-agent";
import {
  apiFetch,
  checkUrl,
  computeHashes,
  evaluatePassword,
  extractHost,
  fmtDate,
  inspectIp,
  parseIPv4,
  parseIPv6,
  toHex,
  type DnsResult,
  type FileRepResult,
  type Finding,
  type HeadersResult,
  type IpCheckResult,
  type PasswordResult,
  type SslResult,
  type ToolId,
  type UrlCheckResult,
  type VerdictLevel,
  type WhoisResult,
} from "@/lib/security-tools";

export interface ToolMeta {
  id: ToolId;
  label: string;
  title: string;
  shortDesc: string;
  fullDesc: string;
  mode: "local" | "server";
  icon: React.FC<{ className?: string }>;
}

export const TOOLS: ToolMeta[] = [
  {
    id: "url",
    label: "Phishing link",
    title: "Phishing link checker",
    shortDesc: "Spot risky URLs",
    fullDesc: "Paste a suspicious link. We never open it—we only inspect its structure for known warning signs.",
    mode: "local",
    icon: Link2,
  },
  {
    id: "ip",
    label: "IP checker",
    title: "IP address checker",
    shortDesc: "Type, scope, formats",
    fullDesc: "Enter an IPv4 or IPv6 address to see its type, routing scope, binary, hex, and reverse DNS.",
    mode: "local",
    icon: Globe,
  },
  {
    id: "pw",
    label: "Password tester",
    title: "Password strength tester",
    shortDesc: "Strength in bits",
    fullDesc: "Typed text is analysed locally inside your browser and never stored or sent anywhere.",
    mode: "local",
    icon: KeyRound,
  },
  {
    id: "ssl",
    label: "SSL checker",
    title: "SSL certificate checker",
    shortDesc: "Certificate and expiry",
    fullDesc: "See who issued a site’s HTTPS certificate, when it expires, and which TLS version it negotiates.",
    mode: "server",
    icon: Lock,
  },
  {
    id: "dns",
    label: "DNS lookup",
    title: "DNS lookup",
    shortDesc: "A, MX, TXT and more",
    fullDesc: "Fetch A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA records through public resolvers.",
    mode: "server",
    icon: Compass,
  },
  {
    id: "headers",
    label: "Security headers",
    title: "HTTP security headers checker",
    shortDesc: "Grade a site A–F",
    fullDesc: "Grade a site’s HTTP response headers against modern browser-hardening best practices.",
    mode: "server",
    icon: ShieldCheck,
  },
  {
    id: "hash",
    label: "Hash generator",
    title: "Hash generator",
    shortDesc: "MD5 and SHA family",
    fullDesc: "Create MD5 and SHA checksums of any text. Everything is computed locally in your browser.",
    mode: "local",
    icon: Hash,
  },
  {
    id: "whois",
    label: "WHOIS lookup",
    title: "WHOIS / domain lookup",
    shortDesc: "Who owns a domain",
    fullDesc: "Registration details for a domain or IP address, fetched over RDAP (the modern WHOIS).",
    mode: "server",
    icon: FileSearch,
  },
  {
    id: "file",
    label: "File reputation",
    title: "File reputation checker",
    shortDesc: "Check a file’s hash",
    fullDesc: "Pick a file: it’s hashed in your browser (never uploaded) and its SHA-256 is checked against VirusTotal.",
    mode: "server",
    icon: FolderSearch,
  },
];

interface VerdictProps {
  level: VerdictLevel;
  score?: React.ReactNode;
  title: string;
  subtitle?: string;
}

const VerdictBanner: React.FC<VerdictProps> = ({ level, score, title, subtitle }) => {
  const styles =
    level === "safe"
      ? "bg-emerald-400/15 border-emerald-400/40 text-emerald-100"
      : level === "warn"
      ? "bg-amber-400/15 border-amber-400/40 text-amber-100"
      : "bg-rose-400/15 border-rose-400/45 text-rose-100";

  const Icon = level === "safe" ? CheckCircle2 : level === "warn" ? AlertTriangle : OctagonX;

  return (
    <div className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm", styles)}>
      <div className="flex min-w-[44px] items-center justify-center font-display text-xl font-bold">
        {score !== undefined ? score : <Icon className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold leading-tight">{title}</div>
        {subtitle && <div className="mt-0.5 break-words text-xs leading-snug opacity-80">{subtitle}</div>}
      </div>
    </div>
  );
};

const FindingsList: React.FC<{ items: Finding[] }> = ({ items }) => (
  <ul className="mt-2.5 grid max-h-44 gap-1.5 overflow-y-auto pr-1 cn-scroll">
    {items.map((x, idx) => {
      const Icon = x.t === "ok" ? CheckCircle2 : x.t === "warn" ? AlertTriangle : OctagonX;
      const color = x.t === "ok" ? "text-emerald-300" : x.t === "warn" ? "text-amber-300" : "text-rose-300";
      return (
        <li
          key={idx}
          className="flex items-start gap-2.5 rounded-lg bg-white/[0.06] px-3 py-2 text-xs leading-relaxed text-white/90"
        >
          <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", color)} />
          <span>{x.m}</span>
        </li>
      );
    })}
  </ul>
);

const KeyValueGrid: React.FC<{ rows: [string, string | null | undefined][]; copyable?: boolean }> = ({
  rows,
  copyable = false,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const filtered = rows.filter((r): r is [string, string] => Boolean(r[1]));

  const handleCopy = (label: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  return (
    <div className="mt-2.5 grid max-h-56 grid-cols-1 gap-x-4 gap-y-2 overflow-y-auto pr-1 font-mono text-[11.5px] sm:grid-cols-[auto_1fr] sm:gap-y-1.5 cn-scroll">
      {filtered.map(([k, v]) => (
        <div key={k} className="contents">
          <span className="text-[10.5px] uppercase tracking-wider text-white/50 sm:text-[11.5px] sm:normal-case sm:tracking-normal">{k}</span>
          <span
            onClick={copyable ? () => handleCopy(k, v) : undefined}
            title={copyable ? "Click to copy" : undefined}
            className={cn(
              "break-all whitespace-pre-wrap text-white/95 flex items-start gap-1.5 pb-1.5 border-b border-white/[0.06] sm:pb-0 sm:border-0",
              copyable && "cursor-pointer hover:text-blue-300 transition-colors"
            )}
          >
            <span className="flex-1">{v}</span>
            {copyable &&
              (copiedKey === k ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300 mt-0.5" />
              ) : (
                <Copy className="h-3 w-3 shrink-0 opacity-40 mt-0.5" />
              ))}
          </span>
        </div>
      ))}
    </div>
  );
};

interface ToolWorkbenchProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  onAgentStateChange?: (state: AgentState) => void;
}

export const ToolWorkbench: React.FC<ToolWorkbenchProps> = ({
  activeTool,
  onSelectTool,
  onAgentStateChange,
}) => {
  const meta = TOOLS.find((t) => t.id === activeTool) ?? TOOLS[0];

  // Tool inputs & results
  const [urlInput, setUrlInput] = useState("");
  const [urlResult, setUrlResult] = useState<UrlCheckResult | null>(null);

  const [ipInput, setIpInput] = useState("");
  const [ipResult, setIpResult] = useState<IpCheckResult | null>(null);

  const [pwInput, setPwInput] = useState("");
  const [pwResult, setPwResult] = useState<PasswordResult | null>(null);

  const [hashInput, setHashInput] = useState("");
  const [hashRows, setHashRows] = useState<[string, string][]>([]);

  const [sslInput, setSslInput] = useState("");
  const [sslResult, setSslResult] = useState<SslResult | null>(null);

  const [dnsInput, setDnsInput] = useState("");
  const [dnsResult, setDnsResult] = useState<DnsResult | null>(null);

  const [hdrInput, setHdrInput] = useState("");
  const [hdrResult, setHdrResult] = useState<HeadersResult | null>(null);

  const [whoisInput, setWhoisInput] = useState("");
  const [whoisResult, setWhoisResult] = useState<WhoisResult | null>(null);

  const [fileState, setFileState] = useState<{
    name: string;
    size: number;
    data?: FileRepResult;
    err?: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Reset transient error when switching tabs
  useEffect(() => {
    setApiError(null);
    onAgentStateChange?.("idle");
  }, [activeTool, onAgentStateChange]);

  // Live local checks
  const runUrl = (val: string) => {
    const res = checkUrl(val);
    setUrlResult(res);
    if (!res || res.err) {
      onAgentStateChange?.(res?.err ? "warn" : "idle");
      return;
    }
    const sc = res.sc ?? 0;
    onAgentStateChange?.(sc >= 50 ? "bad" : sc >= 20 ? "warn" : "safe");
  };

  const runIp = (val: string) => {
    const res = inspectIp(val);
    setIpResult(res);
    if (!res || res.err) {
      onAgentStateChange?.(res?.err ? "warn" : "idle");
      return;
    }
    onAgentStateChange?.(res.pub ? "warn" : "safe");
  };

  const runPw = (val: string) => {
    setPwInput(val);
    const res = evaluatePassword(val);
    setPwResult(res);
    if (!res) onAgentStateChange?.("idle");
    else onAgentStateChange?.(res.bits < 36 ? "bad" : res.bits < 60 ? "warn" : "safe");
  };

  const runHash = async (val: string) => {
    setHashInput(val);
    if (!val) {
      setHashRows([]);
      onAgentStateChange?.("idle");
      return;
    }
    onAgentStateChange?.("analyzing");
    const rows = await computeHashes(val);
    setHashRows(rows);
    onAgentStateChange?.("safe");
  };

  // Server-backed checks
  const runServerCheck = async <T,>(
    endpoint: string,
    params: Record<string, string>,
    onSuccess: (data: T) => AgentState
  ) => {
    setLoading(true);
    setApiError(null);
    onAgentStateChange?.("analyzing");
    try {
      const data = await apiFetch<T>(endpoint, params);
      const nextState = onSuccess(data);
      onAgentStateChange?.(nextState);
    } catch (e) {
      setApiError(e instanceof Error ? e.message : "Check failed.");
      onAgentStateChange?.("bad");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 150e6) {
      setFileState({ name: file.name, size: file.size, err: "File exceeds the 150 MB client-side limit." });
      onAgentStateChange?.("warn");
      return;
    }
    setLoading(true);
    setApiError(null);
    onAgentStateChange?.("analyzing");
    try {
      const h = toHex(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
      const data = await apiFetch<FileRepResult>("file", { hash: h });
      setFileState({ name: file.name, size: file.size, data });
      if (data.noKey || !data.found) onAgentStateChange?.("warn");
      else if (data.stats) {
        const bad = data.stats.malicious + data.stats.suspicious;
        onAgentStateChange?.(bad > 3 ? "bad" : bad > 0 ? "warn" : "safe");
      }
    } catch (err) {
      setFileState({ name: file.name, size: file.size, err: err instanceof Error ? err.message : "Hashing failed." });
      onAgentStateChange?.("bad");
    } finally {
      setLoading(false);
    }
  };

  const renderInputBar = (
    placeholder: string,
    value: string,
    onChange: (v: string) => void,
    buttonText: string,
    onSubmit: () => void
  ) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] pl-4 pr-1.5 transition focus-within:border-blue-400/60 focus-within:ring-4 focus-within:ring-blue-500/20"
    >
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="flex-1 min-w-0 bg-transparent font-mono text-base text-white outline-none placeholder:text-white/35 sm:text-[13px]"
      />
      <button
        type="submit"
        disabled={loading}
        className="h-8 shrink-0 rounded-full bg-cobalt px-4 text-xs font-medium text-white transition hover:scale-[1.03] hover:bg-blue-500 disabled:opacity-50"
      >
        {loading ? "Scanning…" : buttonText}
      </button>
    </form>
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden text-white">
      {/* Atmospheric Mist + Grain background */}
      <div className="cn-mist" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="cn-grain" aria-hidden="true" />

      {/* Console Top Chrome */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5 md:px-6">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-400/80" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-300/80" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400/80" />
          <span className="ml-1.5 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-white/60 sm:ml-2 sm:text-[11px] sm:tracking-[0.14em]">
            <span className="sm:hidden">cybernexus</span>
            <span className="hidden sm:inline">cybernexus // command console</span>
          </span>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/75">
          {meta.mode === "local" ? "● Runs locally" : "● Server API"}
        </span>
      </div>

      {/* Console Tab Bar: pinned outside scroll body so tabs are never clipped */}
      <div className="relative z-10 shrink-0 px-3 pt-3 sm:px-4 sm:pt-4 md:px-6 md:pt-5">
        <div
          role="tablist"
          aria-label="Cybersecurity tools"
          className="cn-glass cn-no-scrollbar flex flex-nowrap gap-1 overflow-x-auto rounded-2xl p-1.5 sm:flex-wrap sm:overflow-visible snap-x"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = t.id === activeTool;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTool(t.id)}
                className={cn(
                  "flex shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium transition sm:py-1.5",
                  active
                    ? "bg-white text-[#0e1830] shadow-sm"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Scrollable Tool Body */}
      <div className="relative z-10 flex flex-1 flex-col overflow-y-auto p-3 sm:p-4 md:p-6 cn-scroll" style={{ WebkitOverflowScrolling: "touch" }}>

        {/* Active Tool Panel */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTool}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="cn-glass flex-1 rounded-2xl p-4 md:p-5"
          >
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold tracking-tight md:text-xl">
                  {meta.title}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-white/65 md:text-[13px]">
                  {meta.fullDesc}
                </p>
              </div>
              {activeTool === "url" && (
                <button
                  type="button"
                  onClick={() => {
                    const demo = "https://secure-paypa1-login.example.xyz/verify?account=update";
                    setUrlInput(demo);
                    runUrl(demo);
                  }}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-blue-200 transition hover:bg-white/10"
                >
                  Try phishing sample
                </button>
              )}
              {activeTool === "ip" && (
                <button
                  type="button"
                  onClick={() => {
                    const demo = "192.168.1.10";
                    setIpInput(demo);
                    runIp(demo);
                  }}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-blue-200 transition hover:bg-white/10"
                >
                  Try sample IP
                </button>
              )}
            </div>

            {/* TOOL 1: Phishing URL */}
            {activeTool === "url" && (
              <>
                {renderInputBar(
                  "https://secure-paypa1-login.example.com/verify",
                  urlInput,
                  (v) => {
                    setUrlInput(v);
                    if (v.includes(".")) runUrl(v);
                    else {
                      setUrlResult(null);
                      onAgentStateChange?.("idle");
                    }
                  },
                  "Analyse",
                  () => runUrl(urlInput)
                )}
                {urlResult && (
                  <div className="mt-3.5">
                    {urlResult.err ? (
                      <VerdictBanner level="warn" title={urlResult.err} />
                    ) : (
                      <>
                        <VerdictBanner
                          level={(urlResult.sc ?? 0) >= 50 ? "bad" : (urlResult.sc ?? 0) >= 20 ? "warn" : "safe"}
                          score={urlResult.sc}
                          title={
                            (urlResult.sc ?? 0) >= 50
                              ? "Likely phishing"
                              : (urlResult.sc ?? 0) >= 20
                              ? "Suspicious"
                              : "No obvious red flags"
                          }
                          subtitle={`Real domain read as ${urlResult.rd} · Score 0–100 (higher is riskier)`}
                        />
                        {urlResult.f && <FindingsList items={urlResult.f} />}
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            {/* TOOL 2: IP Checker */}
            {activeTool === "ip" && (
              <>
                {renderInputBar(
                  "192.168.1.10 or 2001:db8::1",
                  ipInput,
                  (v) => {
                    setIpInput(v);
                    const t = v.trim();
                    if (parseIPv4(t) || parseIPv6(t)) runIp(t);
                    else setIpResult(null);
                  },
                  "Inspect",
                  () => runIp(ipInput)
                )}
                {ipResult && (
                  <div className="mt-3.5">
                    {ipResult.err ? (
                      <VerdictBanner level="warn" title={ipResult.err} />
                    ) : (
                      <>
                        <VerdictBanner
                          level={ipResult.pub ? "warn" : "safe"}
                          title={ipResult.type ?? ""}
                          subtitle={ipResult.desc}
                        />
                        {ipResult.rows && <KeyValueGrid rows={ipResult.rows} copyable />}
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            {/* TOOL 3: Password Strength */}
            {activeTool === "pw" && (
              <>
                <div className="flex h-11 items-center rounded-full border border-white/15 bg-white/[0.06] px-4 focus-within:border-blue-400/60 focus-within:ring-4 focus-within:ring-blue-500/20">
                  <input
                    value={pwInput}
                    onChange={(e) => runPw(e.target.value)}
                    placeholder="Try a passphrase like correct-horse-battery-staple..."
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 bg-transparent font-mono text-base text-white outline-none placeholder:text-white/35 sm:text-[13px]"
                  />
                </div>
                {!pwResult ? (
                  <p className="mt-3 text-xs text-white/50">Start typing to estimate entropy and crack resistance.</p>
                ) : (
                  <div className="mt-3.5">
                    <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm">
                      <span className="min-w-[44px] font-display text-xl font-bold" style={{ color: pwResult.color }}>
                        {pwResult.bits}
                      </span>
                      <div>
                        <div className="font-semibold">
                          {pwResult.level} · ~{pwResult.bits} bits of entropy
                        </div>
                        <div className="text-xs text-white/65">
                          Offline guessing at 10B tries/sec: {pwResult.crackTime}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (pwResult.bits / 90) * 100)}%`,
                          backgroundColor: pwResult.color,
                        }}
                      />
                    </div>
                    <FindingsList items={pwResult.findings} />
                  </div>
                )}
              </>
            )}

            {/* TOOL 4: SSL Certificate */}
            {activeTool === "ssl" && (
              <>
                {renderInputBar("example.com", sslInput, setSslInput, "Check", () => {
                  if (!sslInput.trim()) return;
                  runServerCheck<SslResult>("ssl", { host: extractHost(sslInput) }, (d) => {
                    setSslResult(d);
                    return d.daysLeft < 0 || !d.authorized ? "bad" : d.daysLeft < 14 ? "warn" : "safe";
                  });
                })}
                {apiError && (
                  <div className="mt-3.5">
                    <VerdictBanner level="bad" title="Couldn’t complete the check" subtitle={apiError} />
                  </div>
                )}
                {sslResult && !apiError && (
                  <div className="mt-3.5">
                    <VerdictBanner
                      level={
                        sslResult.daysLeft < 0 || !sslResult.authorized
                          ? "bad"
                          : sslResult.daysLeft < 14
                          ? "warn"
                          : "safe"
                      }
                      title={
                        sslResult.daysLeft < 0
                          ? "Certificate expired"
                          : !sslResult.authorized
                          ? "Certificate not trusted"
                          : sslResult.daysLeft < 14
                          ? "Expires very soon"
                          : "Valid certificate"
                      }
                      subtitle={
                        sslResult.daysLeft < 0
                          ? `${-sslResult.daysLeft} days ago`
                          : !sslResult.authorized
                          ? sslResult.authError ?? undefined
                          : `${sslResult.daysLeft} days left`
                      }
                    />
                    <KeyValueGrid
                      copyable
                      rows={[
                        ["Issued to", sslResult.subject],
                        ["Issuer", sslResult.issuer],
                        ["Valid from", fmtDate(sslResult.validFrom)],
                        ["Valid until", fmtDate(sslResult.validTo)],
                        ["Protocol", sslResult.protocol],
                        ["Cipher", sslResult.cipher],
                        ["Key size", sslResult.bits ? `${sslResult.bits} bits` : undefined],
                        [
                          "Alt names",
                          sslResult.san.length > 6
                            ? `${sslResult.san.slice(0, 6).join("\n")}\n+${sslResult.san.length - 6} more`
                            : sslResult.san.join("\n"),
                        ],
                        ["SHA-256", sslResult.fingerprint],
                        ["Server IP", sslResult.ip],
                      ]}
                    />
                  </div>
                )}
              </>
            )}

            {/* TOOL 5: DNS Lookup */}
            {activeTool === "dns" && (
              <>
                {renderInputBar("example.com", dnsInput, setDnsInput, "Lookup", () => {
                  if (!dnsInput.trim()) return;
                  runServerCheck<DnsResult>("dns", { name: extractHost(dnsInput) }, (d) => {
                    setDnsResult(d);
                    return Object.keys(d.records).length ? "safe" : "warn";
                  });
                })}
                {apiError && (
                  <div className="mt-3.5">
                    <VerdictBanner level="bad" title="Couldn’t complete the lookup" subtitle={apiError} />
                  </div>
                )}
                {dnsResult && !apiError && (
                  <div className="mt-3.5">
                    {(() => {
                      const entries = Object.entries(dnsResult.records);
                      if (!entries.length) {
                        return <VerdictBanner level="warn" title="No records found" subtitle="Check the domain spelling." />;
                      }
                      const hasSpf = (dnsResult.records.TXT || []).join(" ").toLowerCase().includes("v=spf1");
                      const missingSpf = Boolean(dnsResult.records.MX && !hasSpf);
                      return (
                        <>
                          <VerdictBanner
                            level={missingSpf ? "warn" : "safe"}
                            title={`${entries.length} record types found`}
                            subtitle={
                              missingSpf
                                ? "MX records found but no SPF record (email spoofing risk)."
                                : hasSpf
                                ? "SPF record present."
                                : undefined
                            }
                          />
                          <KeyValueGrid copyable rows={entries.map(([k, v]) => [k, v.join("\n")])} />
                        </>
                      );
                    })()}
                  </div>
                )}
              </>
            )}

            {/* TOOL 6: Security Headers */}
            {activeTool === "headers" && (
              <>
                {renderInputBar("https://example.com", hdrInput, setHdrInput, "Scan", () => {
                  if (!hdrInput.trim()) return;
                  runServerCheck<HeadersResult>("headers", { url: hdrInput }, (d) => {
                    setHdrResult(d);
                    return d.score >= 75 ? "safe" : d.score >= 45 ? "warn" : "bad";
                  });
                })}
                {apiError && (
                  <div className="mt-3.5">
                    <VerdictBanner level="bad" title="Couldn’t scan headers" subtitle={apiError} />
                  </div>
                )}
                {hdrResult && !apiError && (
                  <div className="mt-3.5">
                    <VerdictBanner
                      level={hdrResult.score >= 75 ? "safe" : hdrResult.score >= 45 ? "warn" : "bad"}
                      score={hdrResult.grade}
                      title={`${hdrResult.score}/100 · HTTP ${hdrResult.status}`}
                      subtitle={hdrResult.finalUrl}
                    />
                    <ul className="mt-2.5 grid max-h-48 gap-1.5 overflow-y-auto pr-1 cn-scroll">
                      {hdrResult.checks.map((c) => (
                        <li
                          key={c.label}
                          className="flex items-start gap-2.5 rounded-lg bg-white/[0.06] px-3 py-2 text-xs text-white/90"
                        >
                          {c.present ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                          )}
                          <span>
                            <strong>{c.label}</strong> — {c.present ? c.value.slice(0, 90) : `missing. ${c.why}`}
                          </span>
                        </li>
                      ))}
                      {hdrResult.leaks.map((l) => (
                        <li
                          key={l}
                          className="flex items-start gap-2.5 rounded-lg bg-white/[0.05] px-3 py-2 text-xs text-white/75"
                        >
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-300" />
                          <span>Exposes {l}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}

            {/* TOOL 7: Hash Generator */}
            {activeTool === "hash" && (
              <>
                <div className="flex h-11 items-center rounded-full border border-white/15 bg-white/[0.06] px-4 focus-within:border-blue-400/60 focus-within:ring-4 focus-within:ring-blue-500/20">
                  <input
                    value={hashInput}
                    onChange={(e) => runHash(e.target.value)}
                    placeholder="Type or paste text to hash locally..."
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 bg-transparent font-mono text-base text-white outline-none placeholder:text-white/35 sm:text-[13px]"
                  />
                </div>
                {hashRows.length > 0 ? (
                  <>
                    <KeyValueGrid rows={hashRows} copyable />
                    <p className="mt-2.5 text-[11px] text-white/45">
                      Click any digest to copy. MD5 and SHA-1 are deprecated for security—prefer SHA-256 or stronger.
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-xs text-white/50">Instant MD5, SHA-1, SHA-256, SHA-384, and SHA-512 output.</p>
                )}
              </>
            )}

            {/* TOOL 8: WHOIS / RDAP */}
            {activeTool === "whois" && (
              <>
                {renderInputBar("example.com or 8.8.8.8", whoisInput, setWhoisInput, "Look up", () => {
                  if (!whoisInput.trim()) return;
                  runServerCheck<WhoisResult>("whois", { q: extractHost(whoisInput) }, (d) => {
                    setWhoisResult(d);
                    return d.ageDays != null && d.ageDays < 30 ? "warn" : "safe";
                  });
                })}
                {apiError && (
                  <div className="mt-3.5">
                    <VerdictBanner level="bad" title="WHOIS lookup failed" subtitle={apiError} />
                  </div>
                )}
                {whoisResult && !apiError && (
                  <div className="mt-3.5">
                    {whoisResult.ageDays != null && (
                      <VerdictBanner
                        level={whoisResult.ageDays < 30 ? "warn" : "safe"}
                        title={whoisResult.ageDays < 30 ? "Very new domain" : "Established domain"}
                        subtitle={`${whoisResult.ageDays} days old${whoisResult.ageDays < 30 ? " · New domains are common in phishing." : ""}`}
                      />
                    )}
                    <KeyValueGrid
                      copyable
                      rows={[
                        ["Name", whoisResult.name],
                        ["Registrar", whoisResult.registrar],
                        ["Created", fmtDate(whoisResult.created)],
                        ["Expires", fmtDate(whoisResult.expires)],
                        ["Updated", fmtDate(whoisResult.updated)],
                        ["Status", whoisResult.status.join("\n")],
                        ["Nameservers", whoisResult.nameservers.join("\n")],
                        ["Range", whoisResult.range],
                        ["Country", whoisResult.country],
                        ["Handle", whoisResult.handle],
                      ]}
                    />
                  </div>
                )}
              </>
            )}

            {/* TOOL 9: File Reputation */}
            {activeTool === "file" && (
              <>
                <label className="flex cursor-pointer items-center justify-center gap-3 rounded-2xl border border-dashed border-white/25 bg-white/[0.04] px-4 py-6 text-sm text-white/80 transition hover:border-blue-400/60 hover:bg-white/[0.07]">
                  <Upload className="h-5 w-5 text-blue-300" />
                  <span>{loading ? "Hashing file locally…" : "Choose a file to hash locally (never uploaded)"}</span>
                  <input type="file" onChange={handleFile} className="hidden" />
                </label>
                {fileState && (
                  <div className="mt-3.5">
                    {fileState.err ? (
                      <VerdictBanner level="bad" title="Check failed" subtitle={fileState.err} />
                    ) : fileState.data ? (
                      <>
                        {(() => {
                          const d = fileState.data;
                          if (d.noKey) {
                            return (
                              <VerdictBanner
                                level="warn"
                                title="Hash ready — no VirusTotal key set"
                                subtitle="Set VT_API_KEY on the server for automatic lookups, or open on VirusTotal below."
                              />
                            );
                          }
                          if (!d.found || !d.stats) {
                            return (
                              <VerdictBanner
                                level="warn"
                                title="Never seen by VirusTotal"
                                subtitle="Unknown doesn’t guarantee safe. Proceed with caution."
                              />
                            );
                          }
                          const bad = d.stats.malicious + d.stats.suspicious;
                          return (
                            <VerdictBanner
                              level={bad > 3 ? "bad" : bad > 0 ? "warn" : "safe"}
                              title={bad ? `${bad} engines flagged this file` : "No engines flagged this file"}
                              subtitle={`${d.stats.harmless + d.stats.undetected} engines found nothing`}
                            />
                          );
                        })()}
                        <KeyValueGrid
                          copyable
                          rows={[
                            ["File", fileState.name],
                            ["Size", `${fileState.size} bytes`],
                            ["Type", fileState.data.type],
                            ["SHA-256", fileState.data.hash],
                          ]}
                        />
                        <a
                          href={`https://www.virustotal.com/gui/file/${fileState.data.hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-blue-300 hover:underline"
                        >
                          Open on VirusTotal <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </>
                    ) : null}
                  </div>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
