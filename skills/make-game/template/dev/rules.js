// What a valid tuning.json looks like. Shared by the panel (browser), the save endpoint and the check (Node).

export function valueProblem(entry, value) {
  if (typeof value !== typeof entry.value) return `should be a ${typeof entry.value}`;
  if (typeof value === "string" && !/^#[0-9a-f]{6}$/i.test(value)) return "should be a colour like #ff5a1f";
  if (typeof value === "number" && !(value >= entry.min && value <= entry.max)) return `should be between ${entry.min} and ${entry.max}`;
  // A slider only stops on its steps: anything in between would change by itself.
  const steps = (value - entry.min) / entry.step;
  if (typeof value === "number" && entry.step && Math.abs(steps - Math.round(steps)) > 1e-6) return `should go in steps of ${entry.step} from ${entry.min}`;
  return null;
}

export function entryProblem(entry) {
  if (!entry || typeof entry !== "object") return "needs { group, label, value }";
  if (!entry.group || !entry.label) return "needs a group and a label";
  if (!["number", "string", "boolean"].includes(typeof entry.value)) return "value should be a number, a #rrggbb colour or true/false";
  if (typeof entry.value === "number" && !(entry.min < entry.max)) return "needs min and max";
  return valueProblem(entry, entry.value);
}

// One entry per line, so a saved change is a one-line diff.
export function format(list) {
  const line = (entry) => JSON.stringify(entry, null, 1).replace(/\n\s*/g, " ");
  return `{\n${Object.entries(list).map(([name, entry]) => `  ${JSON.stringify(name)}: ${line(entry)}`).join(",\n")}\n}\n`;
}
