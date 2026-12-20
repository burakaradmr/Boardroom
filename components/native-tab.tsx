import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCw, MonitorUp } from "lucide-react";

type App = "orca" | "brave";
type Result = { id?: string; image?: string; serial?: number; url?: string };
type Host = HTMLIFrameElement & {
  privateWindow?: boolean;
  workspace: (app: App, data: object) => Promise<Result>;
  cast: (app: App, canvas: HTMLCanvasElement | null) => void;
  isOpen: () => boolean;
  isCasting: (app: App) => boolean;
  present: (canvas: HTMLCanvasElement) => void;
};
type RemoteEvent = {
  type: string;
  key?: string;
  x?: number;
  y?: number;
  held?: boolean;
  delta?: number;
};
const message = (e: unknown) =>
  e instanceof Error ? e.message : String((e as Error)?.message || e);

export function NativeTab({ app }: { app: App }) {
  const host = window.frameElement as Host;
  const brave = app === "brave";
  const canvas = useRef<HTMLCanvasElement>(null),
    address = useRef<HTMLInputElement>(null);
  const session = useRef(""),
    held = useRef(false),
    lastClick = useRef(0);
  const [attempt, retry] = useState(0),
    [error, fail] = useState(""),
    [ready, setReady] = useState(false);
  const [casting, setCasting] = useState(false),
    [pending, wait] = useState(false);
  const [url, setUrl] = useState("");
  const pc = useRef<HTMLCanvasElement>(null);
  const disconnect = useRef<null | (() => void)>(null);
  const [linked, link] = useState(false);
  const [notice, explain] = useState("");
  useEffect(() => {
    const stop = () => disconnect.current?.();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
  const opened = useRef(false);
  const [launched, setLaunched] = useState(false);
  const [external, setExternal] = useState(brave);
  useEffect(() => {
    if (brave && !opened.current && host.isOpen()) {
      opened.current = true;
      void youtube();
    }
  }, [brave]);
  async function youtube(target = "https://www.youtube.com/") {
    try {
      await call("youtube", { url: target });
      if (address.current) address.current.value = target;
      setExternal(true);
      setLaunched(true);
      explain("");
    } catch (e) {
      explain(message(e));
    }
  }
  async function connect() {
    if (disconnect.current) return disconnect.current();
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "window", frameRate: 20 },
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      if (
        !track ||
        track.readyState !== "live" ||
        track.getSettings().displaySurface !== "window"
      )
        throw Error("Pencereler bölümünden yalnızca YouTube penceresini seç.");
      const c = pc.current;
      if (!c || !host.isOpen() || disconnect.current) {
        track.stop();
        return;
      }
      const video = document.createElement("video");
      video.muted = true;
      video.srcObject = stream;
      let timer = 0;
      const stop = () => {
        track.onended = null;
        track.stop();
        video.srcObject = null;
        clearInterval(timer);
        c.width = 1;
        host.cast("brave", null);
        host.privateWindow = false;
        disconnect.current = null;
        link(false);
      };
      disconnect.current = stop;
      track.onended = stop;
      host.privateWindow = true;
      await video.play();
      if (disconnect.current !== stop) return;
      if (!host.isOpen()) return stop();
      link(true);
      host.cast("brave", c);
      explain("");
      timer = window.setInterval(() => {
        if (
          video.readyState < 2 ||
          (!host.isOpen() && !host.isCasting("brave"))
        )
          return;
        const width = Math.min(video.videoWidth, 1440);
        const height = Math.round(
          (width * video.videoHeight) / video.videoWidth,
        );
        if (c.width !== width || c.height !== height) {
          c.width = width;
          c.height = height;
        }
        c.getContext("2d")!.drawImage(video, 0, 0, width, height);
        host.present(c);
      }, 55);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (stream && stream.getVideoTracks()[0]?.onended) disconnect.current?.();
      explain(
        stream
          ? message(e)
          : "Pencere paylaşılmadı. Brave’den bir pencere seçerek yeniden deneyebilirsin.",
      );
    }
  }
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    if (brave) return;
    const c = canvas.current!;
    function zoomAt(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      c.style.transformOrigin = event.offsetX + "px " + event.offsetY + "px";
      setZoom((v) =>
        Math.max(1, Math.min(3, v - Math.sign(event.deltaY) * 0.25)),
      );
    }
    c.addEventListener("wheel", zoomAt, { passive: false });
    return () => c.removeEventListener("wheel", zoomAt);
  }, [brave]);
  const events = useRef<RemoteEvent[]>([]),
    sending = useRef(false);
  const call = (op: string, data = {}) =>
    host.workspace(app, { op, id: session.current, ...data });
  useEffect(() => {
    const surface = canvas.current!;
    let done = false,
      timer = 0,
      serial = -1,
      lastUrl = "";
    const sync = () => {
      const on = host.isCasting(app);
      setCasting(on);
      if (brave && !on && pc.current?.style.display === "block")
        disconnect.current?.();
    };
    const shutdown = () => {
      if (session.current) call("close").catch(() => {});
      session.current = "";
    };
    // A closed laptop is not a closed tab. Renew without decoding offscreen frames.
    const keepAlive = brave
      ? window.setInterval(() => {
          if (
            session.current &&
            (disconnect.current || (!host.isOpen() && !host.isCasting(app)))
          )
            call("frame", { serial }).catch(() => {});
        }, 12000)
      : 0;
    window.addEventListener("pagehide", shutdown);
    window.addEventListener("message", sync);
    async function poll() {
      if (done) return;
      const front = surface.closest(".dos-window[data-active=true]");
      if (
        (brave && !session.current) ||
        disconnect.current ||
        (!host.isCasting(app) && (!host.isOpen() || (!brave && !front)))
      ) {
        if (!brave && session.current) {
          const id = session.current;
          session.current = "";
          setReady(false);
          await host.workspace(app, { op: "close", id }).catch(() => {});
        }
        timer = window.setTimeout(poll, 500);
        return;
      }
      try {
        const result = session.current
          ? await call("frame", { serial })
          : await call("open");
        if (done) {
          if (result.id)
            await host.workspace(app, { op: "close", id: result.id });
          return;
        }
        if (result.id) session.current = result.id;
        if (
          result.url &&
          result.url !== "about:blank" &&
          result.url !== lastUrl
        ) {
          lastUrl = result.url;
          setUrl(lastUrl);
          if (address.current && document.activeElement !== address.current)
            address.current.value = lastUrl;
        }
        if (result.image) {
          const img = new Image();
          img.src = "data:image/jpeg;base64," + result.image;
          await img.decode();
          if (done) return;
          serial = result.serial ?? -1;
          if (surface.width !== img.width || surface.height !== img.height) {
            surface.width = img.width;
            surface.height = img.height;
          }
          surface.getContext("2d")!.drawImage(img, 0, 0);
          host.present(surface);
        }
        setReady(true);
        timer = window.setTimeout(
          poll,
          host.isCasting(app) || surface.closest("[data-active=true]")
            ? brave
              ? 42
              : 105
            : 750,
        );
      } catch (e) {
        if (done) return;
        if (!host.isOpen() && !host.isCasting(app)) {
          timer = window.setTimeout(poll, 600);
          return;
        }
        fail(message(e));
        setReady(false);
        if (!disconnect.current) host.cast(app, null);
      }
    }
    poll();
    return () => {
      done = true;
      clearTimeout(timer);
      window.removeEventListener("message", sync);
      host.cast(app, null);
      clearInterval(keepAlive);
      window.removeEventListener("pagehide", shutdown);
      shutdown();
      events.current = [];
    };
  }, [attempt]);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (
        brave &&
        e.ctrlKey &&
        e.code === "KeyL" &&
        canvas.current?.closest(".dos-window[data-active=true]")
      ) {
        e.preventDefault();
        address.current?.focus();
        address.current?.select();
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, [brave]);
  async function navigate(op: string, text = "") {
    if (pending || disconnect.current) return;
    fail("");
    wait(true);
    try {
      let target = text.trim();
      if (op === "navigate") {
        if (!target) return;
        if (!/^https?:\/\//i.test(target))
          target = /^[^\s/]+\.[^\s/]+/.test(target)
            ? "https://" + target
            : "https://search.brave.com/search?q=" + encodeURIComponent(target);
        if (new URL(target).protocol !== "https:")
          throw Error("HTTPS bağlantısı kullan.");
        if (
          [
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "music.youtube.com",
            "youtu.be",
          ].includes(new URL(target).hostname)
        )
          return await youtube(target);
        address.current!.value = target;
      }
      if (!session.current) {
        const { id } = await call("open");
        if (!id) throw Error("Brave başlatılamadı.");
        if (!canvas.current || !host.isOpen()) {
          await host.workspace(app, { op: "close", id });
          return;
        }
        session.current = id;
      }
      canvas.current?.focus();
      await call(op, { url: target });
      setExternal(false);
      explain("");
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (brave && attempt) void navigate("navigate", address.current?.value);
  }, [attempt]);
  async function push(event: RemoteEvent) {
    if (!ready || disconnect.current) return;
    const q = events.current;
    if (event.type === "move" && q.at(-1)?.type === "move") q.pop();
    q.push(event);
    if (sending.current) return;
    sending.current = true;
    try {
      while (q.length) await call("input", { events: q.splice(0, 64) });
    } catch (e) {
      fail(message(e));
    } finally {
      sending.current = false;
    }
  }
  function pointer(
    e:
      | React.PointerEvent<HTMLCanvasElement>
      | React.WheelEvent<HTMLCanvasElement>,
    type: string,
  ) {
    const c = e.currentTarget;
    const scale = Math.min(c.clientWidth / c.width, c.clientHeight / c.height);
    const x =
      0.5 + (e.nativeEvent.offsetX - c.clientWidth / 2) / (c.width * scale);
    const y =
      0.5 + (e.nativeEvent.offsetY - c.clientHeight / 2) / (c.height * scale);
    if (!held.current && (x < 0 || x > 1 || y < 0 || y > 1)) return;
    if (type === "down" && "pointerId" in e) {
      if (e.button !== 0) return;
      held.current = true;
      c.focus();
      c.setPointerCapture(e.pointerId);
      if (!brave && e.timeStamp - lastClick.current < 340) type = "double";
      lastClick.current = e.timeStamp;
    }
    if (type === "up") {
      if (!held.current) return;
      held.current = false;
    }
    push({
      type,
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
      held: held.current,
      delta: "deltaY" in e ? -e.deltaY * (e.deltaMode ? 36 : 1) : 0,
    });
  }
  return (
    <div className="native-tab">
      <div className="native-bar">
        {linked ? (
          <span style={{ flex: 1 }}>
            Canlı pencere · Kontrol ve ses PC’deki Brave’de
          </span>
        ) : brave ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate("navigate", address.current!.value);
            }}
          >
            <button
              type="button"
              disabled={external || pending}
              title="Geri"
              onClick={() => navigate("back")}
            >
              <ArrowLeft size={17} />
            </button>
            <button
              type="button"
              disabled={external || pending}
              title="İleri"
              onClick={() => navigate("forward")}
            >
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              title="Yenile"
              onClick={() =>
                external ? youtube(address.current?.value) : navigate("reload")
              }
            >
              <RotateCw size={16} />
            </button>
            <input
              ref={address}
              defaultValue="https://www.youtube.com/"
              aria-label="Brave adresi"
              placeholder="Brave ile ara veya bağlantı gir"
              onFocus={(e) => e.target.select()}
            />
            <button disabled={pending}>{pending ? "Açılıyor…" : "Git"}</button>
          </form>
        ) : (
          <>
            <span style={{ flex: 1 }}>Orca · Canlı pencere</span>
            <button
              onClick={() => setZoom(1)}
              title="Ctrl + tekerlek ile yakınlaştır"
            >
              Sıfırla · %{zoom * 100}
            </button>
          </>
        )}

        <button
          className="cast-button"
          aria-pressed={casting}
          disabled={!external && (!ready || (brave && !url))}
          onClick={() => {
            if (linked) disconnect.current?.();
            else if (casting) host.cast(app, null);
            else if (external) void connect();
            else host.cast(app, canvas.current);
          }}
        >
          <MonitorUp size={16} />
          {casting ? "Yayını durdur" : "Tahtada yayınla"}
        </button>
      </div>
      {notice && !linked && (
        <div className="native-bar">
          {notice}
          <button onClick={() => explain("")}>Kapat</button>
        </div>
      )}
      {error && !linked && (
        <div role="alert">
          {error}{" "}
          <button
            onClick={() => {
              fail("");
              setReady(false);
              setUrl("");
              retry((n) => n + 1);
            }}
          >
            Yeniden bağlan
          </button>
        </div>
      )}
      <div className="native-view">
        <canvas
          style={{ transform: "scale(" + zoom + ")" }}
          ref={canvas}
          tabIndex={0}
          aria-label={brave ? "Brave sayfası" : "Orca penceresi"}
          onPointerDown={(e) => pointer(e, "down")}
          onPointerUp={(e) => pointer(e, "up")}
          onPointerCancel={(e) => pointer(e, "up")}
          onPointerMove={(e) => pointer(e, "move")}
          onWheel={(e) => {
            if (!e.ctrlKey) pointer(e, "wheel");
          }}
          onPaste={(e) => {
            e.preventDefault();
            for (const key of e.clipboardData
              .getData("text/plain")
              .slice(0, 2048))
              push({ type: "key", key });
          }}
          onKeyDown={(e) => {
            if (
              e.metaKey ||
              e.ctrlKey ||
              e.altKey ||
              e.key === "Escape" ||
              e.key === "F9"
            )
              return;
            if (
              e.key.length === 1 ||
              /^(Arrow\w+|Enter|Tab|Home|End|Delete|PageUp|PageDown|Backspace)$/.test(
                e.key,
              )
            ) {
              e.preventDefault();
              push({ type: "key", key: e.key });
            }
          }}
        />
        {brave && (
          <canvas
            data-private-window=""
            ref={pc}
            style={{
              display: linked ? "block" : "none",
              background: "#101010",
            }}
          />
        )}
        {!linked && (external || !ready || (brave && !url)) && (
          <div className="native-start">
            <img src={"/" + app + "-icon.png"} alt="" width={76} />
            <p>
              {external
                ? notice
                  ? "Brave"
                  : launched
                    ? "YouTube PC’deki Brave’de açık"
                    : "YouTube açılıyor…"
                : error
                  ? "Bağlantı kesildi"
                  : "Bağlanıyor…"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
