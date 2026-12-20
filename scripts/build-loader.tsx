import { readFileSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentWaveLoader } from "@/components/ui/agent-wave-loader";
import AgentWaveLoaderDemo from "@/components/demo";


// Keep the opening screen independent of the WebGL and React runtimes.
const html = readFileSync("public/index.html", "utf8");
const area = /<!-- agent-wave:start -->[\s\S]*?<!-- agent-wave:end -->/;
if (!area.test(html)) throw new Error("Missing loader markers");
const loader = renderToStaticMarkup(<AgentWaveLoader label="Toplantı salonu hazırlanıyor…" />);
writeFileSync("public/index.html", html.replace(area, () =>
  "<!-- agent-wave:start -->" + loader + "<!-- agent-wave:end -->"
));
for (const [file, component] of [
  ["loader-demo", <AgentWaveLoaderDemo />],
] as const) {
const demo = renderToStaticMarkup(component);
writeFileSync(`public/${file}.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,"><title>Boardroom · Agent Wave Loader</title><link rel="stylesheet" href="/loader-demo.css"></head>
<body>${demo}</body></html>`);

}
