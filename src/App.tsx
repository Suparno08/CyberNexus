import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Shield,
  ArrowUpRight,
  Sun,
  Moon,
  Plus,
  Minus,
  BookOpen,
  HelpCircle,
} from "lucide-react";
import { HeroScrollShowcase } from "@/components/HeroScrollShowcase";
import { TOOLS } from "@/components/ToolWorkbench";
import { GlassFilter, GlassDock, GlassButton } from "@/components/ui/liquid-glass";
import { LiquidGlassTabBar } from "@/components/ui/liquid-glass-tab-bar";
import { type ToolId } from "@/lib/security-tools";

const WHY_CARDS = [
  {
    code: "A",
    title: "Private by design",
    body: "Link, IP, password, and hash checks execute inside your browser. Files are hashed locally and never uploaded.",
  },
  {
    code: "B",
    title: "Plain-English verdicts",
    body: "Green, amber, or red—paired with the exact structural signals we noticed and why each one matters.",
  },
  {
    code: "C",
    title: "Nine tools, one console",
    body: "From TLS certificates and DNS records to RDAP WHOIS and file reputation, unified in one smooth workbench.",
  },
];

const LEARN_CARDS: {
  num: string;
  title: string;
  body: string;
  cta?: string;
  tool?: ToolId;
}[] = [
  {
    num: "01",
    title: "Read the real domain",
    body: "Only the part right before the final dot-ending counts. In paypal.com.secure-login.xyz, the real site is secure-login.xyz.",
    cta: "Try the link checker →",
    tool: "url",
  },
  {
    num: "02",
    title: "Watch for look-alikes",
    body: "paypa1 uses a digit one, and rn mimics m. Scammers register near-copies of trusted brands to fool quick glances.",
    cta: "Test a suspicious link →",
    tool: "url",
  },
  {
    num: "03",
    title: "Distrust urgency",
    body: "“Account suspended”, “act within 24 hours”, “you won”. Emotional pressure is the oldest phishing lever.",
  },
  {
    num: "04",
    title: "Don’t trust the padlock alone",
    body: "HTTPS only guarantees the pipe is encrypted—attackers issue free TLS certificates on fake domains every day.",
    cta: "Inspect a certificate →",
    tool: "ssl",
  },
  {
    num: "05",
    title: "Check how old the domain is",
    body: "Phishing kits are often spun up hours ago. A brand-new domain claiming to be your bank is a major red flag.",
    cta: "Look up a domain →",
    tool: "whois",
  },
  {
    num: "06",
    title: "Go direct",
    body: "Don’t click embedded links. Open the official site or app yourself, or type the address manually.",
  },
];

const FAQS = [
  {
    q: "Does a clean result mean a link is safe?",
    a: "No. CyberNexus reads a link’s structure and registration details for warning signs. It can’t inspect page content or live threat feeds—treat results as a second opinion.",
  },
  {
    q: "Are my files uploaded anywhere?",
    a: "No. Files are hashed entirely inside your browser via Web Crypto. Only the SHA-256 fingerprint is queried on VirusTotal (when VT_API_KEY is configured on the server).",
  },
  {
    q: "Which tools need the Node.js server?",
    a: "SSL checker, DNS lookup, security headers, WHOIS lookup, and file reputation use the zero-dependency CyberNexus backend. Link, IP, password, and hash tools work offline.",
  },
  {
    q: "A server-backed tool says it can’t reach the backend. What now?",
    a: "Build and run with “npm run start:build” (or run “npm start” alongside “npm run dev” during development) and visit http://localhost:3000.",
  },
  {
    q: "Is MD5 safe to use?",
    a: "Not for security. MD5 and SHA-1 are vulnerable to collisions. Always prefer SHA-256 or SHA-512 for integrity or authentication.",
  },
];

export default function App() {
  const [dark, setDark] = useState(true);
  const [activeTool, setActiveTool] = useState<ToolId>("url");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [navTab, setNavTab] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  // Keep the floating Liquid Glass Tab Bar synced with scroll position
  useEffect(() => {
    const sections = ["tools", "learn", "faq"];
    const elements = sections
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          const idx = sections.indexOf(visible[0].target.id);
          if (idx !== -1) setNavTab(idx);
        }
      },
      { rootMargin: "-25% 0px -45% 0px", threshold: [0.1, 0.3, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleTabBarChange = (idx: number) => {
    setNavTab(idx);
    const targetId = ["tools", "learn", "faq"][idx];
    document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToTool = (id: ToolId) => {
    setActiveTool(id);
    setNavTab(0);
    document.getElementById("tools")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div id="top" className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <GlassFilter />
      {/* Sticky Glass Navbar */}
      <header className="sticky top-3 z-50 mx-3 flex items-center justify-between gap-4 rounded-full border border-border/60 bg-background/75 px-3 py-2 backdrop-blur-xl sm:mx-5 sm:px-4">
        <a href="#top" className="flex items-center gap-2.5 font-display text-[17px] font-extrabold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-sky-300 via-cobalt to-indigo-900 shadow-lg shadow-cobalt/40">
            <Shield className="h-4 w-4 text-white" />
          </span>
          CyberNexus
        </a>

        <nav className="hidden items-center gap-1 md:flex">
          <a href="#tools" className="rounded-full px-3.5 py-1.5 text-sm text-foreground/75 transition hover:bg-secondary hover:text-foreground">
            Tools
          </a>
          <a href="#why" className="rounded-full px-3.5 py-1.5 text-sm text-foreground/75 transition hover:bg-secondary hover:text-foreground">
            Why CyberNexus
          </a>
          <a href="#learn" className="rounded-full px-3.5 py-1.5 text-sm text-foreground/75 transition hover:bg-secondary hover:text-foreground">
            Learn
          </a>
          <a href="#faq" className="rounded-full px-3.5 py-1.5 text-sm text-foreground/75 transition hover:bg-secondary hover:text-foreground">
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label="Toggle color theme"
            className="grid h-9 w-9 place-items-center rounded-full border border-border/70 bg-secondary/60 text-foreground/80 transition hover:text-foreground"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => jumpToTool(activeTool)}
            className="h-9 rounded-full bg-cobalt px-4 text-xs font-medium text-white transition hover:scale-[1.03] hover:bg-blue-500 sm:text-sm"
          >
            Open tools
          </button>
        </div>
      </header>

      {/* Centered Editorial Hero */}
      <main>
        <section className="mx-auto flex max-w-5xl flex-col items-center justify-center px-5 pb-10 pt-8 text-center sm:pb-12 sm:pt-14 md:pt-16">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-border/70 cn-surface-card px-3.5 py-1.5 text-xs font-medium text-foreground/85"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-cobalt cn-dot-pulse" />
            Free tools · no sign-up · v2.0
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08 }}
            className="mt-6 font-display text-4xl font-bold leading-[0.98] tracking-[-0.045em] sm:text-6xl xl:text-[4.75rem]"
          >
            Check every link
            <br />
            before you <span className="rub-italic font-normal">trust</span> it.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16 }}
            className="mt-5 max-w-[52ch] text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            CyberNexus is a cabinet of nine free security tools: inspect links, certificates, DNS, headers, domains, IPs, files, and passwords.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={() => jumpToTool("url")}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition hover:-translate-y-0.5 hover:bg-cobalt hover:text-white"
            >
              Check a link <ArrowUpRight className="h-4 w-4" />
            </button>
            <GlassButton
              href="#why"
              className="h-12 px-5 text-sm font-medium text-foreground/90"
            >
              Explore features
            </GlassButton>
          </motion.div>

          {/* Liquid Glass Quick-Launch Tool Dock */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.3 }}
            className="mt-9 flex max-w-full flex-col items-center gap-2.5"
          >
            <GlassDock
              className="max-w-full"
              icons={TOOLS.map((tool) => ({
                icon: tool.icon,
                alt: `${tool.label} — ${tool.shortDesc}`,
                active: activeTool === tool.id,
                onClick: () => jumpToTool(tool.id),
              }))}
            />
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
              Quick launch · {TOOLS.find((t) => t.id === activeTool)?.label}
            </span>
          </motion.div>

          <div className="mt-8 grid w-full max-w-sm grid-cols-3 gap-4 sm:mt-9 sm:flex sm:w-auto sm:max-w-none sm:justify-center sm:gap-16">
            <div>
              <b className="block font-display text-3xl font-extrabold tracking-tight">9</b>
              <span className="text-xs text-muted-foreground">security tools</span>
            </div>
            <div>
              <b className="block font-display text-3xl font-extrabold tracking-tight">0</b>
              <span className="text-xs text-muted-foreground">accounts needed</span>
            </div>
            <div>
              <b className="block font-display text-3xl font-extrabold tracking-tight">4</b>
              <span className="text-xs text-muted-foreground">run fully offline</span>
            </div>
          </div>
        </section>

        {/* 3D Scroll Animation Showcase wrapping the Live 9-Tool Workbench */}
        <HeroScrollShowcase
          activeTool={activeTool}
          onSelectTool={setActiveTool}
        />

        {/* Why CyberNexus */}
        <section id="why" className="mx-auto max-w-[1380px] px-5 pt-20 sm:pt-28">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            ( Why CyberNexus )
          </p>
          <h2 className="mt-3 max-w-xl font-display text-3xl font-bold leading-[1.02] tracking-tight sm:text-5xl">
            Quick, private and <span className="rub-italic font-normal">clear.</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
            Security tools shouldn’t require a degree to read. Every result pairs a plain verdict with transparent reasoning.
          </p>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {WHY_CARDS.map((card) => (
              <article
                key={card.code}
                className="rounded-3xl border border-border/70 cn-surface-card p-6 transition duration-300 hover:-translate-y-1 hover:border-cobalt/60"
              >
                <span className="font-mono text-xs tracking-widest text-cobalt dark:text-blue-300">
                  {card.code}
                </span>
                <h3 className="mt-4 font-display text-xl font-bold tracking-tight">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{card.body}</p>
              </article>
            ))}
          </div>

          {/* Editorial Cybersecurity Visual Banner (Unsplash image with graceful dark gradient fallback) */}
          <div className="relative mt-6 overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-[#0b1022] via-[#131d3a] to-[#1e1233]">
            <img
              src="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80"
              alt="Digital cybersecurity circuit visualization"
              loading="lazy"
              className="h-56 w-full object-cover opacity-35 mix-blend-luminosity sm:h-72"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#070a14]/95 via-[#070a14]/70 to-transparent" />
            <div className="absolute inset-0 flex flex-col justify-center px-6 text-white sm:px-12">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-blue-300">
                Zero-upload privacy model
              </span>
              <h3 className="mt-2 max-w-lg font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Built for transparency—inspect every byte before you click.
              </h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-white/70 sm:text-sm">
                Server lookups block private/internal IP ranges (SSRF guard) and enforce per-minute rate limiting automatically.
              </p>
            </div>
          </div>
        </section>

        {/* Learn */}
        <section id="learn" className="mx-auto max-w-[1380px] px-5 pt-24 sm:pt-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            ( Learn )
          </p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold leading-[1.02] tracking-tight sm:text-5xl">
            How to spot a <span className="rub-italic font-normal">phishing</span> link.
          </h2>
          <p className="mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
            Six habits that stop most scams before they start.
          </p>

          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {LEARN_CARDS.map((card) => (
              <article
                key={card.num}
                className="flex flex-col rounded-3xl border border-border/70 cn-surface-card p-6 transition duration-300 hover:-translate-y-1 hover:border-cobalt/60"
              >
                <span className="font-mono text-xs tracking-widest text-cobalt dark:text-blue-300">
                  {card.num}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold tracking-tight">{card.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{card.body}</p>
                {card.cta && card.tool && (
                  <button
                    type="button"
                    onClick={() => jumpToTool(card.tool!)}
                    className="mt-4 w-fit text-xs font-semibold text-cobalt hover:underline dark:text-blue-300"
                  >
                    {card.cta}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-[1380px] px-5 pt-24 sm:pt-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            ( FAQ )
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Good questions.
          </h2>

          <div className="mt-8 max-w-3xl divide-y divide-border/70">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left font-display text-base font-semibold tracking-tight sm:text-lg"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <Minus className="h-5 w-5 shrink-0 text-cobalt dark:text-blue-300" />
                    ) : (
                      <Plus className="h-5 w-5 shrink-0 text-cobalt dark:text-blue-300" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Signature Split Footer */}
      <footer className="mx-auto mt-20 grid max-w-[1440px] gap-4 px-3 pb-28 sm:mt-32 sm:px-5 lg:grid-cols-[minmax(320px,38%)_1fr]">
        <div className="flex flex-col justify-between gap-10 rounded-[26px] border border-border/60 cn-surface-card p-6 sm:gap-12 sm:p-10">
          <div>
            <a href="#top" className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-sky-300 via-cobalt to-indigo-900">
                <Shield className="h-4 w-4 text-white" />
              </span>
              CyberNexus
            </a>
            <p className="mt-2 text-sm text-muted-foreground">Security tools you can understand.</p>
          </div>

          <div>
            <div className="grid grid-cols-2 gap-5 text-xs sm:grid-cols-3">
              <nav className="space-y-1.5">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Tools</p>
                {TOOLS.slice(0, 5).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => jumpToTool(t.id)}
                    className="block text-foreground/80 transition hover:text-cobalt dark:hover:text-blue-300"
                  >
                    {t.label}
                  </button>
                ))}
              </nav>
              <nav className="space-y-1.5">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">More</p>
                {TOOLS.slice(5).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => jumpToTool(t.id)}
                    className="block text-foreground/80 transition hover:text-cobalt dark:hover:text-blue-300"
                  >
                    {t.label}
                  </button>
                ))}
              </nav>
              <nav className="space-y-1.5">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Guide</p>
                <a href="#learn" className="block text-foreground/80 hover:text-cobalt dark:hover:text-blue-300">
                  Spot a phish
                </a>
                <a href="#faq" className="block text-foreground/80 hover:text-cobalt dark:hover:text-blue-300">
                  FAQ
                </a>
                <a href="#why" className="block text-foreground/80 hover:text-cobalt dark:hover:text-blue-300">
                  Why CyberNexus
                </a>
              </nav>
            </div>
            <p className="mt-8 text-[11px] text-muted-foreground">
              © 2026 CyberNexus · Team PixelBits · Heuristic checks, not a guarantee
            </p>
          </div>
        </div>

        <div className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[26px] bg-[#0b0918] p-7 text-white sm:p-10">
          <div className="cn-mist" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="cn-grain" aria-hidden="true" />
          <div className="relative z-10 flex flex-1 items-end">
            <span className="bg-gradient-to-b from-white to-violet-100/75 bg-clip-text font-display text-6xl font-extrabold leading-[0.86] tracking-tighter text-transparent sm:text-8xl xl:text-[8.5rem]">
              Stay
              <br />
              safe.
            </span>
          </div>
          <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
            <span className="cn-glass rounded-full px-4 py-2">
              Always verify with the real site directly · Never share one-time codes
            </span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="cn-glass rounded-full px-4 py-2 transition hover:bg-white/15"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Liquid Glass Tab Bar (Tools / Learn / FAQ) */}
      <div className="pointer-events-none fixed bottom-5 left-0 right-0 z-40 flex justify-center px-4">
        <div className="pointer-events-auto">
          <LiquidGlassTabBar
            labels={["Tools", "Learn", "FAQ"]}
            icons={[Shield, BookOpen, HelpCircle]}
            activeIndex={navTab}
            onChange={handleTabBarChange}
          />
        </div>
      </div>
    </div>
  );
}
