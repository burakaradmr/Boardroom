import { createRoot } from "react-dom/client";
import { LogOut } from "lucide-react";
import {
  FoldEditor,
  LiveAgents,
  Records,
  ProjectTerminal,
} from "@/components/boardroom-workspace";
import { useState, useEffect } from "react";
import { DesktopOS, type DesktopApp } from "@/components/ui/desktop-os";
import { toCanvas } from "html-to-image";

import { NativeTab } from "@/components/native-tab";
const logo = (id: string) => (
  <img
    style={{ width: "100%", height: "100%", objectFit: "contain" }}
    src={"/" + id + "-icon.png"}
    alt=""
    draggable={false}
  />
);
const host = document.getElementById("desktop")!;
const root = createRoot(host);
const embedded = window.parent !== window && host.dataset.macbook === "true";
if (!embedded) location.replace("/?macbook=1");
else {
  const send = (action: string) =>
    window.parent.postMessage(
      { type: "boardroom-desktop", action },
      window.parent.location.origin,
    );
  function Sharing() {
    const [sharing, update] = useState(false);
    useEffect(() => {
      function sync(e: MessageEvent) {
        if (e.source === parent && e.data?.type === "mac-share")
          update(e.data.on);
      }
      window.addEventListener("message", sync);
      return () => window.removeEventListener("message", sync);
    }, []);
    return (
      <button
        aria-pressed={sharing}
        className={sharing ? "text-emerald-300" : "text-orange-200"}
        onClick={() => {
          const direct = document.querySelector<HTMLButtonElement>(
            ".dos-window[data-active=true] .cast-button:enabled",
          );
          if (!sharing && direct) direct.click();
          else send("share");
        }}
      >
        {sharing ? "Tahtada · Durdur" : "Tahtada paylaş"}
      </button>
    );
  }
  const apps: DesktopApp[] = [
    {
      id: "orca",
      name: "Orca",
      hue: 223,
      icon: logo("orca"),
      description: "Canlı kod editörü",
      content: <NativeTab app="orca" />,
      width: 1020,
      height: 620,
    },
    {
      id: "brave",
      name: "Brave",
      hue: 18,
      icon: logo("brave"),
      description: "Web ve medya yayını",
      content: <NativeTab app="brave" />,
      width: 1030,
      height: 640,
    },
    {
      id: "fold",
      name: "Fold",
      hue: 25,
      icon: logo("fold"),
      description: "Fold kaynak dosyaları",
      content: <FoldEditor />,
      width: 960,
      height: 620,
    },
    {
      id: "agents",
      name: "Ajanlar",
      glyph: "chat",
      hue: 163,
      description: "Masadaki modellerle konuş",
      content: <LiveAgents />,
      width: 710,
      height: 510,
    },
    {
      id: "records",
      name: "Tutanaklar",
      glyph: "inbox",
      hue: 203,
      description: "Kayıt klasörü",
      content: <Records />,
      width: 840,
      height: 540,
    },
    {
      id: "terminal",
      name: "Terminal",
      glyph: "terminal",
      hue: 222,
      description: "Fold · Cargo ve proje komutları",
      content: <ProjectTerminal />,
    },
    {
      id: "settings",
      name: "Ajan ayarları",
      glyph: "gear",
      hue: 210,
      description: "Model, efor ve ses",
      launch: () => send("settings"),
    },
  ];
  function Tabs() {
    const [current, focus] = useState("");
    useEffect(() => {
      const change = (e: Event) => focus((e as CustomEvent<string>).detail);
      window.addEventListener("desktop-focus", change);
      return () => window.removeEventListener("desktop-focus", change);
    }, []);
    return (
      <nav aria-label="Uygulamalar" className="flex gap-1">
        {apps.slice(0, 3).map((a) => (
          <button
            className="desktop-tab"
            aria-pressed={current === a.id}
            key={a.id}
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("desktop-open", { detail: a.id }),
              )
            }
          >
            <span style={{ width: 20 }}>{a.icon}</span>
            {a.name}
          </button>
        ))}
      </nav>
    );
  }
  root.render(
    <div className="flex h-dvh flex-col bg-[#161719]">
      <header className="flex h-9 shrink-0 items-center gap-5 px-4 text-sm text-zinc-200">
        <strong className="mr-auto">Burak · MacBook</strong>
        <Tabs />
        <button onClick={()=>send("write")}>Odaya yaz</button>
        <Sharing />
        <button
          className="flex items-center gap-2"
          onClick={() => send("exit")}
        >
          Masaya dön · Esc <LogOut size={15} />
        </button>
      </header>
      <DesktopOS
        className="min-h-0 flex-1 rounded-none"
        apps={apps}
        product="Boardroom"
        workspace
        user={{ name: "Burak" }}
        defaultOpen={[]}
      />
    </div>,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.isComposing) return;
      if (e.key === "Escape" && document.querySelector(".dos-fly")) return;
      const action = ({ Escape: "exit", F9: "home" } as Record<string, string>)[
        e.key
      ];
      if (action) {
        e.preventDefault();
        if (!e.repeat) send(action);
      }
    },
    true,
  );
  // Render the same desktop into the WebGL texture for the distant laptop and board.
  let timer = 0,
    rendering = false,
    dirty = false;
  async function capture() {
    timer = 0;
    if (rendering) {
      dirty = true;
      return;
    }
    rendering = true;
    try {
      const bitmap = await toCanvas(host, { pixelRatio: 1, skipFonts: true, filter: node => !node.hasAttribute?.("data-private-window") });
      const frame = window.frameElement;
      frame?.dispatchEvent(
        new CustomEvent("desktop-paint", { detail: bitmap }),
      );
    } catch (error) {
      console.warn("MacBook ekranı", error);
    } finally {
      rendering = false;
      if (dirty) {
        dirty = false;
        schedule();
      }
    }
  }
  const observer = new MutationObserver(() => {
    if (!timer) schedule();
  });
  observer.observe(host, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  function schedule() {
    clearTimeout(timer);
    timer = window.setTimeout(capture, 320);
  }
  for (const event of ["pointerup", "keyup", "input", "scroll", "resize"])
    window.addEventListener(event, schedule, true);
  window.addEventListener("message", (e) => {
    if (e.source === parent && e.data === "capture") schedule();
  });
  requestAnimationFrame(() => requestAnimationFrame(schedule));
}
