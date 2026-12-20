"use client";

import type { CSSProperties } from "react";

interface MarkProps {
  className?: string;
}

// Claude Code's pixel-art bot mark ("Clawd"). Source: the official Anthropic
// Claude Code VS Code extension, resources/clawd.svg.
function ClaudeCodeBotLogo({ className }: MarkProps) {
  return (
    <svg className={className} viewBox="0 0 47 38" fill="none" aria-hidden>
      <path d="M5 1h37v9h4v9h-4v9H5v-9H1v-9h4Z M9 10v5h4v-5Z M34 10v5h4v-5Z" fillRule="evenodd" />
      <path className="aw-blink" d="M9 10h4v5H9z M34 10h4v5h-4z" />
      <path className="aw-step" d="M5 27h4v10H5z M30 27h4v10h-4z" />
      <path className="aw-step aw-alt" d="M13 27h4v10h-4z M38 27h4v10h-4z" />
    </svg>
  );
}

// OpenAI / Codex symbol. Source: Wikimedia Commons "OpenAI logo 2025 (symbol).svg".
function CodexLogo({ className }: MarkProps) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path className="aw-knot" pathLength="100" d="M11.248 18.25q-.825 0-1.568-.314a4.3 4.3 0 0 1-1.32-.874 4 4 0 0 1-1.304.214 4 4 0 0 1-2.046-.544 4.27 4.27 0 0 1-1.518-1.485 4 4 0 0 1-.56-2.095q0-.48.131-1.04A4.4 4.4 0 0 1 2.04 10.71a4.07 4.07 0 0 1 .017-3.4 4.2 4.2 0 0 1 1.056-1.418 3.8 3.8 0 0 1 1.6-.842 3.9 3.9 0 0 1 .76-1.683q.593-.759 1.451-1.188a4.04 4.04 0 0 1 1.832-.429q.825 0 1.567.313.742.314 1.32.875a4 4 0 0 1 1.304-.215q1.106 0 2.046.545a4.14 4.14 0 0 1 1.501 1.485q.578.941.578 2.095 0 .48-.132 1.04.66.61 1.023 1.419.363.792.363 1.666 0 .892-.38 1.717a4.3 4.3 0 0 1-1.072 1.435 3.8 3.8 0 0 1-1.584.825 3.8 3.8 0 0 1-.775 1.683 4.06 4.06 0 0 1-1.436 1.188 4.04 4.04 0 0 1-1.832.429m-4.076-2.062q.825 0 1.435-.347l3.103-1.782a.36.36 0 0 0 .164-.313v-1.42L7.881 14.62a.67.67 0 0 1-.726 0l-3.118-1.798a.5.5 0 0 1-.017.115v.198q0 .841.396 1.551.413.693 1.139 1.089a3.2 3.2 0 0 0 1.617.412m.165-2.69a.4.4 0 0 0 .181.05q.083 0 .165-.05l1.238-.71-3.977-2.31a.7.7 0 0 1-.363-.643v-3.58q-.825.362-1.32 1.122a2.9 2.9 0 0 0-.495 1.65q0 .809.413 1.55.412.743 1.072 1.123zm3.91 3.663q.875 0 1.585-.396a2.96 2.96 0 0 0 1.534-2.64v-3.564a.32.32 0 0 0-.165-.297l-1.254-.726v4.604a.7.7 0 0 1-.363.643l-3.119 1.799a3 3 0 0 0 1.783.577m.627-6.039V8.878L10.01 7.822 8.129 8.878v2.244l1.881 1.056zM7.057 5.859a.7.7 0 0 1 .363-.644l3.119-1.798a3 3 0 0 0-1.782-.578q-.874 0-1.584.396A2.96 2.96 0 0 0 6.05 4.324a3.07 3.07 0 0 0-.396 1.551v3.547q0 .199.165.314l1.237.726zm8.383 7.887q.825-.364 1.303-1.123.495-.758.495-1.65a3.15 3.15 0 0 0-.412-1.55q-.413-.743-1.073-1.123l-3.086-1.782q-.099-.065-.181-.049a.3.3 0 0 0-.165.05l-1.238.692 3.993 2.327a.6.6 0 0 1 .264.264.64.64 0 0 1 .1.363zm-3.317-8.382a.63.63 0 0 1 .726 0l3.135 1.831v-.297q0-.792-.396-1.501a2.86 2.86 0 0 0-1.105-1.155q-.71-.43-1.65-.43-.825 0-1.436.347L8.294 5.941a.36.36 0 0 0-.165.314v1.418z" />
    </svg>
  );
}

// Google Gemini sparkle. Source: simpleicons.org/icons/googlegemini.svg
function GeminiLogo({ className }: MarkProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path className="aw-star" d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81" />
      <path className="aw-flash" d="M21 -3Q21 2 26 2Q21 2 21 7Q21 2 16 2Q21 2 21 -3Z" />
      <path className="aw-flash aw-alt" d="M3 16Q3 20 7 20Q3 20 3 24Q3 20 -1 20Q3 20 3 16Z" />
    </svg>
  );
}

// DeepSeek mark. Source: simple-icons/icons/deepseek.svg
function DeepSeekLogo({ className }: MarkProps) {
  const whale = "M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45";
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={whale} clipPath="polygon(0 0, 60% 0, 60% 32%, 100% 46%, 100% 100%, 0 100%)" />
      <path className="aw-fin" d={whale} clipPath="polygon(60% 0, 100% 0, 100% 47%, 60% 33%)" />
      <circle className="aw-bubble" cx="7" cy="4" r="1.4" />
      <circle className="aw-bubble aw-alt" cx="10" cy="4" r="1" />
    </svg>
  );
}

const MARKS = [
  { id: "claude-code", Mark: ClaudeCodeBotLogo },
  { id: "codex", Mark: CodexLogo },
  { id: "gemini", Mark: GeminiLogo },
  { id: "deepseek", Mark: DeepSeekLogo },
] as const;

const STYLES = `
.agent-wave-loader {
  --agent-wave-duration: 2.6s;
  --agent-wave-muted: #737373;
  --agent-wave-shadow: rgb(0 0 0 / 0.18);
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: var(--agent-wave-muted);
  font: 400 11px/1.25 system-ui, sans-serif;
}

.agent-wave-track {
  position: relative;
  display: flex;
  height: 46px;
  gap: 15px;
  align-items: center;
  padding-bottom: 10px;
}
.agent-wave-mark {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  animation: aw-focus var(--agent-wave-duration) ease-in-out infinite;
}
.agent-wave-logo {
  width: 22px;
  height: 22px;
  overflow: visible;
  fill: currentColor;
  stroke: none;
}
.agent-wave-mark:nth-of-type(2) { color: #e78662; }
.agent-wave-mark:nth-of-type(4) { color: #1a73e8; }
.agent-wave-mark:nth-of-type(5) { color: #5786fe; }
.agent-wave-logo * {
  transform-box: fill-box;
  transform-origin: center;
  animation-duration: var(--agent-wave-duration);
  animation-delay: var(--phase);
  animation-iteration-count: infinite;
  animation-timing-function: ease-in-out;
}
.agent-wave-logo .aw-alt { animation-delay: calc(var(--phase) + var(--agent-wave-duration) * .055); }
.aw-blink { animation-name: aw-blink; }
.aw-step { animation-name: aw-step; transform-origin: top center; }
.aw-knot { animation-name: aw-ink; stroke: currentColor; stroke-linejoin: round; stroke-width: .34; stroke-dasharray: 100; }
.aw-star { animation-name: aw-open; }
.aw-flash { animation-name: aw-twinkle; }
.agent-wave-logo .aw-fin { animation-name: aw-swim; transform-box: view-box; transform-origin: 74% 40%; }
.aw-bubble { animation-name: aw-float; }
@keyframes aw-focus {
  0%, 25%, 100% { opacity: .64; }
  7%, 16% { opacity: 1; }
}
@keyframes aw-blink {
  0%, 6%, 12%, 100% { transform: scaleY(0); }
  8%, 10% { transform: scaleY(1); }
}
@keyframes aw-step {
  0%, 9%, 18%, 100% { transform: scaleY(1); }
  4%, 13% { transform: scaleY(.3); }
}
@keyframes aw-ink {
  0% { stroke-dashoffset: 100; fill-opacity: .45; }
  14% { stroke-dashoffset: 0; fill-opacity: .6; }
  20%, 85% { stroke-dashoffset: 0; fill-opacity: 1; }
  100% { stroke-dashoffset: -100; fill-opacity: .45; }
}
@keyframes aw-open {
  0% { transform: rotate(0) scale(1); }
  6% { transform: rotate(30deg) scale(.48,1.18); }
  15% { transform: rotate(94deg) scale(1.12); }
  23%, 100% { transform: rotate(90deg) scale(1); }
}
@keyframes aw-twinkle {
  0%, 21%, 100% { transform: scale(0); }
  11% { transform: scale(1.15); }
}
@keyframes aw-swim {
  0%, 9%, 19%, 100% { transform: rotate(0); }
  4%, 14% { transform: rotate(-23deg); }
  7%, 17% { transform: rotate(17deg); }
}
@keyframes aw-float {
  0%, 22%, 100% { opacity: 0; transform: translate(0,0) scale(.25); }
  7% { opacity: 1; transform: translate(-1px,-3px) scale(1); }
  21% { opacity: 0; transform: translate(1px,-10px) scale(.75); }
}
.agent-wave-signal {
  position: absolute;
  inset: auto 0 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 8px;
}
.agent-wave-signal i {
  width: 2px;
  height: 10px;
  border-radius: 3px;
  background: currentColor;
  animation: aw-ripple var(--agent-wave-duration) linear infinite;
  will-change: transform, opacity;
}
@keyframes aw-ripple {
  0%, 23%, 100% { transform: scaleY(.15); opacity: .21; }
  5% { transform: scaleY(.52); opacity: .6; }
  9% { transform: scaleY(.24); opacity: .45; }
  13% { transform: scaleY(1); opacity: 1; }
  18% { transform: scaleY(.38); opacity: .5; }
}

@media (prefers-color-scheme: dark) {
  .agent-wave-loader {
    --agent-wave-muted: #a3a3a3;
    --agent-wave-shadow: rgb(0 0 0 / 0.55);
  }
}

:where(.dark) .agent-wave-loader {
  --agent-wave-muted: #a3a3a3;
  --agent-wave-shadow: rgb(0 0 0 / 0.55);
}

:where(html:not(.dark)) .agent-wave-loader {
  --agent-wave-muted: #737373;
  --agent-wave-shadow: rgb(0 0 0 / 0.18);
}

@media (prefers-reduced-motion: reduce) {
  .agent-wave-signal { display: none; }
  .agent-wave-mark, .agent-wave-logo * { animation: none; }
  .aw-blink, .aw-bubble, .aw-flash { display: none; }
}
`;

const STAGGER_RATIO = 0.25;

export interface AgentWaveLoaderProps {
  /** Visible text under the marks, also the accessible name. */
  label?: string;
  /** Length of one full pass in milliseconds. Higher is slower. */
  durationMs?: number;
  className?: string;
}

export function AgentWaveLoader({
  label = "AI is working…",
  durationMs = 2600,
  className,
}: AgentWaveLoaderProps) {
  return (
    <div
      aria-label={label}
      className={["agent-wave-loader", className].filter(Boolean).join(" ")}
      role="status"
      style={{ "--agent-wave-duration": `${durationMs}ms` } as CSSProperties}
    >
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <span aria-hidden className="agent-wave-track">
        <span className="agent-wave-signal">
          {Array.from({ length: 36 }, (_, i) => (
            <i key={i} style={{ animationDelay: `${durationMs * (i / 36 - 1.065)}ms` }} />
          ))}
        </span>
        {MARKS.map(({ id, Mark }, index) => (
          <span
            className="agent-wave-mark"
            key={id}
            style={{
              "--phase": `${(index * STAGGER_RATIO - 1) * durationMs}ms`,
              animationDelay: "var(--phase)",
            } as CSSProperties}
          >
            <Mark className="agent-wave-logo" />
          </span>
        ))}
      </span>
      <span className="agent-wave-label">{label}</span>
    </div>
  );
}

export default AgentWaveLoader;
