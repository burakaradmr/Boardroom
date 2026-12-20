import { useState, useRef, useEffect } from "react";
import {
  Send,
  RefreshCw,
  Square,
  FileCode2,
  MonitorUp,
  Check,
  Save,
  ExternalLink,
  Search,
  ChevronRight,
} from "lucide-react";
import { useDesktop } from "@/components/ui/desktop-os";
type FileMap = Record<string, string>;
type Agent = { name: string; id: string; model: string; effort: string };
type Turn = { role: string; text: string };
type Minutes = { name: string; time: number };
type Responses = {
  agents: Agent[];
  chat: { model: string; text: string; effort: string };
  status: { version: string; voices: string[] };
  list: { files: FileMap };
  minutes: { records: Minutes[]; text: string };
  check: { ok: boolean; output: string };
  native: { ok: boolean };
  save: { ok: boolean; backup?: string };
  project: { ok: boolean };
};
type Bridge = <K extends keyof Responses>(
  op: K,
  data?: Record<string, unknown>,
  signal?: AbortSignal,
) => Promise<Responses[K]>;
function bridge<K extends keyof Responses>(
  op: K,
  data?: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const frame = window.frameElement as HTMLIFrameElement & {
    workspace: Bridge;
  };
  return frame.workspace(op, data, signal);
}
const message = (err: unknown) => String((err as Error)?.message || err);
const fileList = async () => (await bridge("list")).files;
const editorCache = "boardroom.fold.drafts";
function cachedDrafts(): Record<string, { base: string; text: string }> {
  try {
    return JSON.parse(sessionStorage.getItem(editorCache) || "{}");
  } catch {
    return {};
  }
}
export function FoldEditor() {
  const { notify } = useDesktop();
  const [files, setFiles] = useState<FileMap>({}),
    [name, pick] = useState("src/main.rs"),
    [drafts, setDrafts] = useState(cachedDrafts);
  const [busy, wait] = useState(""),
    [note, report] = useState("Fold açılıyor…"),
    [output, log] = useState("");
  const base = files[name],
    draft = drafts[name],
    value = draft?.text ?? base ?? "",
    conflict = !!draft && draft.base !== base;
  const dirty = !!draft;
  async function load() {
    wait("Yükleniyor");
    try {
      const data = await fileList();
      setFiles(data);
      report("Kaydedildi");
    } catch (e) {
      report(message(e));
    } finally {
      wait("");
    }
  }
  useEffect(() => {
    load();
  }, []);
  function edit(text: string) {
    const next = { ...drafts };
    if (text === base) delete next[name];
    else next[name] = { text, base: draft?.base ?? base };
    setDrafts(next);
    log("");
    report(text === base ? "Diskle aynı" : "Oturum taslağı · Diske yazılmadı");
    try {
      sessionStorage.setItem(editorCache, JSON.stringify(next));
    } catch {
      report("Taslak bellekte. Pencereyi kapatmadan kaydet.");
    }
  }
  async function run(op: "check" | "native" | "save" | "project") {
    if (busy || base === undefined) return;
    if (op === "save" && (!dirty || conflict)) return;
    wait(op === "check" ? "Cargo çalışıyor…" : "İşleniyor…");
    log("");
    try {
      if (op === "save") {
        const result = await bridge("save", { name, base, text: value });
        if (!result.ok) throw Error("Kaydedilemedi.");
        setFiles({ ...files, [name]: value });
        const next = { ...drafts };
        delete next[name];
        setDrafts(next);
        try {
          sessionStorage.setItem(editorCache, JSON.stringify(next));
        } catch {}
        report("Kaydedildi · " + name);
        notify({ app: "fold", title: "Fold kaydedildi", body: name });
      } else if (op === "check") {
        const result = await bridge("check", { name, base, text: value });
        log(result.output);
        report(result.ok ? "Cargo check geçti" : "Derleme hatası");
      } else {
        await bridge(op, { name });
        report(op === "native" ? "Fold.exe açıldı" : "Kaynak tahtada");
      }
    } catch (e) {
      report(message(e));
    } finally {
      wait("");
    }
  }

  const editor = useRef<HTMLTextAreaElement>(null);
  const code = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLPreElement>(null);
  const [menu, toggle] = useState("");
  useEffect(() => {
    if (!menu) return;
    function dismiss(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        toggle("");
      }
    }
    document.addEventListener("keydown", dismiss, true);
    return () => document.removeEventListener("keydown", dismiss, true);
  }, [menu]);
  const [zoom, scale] = useState(100);
  const [position, locate] = useState([1, 1]);
  const [query, search] = useState("");
  const [closed, hide] = useState<string[]>([]);
  const tabs = Object.keys(files).filter((n) => !closed.includes(n));
  function choose(n: string) {
    hide((old) => old.filter((t) => t !== n));
    pick(n);
    log("");
    report("");
    toggle("");
    locate([1, 1]);
  }
  function find() {
    const el = editor.current;
    if (!el || !query) return;
    const text = el.value.toLocaleLowerCase("tr"),
      word = query.toLocaleLowerCase("tr");
    let i = text.indexOf(word, el.selectionEnd);
    if (i < 0) i = text.indexOf(word);
    if (i < 0) {
      report("Bulunamadı");
      return;
    }
    el.focus();
    el.setSelectionRange(i, i + query.length);
    el.scrollTop = Math.max(
      0,
      ((text.slice(0, i).split("\n").length - 4) * 26 * zoom) / 100,
    );
  }
  const lines = value.replaceAll("\r", "").split("\n");
  const highlighted = lines.map((line, i) => (
    <span key={i}>
      {line
        .split(
          /(\/\/.*$|#!.*$|"(?:\\.|[^"\\])*"|\b(?:as|let|impl|fn|struct|mut|return|pub|const|use|enum|if|else|match|for|in|while|loop|true|false|move|async|await|ref|trait|where)\b|\b\d+\b)/g,
        )
        .map((word, j) =>
          j % 2 ? (
            <span
              key={j}
              style={{
                color:
                  word.startsWith("//") ||
                  word.startsWith("#!") ||
                  word.startsWith('"')
                    ? "#a4d475"
                    : /^\d/.test(word)
                      ? "#a3d2dc"
                      : "#ff882f",
              }}
            >
              {word}
            </span>
          ) : (
            word
          ),
        )}
      {"\n"}
    </span>
  ));
  return (
    <div
      className="fold-editor"
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest(".fold-menu")) toggle("");
      }}
      style={{ "--fz": zoom / 100 } as React.CSSProperties}
    >
      <div className="fold-menu">
        {["Dosya", "Düzen", "Görünüm", "Ara"].map((label) => (
          <button
            key={label}
            aria-expanded={menu === label}
            onClick={() => toggle(menu === label ? "" : label)}
          >
            {label}
          </button>
        ))}
        {menu && (
          <div
            className="fold-options dos-fly"
            style={{
              left: ["Dosya", "Düzen", "Görünüm", "Ara"].indexOf(menu) * 65,
            }}
          >
            {menu === "Dosya" && (
              <>
                <button
                  disabled={!!busy || !dirty || conflict}
                  onClick={() => {
                    toggle("");
                    run("save");
                  }}
                >
                  Kaydet · Ctrl+S
                </button>
                <button
                  disabled={!!busy}
                  onClick={() => {
                    toggle("");
                    load();
                  }}
                >
                  Diskten yenile
                </button>
                <button
                  disabled={!!busy || !base || dirty}
                  onClick={() => {
                    toggle("");
                    run("native");
                  }}
                >
                  Fold.exe ile aç
                </button>
                {Object.keys(files).map((n) => (
                  <button key={n} disabled={!!busy} onClick={() => choose(n)}>
                    {n}
                  </button>
                ))}
              </>
            )}
            {menu === "Düzen" && (
              <>
                <button
                  onClick={() => {
                    toggle("");
                    editor.current?.select();
                  }}
                >
                  Tümünü seç
                </button>
                <button
                  disabled={!!busy || !base || conflict}
                  onClick={() => {
                    toggle("");
                    run("check");
                  }}
                >
                  Cargo check
                </button>
              </>
            )}
            {menu === "Görünüm" && (
              <>
                <button onClick={() => scale(Math.min(150, zoom + 10))}>
                  Yakınlaştır
                </button>
                <button onClick={() => scale(Math.max(70, zoom - 10))}>
                  Uzaklaştır
                </button>
                <button onClick={() => scale(100)}>Gerçek boyut</button>
                <button
                  disabled={!!busy || !base || dirty}
                  onClick={() => {
                    toggle("");
                    run("project");
                  }}
                >
                  Kaynağı tahtada aç
                </button>
              </>
            )}
            {menu === "Ara" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  find();
                }}
              >
                <input
                  autoFocus
                  aria-label="Metin ara"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <button>Sonrakini bul</button>
              </form>
            )}
          </div>
        )}
      </div>
      <div className="fold-tabs" role="tablist">
        {tabs.map((n) => (
          <div key={n} className={name === n ? "selected" : ""}>
            <button
              role="tab"
              aria-selected={name === n}
              disabled={!!busy}
              onClick={() => choose(n)}
            >
              <FileCode2 size={15} />
              {n.split("/").pop()}
              {drafts[n] ? " •" : ""}
            </button>
            <button
              disabled={!!busy || tabs.length === 1}
              aria-label={n + " sekmesini kapat"}
              onClick={() => {
                if (n === name) choose(tabs.find((t) => t !== n)!);
                hide([...closed, n]);
              }}
            >
              ×
            </button>
          </div>
        ))}
        <button title="Dosya aç" onClick={() => toggle("Dosya")}>
          ＋
        </button>
      </div>
      {conflict && (
        <div className="bg-amber-100 p-2 text-amber-950">
          Diskteki dosya değişmiş. Taslağı kopyalayıp diskteki sürüme dön.
        </div>
      )}
      <div className="fold-code" key={name}>
        <pre aria-hidden ref={gutter} className="fold-gutter">
          {lines.map((_, i) => i + 1).join("\n")}
        </pre>
        <pre aria-hidden ref={code} className="fold-highlight">
          {highlighted}
        </pre>
        <textarea
          ref={editor}
          onScroll={(e) => {
            code.current!.scrollTop = gutter.current!.scrollTop =
              e.currentTarget.scrollTop;
            code.current!.scrollLeft = e.currentTarget.scrollLeft;
          }}
          onSelect={(e) => {
            const el = e.currentTarget,
              before = el.value.slice(0, el.selectionStart);
            locate([
              before.split("\n").length,
              before.length - before.lastIndexOf("\n"),
            ]);
          }}
          aria-label="Fold kaynak kodu"
          className="min-h-0 flex-1 resize-none bg-[#14171d] p-4 font-mono text-[14px] leading-6 whitespace-pre text-[#e6ebf3] outline-none"
          wrap="off"
          spellCheck={false}
          readOnly={base === undefined || !!busy}
          value={value}
          onChange={(e) =>
            edit(
              e.target.value.replace(
                /\r?\n/g,
                base.includes("\r\n") ? "\r\n" : "\n",
              ),
            )
          }
          onKeyDown={(e) => {
            if (e.ctrlKey && e.code === "KeyF") {
              e.preventDefault();
              toggle("Ara");
            }
            if (e.ctrlKey && e.code === "KeyS") {
              e.preventDefault();
              run("save");
            }
          }}
        />
      </div>
      {output && (
        <pre className="max-h-36 overflow-auto bg-zinc-950 p-3 text-xs whitespace-pre-wrap text-zinc-200 select-text">
          {output}
        </pre>
      )}
      <div className="fold-status">
        <i style={{ color: dirty ? "#ff882f" : "#a4d475" }}>●</i>
        <span role="status" className="flex-1">
          {busy || note || (dirty ? "Taslak" : "Kaydedildi")}
        </span>
        {dirty && (
          <button
            disabled={!!busy}
            onClick={() => {
              if (
                confirm("Bu dosyadaki kaydedilmemiş düzenlemeler silinsin mi?")
              )
                edit(base);
            }}
          >
            Taslağı bırak
          </button>
        )}
        <span>
          Sat {position[0]}, Süt {position[1]}
        </span>
        <span>{name.split(".").pop()?.toUpperCase()}</span>
        <span>UTF-8</span>
        <span>{value.includes("\r\n") ? "CRLF" : "LF"}</span>
        <button onClick={() => scale(100)}>{zoom}%</button>
      </div>
    </div>
  );
}
export function LiveAgents() {
  const [agents, setAgents] = useState<Agent[]>([]),
    [id, setId] = useState(""),
    [error, setError] = useState(""),
    [input, type] = useState(""),
    [busy, wait] = useState(false);
  const [threads, update] = useState<Record<string, Turn[]>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem("br.desktop.chat") || "{}");
    } catch {
      return {};
    }
  });
  const job = useRef<AbortController | null>(null),
    end = useRef<HTMLDivElement>(null);
  const selected = agents.find((a) => a.id === id),
    thread = threads[id] ?? [];
  function refresh() {
    bridge("agents")
      .then((list) => {
        setAgents(list);
        setId((old) =>
          list.some((a) => a.id === old) ? old : (list[0]?.id ?? ""),
        );
      })
      .catch((e) => setError(message(e)));
  }
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      job.current?.abort();
    };
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [threads, id, busy]);
  function store(turns: Turn[]) {
    const next = { ...threads, [id]: turns.slice(-40) };
    update(next);
    try {
      sessionStorage.setItem("br.desktop.chat", JSON.stringify(next));
    } catch {}
  }
  async function send() {
    const text = input.trim();
    if (!text || !selected || busy) return;
    const turns = [...thread, { text, role: "Burak" }];
    const ctrl = new AbortController();
    job.current = ctrl;
    type("");
    wait(true);
    setError("");
    store(turns);
    try {
      const result = await bridge(
        "chat",
        {
          who: id,
          prompt: turns
            .map((t) => t.role + ": " + t.text)
            .join("\n")
            .slice(-15000),
        },
        ctrl.signal,
      );
      store([
        ...turns,
        { role: result.model + " · " + result.effort, text: result.text },
      ]);
    } catch (e) {
      setError(ctrl.signal.aborted ? "Yanıt durduruldu." : message(e));
      type(text);
      store(thread);
    } finally {
      wait(false);
      job.current = null;
    }
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b p-2">
        {agents.map((a) => (
          <button
            key={a.id}
            disabled={busy}
            aria-pressed={a.id === id}
            className="dos-btn"
            onClick={() => {
              setId(a.id);
              setError("");
            }}
          >
            {a.name}
          </button>
        ))}
        <button
          className="dos-btn ml-auto"
          disabled={busy}
          onClick={refresh}
          title="Ajanları yenile"
        >
          <RefreshCw size={14} />
        </button>
      </div>
      <div className="border-b px-4 py-2 text-xs opacity-75">
        {selected
          ? selected.model + " · " + selected.effort
          : "Ajanlar alınıyor…"}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-auto p-4 select-text">
        {!thread.length && (
          <div className="mx-auto mt-12 max-w-sm text-center">
            <h2>{selected?.name} ile sohbet</h2>
            <p className="mt-2 opacity-70">
              Bu konuşmanın son mesajları seçtiğin modele gider. Tutanaklar ve
              kaynak dosyaları otomatik gönderilmez.
            </p>
          </div>
        )}
        {thread.map((turn, i) => (
          <div
            key={i}
            className={
              "w-fit max-w-[90%] rounded-xl p-3 whitespace-pre-wrap break-words " +
              (turn.role === "Burak"
                ? "ml-auto bg-[var(--soft)]"
                : "bg-[var(--tint)]")
            }
          >
            <small className="mb-1 block opacity-70">{turn.role}</small>
            {turn.text}
          </div>
        ))}
        <div role="status">
          {busy ? selected?.name + " yanıtlıyor…" : error}
        </div>
        <div ref={end} />
      </div>
      <form
        className="dos-card m-3 flex items-center gap-2 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          className="min-w-0 flex-1 p-1 outline-none"
          aria-label="Ajana mesaj"
          placeholder="Mesaj yaz…"
          maxLength={4000}
          value={input}
          onChange={(e) => type(e.target.value)}
          disabled={busy}
        />
        {busy ? (
          <button
            type="button"
            onClick={() => job.current?.abort()}
            aria-label="Durdur"
          >
            <Square size={16} />
          </button>
        ) : (
          <button
            className="dos-primary"
            aria-label="Gönder"
            disabled={!input.trim() || !selected}
          >
            <Send size={16} />
          </button>
        )}
      </form>
    </div>
  );
}
export function Records() {
  const [records, set] = useState<Minutes[]>([]),
    [name, choose] = useState(""),
    [text, show] = useState(""),
    [query, filter] = useState(""),
    [tick, reload] = useState(0);
  useEffect(() => {
    let current = true;
    bridge("minutes")
      .then((r) => {
        if (current) {
          set(r.records);
          choose((old) =>
            r.records.some((x) => x.name === old)
              ? old
              : (r.records[0]?.name ?? ""),
          );
          if (!r.records.length) show("Henüz kayıt yok.");
        }
      })
      .catch((e) => show(message(e)));
    return () => {
      current = false;
    };
  }, [tick]);
  useEffect(() => {
    if (!name) return;
    let current = true;
    show("Okunuyor…");
    bridge("minutes", { name })
      .then((r) => {
        if (current) show(r.text);
      })
      .catch((e) => {
        if (current) show(message(e));
      });
    return () => {
      current = false;
    };
  }, [name, tick]);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b p-3">
        <Search size={15} />
        <input
          className="min-w-0 flex-1 outline-none"
          placeholder="Kayıt adında ara"
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
        {records.length} kayıt
        <button
          onClick={() => reload(tick + 1)}
          className="dos-btn"
          title="Yenile"
        >
          <RefreshCw size={14} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1">
        <aside className="w-[33%] overflow-auto border-r p-2">
          {records
            .filter((x) => x.name.toLowerCase().includes(query.toLowerCase()))
            .map((x) => (
              <button
                className="dos-btn block w-full break-words text-left"
                aria-pressed={x.name === name}
                key={x.name}
                onClick={() => choose(x.name)}
              >
                {x.name.replace(/\.md$/, "")}
                <small className="block opacity-60">
                  {new Date(x.time).toLocaleString("tr-TR")}
                </small>
              </button>
            ))}
        </aside>
        <article className="flex-1 overflow-auto p-5 text-[14px] leading-relaxed break-words whitespace-pre-wrap select-text">
          {text}
        </article>
      </div>
    </div>
  );
}

export function ProjectTerminal() {
  const { open } = useDesktop();
  const [lines, set] = useState([
    "Fold · Proje konsolu",
    "Komutlar: ls, cat <dosya>, cargo check, status, agents, records, open <uygulama>, clear",
  ]);
  const [input, type] = useState(""),
    [busy, wait] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.scrollIntoView({ block: "nearest" });
  }, [lines]);
  async function run() {
    const command = input.trim();
    if (!command || busy) return;
    type("");
    if (command === "clear") {
      set([]);
      return;
    }
    set((prev) => [...prev, "Fold > " + command]);
    wait(true);
    let result = "";
    try {
      if (command === "ls") result = Object.keys(await fileList()).join("\n");
      else if (command.startsWith("cat ")) {
        const files = await fileList(),
          key = command.slice(4);
        result = Object.hasOwn(files, key)
          ? files[key]
          : "Proje listesinde böyle bir dosya yok.";
      } else if (command === "cargo check") {
        const r = await bridge("check");
        result =
          (r.ok ? "Kontrol geçti" : "Kontrol başarısız") + "\n" + r.output;
      } else if (command === "status") {
        const r = await bridge("status");
        result =
          "Boardroom · " +
          (r.version || "Servis çevrimdışı") +
          "\n" +
          r.voices.length +
          " yerel ses";
      } else if (command === "agents")
        result = (await bridge("agents"))
          .map((a) => a.name + " · " + a.model + " · " + a.effort)
          .join("\n");
      else if (command === "records")
        result = (await bridge("minutes")).records
          .map((x) => x.name)
          .join("\n");
      else if (
        command.startsWith("open ") &&
        ["orca", "fold", "agents", "records", "settings"].includes(
          command.slice(5),
        )
      )
        open(command.slice(5));
      else
        result =
          "Desteklenen komutlar: ls, cat <dosya>, cargo check, status, agents, records, open orca|fold|agents|records|settings, clear";
    } catch (e) {
      result = message(e);
    } finally {
      wait(false);
      set((prev) => [...prev, result].slice(-60));
    }
  }
  return (
    <div
      className="min-h-full bg-zinc-950 p-4 font-mono text-[13px] whitespace-pre-wrap text-zinc-100 select-text"
      onClick={() => field.current?.focus()}
    >
      {lines.map((line, i) => (
        <div key={i} className="break-words">
          {line}
        </div>
      ))}
      <form
        className="flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <span className="text-emerald-400">{busy ? "Çalışıyor…" : "Fold"}</span>
        <ChevronRight size={14} />
        <input
          aria-label="Terminal input"
          ref={field}
          className="min-w-0 flex-1 outline-none"
          autoFocus
          spellCheck={false}
          readOnly={busy}
          value={input}
          onChange={(e) => type(e.target.value)}
        />
      </form>
    </div>
  );
}
