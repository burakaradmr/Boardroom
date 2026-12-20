"use client";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useId,
  type CSSProperties,
  type ReactNode,
  type PointerEvent as MouseDrag,
} from "react";
import {
  ChartNoAxesColumn,
  Sparkles,
  CircleDollarSign,
  Inbox,
  Rocket,
  SquareTerminal,
  Settings,
  Folder,
  MessageCircle,
  Database,
  Search,
  X,
  Minus,
  Square,
  Copy,
  Power,
  BatteryFull,
  Wifi,
  WifiOff,
  Bluetooth,
  Plane,
  Moon,
  Sun,
  Contrast,
  Volume2,
  VolumeX,
  Bell,
  PanelsTopLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DesktopContent } from "./desktop-apps";
import "./desktop-os.css";

const glyphs = {
  chart: ChartNoAxesColumn,
  spark: Sparkles,
  coin: CircleDollarSign,
  inbox: Inbox,
  rocket: Rocket,
  terminal: SquareTerminal,
  gear: Settings,
  folder: Folder,
  chat: MessageCircle,
  db: Database,
};
export interface DesktopApp {
  launch?: () => void;
  id: string;
  name: string;
  description?: string;
  glyph?: keyof typeof glyphs;
  icon?: ReactNode;
  hue?: number;
  width?: number;
  height?: number;
  pinned?: boolean;
  onDesktop?: boolean;
  content?: ReactNode;
}
export const defaultApps: DesktopApp[] = [
  {
    id: "analytics",
    name: "Pulse Analytics",
    glyph: "chart",
    hue: 214,
    width: 760,
    height: 500,
    description: "Live traffic & conversion",
  },
  {
    id: "agents",
    name: "Agent Studio",
    glyph: "spark",
    hue: 268,
    width: 720,
    height: 500,
    description: "Chat with your AI agents",
  },
  {
    id: "revenue",
    name: "Revenue",
    glyph: "coin",
    hue: 152,
    width: 700,
    height: 480,
    description: "MRR, plans & payments",
  },
  {
    id: "helpdesk",
    name: "Helpdesk",
    glyph: "inbox",
    hue: 24,
    width: 720,
    height: 470,
    description: "Tickets with AI drafts",
  },
  {
    id: "deploys",
    name: "Deploys",
    glyph: "rocket",
    hue: 336,
    width: 640,
    height: 460,
    description: "Ship to production",
  },
  {
    id: "terminal",
    name: "Terminal",
    glyph: "terminal",
    hue: 220,
    width: 600,
    height: 380,
    description: "Try: help",
  },
  {
    id: "settings",
    name: "Settings",
    glyph: "gear",
    hue: 210,
    width: 640,
    height: 460,
    description: "Wallpaper, theme, accent",
  },
];
export interface Preferences {
  wallpaper: number;
  accent: number;
  mode: "system" | "dark" | "light";
  align: "center" | "left";
}
type User = { name: string; email?: string };
export interface DesktopOSProps extends Partial<Preferences> {
  apps?: DesktopApp[];
  user?: User;
  defaultOpen?: string[];
  product?: string;
  workspace?: boolean;
  className?: string;
  style?: CSSProperties;
}
type Note = { title: string; body?: string; app?: string };
type Entry = Note & { id: number; t: number };
type DesktopContextValue = {
  open: (id: string) => void;
  close: (id: string) => void;
  notify: (note: Note) => void;
  settings: Preferences;
  setSettings: (patch: Partial<Preferences>) => void;
  user: User;
  apps: DesktopApp[];
  dark: boolean;
};
export const DesktopContext = createContext<DesktopContextValue | null>(null);
export function useDesktop() {
  const value = useContext(DesktopContext);
  if (!value) throw Error("useDesktop must be used inside <DesktopOS>");
  return value;
}
export function AppIcon({
  app,
  size = 32,
}: {
  app: DesktopApp;
  size?: number;
}) {
  if(app.icon && ["fold","orca","brave"].includes(app.id))return <span style={{width:size,height:size,display:"grid",flexShrink:0,placeItems:"center"}}>{app.icon}</span>
  const Icon = glyphs[app.glyph ?? "folder"],
    h = app.hue ?? 214;
  return (
    <span
      className="dos-icon grid shrink-0 place-items-center text-white"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.26,
        backgroundImage:
          "linear-gradient(150deg,hsl(" +
          h +
          " 95% 66%),hsl(" +
          (h + 14) +
          " 88% 52%) 55%,hsl(" +
          (h + 28) +
          " 85% 40%))",
      }}
    >
      {app.icon ?? <Icon size={Math.round(size * 0.57)} />}
    </span>
  );
}
export const wallpapers = ["Bloom", "Aurora", "Dune", "Graphite"];
export function Wallpaper({ index }: { index: number }) {
  const uid = useId().replace(/:/g, "");
  return (
    <div
      aria-hidden
      className={
        "absolute inset-0 overflow-hidden dos-wall wall-" +
        (((index % 4) + 4) % 4)
      }
    >
      {index % 4 === 0 && (
        <svg
          viewBox="0 0 1600 1000"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            {["#60a5fa", "#818cf8", "#38bdf8", "#3b82f6"].map((c, i) => (
              <linearGradient key={c} id={uid + i} x2="1" y2="1">
                <stop stopColor={c} />
                <stop
                  offset="1"
                  stopColor={["#1d4ed8", "#4f46e5", "#0284c7", "#1e40af"][i]}
                  stopOpacity=".6"
                />
              </linearGradient>
            ))}
          </defs>
          <g transform="translate(800 560) scale(1.46)">
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d="M0 0 C120 -60 260 -40 360 30 C260 60 120 70 0 0Z"
                transform={
                  "rotate(" +
                  (-160 + i * 40) +
                  ") scale(" +
                  (1.25 - (i % 3) * 0.12) +
                  ")"
                }
                fill={"url(#" + uid + i + ")"}
                opacity=".78"
              />
            ))}
          </g>
        </svg>
      )}
      {index % 4 === 1 && (
        <svg
          viewBox="0 0 1600 1000"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          {Array.from({ length: 14 }, (_, i) => (
            <path
              key={i}
              d={`M-50 ${520 + i * 14} C400 ${300 + i * 22} 900 ${780 - i * 10} 1650 ${420 + i * 18}`}
              fill="none"
              stroke="#757eea"
              opacity={0.16 + i * 0.03}
            />
          ))}
        </svg>
      )}
      {index % 4 === 2 && (
        <svg
          viewBox="0 0 1600 1000"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <circle cx="1100" cy="300" r="100" fill="#ffebbf" />
          {[
            "M0 560 C300 470 560 520 820 470 S1300 400 1600 470",
            "M0 660 C260 600 520 690 860 610 S1360 560 1600 620",
            "M0 790 C380 700 700 820 1040 740 S1460 720 1600 760",
          ].map((d, i) => (
            <path
              key={d}
              d={d + "V1000H0Z"}
              fill={["#f9c48f", "#ee9b5c", "#d4713a"][i]}
            />
          ))}
        </svg>
      )}
    </div>
  );
}
type Rect = { x: number; y: number; w: number; h: number };
type Snap = "left" | "right" | "max" | "";
type Win = Rect & { id: string; min: boolean; snap: Snap };
const clamp = (v: number, a: number, b: number) =>
  Math.min(Math.max(v, a), Math.max(a, b));
function geometry(win: Win, w: number, h: number): Rect {
  if (w < 640 || win.snap === "max") return { x: 0, y: 0, w, h };
  if (win.snap)
    return { x: win.snap === "left" ? 0 : w / 2, y: 0, w: w / 2, h };
  return {
    x: clamp(win.x, 0, w - Math.min(w, win.w)),
    y: clamp(win.y, 0, h - Math.min(h, win.h)),
    w: Math.min(w, win.w),
    h: Math.min(h, win.h),
  };
}
function trackPointer(
  event: MouseDrag,
  move: (e: PointerEvent) => void,
  finish: () => void,
) {
  const element = event.currentTarget;
  element.setPointerCapture(event.pointerId);
  function stop() {
    element.removeEventListener("pointermove", move as EventListener);
    element.removeEventListener("lostpointercapture", stop);
    finish();
  }
  element.addEventListener("pointermove", move as EventListener);
  element.addEventListener("lostpointercapture", stop);
}
function age(t: number) {
  const mins = Math.round((Date.now() - t) / 60000);
  return mins < 1
    ? "Just now"
    : mins < 60
      ? mins + " min ago"
      : Math.round(mins / 60) + " h ago";
}
const initialApps = ["analytics"];
export function DesktopOS({
  apps = defaultApps,
  user = { name: "Mouse", email: "mouse@acme.dev" },
  defaultOpen = initialApps,
  wallpaper = 0,
  accent = 214,
  mode = "system",
  align = "center",
  product = "Acme Cloud",
  workspace = false,
  className,
  style,
}: DesktopOSProps) {
  const root = useRef<HTMLDivElement>(null),
    started = useRef(false),
    counter = useRef(0);
  const dialogs = useRef(new Map<string, HTMLDivElement>()),
    icons = useRef(new Map<string, HTMLButtonElement>());
  const [size, setSize] = useState({ w: 0, h: 0 }),
    [wins, setWins] = useState<Win[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [marquee, setMarquee] = useState<Rect | null>(null);
  const [fly, setFly] = useState(""),
    [query, setQuery] = useState(""),
    [recent, setRecent] = useState<{ id: string; t: number }[]>([]),
    [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [settings, update] = useState<Preferences>({
      wallpaper,
      accent,
      mode,
      align,
    }),
    [system, setSystem] = useState(false);
  const [quick, setQuick] = useState({
    wifi: true,
    bt: true,
    air: false,
    focus: false,
    night: false,
    bright: 100,
    vol: 64,
  });
  const [now, setNow] = useState(() => new Date()),
    [notes, setNotes] = useState<Entry[]>([]),
    [toasts, setToasts] = useState<Entry[]>([]),
    [locked, lock] = useState(false);
  const [snap, preview] = useState<Snap>(""),
    [hover, setHover] = useState(""),
    [refresh, redraw] = useState(0);
  const hoverTimer = useRef<number>(0),
    timers = useRef(new Set<number>());
  const w = size.w,
    h = size.h,
    mobile = w < 640,
    left = mobile || settings.align === "left",
    dark = settings.mode === "dark" || (settings.mode === "system" && system);
  const focused = [...wins].reverse().find((win) => !win.min)?.id;
  useEffect(()=>{
    if(workspace) window.dispatchEvent(new CustomEvent("desktop-focus",{detail:focused||""}))
  },[focused,workspace])
  const find = (id: string) => apps.find((a) => a.id === id);
  const setSettings = (patch: Partial<Preferences>) =>
    update((s) => ({ ...s, ...patch }));
  function dismiss() {
    setFly("");
    setMenu(null);
    setHover("");
    clearTimeout(hoverTimer.current);
  }
  function toggle(id: string) {
    dismiss();
    setFly(fly === id ? "" : id);
    setQuery("");
  }
  function patch(id: string, changes: Partial<Win>) {
    setWins((ws) =>
      ws.map((win) => (win.id === id ? { ...win, ...changes } : win)),
    );
  }
  function focus(id: string) {
    setWins((ws) => {
      const win = ws.find((x) => x.id === id);
      return win
        ? [...ws.filter((x) => x !== win), { ...win, min: false }]
        : ws;
    });
  }
  function animate(
    id: string,
    action: "close" | "min" | "restore",
    done?: () => void,
  ) {
    const el = dialogs.current.get(id),
      icon = icons.current.get(id);
    if (
      !el?.animate ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      done?.();
      return;
    }
    const a = el.getBoundingClientRect(),
      b = icon?.getBoundingClientRect();
    const transform =
      b && action !== "close"
        ? `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.08)`
        : "scale(.94)";
    const frames = [
      { transform: "none", opacity: 1 },
      { transform, opacity: 0 },
    ];
    const transition = el.animate(
      action === "restore" ? frames.reverse() : frames,
      {
        duration: action === "close" ? 150 : 260,
        easing: "cubic-bezier(.3,.7,.1,1)",
      },
    );
    transition.onfinish = () => done?.();
  }
  useEffect(()=>{
    if(!workspace)return;
    const select=(e:Event)=>open((e as CustomEvent<string>).detail)
    window.addEventListener("desktop-open",select)
    return ()=>window.removeEventListener("desktop-open",select)
  })
  function open(id: string) {
    const app = find(id);
    if (app?.launch) {
      dismiss();
      app.launch();
      return;
    }
    if (!app) return;
    dismiss();
    const t = Date.now();
    setRecent((old) =>
      [{ id, t }, ...old.filter((r) => r.id !== id)].slice(0, 6),
    );
    const existing = wins.find((x) => x.id === id);
    if (existing?.min) requestAnimationFrame(() => animate(id, "restore"));
    setWins((ws) => {
      const win = ws.find((x) => x.id === id);
      if (win) return [...ws.filter((x) => x !== win), { ...win, min: false }];
      const width = Math.min(app.width ?? 680, w - 32),
        height = Math.min(app.height ?? 460, h - 32),
        offset = ws.filter((x) => !x.min).length - 1;
      const pair =
        defaultOpen.length === 2 && defaultOpen.includes(id) && w >= 960;
      const side = defaultOpen[0] === id ? -1 : 1;
      return [
        ...ws,
        {
          id,
          x: clamp(
            (w - width) / 2 + (pair ? side * (w - width) * 0.34 : offset * 54),
            pair ? 106 : 8,
            w - width - 8,
          ),
          y: clamp(
            (h - height) / 2 +
              (pair ? side * (h - height) * 0.25 : offset * 44),
            8,
            h - height - 8,
          ),
          w: width,
          h: height,
          min: false,
          snap: "",
        },
      ];
    });
  }
  function close(id: string) {
    dismiss();
    animate(id, "close", () => setWins((ws) => ws.filter((x) => x.id !== id)));
  }
  function minimize(id: string) {
    dismiss();
    animate(id, "min", () => patch(id, { min: true }));
  }
  function notify(note: Note) {
    const entry = { ...note, id: ++counter.current, t: Date.now() };
    setNotes((list) => [entry, ...list].slice(0, 20));
    if (quick.focus) return;
    setToasts((list) => [...list, entry].slice(-3));
    const timer = window.setTimeout(() => {
      setToasts((list) => list.filter((n) => n !== entry));
      timers.current.delete(timer);
    }, 5200);
    timers.current.add(timer);
  }
  useEffect(() => {
    const node = root.current!,
      media = matchMedia("(prefers-color-scheme: dark)");
    const measure = () =>
      setSize({ w: node.clientWidth, h: Math.max(0, node.clientHeight - 48) });
    const theme = () =>
      setSystem(!!node.parentElement?.closest(".dark") || media.matches);
    const observer = new ResizeObserver(measure),
      watch = new MutationObserver(theme);
    measure();
    theme();
    observer.observe(node);
    media.addEventListener("change", theme);
    for (let el = node.parentElement; el; el = el.parentElement)
      watch.observe(el, { attributes: true, attributeFilter: ["class"] });
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => {
      clearInterval(timer);
      watch.disconnect();
      observer.disconnect();
      media.removeEventListener("change", theme);
      clearTimeout(hoverTimer.current);
      timers.current.forEach((t) => clearTimeout(t));
    };
  }, []);
  useEffect(() => {
    if (w > 0 && h > 0 && !started.current) {
      started.current = true;
      defaultOpen.forEach(open);
    }
  }, [w, h]);
  function drag(e: MouseDrag, win: Win, direction = "") {
    if (mobile || e.button !== 0 || (e.target as Element).closest("button"))
      return;
    e.preventDefault();
    const rect = geometry(win, w, h),
      bounds = root.current!.getBoundingClientRect(),
      sx = e.clientX,
      sy = e.clientY;
    let target: Snap = "",
      moved = false;
    trackPointer(
      e,
      (ev) => {
        const dx = ev.clientX - sx,
          dy = ev.clientY - sy;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        moved = true;
        if (!direction) {
          const x = ev.clientX - bounds.left,
            y = ev.clientY - bounds.top;
          target = y <= 4 ? "max" : x <= 6 ? "left" : x >= w - 6 ? "right" : "";
          preview(target);
          const origin = win.snap
            ? sx - bounds.left - ((sx - bounds.left - rect.x) / rect.w) * win.w
            : rect.x;
          patch(win.id, {
            x: clamp(origin + dx, 0, w - win.w),
            y: clamp((win.snap ? 0 : rect.y) + dy, 0, h - win.h),
            snap: "",
          });
        } else {
          const right = rect.x + rect.w,
            bottom = rect.y + rect.h;
          const x = direction.includes("w")
            ? clamp(rect.x + dx, 0, right - 340)
            : rect.x;
          const y = direction.includes("n")
            ? clamp(rect.y + dy, 0, bottom - 240)
            : rect.y;
          patch(win.id, {
            x,
            y,
            w: direction.includes("e")
              ? clamp(rect.w + dx, 340, w - x)
              : right - x,
            h: direction.includes("s")
              ? clamp(rect.h + dy, 240, h - y)
              : bottom - y,
          });
        }
      },
      () => {
        preview("");
        if (target) patch(win.id, { snap: target });
      },
    );
  }
  function select(e: MouseDrag) {
    if (e.target !== e.currentTarget || e.button !== 0) return;
    setSelected([]);
    const b = e.currentTarget.getBoundingClientRect(),
      startX = e.clientX - b.left,
      startY = e.clientY - b.top;
    trackPointer(
      e,
      (ev) => {
        const x = clamp(ev.clientX - b.left, 0, w),
          y = clamp(ev.clientY - b.top, 0, h);
        const box = {
          x: Math.min(startX, x),
          y: Math.min(startY, y),
          w: Math.abs(x - startX),
          h: Math.abs(y - startY),
        };
        setMarquee(box);
        setSelected(
          Array.from(
            root.current!.querySelectorAll<HTMLElement>("[data-shortcut]"),
          )
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.left < b.left + box.x + box.w &&
                r.right > b.left + box.x &&
                r.top < b.top + box.y + box.h &&
                r.bottom > b.top + box.y
              );
            })
            .map((el) => el.dataset.shortcut!),
        );
      },
      () => setMarquee(null),
    );
  }
  const taskApps = apps.filter(
    (a) => a.pinned !== false || wins.some((x) => x.id === a.id),
  );
  const results = apps.filter((a) =>
    (a.name + " " + a.description)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const clock = now.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  const previewApp = find(hover),
    anchor = icons.current.get(hover)?.getBoundingClientRect();
  const toggleLock = () => {
    dismiss();
    lock(true);
  };
  const noteView = (n: Entry) => (
    <button
      className="flex flex-1 items-center gap-3 text-left"
      onClick={() => n.app && open(n.app)}
    >
      {n.app && find(n.app) ? (
        <AppIcon app={find(n.app)!} />
      ) : (
        <Bell size={18} />
      )}
      <span>
        <strong className="block">{n.title}</strong>
        {n.body}
        <small className="block opacity-60">{age(n.t)}</small>
      </span>
    </button>
  );
  return (
    <DesktopContext.Provider
      value={{ open, close, notify, settings, setSettings, user, apps, dark }}
    >
      <div
        ref={root}
        className={cn(
          "dos relative isolate h-[720px] w-full select-none overflow-hidden rounded-2xl text-[13px] antialiased",
          className,
        )}
        style={{ "--hue": settings.accent, ...style } as CSSProperties}
        data-dark={dark}
        onKeyDown={(e) => {
          if (e.key === "Escape") dismiss();
        }}
        onPointerDown={(e) => {
          if (!(e.target as Element).closest("[data-fly]")) dismiss();
        }}
      >
        <Wallpaper index={settings.wallpaper} />
        <div
          className="absolute inset-x-0 top-0 bottom-12 touch-none"
          inert={locked}
          onPointerDown={select}
          onContextMenu={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            dismiss();
            const b = e.currentTarget.getBoundingClientRect();
            setMenu({
              x: clamp(e.clientX - b.left, 0, w - 215),
              y: clamp(e.clientY - b.top, 0, h - 205),
            });
          }}
        >
          <div
            key={refresh}
            className="pointer-events-none absolute left-2 top-2 grid grid-flow-col gap-1"
            style={{
              gridTemplateRows:
                "repeat(" + Math.max(1, Math.floor((h - 16) / 98)) + ",94px)",
            }}
          >
            {apps
              .filter((a) => a.onDesktop !== false)
              .map((a) => (
                <button
                  key={a.id}
                  data-shortcut={a.id}
                  aria-pressed={selected.includes(a.id)}
                  className="dos-shortcut pointer-events-auto flex w-20 flex-col items-center gap-1.5 rounded-md pt-2 text-[11.5px] leading-tight"
                  onPointerDown={(e) =>
                    setSelected((old) =>
                      e.ctrlKey || e.shiftKey || e.metaKey
                        ? [...new Set([...old, a.id])]
                        : [a.id],
                    )
                  }
                  onClick={(e) => {
                    if (
                      !e.detail ||
                      mobile ||
                      (e.nativeEvent instanceof PointerEvent &&
                        e.nativeEvent.pointerType === "touch")
                    )
                      open(a.id);
                  }}
                  onDoubleClick={() => open(a.id)}
                >
                  <AppIcon app={a} size={42} />
                  {a.name}
                </button>
              ))}
          </div>
          {marquee && (
            <div
              className="absolute border border-[var(--acc)] bg-[var(--soft)]"
              style={{
                left: marquee.x,
                top: marquee.y,
                width: marquee.w,
                height: marquee.h,
              }}
            />
          )}
          {snap && (
            <div
              className="absolute inset-y-1 rounded-xl border border-white/50 bg-white/30 backdrop-blur"
              style={{
                left: snap === "right" ? "50%" : 4,
                right: snap === "left" ? "50%" : 4,
              }}
            />
          )}
          {apps.map((app) => {
            const id = app.id,
              win = wins.find((x) => x.id === id);
            if (!win) return null;
            const rect = geometry(win, w, h);
            const maximize = () => patch(id, { snap: win.snap ? "" : "max" });
            return (
              <div
                key={id}
                ref={(el) => {
                  if (el) dialogs.current.set(id, el);
                  else dialogs.current.delete(id);
                }}
                role="dialog"
                aria-label={app.name}
                data-active={focused === id}
                className="dos-window absolute flex flex-col overflow-hidden border"
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.w,
                  height: rect.h,
                  visibility: win.min ? "hidden" : "visible",
                  zIndex: 10 + wins.indexOf(win),
                  borderRadius: win.snap || mobile ? 0 : 9,
                }}
                onPointerDownCapture={() => {
                  if (focused !== id) focus(id);
                }}
                onFocusCapture={() => {
                  if (focused !== id) focus(id);
                }}
              >
                <header
                  onPointerDown={(e) => drag(e, win)}
                  onDoubleClick={(e) => {
                    if (!mobile && !(e.target as Element).closest("button"))
                      maximize();
                  }}
                  className="flex h-10 shrink-0 touch-none items-center bg-[var(--bar)]"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2 pl-3 text-xs">
                    <AppIcon app={app} size={17} />
                    <span className="truncate">{app.name}</span>
                  </span>
                  <button aria-label="Minimize" onClick={() => minimize(id)}>
                    <Minus size={14} />
                  </button>
                  {!mobile && (
                    <button
                      aria-label={win.snap ? "Restore" : "Maximize"}
                      onClick={maximize}
                    >
                      {win.snap ? <Copy size={12} /> : <Square size={12} />}
                    </button>
                  )}
                  <button aria-label="Close" onClick={() => close(id)}>
                    <X size={15} />
                  </button>
                </header>
                <div className="dos-body relative min-h-0 flex-1 overflow-auto">
                  <DesktopContent app={app} />
                </div>
                {!mobile &&
                  !win.snap &&
                  ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((d) => (
                    <div
                      key={d}
                      data-edge={d}
                      className="absolute z-10 touch-none"
                      onPointerDown={(e) => drag(e, win, d)}
                      style={{
                        cursor: d + "-resize",
                        top: d.includes("s") ? "auto" : 0,
                        left: d.includes("e") ? "auto" : 0,
                        right: d.includes("w") ? "auto" : 0,
                        bottom: d.includes("n") ? "auto" : 0,
                        width: d.length === 2 ? 10 : /e|w/.test(d) ? 5 : "auto",
                        height:
                          d.length === 2 ? 10 : /n|s/.test(d) ? 5 : "auto",
                      }}
                    />
                  ))}
              </div>
            );
          })}
          {menu && (
            <div
              data-fly
              className="dos-fly dos-menu w-[210px] p-1"
              style={{ left: menu.x, top: menu.y }}
            >
              <button
                onClick={() => {
                  redraw(refresh + 1);
                  dismiss();
                }}
              >
                Refresh
              </button>
              <button
                onClick={() => {
                  setSettings({ wallpaper: (settings.wallpaper + 1) % 4 });
                  dismiss();
                }}
              >
                Next wallpaper
              </button>
              <button
                onClick={() => {
                  setSettings({ mode: dark ? "light" : "dark" });
                  dismiss();
                }}
              >
                Switch to {dark ? "light" : "dark"}
              </button>
              <hr />
              {find("terminal") && (
                <button onClick={() => open("terminal")}>Open Terminal</button>
              )}
              {find("settings") && (
                <button onClick={() => open("settings")}>Personalize</button>
              )}
            </div>
          )}
          <div className="absolute bottom-3 right-3 z-[200] grid w-[min(340px,90%)] gap-2">
            {toasts.map((n) => (
              <div key={n.id} className="dos-glass flex gap-2 p-4">
                {noteView(n)}
                <button
                  aria-label="Dismiss"
                  onClick={() => setToasts((old) => old.filter((x) => x !== n))}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
        <footer
          inert={locked}
          className="absolute inset-x-0 bottom-0 z-[300] flex h-12 items-center gap-1 border-t bg-[var(--tb)] px-2 backdrop-blur-2xl"
        >
          {!left && w > 1000 && (
            <div className="flex items-center gap-2 pl-2 text-xs">
              <span className="size-2 rounded-full bg-emerald-500" />
              <div>
                {product}
                <div className="text-[11px] opacity-60">
                  {workspace ? "Burak · MacBook" : "All systems normal"}
                </div>
              </div>
            </div>
          )}
          <div
            className={cn(
              "flex min-w-0 items-center gap-0.5",
              !left && "absolute left-1/2 -translate-x-1/2",
            )}
            style={{
              maxWidth: left
                ? "calc(100% - " + (mobile ? 128 : 184) + "px)"
                : w - 360,
            }}
          >
            <button data-fly aria-label="Start" onClick={() => toggle("start")}>
              <PanelsTopLeft size={23} color="var(--acc)" />
            </button>
            {w > 430 && (
              <button
                data-fly
                aria-label="Search"
                onClick={() => toggle("start")}
                className={w > 1010 ? "dos-search" : ""}
              >
                <Search size={16} />
                {w > 1010 && "Search"}
              </button>
            )}
            <div className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]">
              {taskApps.map((a) => {
                const win = wins.find((x) => x.id === a.id),
                  active = focused === a.id;
                return (
                  <button
                    key={a.id}
                    aria-label={a.name}
                    title={a.name}
                    ref={(el) => {
                      if (el) icons.current.set(a.id, el);
                      else icons.current.delete(a.id);
                    }}
                    className="relative"
                    aria-pressed={active}
                    onClick={() => (active ? minimize(a.id) : open(a.id))}
                    onPointerEnter={() => {
                      clearTimeout(hoverTimer.current);
                      if (win && !mobile)
                        hoverTimer.current = window.setTimeout(
                          () => setHover(a.id),
                          420,
                        );
                    }}
                    onPointerLeave={() => {
                      clearTimeout(hoverTimer.current);
                      hoverTimer.current = window.setTimeout(
                        () => setHover(""),
                        220,
                      );
                    }}
                  >
                    <AppIcon app={a} size={24} />
                    {win && (
                      <span
                        className="absolute bottom-0 h-[3px] rounded-full"
                        style={{
                          width: active ? 16 : 6,
                          background: active ? "var(--acc)" : "var(--muted)",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center">
            {workspace ? (
              <>
                <button
                  aria-label="Temayı değiştir"
                  title="Temayı değiştir"
                  onClick={() => setSettings({ mode: dark ? "light" : "dark" })}
                >
                  {dark ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <button
                  aria-label="Model ve ses ayarları"
                  onClick={() => open("settings")}
                >
                  <Settings size={16} />
                </button>
              </>
            ) : (
              <button
                data-fly
                aria-label="Quick settings"
                onClick={() => toggle("quick")}
              >
                {!mobile && (
                  <>
                    {quick.wifi && !quick.air ? (
                      <Wifi size={16} />
                    ) : (
                      <WifiOff size={16} />
                    )}
                    {quick.vol ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  </>
                )}
                <BatteryFull size={19} />
                {quick.focus && <Moon size={12} />}
              </button>
            )}
            <button
              data-fly
              aria-label="Notifications and calendar"
              onClick={() => toggle("calendar")}
            >
              <span className="text-right text-xs tabular-nums">
                {clock}
                {!mobile && (
                  <span className="block">{now.toLocaleDateString()}</span>
                )}
              </span>
              {notes.length > 0 && (
                <span className="rounded-full bg-[var(--acc)] px-1 text-[10px] text-white">
                  {notes.length}
                </span>
              )}
            </button>
          </div>
        </footer>
        {hover && previewApp && anchor && !fly && (
          <div
            data-fly
            className="dos-fly bottom-14 w-56 p-2"
            style={{
              left: clamp(
                anchor.x - (root.current?.getBoundingClientRect().x ?? 0) - 92,
                4,
                w - 228,
              ),
            }}
            onPointerEnter={() => clearTimeout(hoverTimer.current)}
            onPointerLeave={() => setHover("")}
          >
            <div className="mb-2 flex items-center justify-between">
              {previewApp.name}
              <button
                aria-label="Close previewed app"
                onClick={() => close(hover)}
              >
                <X size={14} />
              </button>
            </div>
            <button
              className="relative block h-32 w-full overflow-hidden rounded-md bg-[var(--win)]"
              onClick={() => open(hover)}
            >
              <span
                inert
                aria-hidden
                ref={(node) => {
                  const content = dialogs.current
                    .get(hover)
                    ?.querySelector<HTMLElement>(".dos-body");
                  if (!node || !content) return;
                  // Snapshot the running app without mounting a second terminal or re-running effects.
                  const copy = content.cloneNode(true) as HTMLElement;
                  copy
                    .querySelectorAll("[id]")
                    .forEach((el) => el.removeAttribute("id"));
                  Object.assign(copy.style, {
                    width: content.clientWidth + "px",
                    height: content.clientHeight + "px",
                    transformOrigin: "0 0",
                    transform:
                      "scale(" +
                      node.clientWidth / Math.max(1, content.clientWidth) +
                      ")",
                    pointerEvents: "none",
                  });
                  node.replaceChildren(copy);
                  copy.scrollTop = content.scrollTop;
                }}
                className="absolute inset-0 text-left"
              />
              <span className="sr-only">{previewApp.name}</span>
            </button>
          </div>
        )}
        {fly === "start" && (
          <div
            data-fly
            className={cn(
              "dos-fly bottom-14 flex h-[min(620px,calc(100%-68px))] w-[min(600px,calc(100%-16px))] flex-col",
              left ? "left-2" : "left-1/2 -translate-x-1/2",
            )}
          >
            <label className="m-5 flex shrink-0 items-center gap-2 rounded-full border bg-[var(--card)] px-4 py-2 shadow-[inset_0_-2px_var(--acc)]">
              <Search size={15} />
              <input
                autoFocus
                className="min-w-0 flex-1 outline-none"
                placeholder={
                  workspace
                    ? "Uygulama ara"
                    : "Search for apps, dashboards and agents"
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) open(results[0].id);
                }}
              />
            </label>
            <div className="min-h-0 flex-1 overflow-auto px-6">
              <strong>
                {query
                  ? results.length
                    ? "Best match"
                    : "No results"
                  : "Pinned"}
              </strong>
              <div
                className={
                  query
                    ? "dos-menu mt-2"
                    : "mt-2 grid grid-cols-3 sm:grid-cols-6"
                }
              >
                {results.map((a) => (
                  <button
                    key={a.id}
                    className="flex flex-col items-center gap-2 rounded-md py-3 text-xs hover:bg-[var(--hover)]"
                    onClick={() => open(a.id)}
                  >
                    <AppIcon app={a} />
                    {a.name}
                  </button>
                ))}
              </div>
              {!query && (
                <>
                  <h3 className="mt-6 font-semibold">Recommended</h3>
                  <div className="mt-2 grid sm:grid-cols-2">
                    {(recent.length
                      ? recent
                      : apps.slice(0, 4).map((a) => ({ id: a.id, t: 0 }))
                    ).map((r) => {
                      const a = find(r.id);
                      return (
                        a && (
                          <button
                            key={r.id}
                            className="flex items-center gap-3 rounded-md p-2 text-left hover:bg-[var(--hover)]"
                            onClick={() => open(a.id)}
                          >
                            <AppIcon app={a} size={28} />
                            <span>
                              {a.name}
                              <small className="block opacity-60">
                                {r.t ? age(r.t) : a.description}
                              </small>
                            </span>
                          </button>
                        )
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-3 border-t p-4">
              <span className="grid size-9 place-items-center rounded-full bg-[var(--acc)] font-semibold text-white">
                {user.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)}
              </span>
              <span>
                {user.name}
                <small className="block opacity-60">{user.email}</small>
              </span>
              <button
                aria-label="Lock"
                className="ml-auto p-2"
                onClick={toggleLock}
              >
                <Power size={18} />
              </button>
            </div>
          </div>
        )}
        {fly === "quick" && (
          <div
            data-fly
            className="dos-fly right-2 bottom-14 w-[min(360px,calc(100%-16px))] p-5"
          >
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ["wifi", "Wi-Fi", Wifi],
                  ["bt", "Bluetooth", Bluetooth],
                  ["air", "Airplane", Plane],
                  ["focus", "Focus", Moon],
                  ["night", "Night light", Sun],
                  ["dark", "Dark mode", Contrast],
                ] as const
              ).map(([key, label, Icon]) => {
                const on =
                  key === "dark"
                    ? dark
                    : key === "wifi"
                      ? quick.wifi && !quick.air
                      : quick[key];
                return (
                  <button
                    key={key}
                    aria-pressed={on}
                    className="text-xs"
                    onClick={() =>
                      key === "dark"
                        ? setSettings({ mode: dark ? "light" : "dark" })
                        : setQuick({
                            ...quick,
                            [key]: !on,
                            ...(key === "wifi" ? { air: false } : {}),
                          })
                    }
                  >
                    <span
                      className={
                        "mb-1 grid h-11 place-items-center rounded-md border " +
                        (on ? "bg-[var(--acc)] text-white" : "bg-[var(--card)]")
                      }
                    >
                      <Icon size={17} />
                    </span>
                    {label}
                  </button>
                );
              })}
            </div>
            {(
              [
                ["bright", "Brightness", Sun],
                ["vol", "Volume", Volume2],
              ] as const
            ).map(([key, label, Icon]) => (
              <label key={key} className="mt-5 flex items-center gap-3">
                <Icon size={16} />
                <input
                  type="range"
                  aria-label={label}
                  className="min-w-0 flex-1 accent-[var(--acc)]"
                  min={key === "bright" ? 30 : 0}
                  max={100}
                  value={quick[key]}
                  onChange={(e) =>
                    setQuick({ ...quick, [key]: +e.target.value })
                  }
                />
                {quick[key]}
              </label>
            ))}
            <div className="mt-5 flex gap-2 border-t pt-3">
              <BatteryFull size={20} />
              84%<span className="ml-auto opacity-60">2 h 41 min left</span>
            </div>
          </div>
        )}
        {fly === "calendar" && (
          <div
            data-fly
            className="dos-fly right-2 bottom-14 w-[min(360px,calc(100%-16px))] p-4"
          >
            <strong>Notifications</strong>
            {notes.length ? (
              <button
                className="float-right"
                onClick={() => {
                  setNotes([]);
                  setToasts([]);
                }}
              >
                Clear all
              </button>
            ) : (
              <p className="my-6 text-center opacity-60">
                No new notifications
              </p>
            )}
            <div className="grid max-h-48 gap-2 overflow-auto py-2">
              {notes.map((n) => (
                <div key={n.id} className="dos-card p-2">
                  {noteView(n)}
                </div>
              ))}
            </div>
            <strong>
              {now.toLocaleDateString([], {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </strong>
            <div className="mt-4 grid grid-cols-7 place-items-center gap-y-1 text-xs">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <span key={d}>{d}</span>
              ))}
              {Array.from(
                {
                  length: new Date(
                    now.getFullYear(),
                    now.getMonth() + 1,
                    0,
                  ).getDate(),
                },
                (_, i) => (
                  <span
                    key={i}
                    style={{
                      gridColumnStart: i
                        ? undefined
                        : new Date(
                            now.getFullYear(),
                            now.getMonth(),
                            1,
                          ).getDay() + 1,
                    }}
                    className={
                      "grid size-8 place-items-center rounded-full " +
                      (now.getDate() === i + 1
                        ? "bg-[var(--acc)] text-white"
                        : "")
                    }
                  >
                    {i + 1}
                  </span>
                ),
              )}
            </div>
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-0 z-[500] bg-black"
          style={{ opacity: (1 - quick.bright / 100) * 0.7 }}
        />
        {quick.night && (
          <div className="pointer-events-none absolute inset-0 z-[501] bg-orange-400/20 mix-blend-multiply" />
        )}
        {locked && (
          <button
            autoFocus
            aria-label="Unlock"
            onClick={() => lock(false)}
            className="absolute inset-0 z-[600] text-white"
          >
            <Wallpaper index={settings.wallpaper} />
            <span className="absolute inset-0 flex flex-col items-center justify-evenly bg-black/40">
              <span className="text-xl">
                {now.toDateString()}
                <strong className="block text-[clamp(44px,10vw,110px)]">
                  {clock}
                </strong>
              </span>
              <span>
                {user.name}
                <br />
                Click anywhere to unlock
              </span>
            </span>
          </button>
        )}
      </div>
    </DesktopContext.Provider>
  );
}
export default DesktopOS;
