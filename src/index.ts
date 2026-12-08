#!/usr/bin/env node
/**
 * npx rzk-development
 * Carte de visite CLI — Julien Le Rouzic · RZK [development]
 * Zéro dépendance : uniquement des modules natifs de Node.
 */
import { spawn } from "child_process";
import * as readline from "readline";
import { LOGO_COLS, LOGO_ROWS } from "./logo";

// ---------------------------------------------------------------------------
// Données
// ---------------------------------------------------------------------------
const CARD = {
  name: "Julien Le Rouzic",
  role: "Développeur full-stack",
  location: "Gironde",
  pitch: [
    "Je pars des besoins métier pour construire les outils",
    "qui font avancer une activité : la lancer, la simplifier,",
    "l’industrialiser.",
  ],
  credo: "Le code est un outil, pas une fin.",
  method: ["écouter", "comprendre", "construire"],
  stack: ["React", "TypeScript", "Node.js", "MongoDB", "Azure Functions", "MUI"],
  links: [
    { label: "Site", value: "rzk-development.com", url: "https://rzk-development.com" },
    { label: "E-mail", value: "contact@rzk-development.com", url: "mailto:contact@rzk-development.com" },
    { label: "LinkedIn", value: "in/julien-le-rouzic", url: "https://www.linkedin.com/in/julien-le-rouzic/" },
    { label: "GitHub", value: "lerouzicjulien", url: "https://github.com/lerouzicjulien" },
    { label: "CV", value: "julien-le-rouzic-cv.pdf", url: "https://rzk-development.com/cv/julien-le-rouzic-cv.pdf" },
  ],
};

const MENU = [
  { label: "Ouvrir le site", url: "https://rzk-development.com" },
  { label: "M’écrire un e-mail", url: "mailto:contact@rzk-development.com" },
  { label: "Voir mon LinkedIn", url: "https://www.linkedin.com/in/julien-le-rouzic/" },
  { label: "Voir mon GitHub", url: "https://github.com/lerouzicjulien" },
  { label: "Télécharger mon CV", url: "https://rzk-development.com/cv/julien-le-rouzic-cv.pdf" },
  { label: "Quitter", url: null },
] as const;

// ---------------------------------------------------------------------------
// Couleurs (dégradé de la DA, en 24 bits avec repli sans couleur)
// ---------------------------------------------------------------------------
type RGB = [number, number, number];

const STOPS: RGB[] = [
  [10, 176, 194], // teal
  [24, 156, 222], // bleu
  [165, 97, 237], // violet
  [220, 110, 212], // rose
  [245, 151, 156], // corail
  [255, 200, 110], // orange
];
const LAVENDER: RGB = [190, 168, 255];
const TEXT: RGB = [230, 226, 250];
const MUTED: RGB = [138, 143, 176];
const DIM: RGB = [75, 82, 114];
const KW: RGB = [138, 120, 214];
const FN: RGB = [74, 155, 224];

const args = new Set(process.argv.slice(2));
const COLOR =
  !args.has("--no-color") &&
  !("NO_COLOR" in process.env) &&
  (process.stdout.isTTY || "FORCE_COLOR" in process.env);

const ESC = "\x1b[";
const reset = COLOR ? `${ESC}0m` : "";
const bold = (s: string) => (COLOR ? `${ESC}1m${s}${ESC}22m` : s);
const fg = ([r, g, b]: RGB, s: string) => (COLOR ? `${ESC}38;2;${r};${g};${b}m${s}${reset}` : s);

function gradientAt(t: number): RGB {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  const i = Math.min(Math.floor(x), STOPS.length - 2);
  const f = x - i;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * f)) as RGB;
}

function gradient(s: string, from = 0, to = 1): string {
  if (!COLOR) return s;
  const chars = [...s];
  const n = Math.max(chars.length - 1, 1);
  return chars
    .map((c, i) => (c === " " ? c : fg(gradientAt(from + ((to - from) * i) / n), c)))
    .join("");
}

/** Lien cliquable (OSC 8) dans les terminaux qui le gèrent. */
const link = (text: string, url: string) => (COLOR ? `\x1b]8;;${url}\x07${text}\x1b]8;;\x07` : text);

// ---------------------------------------------------------------------------
// Mise en page
// ---------------------------------------------------------------------------
const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "").replace(/\x1b\]8;;.*?\x07/g, "");
const width = (s: string) => [...stripAnsi(s)].length;
const pad = (s: string, w: number) => s + " ".repeat(Math.max(0, w - width(s)));

/** Logo en quarts de bloc, avec le dégradé de marque (légèrement en diagonale). */
function pixelLogo(): string[] {
  const rows = LOGO_ROWS.length;
  return LOGO_ROWS.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c === " " || !COLOR) return c;
        const t = (x / (LOGO_COLS - 1)) * 0.88 + (y / Math.max(rows - 1, 1)) * 0.12;
        return fg(gradientAt(t), c);
      })
      .join(""),
  );
}

function box(lines: string[], inner: number): string {
  const total = inner + 4;
  const edge = (l: string, mid: string, r: string) => gradient(l + mid.repeat(total - 2) + r);
  const out = [edge("╭", "─", "╮")];
  lines.forEach((line, row) => {
    const t = lines.length > 1 ? row / (lines.length - 1) : 0;
    out.push(fg(gradientAt(t * 0.15), "│") + "  " + pad(line, inner) + fg(gradientAt(1 - (1 - t) * 0.15), "│"));
  });
  out.push(edge("╰", "─", "╯"));
  return out.map((l) => "  " + l).join("\n");
}

function renderWide(): string {
  const INNER = 62;
  const L: string[] = [];

  L.push("");
  for (const row of pixelLogo()) L.push(row);
  L.push(bold(fg(LAVENDER, "[development]")));
  L.push("");
  L.push(bold(fg(TEXT, CARD.name)) + fg(MUTED, `  ·  ${CARD.role}  ·  ${CARD.location}`));
  L.push(gradient("Comprendre. Construire. Automatiser."));
  L.push("");
  for (const p of CARD.pitch) L.push(fg(MUTED, p));
  L.push("");
  L.push(fg(DIM, "// ") + bold(gradient(CARD.credo)));
  L.push("");
  L.push(
    fg(KW, "const ") + fg(TEXT, "méthode") + fg(DIM, " = [") +
      CARD.method.map((m) => fg(LAVENDER, `'${m}'`)).join(fg(DIM, ", ")) + fg(DIM, "];"),
  );
  L.push(fg(KW, "const ") + fg(TEXT, "stack") + fg(DIM, "   = ") + fg(FN, CARD.stack.slice(0, 4).join(" · ")));
  L.push(fg(DIM, " ".repeat(16)) + fg(FN, CARD.stack.slice(4).join(" · ")) + fg(DIM, " …"));
  L.push("");
  for (const l of CARD.links) {
    L.push(fg(DIM, pad(l.label, 10)) + link(fg(TEXT, l.value), l.url));
  }
  L.push("");
  L.push(fg([10, 176, 194], "➜ ") + fg(LAVENDER, "~/rzk ") + fg(TEXT, "npx rzk-development") + fg([220, 110, 212], " ▍"));
  L.push("");

  return box(L, INNER);
}

/** Version étroite (≈ 44 colonnes) : aussi large que le logo, idéale sur mobile. */
function renderCompact(): string {
  const INNER = 38; // 36 caractères de contenu + 2 de marge
  const L: string[] = [];
  const S = fg(DIM, ",");

  L.push("");
  for (const row of pixelLogo()) L.push(row);
  L.push(bold(fg(LAVENDER, "[development]")));
  L.push("");
  L.push(bold(fg(TEXT, CARD.name)));
  L.push(fg(MUTED, `${CARD.role} · ${CARD.location}`));
  L.push(gradient("Comprendre. Construire. Automatiser."));
  L.push("");
  for (const p of [
    "Je pars des besoins métier pour",
    "construire les outils qui font",
    "avancer une activité : la lancer,",
    "la simplifier, l’industrialiser.",
  ]) L.push(fg(MUTED, p));
  L.push("");
  L.push(fg(DIM, "// ") + bold(gradient("Le code est un outil,", 0, 0.62)));
  L.push(fg(DIM, "// ") + bold(gradient("pas une fin.", 0.66, 1)));
  L.push("");
  L.push(fg(KW, "const ") + fg(TEXT, "méthode") + fg(DIM, " = ["));
  for (const m of CARD.method) L.push("  " + fg(LAVENDER, `'${m}'`) + S);
  L.push(fg(DIM, "];"));
  L.push(fg(KW, "const ") + fg(TEXT, "stack") + fg(DIM, " = ["));
  for (let i = 0; i < CARD.stack.length; i += 2) {
    L.push("  " + CARD.stack.slice(i, i + 2).map((t) => fg(FN, `'${t}'`)).join(S + " ") + S);
  }
  L.push("  " + fg(DIM, "…"));
  L.push(fg(DIM, "];"));
  L.push("");
  for (const l of CARD.links) {
    L.push(fg(DIM, pad(l.label, 9)) + link(fg(TEXT, l.value), l.url));
  }
  L.push("");
  L.push(fg([10, 176, 194], "➜ ") + fg(LAVENDER, "~/rzk ") + fg(TEXT, "npx rzk-development") + fg([220, 110, 212], " ▍"));
  L.push("");

  return box(L, INNER);
}

/** Mode téléphone : carte étroite, sans le menu (les liens ne s'ouvrent pas sur iOS). */
const MOBILE = args.has("--mobile") || args.has("-m");

/** Carte large par défaut ; étroite en mode téléphone ou si le terminal est trop étroit. */
function render(): string {
  const cols = process.stdout.columns || 80;
  return MOBILE || cols < 70 ? renderCompact() : renderWide();
}

// ---------------------------------------------------------------------------
// Menu interactif
// ---------------------------------------------------------------------------
function openUrl(url: string) {
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const cmdArgs = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const child = spawn(cmd, cmdArgs, { stdio: "ignore", detached: true });
    child.on("error", () => console.log(fg(MUTED, `  → ${url}`)));
    child.unref();
  } catch {
    console.log(fg(MUTED, `  → ${url}`));
  }
}

function menu(): Promise<void> {
  return new Promise((resolve) => {
    let index = 0;
    const out = process.stdout;
    const draw = (first = false) => {
      if (!first) out.write(`${ESC}${MENU.length + 1}A`);
      out.write(`${ESC}2K  ${fg(MUTED, "Que voulez-vous faire ?")} ${fg(DIM, "(↑ ↓ puis Entrée)")}\n`);
      MENU.forEach((item, i) => {
        const active = i === index;
        const line = active ? `  ${gradient("❯")} ${bold(gradient(item.label))}` : `    ${fg(MUTED, item.label)}`;
        out.write(`${ESC}2K${line}\n`);
      });
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    out.write(`${ESC}?25l`); // cache le curseur
    draw(true);

    const cleanup = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("keypress", onKey);
      out.write(`${ESC}?25h`);
    };

    const onKey = (_: string, key: readline.Key) => {
      if (!key) return;
      if (key.name === "up" || key.name === "k") index = (index - 1 + MENU.length) % MENU.length;
      else if (key.name === "down" || key.name === "j") index = (index + 1) % MENU.length;
      else if (key.name === "return") {
        const choice = MENU[index];
        if (choice.url) {
          openUrl(choice.url);
          draw();
          return;
        }
        cleanup();
        out.write(`\n  ${gradient("À bientôt !")} ${fg(MUTED, "— Julien")}\n\n`);
        return resolve();
      } else if (key.name === "escape" || key.name === "q" || (key.ctrl && key.name === "c")) {
        cleanup();
        out.write("\n");
        return resolve();
      } else return;
      draw();
    };

    process.stdin.on("keypress", onKey);
  });
}

// ---------------------------------------------------------------------------
// Apparition progressive, ligne par ligne, de haut en bas
// ---------------------------------------------------------------------------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function reveal(card: string) {
  const lines = ["", ...card.split("\n"), ""];
  const animate = process.stdout.isTTY && !args.has("--no-animation") && !process.env.CI;
  if (!animate) {
    console.log(lines.join("\n"));
    return;
  }
  const out = process.stdout;
  const restore = () => out.write(`${ESC}?25h`);
  process.once("exit", restore);
  out.write(`${ESC}?25l`); // cache le curseur pendant l'animation
  for (let i = 0; i < lines.length; i++) {
    out.write(lines[i] + "\n");
    // un peu plus lent sur le logo, puis on accélère : effet « chargement »
    const delay = i <= 9 ? 45 : 20;
    await sleep(delay);
  }
  restore();
}

async function main() {
  if (args.has("--help") || args.has("-h")) {
    console.log("Usage : npx rzk-development [--no-menu] [--no-color] [--no-animation]");
    return;
  }
  await reveal(render());
  const interactive =
    process.stdin.isTTY && process.stdout.isTTY && !MOBILE && !args.has("--no-menu") && !process.env.CI;
  if (interactive) await menu();
}

main();
