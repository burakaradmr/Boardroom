import { useState, useEffect, useRef, useId } from "react";
import { ArrowUp, Check, Rocket, Sparkles } from "lucide-react";
import {
  type DesktopApp,
  AppIcon,
  useDesktop,
  Wallpaper,
  wallpapers,
} from "./desktop-os";
export function DesktopContent({ app }: { app: DesktopApp }) {
  if (app.content !== undefined) return <>{app.content}</>;
  switch (app.id) {
    case "analytics":
      return <Analytics />;
    case "agents":
      return <Agents />;
    case "terminal":
      return <Terminal />;
    case "deploys":
      return <Deploys />;
    case "settings":
      return <Preferences />;
    case "revenue":
      return <Revenue />;
    case "helpdesk":
      return <Helpdesk />;
    default:
      return (
        <div className="grid h-full place-content-center justify-items-center gap-3">
          <AppIcon app={app} size={56} />
          <strong>{app.name}</strong>
          {app.description}
        </div>
      );
  }
}
function Line({ values, mini = false }: { values: number[]; mini?: boolean }) {
  const id = useId(),
    w = mini ? 56 : 600,
    h = mini ? 24 : 170,
    min = mini ? Math.min(...values) : 300,
    max = mini ? Math.max(...values) : 1050;
  const y = (v: number) => h - 2 - ((v - min) / (max - min || 1)) * (h - 4);
  const d = values
    .map((v, i) => (i ? "L" : "M") + (i * w) / (values.length - 1) + " " + y(v))
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={mini ? "shrink-0" : "w-full overflow-visible"}
    >
      {!mini && (
        <>
          <defs>
            <linearGradient id={id} x2="0" y2="1">
              <stop stopColor="var(--acc)" stopOpacity=".32" />
              <stop offset="1" stopColor="var(--acc)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((v) => (
            <path key={v} d={"M0 " + v * h + "H600"} stroke="var(--bd)" />
          ))}
          <path d={d + "V170H0Z"} fill={"url(#" + id + ")"} />
          <circle
            cx={w}
            cy={y(values[values.length - 1])}
            r={4}
            fill="var(--acc)"
          />
        </>
      )}
      <path
        d={d}
        fill="none"
        stroke="var(--acc)"
        strokeWidth={mini ? 1.6 : 2}
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Analytics() {
  const [range, change] = useState("24h"),
    [live, setLive] = useState(1284);
  const [data, setData] = useState(() =>
    Array.from(
      { length: 48 },
      (_, i) => 610 + 90 * Math.sin(i * 0.46) + 38 * Math.cos(i * 2) + 3 * i,
    ),
  );
  useEffect(() => {
    const t = setInterval(() => {
      setLive((v) =>
        Math.min(1800, Math.max(900, v + Math.round(Math.random() * 60 - 28))),
      );
      setData((v) => [
        ...v.slice(1),
        Math.min(
          1000,
          Math.max(380, v[v.length - 1] + Math.random() * 110 - 50),
        ),
      ]);
    }, 1600);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="grid gap-4 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2>Overview</h2>
          <span className="opacity-60">Last 24 hours · all properties</span>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs">
          <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-emerald-500" />
          {live.toLocaleString()} live
        </span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3">
        {[
          ["Visitors", "48.2k", "+12.4%"],
          ["Conversion", "3.84%", "+0.6%"],
          ["Avg. session", "4m 12s", "−8s"],
          ["Bounce", "38.1%", "−2.1%"],
        ].map(([name, value, delta], i) => (
          <div className="dos-card p-3" key={name}>
            <span className="text-xs opacity-60">{name}</span>
            <div className="my-1 flex items-center justify-between">
              <h2>{value}</h2>
              <Line
                mini
                values={data
                  .slice(i * 8, i * 8 + 16)
                  .map((v) => (i === 1 ? -v : v))}
              />
            </div>
            <span className={i === 2 ? "text-red-500" : "text-emerald-600"}>
              {delta}
            </span>
          </div>
        ))}
      </div>
      <div className="dos-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <strong>Sessions</strong>
          <div>
            {["1h", "24h", "7d", "30d"].map((v, i) => (
              <button
                className="dos-btn text-xs"
                key={v}
                aria-pressed={range === v}
                onClick={() => change(v)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <Line
          values={
            range === "1h"
              ? data.slice(-12)
              : range === "24h"
                ? data
                : data.filter((_, i) => i % (range === "7d" ? 2 : 4) === 0)
          }
        />
      </div>
      <div className="dos-card">
        {[
          ["/pricing", "12,480", "4.9%"],
          ["/docs/quickstart", "9,214", "2.1%"],
          ["/changelog", "6,032", "1.4%"],
          ["/blog/agents-in-prod", "4,880", "3.2%"],
        ].map(([url, count, rate]) => (
          <div
            key={url}
            className="flex gap-5 border-b p-3 text-xs last:border-0"
          >
            <code className="flex-1">{url}</code>
            {count}
            <span className="opacity-60">{rate}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
const agents = [
  ["Analyst", "Reads your metrics", 268],
  ["Support", "Drafts customer replies", 24],
  ["SQL", "Queries the warehouse", 160],
] as const;
function reply(q: string) {
  if (/mrr|revenue|money|sales/i.test(q))
    return "MRR is $84,230, up 6.2% month over month.\n• Pro drove 71% of new revenue\n• Expansion beat churn by $3.1k\n• Two annual renewals land next week";
  if (/churn|cancel/i.test(q))
    return "Churn fell from 3.1% to 2.4%. Most cancellations came from Starter accounts. Missing SSO was the most common reason.";
  if (/deploy|ship|build|release/i.test(q))
    return "The last deploy was v2.4.1. All 212 tests passed. Error rate held at 0.04% and p95 latency dropped by 11 ms.";
  if (/sql|query|select/i.test(q))
    return "SELECT plan, count(*) FROM accounts\nWHERE created_at > now() - interval '30 days'\nGROUP BY plan ORDER BY 2 DESC";
  return "Traffic is up 12.4% today, led by /pricing. Conversion sits at 3.84%. Ask me about revenue, churn or deploys.";
}
function Agents() {
  const [agent, select] = useState(0),
    [input, type] = useState(""),
    [messages, update] = useState<Record<number, string[]>>({}),
    [pending, send] = useState("");
  const end = useRef<HTMLDivElement>(null),
    name = agents[agent][0];
  const history = messages[agent] ?? [
    [
      "Hi! I'm watching your dashboards. Ask me anything — try “how’s MRR?” or “why did churn drop?”",
      "I draft replies for your support tickets. Open Helpdesk to review them.",
      "Ask for a SQL query to explore your accounts.",
    ][agent],
  ];
  function submit(text: string) {
    if (!text.trim() || pending) return;
    update({ ...messages, [agent]: [...history, text, "Thinking…"] });
    type("");
    send(reply((agent === 2 ? "sql " : "") + text));
  }
  useEffect(() => {
    if (!pending) return;
    let i = 0;
    const timer = setInterval(() => {
      i += 5;
      const part = pending.slice(0, i);
      update((old) => ({
        ...old,
        [agent]: [...old[agent].slice(0, -1), part],
      }));
      if (i >= pending.length) send("");
    }, 35);
    return () => clearInterval(timer);
  }, [pending, agent]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, agent]);
  return (
    <div className="dos-split flex h-full">
      <aside className="w-[180px] shrink-0 border-r bg-[var(--tint)] p-2">
        <div className="dos-wide p-2 text-[11px] font-semibold tracking-widest opacity-60">
          AGENTS
        </div>
        {agents.map(([title, description, hue], i) => (
          <button
            key={title}
            className="dos-btn flex w-full items-center gap-2 text-left"
            disabled={!!pending}
            aria-pressed={agent === i}
            onClick={() => select(i)}
          >
            <span
              className="grid size-7 shrink-0 place-items-center rounded-full text-white"
              style={{
                background: `linear-gradient(135deg,hsl(${hue} 90% 64%),hsl(${hue + 30} 80% 46%))`,
              }}
            >
              <Sparkles size={15} />
            </span>
            <span>
              {title}
              <small className="dos-wide block opacity-60">{description}</small>
            </span>
          </button>
        ))}
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b px-4 py-3 font-medium">
          {name} agent
          <span className="rounded-full bg-[var(--soft)] px-2 py-0.5 text-[11px] text-[var(--acc)]">
            online
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">
          {history.map((msg, i) => (
            <div
              className={
                "mb-3 w-fit max-w-[88%] leading-relaxed whitespace-pre-wrap " +
                (i % 2
                  ? "ml-auto rounded-xl rounded-br-sm bg-[var(--acc)] px-3 py-2 text-white"
                  : "select-text")
              }
              key={i}
            >
              {msg}
            </div>
          ))}
          <div ref={end} />
        </div>
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {["How's MRR?", "Why did churn drop?", "Is it safe to deploy?"].map(
            (q) => (
              <button
                disabled={!!pending}
                key={q}
                className="rounded-full border px-2.5 py-1 text-[11.5px] hover:bg-[var(--hover)]"
                onClick={() => submit(q)}
              >
                {q}
              </button>
            ),
          )}
        </div>
        <form
          className="dos-card m-3 mt-1 flex items-center gap-2 px-3 py-2 focus-within:ring-1 focus-within:ring-[var(--acc)]"
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => type(e.target.value)}
            placeholder={"Message " + name + "…"}
            className="min-w-0 flex-1 outline-none"
          />
          <button
            aria-label="Send"
            className="grid size-7 place-items-center rounded-md bg-[var(--acc)] text-white disabled:opacity-40"
            disabled={!input.trim() || !!pending}
          >
            <ArrowUp size={17} />
          </button>
        </form>
      </div>
    </div>
  );
}
function Revenue() {
  const [amount, set] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    function step(t: number) {
      const v = Math.min(1, (t - start) / 1100);
      set(Math.round(84230 * (1 - (1 - v) ** 4)));
      if (v < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="grid gap-4 p-5">
      <div>
        <h2>Revenue</h2>Monthly recurring revenue
      </div>
      <div className="dos-split flex gap-3">
        <div className="dos-card flex-[1.6] p-4">
          MRR
          <div>
            <strong className="text-3xl">
              ${amount.toLocaleString("en-US")}
            </strong>{" "}
            <span className="text-emerald-600">+6.2%</span>
          </div>
          <div className="mt-4 flex h-28 items-end gap-1">
            {[42, 46, 45, 51, 55, 58, 61, 63, 68, 72, 79, 84].map((n, i) => (
              <div key={i} className="flex-1 text-center text-xs">
                <div
                  className="rounded-t bg-[var(--acc)] transition-all"
                  style={{
                    height: amount ? n : 0,
                    opacity: i === 11 ? 1 : 0.45,
                  }}
                />
                {"DJFMAMJJASON"[i]}
              </div>
            ))}
          </div>
        </div>
        <div className="dos-card grid flex-1 place-items-center gap-2 p-4">
          <div
            className="size-28 rounded-full"
            style={{
              background:
                "conic-gradient(var(--acc) 58%,#91bdff 58% 85%,var(--hover) 85%)",
              maskImage: "radial-gradient(transparent 49%,black 50%)",
            }}
          />
          Pro 58% · Team 27% · Starter 15%
        </div>
      </div>
      <div className="dos-card">
        {[
          ["Northwind Labs", "Pro · annual", "+$4,800"],
          ["Lumen AI", "Team · monthly", "+$1,190"],
          ["Orbital Foods", "Upgrade to Pro", "+$640"],
          ["Kite & Co", "Refund", "−$89"],
        ].map(([name, plan, price]) => (
          <div
            className="flex items-center justify-between border-b p-3 last:border-0"
            key={name}
          >
            <span>
              {name}
              <small className="block opacity-60">{plan}</small>
            </span>
            <span className={price.startsWith("+") ? "text-emerald-600" : ""}>
              {price}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
const tickets = [
  [
    "4182",
    "Priya N.",
    "SSO login loops back to the sign-in page",
    "Urgent",
    "Open",
    "Every time I sign in with Google it bounces me back to the login page. Tried two browsers. Whole team is blocked.",
    "Try signing in from a private window while we investigate the session cookie.",
  ],
  [
    "4181",
    "Daniel K.",
    "Can we export invoices as CSV?",
    "Low",
    "Open",
    "We need to import our invoices into accounting.",
    "Open Billing and choose Export CSV under Invoices.",
  ],
  [
    "4179",
    "Ana R.",
    "Webhook retries are firing twice",
    "High",
    "Open",
    "Our logs show duplicates.",
    "Could you share the two delivery IDs so we can check the retry logs?",
  ],
  [
    "4176",
    "Tomás B.",
    "Seat count wrong after downgrade",
    "High",
    "Pending",
    "My plan still shows 8 seats.",
    "Please refresh the billing page after the current period ends.",
  ],
  [
    "4170",
    "Mei L.",
    "Love the new dashboard!",
    "Low",
    "Solved",
    "We appreciate the new overview.",
    "Thanks for sharing this with us!",
  ],
];
function Helpdesk() {
  const { notify } = useDesktop(),
    [filter, choose] = useState("Open"),
    [id, pick] = useState("4182"),
    [draft, write] = useState(""),
    [sent, setSent] = useState<Record<string, string>>({});
  const visible = tickets.filter(
      (t) => (sent[t[0]] ? "Solved" : t[4]) === filter,
    ),
    ticket = visible.find((t) => t[0] === id) ?? visible[0];
  return (
    <div className="dos-split flex h-full">
      <div className="w-[44%] shrink-0 overflow-auto border-r">
        <div className="flex border-b p-2">
          {["Open", "Pending", "Solved"].map((s) => (
            <button
              className="dos-btn"
              key={s}
              aria-pressed={s === filter}
              onClick={() => {
                choose(s);
                write("");
              }}
            >
              {s}{" "}
              {
                tickets.filter((t) => (sent[t[0]] ? "Solved" : t[4]) === s)
                  .length
              }
            </button>
          ))}
        </div>
        {visible.map((t) => (
          <button
            key={t[0]}
            onClick={() => {
              pick(t[0]);
              write("");
            }}
            className="block w-full border-b p-3 text-left"
            style={{ background: ticket === t ? "var(--soft)" : "" }}
          >
            <small>
              #{t[0]} · {t[1]}
            </small>
            <div className="truncate">{t[2]}</div>
            <small className="font-semibold text-orange-600">{t[3]}</small>
          </button>
        ))}
      </div>
      {ticket ? (
        <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-auto p-4">
          <small>
            #{ticket[0]} · {ticket[1]}
          </small>
          <strong className="text-base">{ticket[2]}</strong>
          <div className="dos-card p-3">{ticket[5]}</div>
          {sent[ticket[0]] ?? (
            <div className="dos-card mt-auto">
              <textarea
                className="block w-full resize-none p-3"
                placeholder="Write a reply…"
                rows={4}
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
              <div className="flex justify-between border-t p-2">
                <button
                  className="dos-btn flex items-center gap-2 text-[var(--acc)]"
                  onClick={() =>
                    write(
                      "Hi " +
                        ticket[1].split(" ")[0] +
                        ", thanks for reaching out. " +
                        ticket[6],
                    )
                  }
                >
                  <Sparkles size={14} />
                  Draft with AI
                </button>
                <button
                  className="dos-primary"
                  disabled={!draft.trim()}
                  onClick={() => {
                    setSent({ ...sent, [ticket[0]]: draft });
                    write("");
                    notify({
                      app: "helpdesk",
                      title: "Reply saved in demo",
                      body: ticket[2],
                    });
                  }}
                >
                  Send
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="p-5">No tickets</p>
      )}
    </div>
  );
}

const phases = [
  "Install dependencies",
  "Typecheck",
  "Run 212 tests",
  "Build",
  "Deploy to edge",
];
const logs = [
  "1,284 packages linked",
  "tsc --noEmit · 0 errors",
  "✓ api (88)  ✓ web (97)  ✓ agents (27)",
  "vite build · 412 kB → 118 kB gzip",
  "32 regions · health check 200 OK",
];
function Deploys() {
  const { notify } = useDesktop(),
    [step, set] = useState(-1),
    [version, bump] = useState(1);
  const busy = step >= 0 && step < phases.length;
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => {
      set(step + 1);
      if (step === phases.length - 1) {
        bump(version + 1);
        notify({
          app: "deploys",
          title: "Demo deployment complete",
          body: "v2.4." + (version + 1) + " · 32 regions",
        });
      }
    }, 950);
    return () => clearTimeout(timer);
  }, [step]);
  return (
    <div className="grid gap-4 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2>Production</h2>main · v2.4.{version} · simulation
        </div>
        <button
          className="dos-primary flex items-center gap-2"
          disabled={busy}
          onClick={() => set(0)}
        >
          <Rocket size={14} />
          {busy ? "Deploying…" : "Deploy"}
        </button>
      </div>
      <div className="dos-card p-3">
        {phases.map((phase, i) => (
          <div key={phase} className="flex items-center gap-3 p-2">
            <span
              className={
                "grid size-4 place-items-center rounded-full border " +
                (i < step
                  ? "bg-emerald-600 text-white"
                  : i === step
                    ? "animate-pulse bg-[var(--acc)]"
                    : "")
              }
            >
              {i < step && <Check size={12} />}
            </span>
            {phase}
          </div>
        ))}
      </div>
      <pre className="min-h-24 rounded-lg bg-[#0c0d10] p-3 text-xs leading-relaxed whitespace-pre-wrap text-gray-300">
        {step < 0
          ? "Press Deploy to simulate a release."
          : logs.slice(0, step).join("\n")}
      </pre>
    </div>
  );
}
function Terminal() {
  const { open, apps, user, setSettings, settings } = useDesktop();
  const [lines, output] = useState([
      "Desktop OS terminal — type 'help' to get started.",
    ]),
    [input, type] = useState(""),
    [history, save] = useState<string[]>([]),
    [pos, move] = useState(-1);
  const field = useRef<HTMLInputElement>(null);
  const name = user.name.toLowerCase().replace(/[^a-z0-9]/g, "") || "user",
    prompt = name + "@desk ~ % ";
  useEffect(() => { field.current?.scrollIntoView({ block: "nearest" }); }, [lines]);
  function run() {
    const [cmd, arg = ""] = input.toLowerCase().trim().split(/\s+/);
    let result = "";
    switch (cmd) {
      case "":
      case "clear":
        break;
      case "help":
        result =
          "apps · open <app> · theme light|dark · accent <0-360>\nneofetch · whoami · date · clear";
        break;
      case "ls":
      case "apps":
        result = apps.map((a) => a.id.padEnd(14) + a.name).join("\n");
        break;
      case "open": {
        const a = apps.find(
          (a) => arg && (a.id === arg || a.name.toLowerCase().includes(arg)),
        );
        if (a) {
          result = "Launching " + a.name;
          open(a.id);
        } else result = "Unknown app";
        break;
      }
      case "theme":
        if (arg === "light" || arg === "dark") {
          setSettings({ mode: arg });
          result = "Theme → " + arg;
        } else result = "usage: theme light|dark";
        break;
      case "accent":
        if (arg && Number.isFinite(+arg)) {
          setSettings({ accent: ((+arg % 360) + 360) % 360 });
          result = "Accent → " + arg;
        } else result = "usage: accent <0-360>";
        break;
      case "whoami":
        result = name;
        break;
      case "date":
        result = new Date().toString();
        break;
      case "neofetch":
        result =
          name +
          "@desk\nOS: Desktop OS\nApps: " +
          apps.length +
          "\nAccent: " +
          settings.accent +
          "°";
        break;
      default:
        result = "command not found: " + cmd;
    }
    output(
      cmd === "clear" ? [] : [...lines, prompt + input, result].filter(Boolean),
    );
    if (input) save([input, ...history]);
    move(-1);
    type("");
  }
  return (
    <div
      className="min-h-full cursor-text bg-[#0c0d10] p-4 font-mono leading-relaxed break-words whitespace-pre-wrap text-gray-200 select-text"
      onClick={() => field.current?.focus()}
    >
      {lines.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
        className="flex"
      >
        <span className="text-emerald-400">{prompt}</span>
        <input
          className="min-w-0 flex-1 outline-none"
          aria-label="Terminal input"
          autoFocus
          ref={field}
          spellCheck={false}
          value={input}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const next = Math.max(
                -1,
                Math.min(
                  history.length - 1,
                  pos + (e.key === "ArrowUp" ? 1 : -1),
                ),
              );
              move(next);
              type(history[next] ?? "");
            }
          }}
        />
      </form>
    </div>
  );
}
function Preferences() {
  const { settings, setSettings } = useDesktop(),
    [tab, change] = useState("Personalization");
  return (
    <div className="dos-split flex h-full">
      <aside className="w-40 shrink-0 p-2">
        {["Personalization", "Taskbar", "About"].map((t) => (
          <button
            key={t}
            className="dos-btn w-full text-left"
            aria-pressed={tab === t}
            onClick={() => change(t)}
          >
            {t}
          </button>
        ))}
      </aside>
      <section className="flex-1 space-y-3 overflow-auto p-4">
        <h2>{tab}</h2>
        {tab === "Personalization" ? (
          <>
            <div className="dos-card p-4">
              Background
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {wallpapers.map((label, i) => (
                  <button
                    key={label}
                    onClick={() => setSettings({ wallpaper: i })}
                  >
                    <span
                      className={
                        "relative mb-1 block h-16 overflow-hidden rounded-md " +
                        (settings.wallpaper === i
                          ? "ring-2 ring-[var(--acc)]"
                          : "")
                      }
                    >
                      <Wallpaper index={i} />
                    </span>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="dos-card flex flex-wrap items-center justify-between gap-2 p-4">
              Mode
              <div>
                {(["system", "light", "dark"] as const).map((mode) => (
                  <button
                    className="dos-btn capitalize"
                    key={mode}
                    aria-pressed={settings.mode === mode}
                    onClick={() => setSettings({ mode })}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <div className="dos-card p-4">
              Accent color
              <div className="mt-3 flex flex-wrap gap-3">
                {[214, 262, 330, 160, 28, 0].map((hue) => (
                  <button
                    key={hue}
                    aria-label={"Accent " + hue}
                    onClick={() => setSettings({ accent: hue })}
                    className="grid size-8 place-items-center rounded-md text-white"
                    style={{ background: "hsl(" + hue + " 90% 55%)" }}
                  >
                    {hue === settings.accent && <Check size={18} />}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : tab === "Taskbar" ? (
          <div className="dos-card p-4">
            Taskbar alignment{" "}
            {(["center", "left"] as const).map((align) => (
              <button
                className="dos-btn capitalize"
                key={align}
                aria-pressed={settings.align === align}
                onClick={() => setSettings({ align })}
              >
                {align}
              </button>
            ))}
          </div>
        ) : (
          <div className="dos-card p-4">
            <strong>Desktop OS</strong>
            <p>
              Version 1.0 · Interactive demo with sample data. Settings and
              commands affect only this desktop.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
