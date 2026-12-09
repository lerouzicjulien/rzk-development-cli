/**
 * Mini-jeu caché : un snake aux couleurs RZK.
 * Le serpent porte le dégradé de marque (teal en tête, orange en queue)
 * et se nourrit de la stack : chaque bouchée l'ajoute au tableau `stack`.
 * Zéro dépendance, comme la carte.
 */
import { LOGO_COLS, LOGO_ROWS } from "./logo";
import { COLOR, ESC, LAVENDER, TEXT, MUTED, DIM, KW, RGB, bold, fg, gradient, gradientAt } from "./style";

const W = 24; // largeur du plateau, en cases (2 colonnes par case)
const H = 14; // hauteur du plateau, en cases
const BOX_W = W * 2 + 2;
const FRAME_H = H + 6;

const BG: RGB = [10, 14, 26]; // bleu nuit #0A0E1A
const GRID: RGB = [30, 38, 64]; // quadrillage #1E2640
const ROSE: RGB = [220, 110, 212];

/** Ce que mange le serpent : la stack, en « symboles » de 2 lettres. */
const FOODS = [
  { token: "Re", name: "React" },
  { token: "TS", name: "TypeScript" },
  { token: "No", name: "Node.js" },
  { token: "Nx", name: "Next.js" },
  { token: "Mg", name: "MongoDB" },
  { token: "Az", name: "Azure Functions" },
  { token: "Mu", name: "MUI" },
  { token: "Gi", name: "Git" },
];

type Point = { x: number; y: number };
type Dir = "up" | "down" | "left" | "right";
type State = "title" | "playing" | "paused" | "over";

const VECTORS: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

const KEYS: Record<string, Dir> = {
  up: "up", down: "down", left: "left", right: "right",
  z: "up", s: "down", q: "left", d: "right", // ZQSD (AZERTY)
  w: "up", a: "left", // WASD (QWERTY), « s » et « d » sont communs
  k: "up", j: "down", h: "left", l: "right", // vim
};

/** Pinceau : texte + couleur de fond (le fond du plateau reste bleu nuit). */
const paint = (color: RGB, s: string, bg: RGB = BG) =>
  COLOR ? `${ESC}38;2;${color.join(";")};48;2;${bg.join(";")}m${s}` : s;
const endPaint = COLOR ? `${ESC}0m` : "";

const visible = (s: string) => [...s.replace(/\x1b\[[0-9;]*m/g, "")].length;

let best = 0; // record de la session

const ARROWS: Record<string, string> = { A: "up", B: "down", C: "right", D: "left" };

/** Découpe un paquet d'octets du terminal en noms de touches. */
function parseKeys(data: string): string[] {
  const keys: string[] = [];
  for (let i = 0; i < data.length; i++) {
    const c = data[i];
    if (c === "\x1b") {
      const m = /^\x1b[[O]([ABCD])/.exec(data.slice(i));
      if (m) {
        keys.push(ARROWS[m[1]]);
        i += 2;
      } else if (data[i + 1] === "[" || data[i + 1] === "O") {
        // autre séquence (F1, Suppr…) : on l'ignore jusqu'à sa lettre finale
        i += 2;
        while (i < data.length && !/[A-Za-z~]/.test(data[i])) i++;
      } else keys.push("escape");
    } else if (c === "\r" || c === "\n") keys.push("return");
    else if (c === "\x03") keys.push("ctrl-c");
    else if (c === " ") keys.push("space");
    else keys.push(c.toLowerCase());
  }
  return keys;
}

/**
 * Lance le jeu en plein écran (écran alternatif du terminal).
 * Se résout quand le joueur quitte ; le terminal est rendu tel quel.
 */
export function playSnake(): Promise<void> {
  return new Promise((resolve) => {
    const out = process.stdout;
    const input = process.stdin;
    if (!out.isTTY || !input.isTTY) {
      out.write("  Le snake a besoin d'un vrai terminal interactif.\n");
      return resolve();
    }

    let state: State = "title";
    let snake: Point[] = [];
    let dir: Dir = "right";
    let queue: Dir[] = [];
    let food: Point = { x: 0, y: 0 };
    let foodIndex = 0;
    let eaten: string[] = [];
    let toast = "";
    let timer: NodeJS.Timeout | null = null;

    // --- Logique -----------------------------------------------------------
    const reset = () => {
      const y = Math.floor(H / 2);
      snake = [3, 2, 1].map((x) => ({ x, y }));
      dir = "right";
      queue = [];
      eaten = [];
      foodIndex = Math.floor(Math.random() * FOODS.length);
      toast = "";
      placeFood();
    };

    const placeFood = () => {
      const free: Point[] = [];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) if (!snake.some((p) => p.x === x && p.y === y)) free.push({ x, y });
      food = free[Math.floor(Math.random() * free.length)];
    };

    const speed = () => Math.max(55, 125 - eaten.length * 4);

    const tick = () => {
      const next = queue.shift();
      if (next) dir = next;
      const v = VECTORS[dir];
      const head = { x: snake[0].x + v.x, y: snake[0].y + v.y };
      const grows = head.x === food.x && head.y === food.y;
      const body = grows ? snake : snake.slice(0, -1);
      const hit =
        head.x < 0 || head.y < 0 || head.x >= W || head.y >= H || body.some((p) => p.x === head.x && p.y === head.y);
      if (hit) {
        state = "over";
        best = Math.max(best, eaten.length);
        stop();
        return draw();
      }
      snake = [head, ...body];
      if (grows) {
        const item = FOODS[foodIndex];
        eaten.push(item.name);
        toast = `+1 ${item.name}`;
        foodIndex = (foodIndex + 1 + Math.floor(Math.random() * (FOODS.length - 1))) % FOODS.length;
        if (snake.length === W * H) {
          state = "over";
          best = Math.max(best, eaten.length);
          stop();
          return draw();
        }
        placeFood();
        stop();
        start(); // on accélère
      }
      draw();
    };

    const start = () => {
      timer = setInterval(tick, speed());
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    // --- Rendu -------------------------------------------------------------
    const cellAt = (x: number, y: number, index: Map<string, number>): string => {
      const i = index.get(`${x},${y}`);
      if (i !== undefined) {
        const t = snake.length > 1 ? i / (snake.length - 1) : 0;
        return paint(gradientAt(t), "██");
      }
      if (x === food.x && y === food.y) {
        return COLOR ? `${ESC}1m` + paint(ROSE, FOODS[foodIndex].token) + `${ESC}22m` : FOODS[foodIndex].token;
      }
      return paint(GRID, (x + y) % 2 === 0 ? " ·" : "  ");
    };

    const boardLines = (): string[] => {
      const index = new Map<string, number>();
      snake.forEach((p, i) => index.set(`${p.x},${p.y}`, i));
      const lines: string[] = [];
      for (let y = 0; y < H; y++) {
        let row = "";
        for (let x = 0; x < W; x++) row += cellAt(x, y, index);
        lines.push(row + endPaint);
      }
      return lines;
    };

    /** Écrit un message centré par-dessus le plateau. */
    const overlay = (lines: string[], messages: string[]) => {
      const top = Math.floor((H - messages.length) / 2);
      messages.forEach((m, k) => {
        const len = visible(m);
        const left = Math.floor((W * 2 - len) / 2);
        lines[top + k] =
          paint(BG, " ".repeat(left)) + m + paint(BG, " ".repeat(W * 2 - left - len)) + endPaint;
      });
    };

    const onBg = (color: RGB, s: string) => paint(color, s);
    const gradientBg = (s: string) => {
      const chars = [...s];
      return chars.map((c, i) => paint(gradientAt(i / Math.max(chars.length - 1, 1)), c)).join("");
    };

    const titleScreen = (): string[] => {
      const lines = Array.from({ length: H }, () => paint(BG, " ".repeat(W * 2)) + endPaint);
      const logo = LOGO_ROWS.map((row, y) =>
        [...row.padEnd(LOGO_COLS)]
          .map((c, x) => {
            const t = (x / (LOGO_COLS - 1)) * 0.88 + (y / (LOGO_ROWS.length - 1)) * 0.12;
            return paint(c === " " ? BG : gradientAt(t), c);
          })
          .join(""),
      );
      const msgs = [
        ...logo,
        onBg(LAVENDER, "[development]"),
        "",
        onBg(DIM, "// ") + onBg(TEXT, "snake.ts"),
        "",
        onBg(MUTED, "Mangez la stack, évitez les murs."),
        "",
        onBg(ROSE, "Entrée") + onBg(MUTED, " pour jouer · ") + onBg(ROSE, "Échap") + onBg(MUTED, " pour quitter"),
      ];
      overlay(lines, msgs);
      return lines;
    };

    const statusLines = (): string[] => {
      const score = fg(KW, "const ") + fg(TEXT, "score") + fg(DIM, " = ") + bold(gradient(String(eaten.length))) +
        fg(DIM, ";") + fg(DIM, `  // record : ${Math.max(best, eaten.length)}`);
      const right = toast ? fg(ROSE, toast) : "";
      const first = score + " ".repeat(Math.max(1, BOX_W - visible(score) - visible(right))) + right;
      const last = eaten.slice(-3).map((n) => fg(LAVENDER, `'${n}'`)).join(fg(DIM, ", "));
      const stack =
        fg(KW, "const ") + fg(TEXT, "stack") + fg(DIM, " = [") +
        (eaten.length > 3 ? fg(DIM, "…, ") : "") + last + fg(DIM, "];");
      return [first, stack];
    };

    const help = () =>
      fg(DIM, "← ↑ → ↓ / ZQSD  ·  ") + fg(MUTED, "p") + fg(DIM, " pause  ·  ") + fg(MUTED, "Échap") + fg(DIM, " quitter");

    const draw = () => {
      const cols = out.columns || 80;
      const rows = out.rows || 24;
      if (cols < BOX_W + 2 || rows < FRAME_H) {
        out.write(`${ESC}H${ESC}2J`);
        out.write(`\n  ${fg(MUTED, `Agrandissez le terminal (${BOX_W + 2} × ${FRAME_H} minimum).`)}\n`);
        return;
      }
      let lines: string[];
      if (state === "title") lines = titleScreen();
      else {
        lines = boardLines();
        if (state === "paused") overlay(lines, [bold(onBg(TEXT, "// pause")), "", onBg(MUTED, "p pour reprendre")]);
        if (state === "over") {
          const won = snake.length === W * H;
          overlay(lines, [
            bold(gradientBg(won ? "Stack complète !" : "// game over")),
            "",
            onBg(TEXT, `${eaten.length} techno${eaten.length > 1 ? "s" : ""} avalée${eaten.length > 1 ? "s" : ""}`) +
              (eaten.length > 0 && eaten.length >= best ? onBg(ROSE, "  · record !") : ""),
            "",
            onBg(ROSE, "Entrée") + onBg(MUTED, " rejouer · ") + onBg(ROSE, "Échap") + onBg(MUTED, " quitter"),
          ]);
        }
      }

      const left = " ".repeat(Math.floor((cols - BOX_W) / 2));
      const top = Math.max(0, Math.floor((rows - FRAME_H) / 2));
      const edge = (l: string, r: string) => gradient(l + "─".repeat(BOX_W - 2) + r);
      const title = bold(gradient("RZK")) + " " + fg(LAVENDER, "[development]") + fg(DIM, "  ·  snake");
      const frame: string[] = [
        ...Array(top).fill(""),
        title,
        edge("╭", "╮"),
        ...lines.map((l, y) => fg(gradientAt((y / (H - 1)) * 0.15), "│") + l + fg(gradientAt(0.85 + (y / (H - 1)) * 0.15), "│")),
        edge("╰", "╯"),
        ...(state === "title" ? ["", ""] : statusLines()),
        help(),
      ];
      out.write(`${ESC}H` + frame.map((l) => `${l ? left + l : ""}${ESC}K`).join("\n") + `${ESC}J`);
    };

    // --- Entrées -----------------------------------------------------------
    const onKey = (name: string) => {
      if (name === "ctrl-c") {
        quit();
        process.exit(130);
      }
      if (name === "escape" || (state !== "playing" && name === "q")) return quit();

      if (state === "title" || state === "over") {
        if (name === "return" || name === "space") {
          reset();
          state = "playing";
          start();
          draw();
        }
        return;
      }
      if (name === "p" || name === "space") {
        if (state === "playing") {
          state = "paused";
          stop();
        } else {
          state = "playing";
          start();
        }
        return draw();
      }
      const wanted = KEYS[name];
      if (state === "playing" && wanted) {
        const last = queue.length ? queue[queue.length - 1] : dir;
        if (wanted !== last && wanted !== OPPOSITE[last] && queue.length < 3) queue.push(wanted);
      }
    };

    // Lecture directe du flux brut (sans les événements « keypress » de readline,
    // qui retiennent un Échap isolé et l'accolent à la touche suivante).
    const onData = (chunk: Buffer | string) => {
      for (const name of parseKeys(String(chunk))) {
        if (done) return;
        onKey(name);
      }
    };

    const onResize = () => {
      out.write(`${ESC}2J`);
      draw();
    };

    let done = false;
    const quit = () => {
      if (done) return;
      done = true;
      stop();
      input.removeListener("data", onData);
      out.removeListener("resize", onResize);
      process.removeListener("exit", restore);
      restore();
      resolve();
    };

    const restore = () => {
      if (input.isTTY) input.setRawMode(false);
      input.pause();
      out.write(`${ESC}0m${ESC}?25h${ESC}?1049l`); // couleurs, curseur, écran principal
    };

    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
    out.on("resize", onResize);
    process.on("exit", restore);
    out.write(`${ESC}?1049h${ESC}?25l${ESC}2J`); // écran alternatif, curseur caché
    reset();
    draw();
  });
}
