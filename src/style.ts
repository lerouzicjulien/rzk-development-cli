/**
 * Couleurs et helpers ANSI partagés par la carte et le mini-jeu.
 */
// ---------------------------------------------------------------------------
// Couleurs (dégradé de la DA, en 24 bits avec repli sans couleur)
// ---------------------------------------------------------------------------
export type RGB = [number, number, number];

export const STOPS: RGB[] = [
  [10, 176, 194], // teal
  [24, 156, 222], // bleu
  [165, 97, 237], // violet
  [220, 110, 212], // rose
  [245, 151, 156], // corail
  [255, 200, 110], // orange
];
export const LAVENDER: RGB = [190, 168, 255];
export const TEXT: RGB = [230, 226, 250];
export const MUTED: RGB = [138, 143, 176];
export const DIM: RGB = [75, 82, 114];
export const KW: RGB = [138, 120, 214];
export const FN: RGB = [74, 155, 224];

export const args = new Set(process.argv.slice(2));
export const COLOR =
  !args.has("--no-color") &&
  !("NO_COLOR" in process.env) &&
  (process.stdout.isTTY || "FORCE_COLOR" in process.env);

export const ESC = "\x1b[";
export const reset = COLOR ? `${ESC}0m` : "";
export const bold = (s: string) => (COLOR ? `${ESC}1m${s}${ESC}22m` : s);
export const fg = ([r, g, b]: RGB, s: string) => (COLOR ? `${ESC}38;2;${r};${g};${b}m${s}${reset}` : s);

export function gradientAt(t: number): RGB {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
  const i = Math.min(Math.floor(x), STOPS.length - 2);
  const f = x - i;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * f)) as RGB;
}

export function gradient(s: string, from = 0, to = 1): string {
  if (!COLOR) return s;
  const chars = [...s];
  const n = Math.max(chars.length - 1, 1);
  return chars
    .map((c, i) => (c === " " ? c : fg(gradientAt(from + ((to - from) * i) / n), c)))
    .join("");
}

/** Lien cliquable (OSC 8) dans les terminaux qui le gèrent. */
export const link = (text: string, url: string) => (COLOR ? `\x1b]8;;${url}\x07${text}\x1b]8;;\x07` : text);
