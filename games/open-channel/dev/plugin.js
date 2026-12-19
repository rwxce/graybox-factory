// Adds the control panel to the dev server and keeps it out of every build. The game never mentions the panel.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { format, valueProblem } from "./rules.js";

const ID = "\0control-panel";
const here = import.meta.dirname;

// tuning: path of tuning.json (tuning.js sits next to it)
// page:   the HTML page that gets the panel
// graphs: numbers in window.__game.state to draw as graphs, e.g. { kmh: [0, 150] }
export function controlPanel({ tuning = "src/tuning.json", page = "index.html", graphs = {} } = {}) {
  let file;
  let written;

  function save(values) {
    const list = JSON.parse(readFileSync(file, "utf8"));
    for (const [name, value] of Object.entries(values)) {
      const problem = Object.hasOwn(list, name) ? valueProblem(list[name], value) : "is not in tuning.json";
      if (problem) throw new Error(`${name} ${problem}`);
      list[name].value = value;
    }
    written = format(list);
    writeFileSync(file, written);
  }

  return {
    name: "control-panel",
    config: (_, { command, isPreview }) => (command === "serve" && !isPreview ? { optimizeDeps: { include: ["tweakpane"] } } : undefined),
    configResolved(config) {
      file = resolve(config.root, tuning);
    },
    resolveId: (id) => (id === ID ? ID : undefined),
    load(id) {
      if (id !== ID) return undefined;
      const path = (p) => JSON.stringify(p.split(sep).join("/"));
      return `import { start } from ${path(resolve(here, "panel.js"))};
import { tune } from ${path(resolve(file, "../tuning.js"))};
import list from ${path(file)};
start({ tune, list, graphs: ${JSON.stringify(graphs)} });`;
    },
    transformIndexHtml(html, { server, path }) {
      if (!server || !(path.endsWith(`/${page}`) || (page === "index.html" && path.endsWith("/")))) return undefined;
      // First in the page, so unsaved values are in place before the game starts.
      return [{ tag: "script", attrs: { type: "module", src: "/@id/__x00__control-panel" }, injectTo: "head-prepend" }];
    },
    configureServer(server) {
      // Returned, so it runs after Vite's own host check.
      return () => server.middlewares.use("/__tuning", (req, res) => {
        const end = (status, message) => {
          res.statusCode = status;
          res.end(message);
        };
        // Only this page may write to disk, not another site open in the same browser.
        if (req.method !== "POST" || !req.headers.origin || new URL(req.headers.origin).host !== req.headers.host) return end(403, "forbidden");
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 1e5) req.destroy();
        });
        req.on("end", () => {
          try {
            save(JSON.parse(body));
            end(200, "saved");
          } catch (error) {
            end(400, error.message);
          }
        });
      });
    },
    // The running game already has the values the panel just saved: no reload.
    hotUpdate({ file: changed }) {
      if (resolve(changed) === file && readFileSync(file, "utf8") === written) return [];
      return undefined;
    },
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        const leak = Object.keys(chunk.modules ?? {}).find((id) => resolve(id).startsWith(here + sep) || id.includes("/tweakpane/"));
        if (leak) this.error(`The control panel must not ship, but the build contains ${leak}. Do not import dev/ from the game.`);
      }
    },
  };
}
