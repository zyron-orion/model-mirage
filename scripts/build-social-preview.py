"""Generate the GitHub social preview card for ModelMirage (1280x640)."""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "assets", "social-preview.png")

BG = (6, 8, 11)
INK = (240, 245, 243)
MUTED = (185, 198, 206)
DIM = (110, 127, 139)
ACCENT = (63, 227, 154)
LINE = (30, 41, 51)

F_BOLD = "C:/Windows/Fonts/bahnschrift.ttf"
F_BODY = "C:/Windows/Fonts/segoeui.ttf"
F_MONO = "C:/Windows/Fonts/consola.ttf"


def font(path, size, weight=None):
    f = ImageFont.truetype(path, size)
    if weight:
        try:
            f.set_variation_by_axes([weight])
        except Exception:
            pass
    return f


def glow(img, center, radius, color, peak=30, steps=80):
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    cx, cy = center
    for i in range(steps, 0, -1):
        r = radius * i / steps
        a = int(peak * (1 - i / steps) ** 2.2)
        d.ellipse([cx - r, cy - r * 0.8, cx + r, cy + r * 0.8], fill=color + (a,))
    img.alpha_composite(overlay)


def tracked(d, xy, text, f, fill, tracking=0.0):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=f, fill=fill)
        x += d.textlength(ch, font=f) + tracking


def wrap(d, text, f, max_width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if d.textlength(trial, font=f) <= max_width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def main():
    W, H = 1280, 640
    img = Image.new("RGBA", (W, H), BG + (255,))
    glow(img, (180, 520), 620, ACCENT, peak=26)

    d = ImageDraw.Draw(img)

    # A faint "trace" motif: the tool measures responses, it does not guess.
    for i in range(0, 560, 4):
        x = 700 + i
        y = 470 - 26 * __import__("math").sin((x - 400) / 130.0)
        if i:
            d.line([(x - 4, prev_y), (x, y)], fill=(63, 227, 154, 34), width=2)
        prev_y = y

    f_label = font(F_MONO, 15)
    tracked(d, (72, 96), "MODEL MIRAGE", f_label, (86, 102, 114), tracking=4.0)
    d.rectangle([72, 132, 132, 135], fill=ACCENT)

    f_name = font(F_BOLD, 86, weight=700)
    d.text((70, 158), "ModelMirage", font=f_name, fill=INK)

    f_tag = font(F_BODY, 27)
    y = 158 + int(f_name.size * 1.16) + 20
    for ln in wrap(d, "Fingerprint an LLM endpoint. Trust what it actually serves.", f_tag, 1138)[:2]:
        d.text((73, y), ln, font=f_tag, fill=MUTED)
        y += 38

    f_body = font(F_BODY, 20)
    for ln in wrap(
        d,
        "Local-first, BYOK. Synthetic probes, behavioral evidence, no server and no telemetry.",
        f_body,
        1138,
    )[:2]:
        d.text((73, y), ln, font=f_body, fill=(124, 140, 151))
        y += 30

    d.text((73, 480), "OpenAI  ·  Anthropic  ·  Gemini  ·  CLI  ·  GUI", font=font(F_MONO, 17), fill=DIM)
    d.text((73, 566), "github.com/zyron-orion/model-mirage", font=font(F_MONO, 15), fill=(70, 84, 95))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    img.convert("RGB").save(OUT, optimize=True)
    print(OUT)


if __name__ == "__main__":
    main()
