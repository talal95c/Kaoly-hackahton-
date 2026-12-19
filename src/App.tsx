import * as React from "react";
import { motion, AnimatePresence, animate, useInView, type Variants } from "motion/react";
import { Segmented } from "@/components/fabricui/tabs";
import { InputGroup, InputGroupInput } from "@/components/fabricui/input";
import { Button } from "@/components/fabricui/button";
import { Avatar } from "@/components/fabricui/avatar";
import { Badge, BadgeCount } from "@/components/fabricui/badge";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import { CardStack } from "@/components/fabricui/card-stack";
import { Gradient } from "@/components/fabricui/gradient";
import { Calendar } from "@/components/fabricui/calendar";
import { Select } from "@/components/fabricui/select";
import { Progress } from "@/components/fabricui/progress";
import { LineChart, ChartRange } from "@/components/fabricui/chart";
import { Textarea } from "@/components/fabricui/textarea";
import { Skeleton } from "@/components/fabricui/skeleton";
import { Toaster, toast } from "@/components/fabricui/toast";
import "./dashboard.css";

/* ------------------------------------------------------------------ data */

const GREEN = "#5fd16b";
const INK = "#111111";
const MINT = ["#4fcf60", "#a8efb0", "#effcef"] as const;

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
function series(seed: number, base: number, amp: number) {
  const r = seeded(seed);
  return Array.from({ length: 61 }, (_, i) => Math.round(base + amp * Math.sin(i / 11) + r() * amp * 0.6));
}
const DAYS = Array.from({ length: 61 }, (_, i) => new Date(2024, 5, 1 + i));

const INSIGHTS = [
  { title: "Account Insights", lead: "Last month", text: "automation boosted your time savings to", value: "48.3 hours" },
  { title: "Automation", lead: "This quarter", text: "auto-processed items grew by", value: "+18.4%" },
  { title: "Collections", lead: "Since July", text: "overdue invoices dropped to", value: "€12.9K" },
];

const CONTACTS = [
  { name: "Eva Robinson", mail: "eva.r@syncdesk.co", tag: "Partner", status: "online" as const },
  { name: "Helena Crims", mail: "helena.c@veria.tech", tag: "Client", status: "away" as const },
  { name: "Anna Morris", mail: "anna@domain.io", tag: "Lead", status: "offline" as const },
];

/* ---------------------------------------------------------------- motion */

const stagger: Variants = { show: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } } };
const rise: Variants = {
  hidden: { opacity: 0, y: 24, filter: "blur(6px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { type: "spring", stiffness: 140, damping: 20 } },
};

function Counter({ value, decimals = 0, suffix }: { value: number; decimals?: number; suffix?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  React.useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, value, {
      duration: 1.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: v => { el.textContent = v.toFixed(decimals).replace(".", ","); },
    });
    return () => c.stop();
  }, [inView, value, decimals]);
  return (
    <span className="num">
      <span ref={ref}>{(0).toFixed(decimals).replace(".", ",")}</span>
      {suffix && <sup>{suffix}</sup>}
    </span>
  );
}

/* ----------------------------------------------------------------- icons */

const I = {
  logo: (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <path d="M16 2c1 9 5 13 14 14-9 1-13 5-14 14-1-9-5-13-14-14 9-1 13-5 14-14z" fill={INK} transform="rotate(22 16 16)" />
    </svg>
  ),
  search: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>,
  bell: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12 2a6 6 0 0 0-6 6v4.5L4 16h16l-2-3.5V8a6 6 0 0 0-6-6Zm-2.5 16a2.5 2.5 0 0 0 5 0z" /></svg>,
  gear: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  arrow: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M7 17 17 7M8 7h9v9" /></svg>,
  bolt: <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>,
  box: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="m12 2 9 4.5-9 4.5-9-4.5z" /><path d="m3 9 9 4.5L21 9v8.5L12 22l-9-4.5z" opacity=".55" /></svg>,
  sync: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><rect x="3" y="3" width="18" height="7" rx="2" /><rect x="3" y="13" width="10" height="8" rx="2" opacity=".55" /><circle cx="18" cy="17" r="3.5" /></svg>,
  alert: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M12 3a9 9 0 1 1-9 9" strokeDasharray="3.5 3" strokeLinecap="round" /><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /></svg>,
  util: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M3 5h12l3 3v3H3z" /><path d="M3 13h18v6H3z" opacity=".55" /></svg>,
  folder: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M3 5h7l2 2h9v12H3z" /><path d="m9 13 2 2 4-4" stroke="#fff" strokeWidth="2" fill="none" /></svg>,
  spark: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="m12 2 2.4 6.6L21 9l-5 4.6L17.6 21 12 17.2 6.4 21 8 13.6 3 9l6.6-.4z" /></svg>,
  expand: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-6 6M4 20l6-6" /></svg>,
  file: <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 2h8l5 5v15H6z" /></svg>,
  image: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" fill="currentColor" /><path d="m21 16-5-5-9 9" /></svg>,
  mic: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>,
  send: <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M3 11.5 21 3l-8.5 18-2-7.5z" /></svg>,
  plus: <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
};

/* ------------------------------------------------------------ components */

function Ticks({ n = 40 }: { n?: number }) {
  return (
    <div className="ticks" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <motion.i key={i} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.6 + i * 0.012, duration: 0.3 }} />
      ))}
    </div>
  );
}

function Meter({ value, lead = "dark" }: { value: number; lead?: "dark" | "green" }) {
  return (
    <div className={`meter meter--${lead}`}>
      <span className="meter__a" />
      <span className="meter__b" />
      <Progress value={value} size="lg" className="meter__bar" aria-label="Progress" />
      <Ticks />
    </div>
  );
}

function Gauge({ value }: { value: number }) {
  const r = 120, cx = 140, cy = 140;
  const a0 = Math.PI * 0.98, a1 = Math.PI * 0.02;
  const pt = (a: number) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
  const track = `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  const av = a0 - (a0 - a1) * value;
  const [gx, gy] = pt(av);
  const [hx, hy] = pt(av + 0.22);
  return (
    <div className="gauge">
      <svg viewBox="0 0 280 150" aria-hidden="true">
        <path d={track} stroke="#ececec" strokeWidth="2" fill="none" />
        <motion.path d={track} stroke="#cfcfcf" strokeWidth="9" fill="none" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: value }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.3 }} />
        <motion.path d={`M${hx} ${hy} A${r} ${r} 0 0 1 ${gx} ${gy}`} stroke={INK} strokeWidth="11" fill="none" strokeLinecap="round"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} />
        <motion.circle cx={gx} cy={gy} r="8" fill={GREEN} stroke="#fff" strokeWidth="3"
          initial={{ scale: 0 }} animate={{ scale: [0, 1.4, 1] }} transition={{ delay: 1.6, duration: 0.5 }} />
      </svg>
      <div className="gauge__val"><Counter value={value * 100} decimals={2} suffix="%" /></div>
    </div>
  );
}

function KV({ v, l, right }: { v: string; l: string; right?: boolean }) {
  return <div className={`kv${right ? " kv--r" : ""}`}><b>{v}</b><span>{l}</span></div>;
}

function CardHead({ icon, title, action }: { icon: React.ReactNode; title: string; action?: React.ReactNode }) {
  return (
    <div className="card__head">
      <span className="card__title">{icon}{title}</span>
      {action ?? (
        <Button variant="ghost" size="sm" className="icon-btn" aria-label={`Open ${title}`} data-tip={`Open ${title}`}>{I.arrow}</Button>
      )}
    </div>
  );
}

function TrendCard({ icon, title, avg, left, right, seed }: {
  icon: React.ReactNode; title: string; avg: number;
  left: [string, string][]; right: [string, string][]; seed: number;
}) {
  const [range, setRange] = React.useState<"2m" | "1m" | "2w">("2m");
  const cut = range === "2m" ? 61 : range === "1m" ? 30 : 14;
  const data = React.useMemo(() => {
    const a = series(seed, 60, 18), b = series(seed + 7, 38, 12);
    return {
      labels: DAYS.slice(-cut),
      series: [
        { name: "Volume", values: a.slice(-cut), color: GREEN, area: true },
        { name: "Baseline", values: b.slice(-cut), color: INK, width: 1.5 },
      ],
    };
  }, [cut, seed]);
  return (
    <motion.section variants={rise} className="card s3 trend">
      <CardHead icon={icon} title={title} action={
        <div className="fui fui-chart"><ChartRange label="Range" value={range} onValueChange={setRange}
          options={[{ value: "2m", label: "2M" }, { value: "1m", label: "1M" }, { value: "2w", label: "2W" }]} /></div>
      } />
      <div className="trend__stats">
        <div className="col">{left.map(([v, l]) => <KV key={l} v={v} l={l} />)}</div>
        <div className="trend__mid"><span>Average account stats</span><Counter value={avg} decimals={1} suffix="%" /></div>
        <div className="col">{right.map(([v, l]) => <KV key={l} v={v} l={l} right />)}</div>
      </div>
      <LineChart className="trend__chart" labels={data.labels} series={data.series} ticks="months" glow
        format={v => `${Math.round(v)}`} title={`${title} over time`} />
    </motion.section>
  );
}

/* ---------------------------------------------------------------- AI chat */

type Msg = { id: number; from: "me" | "bot"; text: string; time: string };

const now = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function Assistant() {
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [draft, setDraft] = React.useState("");
  const [typing, setTyping] = React.useState(false);
  const end = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, typing]);

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    const t = draft.trim();
    if (!t) return;
    setMsgs(m => [...m, { id: Date.now(), from: "me", text: t, time: now() }]);
    setDraft("");
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMsgs(m => [...m, { id: Date.now() + 1, from: "bot", time: now(), text: "On it. I compared the last 90 days: September is the only month under forecast (−$11.9K), mostly from 3 unpaid invoices." }]);
    }, 1400);
  };

  return (
    <motion.aside variants={rise} className="card ai">
      <CardHead icon={I.spark} title="AI Assistant" action={
        <Button variant="ghost" size="sm" className="icon-btn" aria-label="Expand" data-tip="Expand">{I.expand}</Button>
      } />
      <div className="ai__feed">
        <div className="msg">
          <Avatar name="Jordan Lee" size="lg" />
          <div className="msg__body">
            <b className="msg__who">Jordan Lee</b>
            <p>Hey Daxa, can you check for discrepancies in revenue vs. projected values?</p>
            <div className="attach">
              <motion.div className="attach__docs" whileHover={{ rotate: -4, scale: 1.05 }}><i /><i /></motion.div>
              <Badge variant="outline" size="sm">ID: #6287439</Badge>
            </div>
          </div>
          <time>10:12</time>
        </div>
        <div className="msg">
          <span className="bot grain">{I.logo}</span>
          <div className="msg__body">
            <b className="msg__who">Daxa</b>
            <p className="strong">Main deviations by month:</p>
            <ul className="dev">
              {[["July", "$18.9K"], ["August", "$21.7K"], ["September", "$11.9K"]].map(([m, v], i) => (
                <motion.li key={m} className={i === 2 ? "on" : ""} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 + i * 0.12 }}>
                  <span>{m}</span><span>{v}</span>
                </motion.li>
              ))}
            </ul>
            <Meter value={64} lead="green" />
          </div>
          <time>10:13</time>
        </div>
        <AnimatePresence initial={false}>
          {msgs.map(m => (
            <motion.div key={m.id} className="msg" layout initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}>
              {m.from === "me" ? <Avatar name="Jordan Lee" size="lg" /> : <span className="bot grain">{I.logo}</span>}
              <div className="msg__body">
                <b className="msg__who">{m.from === "me" ? "Jordan Lee" : "Daxa"}</b>
                <p>{m.text}</p>
              </div>
              <time>{m.time}</time>
            </motion.div>
          ))}
          {typing && (
            <motion.div key="typing" className="msg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span className="bot grain">{I.logo}</span>
              <div className="msg__body typing">
                <b className="msg__who">Daxa</b>
                <Skeleton width="85%" /><Skeleton width="60%" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={end} />
      </div>
      <div className="ai__tools">
        <Button variant="soft" onClick={() => toast({ title: "Files", description: "Drop a PDF or CSV to attach it.", kind: "info" })}>{I.file}Files</Button>
        <Button variant="soft" onClick={() => toast({ title: "Images", description: "Screenshots are read automatically.", kind: "info" })}>{I.image}Images</Button>
        <Button variant="soft" onClick={() => toast({ title: "Audio chat", description: "Voice mode is coming soon.", kind: "info" })}>{I.mic}Audio Chat</Button>
      </div>
      <form className="composer" onSubmit={send}>
        <Textarea rows={1} autoGrow max={4} value={draft} placeholder="Enter your AI Assistant request"
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} aria-label="Message" />
        <Button type="button" variant="soft" className="sq" aria-label="Add" data-tip="Attach">{I.plus}</Button>
        <motion.div whileTap={{ scale: 0.9 }}>
          <Button type="submit" variant="primary" className="sq send" aria-label="Send" data-tip="Send" data-keys="↵">{I.send}</Button>
        </motion.div>
      </form>
    </motion.aside>
  );
}

/* --------------------------------------------------------------------- app */

export default function App() {
  const [tab, setTab] = React.useState("overview");
  const [slide, setSlide] = React.useState(0);

  return (
    <TooltipProvider className="page">
      <motion.header className="top" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <motion.a href="#" className="logo grain" aria-label="Home" whileHover={{ rotate: 8, scale: 1.04 }} transition={{ type: "spring", stiffness: 300 }}>{I.logo}</motion.a>
        <Segmented className="nav" value={tab} onValueChange={setTab} options={[
          { value: "overview", label: "Overview" },
          { value: "analytics", label: "Analytics" },
          { value: "companies", label: "Companies" },
          { value: "documents", label: "Documents" },
          { value: "calculator", label: "Calculator" },
        ]} />
        <InputGroup className="search">
          {I.search}
          <InputGroupInput placeholder="Type client name or ID" aria-label="Search clients" />
          <kbd>⌘K</kbd>
        </InputGroup>
        <div className="user">
          <Button variant="soft" className="icon-btn notif" aria-label="Notifications" data-tip="3 new alerts" data-side="bottom"
            onClick={() => toast({ title: "12 anomalies flagged", description: "Helena Crims signed the Q4 contract. Pennylane sync finished.", kind: "info" })}>
            <BadgeCount count={3}>{I.bell}</BadgeCount>
          </Button>
          <Button variant="soft" className="icon-btn" aria-label="Settings" data-tip="Settings" data-side="bottom">{I.gear}</Button>
          <Avatar name="Jordan Lee" status="online" size="md" />
          <div className="user__id"><b>Jordan Lee</b><span>Manager</span></div>
        </div>
      </motion.header>

      <section className="hero">
        <motion.div className="hero__left" initial="hidden" animate="show" variants={stagger}>
          <motion.p variants={rise} className="eyebrow">Data based on all clients</motion.p>
          <h1 className="title">
            {"Overview Panel".split("").map((c, i) => (
              <motion.span key={i} initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 + i * 0.03, type: "spring", stiffness: 200, damping: 22 }}>{c === " " ? "\u00a0" : c}</motion.span>
            ))}
          </h1>
        </motion.div>
        <div className="dots" aria-hidden="true">
          {INSIGHTS.map((_, i) => <motion.i key={i} animate={{ width: i === slide ? 34 : 10, background: i === slide ? "#8f8f8f" : "#d6d6d6" }} />)}
        </div>
        <motion.div className="insights" initial={{ opacity: 0, y: 40, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: 0.35, type: "spring", stiffness: 90, damping: 16 }}>
          <CardStack label="Insights" onIndexChange={setSlide}>
            {INSIGHTS.map(c => (
              <Gradient key={c.title} variant="mesh" colors={MINT} speed={0.5} dither={0.6} className="insight grain">
                <div className="insight__in">
                  <div className="insight__head"><span>{I.bolt}{c.title}</span>{I.arrow}</div>
                  <p><b>{c.lead}</b>, {c.text} <b>{c.value}</b></p>
                  <small>Drag the card to see the next insight</small>
                </div>
              </Gradient>
            ))}
          </CardStack>
        </motion.div>
        <motion.div className="filters" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
          <Calendar mode="range" defaultValue={{ start: new Date(2023, 11, 1), end: new Date(2024, 11, 1) }} panelLabel="Period" />
          <Select label="Partner" defaultValue="all" options={[
            { value: "all", label: "All partners" },
            { sep: true },
            { value: "paris", label: "Paris", meta: "92" },
            { value: "lyon", label: "Lyon", meta: "58" },
          ]} />
        </motion.div>
      </section>

      <motion.main className="grid" initial="hidden" animate="show" variants={stagger}>
        <div className="left">
          <motion.section variants={rise} className="card s2">
            <CardHead icon={I.box} title="Processed Items" />
            <div className="big"><Counter value={97.22} decimals={2} suffix="%" /></div>
            <div className="row"><KV v="14.9k" l="Auto-processed" /><KV v="18k" l="Pending check" right /></div>
            <Meter value={78} />
          </motion.section>

          <motion.section variants={rise} className="card s2">
            <CardHead icon={I.sync} title="Synced Records" />
            <div className="row tight"><KV v="174" l="Verified" /><KV v="31" l="Pending check" right /></div>
            <Gauge value={0.7174} />
          </motion.section>

          <motion.section variants={rise} className="card s2">
            <CardHead icon={I.alert} title="Anomalies" />
            <div className="big"><Counter value={10.12} decimals={2} suffix="%" /></div>
            <div className="row"><KV v="1.62k" l="Detected" /><KV v="13.7k" l="Total items" right /></div>
            <Meter value={12} lead="green" />
          </motion.section>

          <TrendCard icon={I.util} title="Utilization" avg={56.1} seed={3}
            left={[["65%", "Syncs"], ["82%", "Fetches"]]} right={[["34%", "Manuals"], ["12%", "Autosync"]]} />
          <TrendCard icon={I.folder} title="Timely Closures" avg={82.6} seed={11}
            left={[["84", "Done"], ["24%", "Active"]]} right={[["84/0%", "On time"], ["19/5", "Timely"]]} />

          {CONTACTS.map(c => (
            <motion.a href="#" key={c.name} variants={rise} whileHover={{ y: -4 }} className="card s2 contact">
              <Avatar name={c.name} weave status={c.status} />
              <div className="contact__who"><b>{c.name}</b><span>{c.mail}</span></div>
              <Badge size="sm" variant="outline">{c.tag}</Badge>
              <span className="contact__go">{I.arrow}</span>
            </motion.a>
          ))}
        </div>
        <Assistant />
      </motion.main>
      <p className="foot">Sample data, for the demo.</p>
      <Toaster />
    </TooltipProvider>
  );
}
