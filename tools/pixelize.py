"""
Régénère src/logo.ts (partie "RZK") à partir du logo PNG.

    python3 tools/pixelize.py chemin/vers/logo-4000.png [colonnes]

Le logo est converti en quarts de bloc (▘▝▖▗▀▄▌▐▛▜▙▟▞▚█) : 4 sous-pixels par
caractère, avec la correction de proportion d'une cellule de terminal (1:2).
Seule la forme est stockée : le dégradé est calculé à l'affichage.
Nécessite Pillow (pip install pillow). À relancer seulement si le logo change.
"""
import sys
from pathlib import Path
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "logo-4000.png"
COLS = int(sys.argv[2]) if len(sys.argv) > 2 else 32
OUT = Path(__file__).resolve().parent.parent / "src" / "logo.ts"

QUAD = {0: " ", 1: "▘", 2: "▝", 3: "▀", 4: "▖", 5: "▌", 6: "▞", 7: "▛",
        8: "▗", 9: "▚", 10: "▐", 11: "▜", 12: "▄", 13: "▙", 14: "▟", 15: "█"}

logo = Image.open(SRC).convert("RGBA")
alpha = logo.getchannel("A")
# repère la bande vide qui sépare "RZK" et "[development]"
empty = [y for y in range(logo.height) if alpha.crop((0, y, logo.width, y + 1)).getextrema()[1] == 0]
rzk = logo.crop((0, 0, logo.width, empty[0]))
rzk = rzk.crop(rzk.getbbox())

pw = COLS * 2
ph = round(rzk.height * pw / rzk.width / 2)  # cellule de terminal ≈ 1 large pour 2 haut
ph += ph % 2
mask = rzk.getchannel("A").resize((pw, ph), Image.BOX).load()

rows = []
for cy in range(ph // 2):
    line = ""
    for cx in range(COLS):
        bits = 0
        for k, (dx, dy) in enumerate([(0, 0), (1, 0), (0, 1), (1, 1)]):
            if mask[cx * 2 + dx, cy * 2 + dy] >= 128:
                bits |= 1 << k
        line += QUAD[bits]
    rows.append(line.rstrip())

OUT.write_text(
    "// Généré automatiquement à partir de logo-4000.png (tools/pixelize.py).\n"
    "// Forme du logo en quarts de bloc ; le dégradé est appliqué à l'affichage.\n"
    f"export const LOGO_COLS = {COLS};\n"
    "export const LOGO_ROWS: string[] = [\n"
    + "\n".join(f'  "{r}",' for r in rows)
    + "\n];\n",
    encoding="utf-8",
)
print("\n".join(rows))
print(f"\n{OUT} : {len(rows)} lignes x {COLS} colonnes")
