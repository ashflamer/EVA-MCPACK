#!/usr/bin/env python3
"""
True Blockbench Box-UV Voxel Model & Pixel-Art Atlas Compiler.
- Builds valid Bedrock / GeckoLib 1.12.0 `.geo.json` files with multi-bone hierarchies.
- Automatically packs every cube into non-overlapping Box-UV islands in a crisp
  128x128 or 256x256 PNG atlas (zero texture stretching, zero Pac-Man stripes).
- Paints pixel-art anime details onto exact individual faces (front/back/left/right/top/bottom).
- Also builds authentic 64x64 Minecraft player skins (inner + 3D outer hair/jacket overlay)
  and renders 3D isometric previews for visual QA.
"""

import math
from pathlib import Path
from PIL import Image, ImageDraw


def hex_rgba(h: str, a: int = 255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mul_col(c, factor: float):
    return (
        max(0, min(255, int(round(c[0] * factor)))),
        max(0, min(255, int(round(c[1] * factor)))),
        max(0, min(255, int(round(c[2] * factor)))),
        c[3],
    )


def blend_col(c1, c2, t: float):
    return (
        int(c1[0] * (1 - t) + c2[0] * t),
        int(c1[1] * (1 - t) + c2[1] * t),
        int(c1[2] * (1 - t) + c2[2] * t),
        int(c1[3] * (1 - t) + c2[3] * t),
    )


def clamp_uv_dim(v: float) -> int:
    return max(1, int(math.floor(abs(v))))


# ---------------------------------------------------------------------------
# PIXEL-ART FACE PAINTERS (Minecraft / Pixelmon anime shading styles)
# ---------------------------------------------------------------------------

def paint_base_bevel(img: Image.Image, x0: int, y0: int, w: int, h: int, base_rgba, style: str = "armor",
                     accent_rgba=None, trim_rgba=None, face: str = "front"):
    """Paints a single cube face rectangle (x0, y0, w, h) with crisp pixel-art shading."""
    if w <= 0 or h <= 0:
        return
    px = img.load()
    # Directional lighting baked subtly per face like Minecraft/Pixelmon models
    face_shade = {
        "top": 1.12,
        "front": 1.04,
        "left": 0.94,
        "right": 0.90,
        "back": 0.86,
        "bottom": 0.72,
    }.get(face, 1.0)
    base = mul_col(base_rgba, face_shade)
    hi = mul_col(base, 1.24)
    lo = mul_col(base, 0.72)
    outline = mul_col(base, 0.52)
    acc = accent_rgba if accent_rgba is not None else mul_col(base, 1.35)
    trm = trim_rgba if trim_rgba is not None else outline

    for dy in range(h):
        for dx in range(w):
            tx, ty = x0 + dx, y0 + dy
            if not (0 <= tx < img.width and 0 <= ty < img.height):
                continue
            # Clean anime cel-shading gradient (studio Gainax/Rebuild crisp lighting bands — zero noisy checkerboard!)
            v_ratio = dy / max(1, h - 1)
            u_ratio = dx / max(1, w - 1)
            cel_band = 1.09 if (v_ratio < 0.28 and u_ratio < 0.72) else (0.88 if v_ratio > 0.76 else 1.0)
            if style.startswith("voxel_armor"):
                # Hard-edged four-step cel palette: each row is a flat pixel band, not a smooth gradient.
                band = min(3, (dy * 4) // h)
                c = mul_col(base, (1.22, 1.04, 0.86, 0.68)[band])
                if dx == 0 or dy == 0:
                    c = mul_col(base, 1.20)
                elif dx == w - 1 or dy == h - 1:
                    c = mul_col(base, 0.52)
                if style == "voxel_armor_stripe" and h >= 4 and dy == h // 2:
                    c = acc
                elif style == "voxel_armor_vent" and h >= 6 and dy % 3 == 1 and 1 < dx < w - 2:
                    c = trm
                px[tx, ty] = c
            elif style == "crystal":
                # Iconic translucent anime crystal facets (Ramiel sapphire / Spear of Longinus crimson)
                diag = (dx + dy) / max(1, w + h - 2)
                c = mul_col(base, 1.32 - 0.46 * diag)
                if (w >= 4 and h >= 4) and (dx == 0 or dy == 0):
                    c = mul_col(acc, 1.28)
                elif (w < 4 or h < 4) and (dx == 0 and dy == 0):
                    c = mul_col(acc, 1.25)
                elif dx == w - 1 or dy == h - 1:
                    c = mul_col(base, 0.58)
                elif abs(dx - dy) <= 1 and w >= 5 and h >= 5:
                    c = blend_col(c, mul_col(acc, 1.35), 0.65)
                elif abs((w - 1 - dx) - dy) <= 1 and w >= 7 and h >= 7:
                    c = blend_col(c, acc, 0.45)
                px[tx, ty] = c
            elif style == "core":
                # Blazing anime S2 Ruby Core: intense white-gold specular glint + layered crimson rings + dark rim
                cx, cy = (w - 1) / 2.0, (h - 1) / 2.0
                dist = math.hypot((dx - cx) / max(1.0, w / 2.0), (dy - cy) / max(1.0, h / 2.0))
                spec = math.hypot((dx - (cx - w * 0.18)) / max(1.0, w * 0.28), (dy - (cy - h * 0.18)) / max(1.0, h * 0.28))
                if spec < 0.65:
                    px[tx, ty] = (255, 252, 238, 255)
                elif dist < 0.44:
                    px[tx, ty] = (255, 110, 88, 255)
                elif dist < 0.76:
                    px[tx, ty] = mul_col(base, 1.32)
                elif dist < 0.98:
                    px[tx, ty] = mul_col(base, 0.86)
                else:
                    px[tx, ty] = mul_col(base, 0.44)
            elif style == "cable":
                # Braided black NERV umbilical power conduit with crisp hazard yellow/cyan collar bands
                if dy % 4 == 0:
                    px[tx, ty] = acc
                elif dy % 4 == 1:
                    px[tx, ty] = mul_col(acc, 0.68)
                elif (dx + dy) % 2 == 0:
                    px[tx, ty] = mul_col(base, 1.22)
                else:
                    px[tx, ty] = mul_col(base, 0.66)
            elif style == "ribs":
                # Crisp anime biomechanical restraint plates & rib-striations (EVA abdomen / Sachiel)
                if dy % 3 == 0:
                    px[tx, ty] = mul_col(base, 0.46)
                elif dy % 3 == 1:
                    px[tx, ty] = mul_col(hi, 1.05)
                else:
                    px[tx, ty] = mul_col(base, cel_band)
                if dx == 0 or dx == w - 1:
                    px[tx, ty] = outline
            elif style == "bone":
                # Anime cel-shaded ivory skull/carapace with sharp specular top-left rim & dark ink border
                c = mul_col(base, cel_band)
                if dx == 0 or dy == 0:
                    c = hi
                elif dx == w - 1 or dy == h - 1:
                    c = mul_col(base, 0.62)
                px[tx, ty] = c
            elif style == "plasma":
                # Luminous whip / energy blade / Spear of Longinus glow (preserve rich hue on thin 1-3px shafts!)
                mid = abs(dx - (w - 1) / 2.0) / max(1.0, w / 2.0)
                if w >= 5 and mid < 0.25:
                    px[tx, ty] = blend_col(acc, (255, 252, 248, 255), 0.72)
                elif mid < 0.65:
                    px[tx, ty] = acc
                else:
                    px[tx, ty] = base
            elif style == "magma":
                # Dark volcanic basalt armor cracked with blazing molten veins (Sandalphon)
                if (dx * 3 + dy * 5) % 7 == 0 or (dx == w // 2 and dy % 2 == 0):
                    px[tx, ty] = acc
                elif dx == 0 or dy == 0 or dx == w - 1 or dy == h - 1:
                    px[tx, ty] = outline
                else:
                    px[tx, ty] = mul_col(base, cel_band)
            elif style == "wing":
                # Crisp anime feathered wings (MP-EVA): sharp dark ink feather shafts + bright leading edge
                if dy >= h - 2 or dx % 3 == 0:
                    px[tx, ty] = mul_col(base, 0.66)
                elif dy == 0 or dy == 1:
                    px[tx, ty] = (255, 255, 255, 255)
                else:
                    px[tx, ty] = mul_col(base, cel_band)
            elif style == "corrupt":
                # Charred obsidian EVA-03 armor split by glowing crimson-violet parasitic veins (Bardiel)
                hval = ((dx * 37 + dy * 17) ^ (dx * 13 - dy * 29)) & 31
                vein = (abs(((dx * 2 + dy) % 9) - 4) == 0 and hval < 11) or (abs(((dx - dy * 2) % 11) - 5) == 0 and hval < 7)
                if vein:
                    px[tx, ty] = acc if hval < 5 else mul_col(acc, 0.58)
                elif dx == 0 or dy == 0 or dx == w - 1 or dy == h - 1:
                    px[tx, ty] = outline
                else:
                    px[tx, ty] = mul_col(base, cel_band * (0.88 + 0.16 * ((hval % 4) / 3.0)))
            elif style == "flesh_blood":
                # Pale porcelain-wax giant flesh with crisp anime shadow bands & crimson LCL streaks
                col_seed = ((dx * 53 + 19) ^ (dx * 11)) & 15
                streak_len = (col_seed % 7) + 2
                is_streak = (col_seed in (1, 6, 12)) and (dy >= h - streak_len or (dy >= h // 2 and dy < h // 2 + streak_len // 2))
                if is_streak:
                    px[tx, ty] = (146, 12, 20, 255) if (dy % 2 == 0) else (98, 8, 14, 255)
                elif dx == 0 or dy == 0:
                    px[tx, ty] = hi
                elif dx == w - 1 or dy == h - 1:
                    px[tx, ty] = mul_col(base, 0.62)
                else:
                    px[tx, ty] = mul_col(base, cel_band)
            elif style == "glass":
                # Reflective anime cockpit canopy glass with diagonal specular streak
                if dx + dy == 2 or dx + dy == 3:
                    px[tx, ty] = (225, 250, 255, 255)
                elif dx == 0 or dy == 0 or dx == w - 1 or dy == h - 1:
                    px[tx, ty] = trm
                else:
                    px[tx, ty] = mul_col(base, 1.18 - 0.28 * (dy / max(1, h)))
            else:
                # Default "armor": studio-grade anime mecha plate with cel-shading, metallic rim, and panel seam lines!
                c = mul_col(base, cel_band)
                if dx == 0 or dy == 0:
                    c = mul_col(hi, 1.06)
                elif dx == w - 1 or dy == h - 1:
                    c = mul_col(outline, 0.85)
                elif (w >= 6 and h >= 6) and (dx == 1 or dy == 1):
                    c = blend_col(c, hi, 0.36)
                elif (w >= 6 and h >= 6) and (dx == w - 2 or dy == h - 2):
                    c = lo
                # Crisp anime armor panel seam & recessed mechanical hatch on large giant plates
                elif w >= 10 and h >= 10 and (dy == h // 3 or dy == (2 * h) // 3) and (1 < dx < w - 2):
                    c = blend_col(c, outline, 0.55)
                elif w >= 10 and h >= 10 and (dy == h // 3 + 1) and (2 < dx < w - 3):
                    c = blend_col(c, hi, 0.32)
                # Horizontal neon accent stripe across mid armor panels
                if style == "armor_stripe" and h >= 4 and (dy == h // 2 or (h >= 8 and dy == h // 2 - 1)):
                    c = acc
                elif style == "armor_stripe" and h >= 8 and (dy == h // 2 + 1) and (1 < dx < w - 2):
                    c = trm
                elif style == "armor_vent" and h >= 5 and dy % 2 == 1 and 1 < dx < w - 2:
                    c = trm
                px[tx, ty] = c


def draw_face_emblem(img: Image.Image, x0: int, y0: int, w: int, h: int, emblem: str,
                     accent_rgba=(0, 220, 255, 255), eye_rgba=(255, 235, 60, 255), dark_rgba=(18, 18, 26, 255)):
    """Draws specific anime pixel-art features directly onto a cube's face rectangle."""
    if w < 3 or h < 3:
        return
    draw = ImageDraw.Draw(img)
    cx, cy = x0 + w // 2, y0 + h // 2

    if emblem == "eva01_face":
        # Studio-grade Anime Unit-01 face: sleek dark-violet helmet mask, fierce upward-slanted glowing golden eyes,
        # sharp neon-green V-brow crest, dark sculpted nose-bridge (NO white prison bars!).
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(56, 28, 108, 255))
        # Dark recessed predatory eye visor cavity
        ey = y0 + max(2, int(h * 0.44))
        draw.rectangle([x0 + 1, ey - 1, x0 + w - 2, min(y0 + h - 2, ey + 2)], fill=(12, 10, 22, 255))
        # Fierce slanted anime glowing yellow-gold eyes (angled aggressively down toward center nose)
        ew = max(2, (w - 3) // 2)
        draw.rectangle([x0 + 1, ey, x0 + ew, ey], fill=eye_rgba)
        draw.rectangle([x0 + w - 1 - ew, ey, x0 + w - 2, ey], fill=eye_rgba)
        # Outer upper fierce slant pixel + bright white-gold pupil glint
        draw.point((x0 + 1, max(y0, ey - 1)), fill=eye_rgba)
        draw.point((x0 + w - 2, max(y0, ey - 1)), fill=eye_rgba)
        draw.point((x0 + 2, ey), fill=(255, 255, 240, 255))
        draw.point((x0 + w - 3, ey), fill=(255, 255, 240, 255))
        # Iconic neon-green forehead V-brow stripe
        brow_y = max(y0 + 1, ey - 2)
        draw.line([(x0 + 1, brow_y), (x0 + w - 2, brow_y)], fill=accent_rgba)
        draw.point((cx, min(y0 + h - 1, brow_y + 1)), fill=accent_rgba)
        # Sleek sculpted dark-violet nose ridge & subtle lower cheek bevel (NO bright white bars!)
        draw.line([(cx, ey - 1), (cx, min(y0 + h - 1, ey + 3))], fill=(78, 42, 142, 255))
        if ey + 2 < y0 + h:
            draw.line([(x0 + 1, ey + 2), (cx - 1, ey + 2)], fill=(42, 20, 82, 255))
            draw.line([(cx + 1, ey + 2), (x0 + w - 2, ey + 2)], fill=(42, 20, 82, 255))
    elif emblem == "eva01_jaw":
        # Clean closed anime armored chin guard (sleek purple with sharp neon-green chin chevron — NO exposed teeth!)
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(58, 30, 112, 255))
        draw.line([(x0, y0), (x0 + w - 1, y0)], fill=(18, 12, 32, 255))
        # Iconic bright neon-green lower jaw/chin armor band
        if h >= 3:
            draw.rectangle([x0 + 1, y0 + h - 2, x0 + w - 2, y0 + h - 1], fill=accent_rgba)
            draw.point((cx, y0 + max(1, h - 3)), fill=accent_rgba)
        else:
            draw.line([(x0 + 1, y0 + h - 1), (x0 + w - 2, y0 + h - 1)], fill=accent_rgba)
    elif emblem == "eva00_face":
        # Iconic Anime Unit-00 sleek cobalt/titanium helmet with luminous emerald-cyan cyclops optical visor
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(32, 92, 198, 255))
        draw.line([(x0 + 1, y0 + 1), (x0 + w - 2, y0 + 1)], fill=(238, 244, 252, 255))
        r = max(1, min(w, h) // 3)
        draw.rectangle([cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1], fill=(14, 20, 34, 255), outline=(228, 236, 248, 255))
        draw.rectangle([cx - r, cy - r, cx + r, cy + r], fill=(40, 235, 195, 255))
        draw.point((cx, cy), fill=(235, 255, 250, 255))
        draw.point((cx - max(0, r - 1), cy - max(0, r - 1)), fill=(255, 255, 255, 255))
        if y0 + h - 2 > cy + r:
            draw.line([(x0 + 2, y0 + h - 2), (x0 + w - 3, y0 + h - 2)], fill=accent_rgba)
    elif emblem == "eva02_face":
        # Iconic Anime Unit-02 sleek crimson helmet with 4 fiercely glowing emerald eyes + crisp white chin/brow lines
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(196, 24, 38, 255))
        ey1 = y0 + max(1, int(h * 0.30))
        ey2 = y0 + max(2, int(h * 0.58))
        draw.rectangle([x0 + 1, ey1 - 1, x0 + w - 2, min(y0 + h - 2, ey2 + 1)], fill=(14, 10, 18, 255))
        ew = max(2, (w - 3) // 2)
        for ey in (ey1, ey2):
            draw.rectangle([x0 + 1, ey, x0 + ew, ey], fill=eye_rgba)
            draw.rectangle([x0 + w - 1 - ew, ey, x0 + w - 2, ey], fill=eye_rgba)
            draw.point((x0 + 2, ey), fill=(230, 255, 236, 255))
            draw.point((x0 + w - 3, ey), fill=(230, 255, 236, 255))
        draw.line([(cx, ey1 - 1), (cx, ey2 + 1)], fill=(238, 120, 28, 255))
        draw.line([(x0 + 1, max(y0, ey1 - 2)), (x0 + w - 2, max(y0, ey1 - 2))], fill=(246, 246, 250, 255))
    elif emblem == "shamshel_eyes":
        # Shamshel's sloped mantle face: paired luminous eyes, no humanoid EVA visor.
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(112, 35, 78, 255))
        draw.line([(x0 + 1, y0 + 1), (x0 + w - 2, y0 + 1)], fill=(248, 166, 204, 255))
        ey = y0 + max(1, int(h * 0.40))
        eye_r = max(1, min(w, h) // 7)
        for ex in (x0 + max(2, w // 3), x0 + w - 1 - max(2, w // 3)):
            draw.ellipse([ex - eye_r - 1, ey - eye_r, ex + eye_r + 1, ey + eye_r], fill=(44, 8, 28, 255), outline=(248, 118, 182, 255))
            draw.point((ex, ey), fill=(255, 226, 244, 255))
        seam_y = min(y0 + h - 2, ey + max(2, h // 4))
        draw.line([(x0 + 2, seam_y), (cx, min(y0 + h - 1, seam_y + 1)), (x0 + w - 3, seam_y)], fill=(70, 14, 42, 255))
    elif emblem == "sandalphon_mask":
        # Sandalphon's larval volcanic face: molten slit-eyes and a dark gaping jaw, not an EVA helmet.
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(54, 22, 14, 255))
        draw.line([(x0 + 1, y0 + 1), (cx, y0), (x0 + w - 2, y0 + 1)], fill=(206, 74, 18, 255))
        ey = y0 + max(1, int(h * 0.34))
        eye_w = max(1, w // 5)
        for ex in (x0 + max(1, w // 4), x0 + w - 1 - max(1, w // 4)):
            draw.rectangle([ex - eye_w // 2, ey, ex + eye_w // 2, min(y0 + h - 2, ey + 1)], fill=(255, 188, 34, 255))
            draw.point((ex, ey), fill=(255, 248, 170, 255))
        mouth_y = min(y0 + h - 2, y0 + int(h * 0.70))
        draw.rectangle([x0 + 2, mouth_y, x0 + w - 3, min(y0 + h - 1, mouth_y + max(1, h // 5))], fill=(18, 6, 5, 255))
        for tx in range(x0 + 3, x0 + w - 3, 2):
            draw.point((tx, mouth_y), fill=(255, 112, 16, 255))
    elif emblem == "mp_grin":
        # End of Evangelion horror: smooth EYELESS porcelain skull split by a huge crimson grin + jagged teeth!
        my = y0 + max(1, int(h * 0.45))
        mh = max(3, int(h * 0.44))
        draw.rectangle([x0, my, x0 + w - 1, min(y0 + h - 1, my + mh)], fill=(155, 8, 18, 255))
        draw.rectangle([x0 + 1, my + 1, x0 + w - 2, min(y0 + h - 2, my + mh - 1)], fill=(38, 4, 8, 255))
        for tx in range(x0 + 1, x0 + w - 1):
            is_tooth = (tx - x0) % 2 == 0
            if is_tooth:
                draw.point((tx, my + 1), fill=(248, 246, 236, 255))
                if my + mh - 1 < y0 + h:
                    draw.point((tx, min(y0 + h - 1, my + mh - 1)), fill=(238, 235, 224, 255))
        # Blood smears at mouth corners
        draw.point((x0, min(y0 + h - 1, my + mh)), fill=(120, 6, 14, 255))
        draw.point((x0 + w - 1, min(y0 + h - 1, my + mh)), fill=(120, 6, 14, 255))
    elif emblem == "eva_teeth":
        # Exposed razor-sharp biological white fangs inside blood-red gums
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(82, 8, 14, 255))
        for tx in range(x0 + 1, x0 + w - 1):
            col = (248, 246, 234, 255) if (tx - x0) % 2 == 0 else (38, 4, 8, 255)
            draw.line([(tx, y0), (tx, y0 + h - 1)], fill=col)
    elif emblem == "sachiel_mask":
        # Iconic Sachiel hollow-eyed bird-skull mask with deep pitch-black eye sockets & bone fracture lines
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(232, 226, 212, 255), outline=(92, 86, 78, 255))
        draw.line([(cx, y0 + 1), (cx, y0 + h - 2)], fill=(128, 122, 112, 255))
        ey = y0 + max(1, int(h * 0.28))
        rw = max(2, w // 3)
        rh = max(2, h // 3)
        draw.rectangle([x0 + 1, ey, min(cx - 1, x0 + rw), min(y0 + h - 2, ey + rh)], fill=(8, 6, 12, 255))
        draw.rectangle([max(cx + 1, x0 + w - 1 - rw), ey, x0 + w - 2, min(y0 + h - 2, ey + rh)], fill=(8, 6, 12, 255))
        # Eerie tiny red pinhole gleam deep in hollow sockets
        draw.point((x0 + 2, ey + 1), fill=(255, 24, 38, 255))
        draw.point((x0 + w - 3, ey + 1), fill=(255, 24, 38, 255))
    elif emblem == "gaghiel_mask":
        # Episode 8 Gaghiel eerie pale-bone Angel face-mask fused onto abyssal brow
        draw.rectangle([x0 + 1, y0 + 1, x0 + w - 2, y0 + h - 2], fill=(216, 212, 198, 255), outline=(45, 50, 60, 255))
        draw.line([(cx, y0 + 1), (cx, y0 + h - 2)], fill=(80, 84, 92, 255))
        ey = y0 + max(1, int(h * 0.35))
        draw.rectangle([x0 + 2, ey, max(x0 + 3, cx - 2), min(y0 + h - 2, ey + 2)], fill=(10, 8, 14, 255))
        draw.rectangle([min(x0 + w - 4, cx + 2), ey, x0 + w - 3, min(y0 + h - 2, ey + 2)], fill=(10, 8, 14, 255))
        draw.point((x0 + 3, ey + 1), fill=(255, 35, 35, 255))
        draw.point((x0 + w - 4, ey + 1), fill=(255, 35, 35, 255))
    elif emblem == "seele_mask":
        # Lilith's iconic 7-eyed SEELE mask: stark pale lilac-white slab, inverted dark triangle, 3+3+1 staring eyes!
        draw.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=(228, 224, 236, 255), outline=(58, 24, 78, 255))
        draw.line([(x0 + 1, y0 + 1), (cx, y0 + h - 2)], fill=(78, 28, 108, 255))
        draw.line([(x0 + w - 2, y0 + 1), (cx, y0 + h - 2)], fill=(78, 28, 108, 255))
        draw.line([(cx, y0 + 1), (cx, y0 + h - 2)], fill=(78, 28, 108, 255))
        for ry in (0.20, 0.44, 0.68):
            yy = y0 + max(1, int(h * ry))
            draw.rectangle([x0 + 2, yy, x0 + 4, min(y0 + h - 2, yy + 1)], fill=(20, 8, 28, 255))
            draw.point((x0 + 3, yy), fill=(210, 45, 240, 255))
            draw.rectangle([x0 + w - 5, yy, x0 + w - 3, min(y0 + h - 2, yy + 1)], fill=(20, 8, 28, 255))
            draw.point((x0 + w - 4, yy), fill=(210, 45, 240, 255))
        draw.rectangle([cx - 1, y0 + h - 4, cx + 1, y0 + h - 2], fill=(20, 8, 28, 255))
        draw.point((cx, y0 + h - 3), fill=(255, 32, 64, 255))
    elif emblem == "sahaquiel_eye":
        # Hypnotic concentric Sahaquiel eye (outer crimson -> yellow ring -> green iris -> black pupil)
        r = max(2, min(w, h) // 2 - 1)
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 215, 40, 255), outline=(140, 20, 15, 255))
        r2 = max(1, int(r * 0.65))
        draw.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], fill=(35, 210, 95, 255))
        r3 = max(1, int(r * 0.30))
        draw.ellipse([cx - r3, cy - r3, cx + r3, cy + r3], fill=(12, 12, 16, 255))
        draw.point((cx - 1, cy - 1), fill=(255, 255, 255, 255))
    elif emblem == "matarael_eyes":
        # Multiple stark staring white-and-black eye orbs across matte black body
        step_x = max(3, w // 3)
        step_y = max(3, h // 2)
        for ex in range(x0 + 2, x0 + w - 2, step_x):
            for ey in range(y0 + 2, y0 + h - 2, step_y):
                draw.rectangle([ex - 1, ey - 1, ex + 1, ey + 1], fill=(242, 245, 250, 255))
                draw.point((ex, ey), fill=(15, 15, 20, 255))
    elif emblem == "israfel_yinyang":
        # Split pearl-white / deep-crimson dual face mask
        draw.rectangle([x0, y0, cx, y0 + h - 1], fill=(242, 240, 248, 255))
        draw.rectangle([cx + 1, y0, x0 + w - 1, y0 + h - 1], fill=(145, 22, 48, 255))
        ey = y0 + max(1, h // 3)
        draw.rectangle([x0 + 1, ey, cx - 1, ey + 1], fill=(145, 22, 48, 255))
        draw.rectangle([cx + 2, ey, x0 + w - 2, ey + 1], fill=(242, 240, 248, 255))
    elif emblem == "chest_v":
        # Iconic bold anime EVA V-chevron sternum plate + recessed core housing
        draw.rectangle([x0 + 1, y0 + 1, x0 + w - 2, y0 + h - 2], outline=(16, 16, 26, 255))
        for dy in range(h):
            span = max(1, (w // 2) - dy // 2)
            lx = max(x0 + 1, cx - span)
            rx = min(x0 + w - 2, cx + span)
            draw.point((lx, y0 + dy), fill=accent_rgba)
            draw.point((min(x0 + w - 2, lx + 1), y0 + dy), fill=accent_rgba)
            draw.point((rx, y0 + dy), fill=accent_rgba)
            draw.point((max(x0 + 1, rx - 1), y0 + dy), fill=accent_rgba)
        draw.rectangle([cx - 1, cy - 1, cx + 1, cy + 1], fill=eye_rgba)
        draw.point((cx, cy), fill=(255, 255, 245, 255))
    elif emblem in ("num_00", "num_01", "num_02"):
        # Clean crisp unit designation stripe & numeral badge on shoulder pylons
        draw.rectangle([x0 + 1, y0 + 2, x0 + w - 2, min(y0 + h - 2, y0 + 4)], fill=accent_rgba)
        draw.rectangle([x0 + 1, y0 + h - 4, x0 + w - 2, y0 + h - 2], fill=eye_rgba)
        if w >= 5 and h >= 9:
            # Tiny 3x5 pixel numeral in center
            digit = emblem[-1]
            patterns = {
                "0": ["111", "101", "101", "101", "111"],
                "1": ["010", "110", "010", "010", "111"],
                "2": ["111", "001", "111", "100", "111"],
            }[digit]
            ox = cx - 1
            oy = cy - 2
            for r_idx, row in enumerate(patterns):
                for c_idx, ch in enumerate(row):
                    if ch == "1" and (0 <= ox + c_idx < img.width) and (0 <= oy + r_idx < img.height):
                        draw.point((ox + c_idx, oy + r_idx), fill=(250, 250, 255, 255))


# ---------------------------------------------------------------------------
# VOXEL MODEL BUILDER (AUTO BOX-UV PACKER + GEO.JSON + PNG ATLAS)
# ---------------------------------------------------------------------------

class VoxelModelBuilder:
    def __init__(self, identifier: str, tex_w: int = 256, tex_h: int = 256,
                 vis_w: float = 16, vis_h: float = 18, vis_y: float = 9,
                 voxel_step: float = None, stepped_shading: bool = False):
        self.identifier = identifier
        self.tex_w = tex_w
        self.tex_h = tex_h
        self.vis_w = vis_w
        self.vis_h = vis_h
        self.vis_y = vis_y
        self.voxel_step = float(voxel_step) if voxel_step else None
        self.stepped_shading = bool(stepped_shading)
        self.bones = {}
        self.bone_order = []
        self.img = Image.new("RGBA", (tex_w, tex_h), (0, 0, 0, 0))
        # Shelf-packer cursor
        self._px = 0
        self._py = 0
        self._row_h = 0

    def _snap(self, value: float) -> float:
        if not self.voxel_step:
            return round(value, 3)
        value = float(value)
        return round(round(value / self.voxel_step) * self.voxel_step, 3)

    def bone(self, name: str, parent: str = None, pivot=(0, 0, 0), rotation=None):
        if name not in self.bones:
            b = {"name": name, "pivot": [self._snap(pivot[0]), self._snap(pivot[1]), self._snap(pivot[2])], "cubes": []}
            if parent:
                b["parent"] = parent
            if rotation:
                b["rotation"] = [round(rotation[0], 3), round(rotation[1], 3), round(rotation[2], 3)]
            self.bones[name] = b
            self.bone_order.append(name)
        return name

    def _alloc_uv(self, w: float, h: float, d: float):
        uw, uh, ud = clamp_uv_dim(w), clamp_uv_dim(h), clamp_uv_dim(d)
        box_w = 2 * ud + 2 * uw
        box_h = ud + uh
        if self._px + box_w > self.tex_w:
            self._px = 0
            self._py += self._row_h + 1
            self._row_h = 0
        if self._py + box_h > self.tex_h:
            # Grow atlas vertically cleanly if model is extra complex
            new_h = self.tex_h * 2
            grown = Image.new("RGBA", (self.tex_w, new_h), (0, 0, 0, 0))
            grown.paste(self.img, (0, 0))
            self.img = grown
            self.tex_h = new_h
        u, v = self._px, self._py
        self._px += box_w + 1
        self._row_h = max(self._row_h, box_h)
        return u, v, uw, uh, ud

    def cube(self, bone_name: str, origin, size, color: str, style: str = "armor",
             accent: str = None, trim: str = None, rotation=None, pivot=None,
             inflate: float = None, front_emblem: str = None, side_emblem: str = None,
             top_emblem: str = None, eye_color: str = "#FFEB3B", alpha: int = 255):
        origin = tuple(self._snap(value) for value in origin)
        if self.voxel_step:
            size = tuple(max(self.voxel_step, self._snap(value)) for value in size)
        else:
            size = tuple(round(value, 3) for value in size)
        w, h, d = size
        u, v, uw, uh, ud = self._alloc_uv(w, h, d)
        base_rgba = hex_rgba(color, alpha)
        acc_rgba = hex_rgba(accent, alpha) if accent else None
        trm_rgba = hex_rgba(trim, alpha) if trim else None
        eye_rgba = hex_rgba(eye_color, 255)

        paint_style = style
        if self.stepped_shading:
            paint_style = {
                "armor": "voxel_armor",
                "armor_stripe": "voxel_armor_stripe",
                "armor_vent": "voxel_armor_vent",
            }.get(style, style)

        # Standard Minecraft Bedrock Box-UV 6-face regions
        faces = {
            "top":    (u + ud,            v,      uw, ud),
            "bottom": (u + ud + uw,       v,      uw, ud),
            "right":  (u,                 v + ud, ud, uh),
            "front":  (u + ud,            v + ud, uw, uh),
            "left":   (u + ud + uw,       v + ud, ud, uh),
            "back":   (u + 2 * ud + uw,   v + ud, uw, uh),
        }
        for fname, (fx, fy, fw, fh) in faces.items():
            paint_base_bevel(self.img, fx, fy, fw, fh, base_rgba, style=paint_style,
                             accent_rgba=acc_rgba, trim_rgba=trm_rgba, face=fname)

        if front_emblem:
            fx, fy, fw, fh = faces["front"]
            draw_face_emblem(self.img, fx, fy, fw, fh, front_emblem,
                             accent_rgba=acc_rgba or (0, 220, 255, 255), eye_rgba=eye_rgba)
        if side_emblem:
            for sname in ("left", "right"):
                fx, fy, fw, fh = faces[sname]
                draw_face_emblem(self.img, fx, fy, fw, fh, side_emblem,
                                 accent_rgba=acc_rgba or (0, 220, 255, 255), eye_rgba=eye_rgba)
        if top_emblem:
            fx, fy, fw, fh = faces["top"]
            draw_face_emblem(self.img, fx, fy, fw, fh, top_emblem,
                             accent_rgba=acc_rgba or (0, 220, 255, 255), eye_rgba=eye_rgba)

        cdict = {
            "origin": [round(origin[0], 3), round(origin[1], 3), round(origin[2], 3)],
            "size": [round(w, 3), round(h, 3), round(d, 3)],
            "uv": [u, v],
        }
        if rotation:
            cdict["rotation"] = [round(rotation[0], 3), round(rotation[1], 3), round(rotation[2], 3)]
        if pivot:
            cdict["pivot"] = [self._snap(pivot[0]), self._snap(pivot[1]), self._snap(pivot[2])]
        if inflate is not None:
            cdict["inflate"] = round(inflate, 3)

        self.bones[bone_name]["cubes"].append(cdict)
        return cdict

    def to_geo_json(self):
        out_bones = []
        for bname in self.bone_order:
            b = dict(self.bones[bname])
            if not b["cubes"]:
                b.pop("cubes", None)
            out_bones.append(b)
        return {
            "format_version": "1.12.0",
            "minecraft:geometry": [
                {
                    "description": {
                        "identifier": self.identifier,
                        "texture_width": self.tex_w,
                        "texture_height": self.tex_h,
                        "visible_bounds_width": self.vis_w,
                        "visible_bounds_height": self.vis_h,
                        "visible_bounds_offset": [0, self.vis_y, 0],
                    },
                    "bones": out_bones,
                }
            ],
        }


# ---------------------------------------------------------------------------
# STANDARD 64x64 MINECRAFT PLAYER-MODEL NPC GEOMETRY + ANIME SKIN PAINTER
# ---------------------------------------------------------------------------

def make_player_npc_geo(identifier: str = "geometry.ngtimpact.nerv_npc"):
    """Exact Minecraft 64x64 player skeleton with 3D outer hair/jacket overlay layers."""
    return {
        "format_version": "1.12.0",
        "minecraft:geometry": [{
            "description": {
                "identifier": identifier,
                "texture_width": 64,
                "texture_height": 64,
                "visible_bounds_width": 2,
                "visible_bounds_height": 3,
                "visible_bounds_offset": [0, 1.5, 0],
            },
            "bones": [
                {"name": "root", "pivot": [0, 0, 0]},
                {"name": "waist", "parent": "root", "pivot": [0, 12, 0]},
                {"name": "body", "parent": "waist", "pivot": [0, 24, 0], "cubes": [
                    {"origin": [-4, 12, -2], "size": [8, 12, 4], "uv": [16, 16]},
                    {"origin": [-4, 12, -2], "size": [8, 12, 4], "uv": [16, 32], "inflate": 0.35},
                ]},
                {"name": "head", "parent": "body", "pivot": [0, 24, 0], "cubes": [
                    {"origin": [-4, 24, -4], "size": [8, 8, 8], "uv": [0, 0]},
                    {"origin": [-4, 24, -4], "size": [8, 8, 8], "uv": [32, 0], "inflate": 0.45},
                ]},
                {"name": "rightArm", "parent": "body", "pivot": [-5, 22, 0], "cubes": [
                    {"origin": [-8, 12, -2], "size": [4, 12, 4], "uv": [40, 16]},
                    {"origin": [-8, 12, -2], "size": [4, 12, 4], "uv": [40, 32], "inflate": 0.30},
                ]},
                {"name": "leftArm", "parent": "body", "pivot": [5, 22, 0], "cubes": [
                    {"origin": [4, 12, -2], "size": [4, 12, 4], "uv": [32, 48]},
                    {"origin": [4, 12, -2], "size": [4, 12, 4], "uv": [48, 48], "inflate": 0.30},
                ]},
                {"name": "rightLeg", "parent": "root", "pivot": [-1.9, 12, 0], "cubes": [
                    {"origin": [-3.9, 0, -2], "size": [4, 12, 4], "uv": [0, 16]},
                    {"origin": [-3.9, 0, -2], "size": [4, 12, 4], "uv": [0, 32], "inflate": 0.25},
                ]},
                {"name": "leftLeg", "parent": "root", "pivot": [1.9, 12, 0], "cubes": [
                    {"origin": [-0.1, 0, -2], "size": [4, 12, 4], "uv": [16, 48]},
                    {"origin": [-0.1, 0, -2], "size": [4, 12, 4], "uv": [0, 48], "inflate": 0.25},
                ]},
            ],
        }],
    }


def paint_anime_player_skin(skin_hex: str, hair_hex: str, eye_hex: str,
                            shirt_hex: str, jacket_hex: str, pants_hex: str,
                            shoe_hex: str, accent_hex: str,
                            long_hair: bool = False, glasses: bool = False,
                            lab_coat: bool = False) -> Image.Image:
    """Paints an authentic 64x64 Minecraft player skin with anime eyes, hair bangs, and NERV uniform."""
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    skin = hex_rgba(skin_hex)
    skin_sh = mul_col(skin, 0.88)
    hair = hex_rgba(hair_hex)
    hair_hi = mul_col(hair, 1.24)
    hair_lo = mul_col(hair, 0.72)
    eye = hex_rgba(eye_hex)
    shirt = hex_rgba(shirt_hex)
    jacket = hex_rgba(jacket_hex)
    jacket_lo = mul_col(jacket, 0.76)
    pants = hex_rgba(pants_hex)
    pants_lo = mul_col(pants, 0.78)
    shoe = hex_rgba(shoe_hex)
    acc = hex_rgba(accent_hex)

    # --- HEAD INNER (0,0)-(32,16) ---
    # Top (8,0)-(15,7), Bottom (16,0)-(23,7), Right (0,8)-(7,15), Front (8,8)-(15,15), Left (16,8)-(23,15), Back (24,8)-(31,15)
    draw.rectangle([8, 0, 15, 7], fill=hair)
    draw.rectangle([16, 0, 23, 7], fill=skin_sh)
    draw.rectangle([0, 8, 7, 15], fill=skin)
    draw.rectangle([8, 8, 15, 15], fill=skin)
    draw.rectangle([16, 8, 23, 15], fill=skin)
    draw.rectangle([24, 8, 31, 15], fill=hair_lo)
    # Hair wrap on top & sides of head
    draw.rectangle([0, 8, 7, 10], fill=hair)
    draw.rectangle([16, 8, 23, 10], fill=hair)
    draw.rectangle([0, 11, 2, 14], fill=hair_lo)
    draw.rectangle([21, 11, 23, 14], fill=hair_lo)
    draw.rectangle([8, 8, 15, 9], fill=hair)
    draw.point((8, 10), fill=hair)
    draw.point((15, 10), fill=hair)
    # Crisp 2x2 anime eyes with white catchlight on front face (8..15, 8..15)
    # Left eye (9,11)-(10,12), Right eye (13,11)-(14,12)
    draw.rectangle([9, 11, 10, 12], fill=(248, 248, 255, 255))
    draw.rectangle([13, 11, 14, 12], fill=(248, 248, 255, 255))
    draw.point((10, 12), fill=eye)
    draw.point((13, 12), fill=eye)
    draw.point((10, 11), fill=mul_col(eye, 0.72))
    draw.point((13, 11), fill=mul_col(eye, 0.72))
    # Subtle anime blush + mouth shadow
    draw.point((8, 13), fill=blend_col(skin, (255, 145, 155, 255), 0.35))
    draw.point((15, 13), fill=blend_col(skin, (255, 145, 155, 255), 0.35))
    draw.line([(11, 14), (12, 14)], fill=skin_sh)
    if lab_coat:
        # Dr. Ritsuko Akagi iconic anime details: dark brunette nape roots + beauty-mark mole below mouth!
        draw.point((13, 14), fill=(72, 48, 36, 255))
        draw.rectangle([24, 13, 31, 15], fill=(58, 42, 32, 255))
        draw.rectangle([0, 13, 2, 15], fill=(58, 42, 32, 255))
        draw.rectangle([21, 13, 23, 15], fill=(58, 42, 32, 255))

    # --- HEAD OUTER 3D HAIR / GLASSES OVERLAY (32,0)-(64,16) ---
    draw.rectangle([40, 0, 47, 7], fill=hair)
    for x in range(41, 47, 2):
        draw.line([(x, 1), (x, 6)], fill=hair_hi)
    # Anime bangs hanging over forehead (front overlay 40..47, 8..15)
    draw.rectangle([40, 8, 47, 9], fill=hair)
    for bx, bh in [(40, 12), (41, 10), (42, 10), (44, 11), (46, 10), (47, 12)]:
        draw.line([(bx, 8), (bx, bh)], fill=hair_hi if bx % 2 == 0 else hair)
    # Side locks & back hair curtain
    draw.rectangle([32, 8, 39, 13 if long_hair else 11], fill=hair)
    draw.rectangle([48, 8, 55, 13 if long_hair else 11], fill=hair)
    draw.rectangle([56, 8, 63, 15], fill=hair_lo)
    for x in range(57, 63, 2):
        draw.line([(x, 9), (x, 15)], fill=hair)
    if glasses:
        draw.rectangle([41, 11, 42, 12], outline=(40, 45, 58, 255))
        draw.rectangle([45, 11, 46, 12], outline=(40, 45, 58, 255))
        draw.line([(43, 11), (44, 11)], fill=(40, 45, 58, 255))

    # --- TORSO INNER (16,16)-(40,32): shirt + collar + pendant/tie ---
    draw.rectangle([20, 16, 27, 19], fill=shirt)
    draw.rectangle([28, 16, 35, 19], fill=pants)
    draw.rectangle([16, 20, 39, 31], fill=shirt)
    # Collar V-neck + tie / cross pendant on front (20..27, 20..31)
    draw.rectangle([22, 20, 25, 21], fill=skin)
    draw.line([(23, 22), (23, 27)], fill=acc)
    draw.line([(24, 22), (24, 27)], fill=acc)
    draw.rectangle([20, 30, 27, 31], fill=mul_col(pants, 0.65))  # belt
    draw.rectangle([23, 30, 24, 31], fill=(230, 195, 70, 255))  # belt buckle

    # --- TORSO OUTER 3D JACKET / LAB COAT (16,32)-(40,48) ---
    draw.rectangle([16, 36, 39, 47], fill=jacket)
    # Open center lapel revealing shirt/tie underneath!
    draw.rectangle([22, 36, 25, 46], fill=(0, 0, 0, 0))
    draw.line([(21, 36), (21, 46)], fill=jacket_lo)
    draw.line([(26, 36), (26, 46)], fill=jacket_lo)
    # NERV lapel insignia + pocket accent
    draw.rectangle([26, 38, 27, 39], fill=acc)
    if long_hair:
        # Flowing back hair over jacket back (32..39, 36..44)
        draw.rectangle([32, 36, 39, 43], fill=hair_lo)
        for x in range(33, 39, 2):
            draw.line([(x, 36), (x, 42)], fill=hair)
    if not lab_coat:
        # Cropped tactical jacket waist cut
        draw.rectangle([20, 46, 27, 47], fill=(0, 0, 0, 0))

    # --- ARMS (Right inner 40,16 + outer 40,32; Left inner 32,48 + outer 48,48) ---
    for ax, ay in [(40, 16), (32, 48)]:
        draw.rectangle([ax + 4, ay, ax + 11, ay + 3], fill=shirt)
        draw.rectangle([ax, ay + 4, ax + 15, ay + 12], fill=shirt)
        draw.rectangle([ax, ay + 13, ax + 15, ay + 15], fill=skin)  # hands
    for ax, ay in [(40, 32), (48, 48)]:
        draw.rectangle([ax + 4, ay, ax + 11, ay + 3], fill=jacket)
        draw.rectangle([ax, ay + 4, ax + 15, ay + 11], fill=jacket)
        draw.rectangle([ax, ay + 11, ax + 15, ay + 12], fill=acc)  # cuff stripe

    # --- LEGS (Right inner 0,16 + outer 0,32; Left inner 16,48 + outer 0,48) ---
    for lx, ly in [(0, 16), (16, 48)]:
        draw.rectangle([lx + 4, ly, lx + 11, ly + 3], fill=pants)
        draw.rectangle([lx, ly + 4, lx + 15, ly + 12], fill=pants)
        draw.line([(lx, ly + 4), (lx, ly + 12)], fill=pants_lo)
        draw.rectangle([lx, ly + 13, lx + 15, ly + 15], fill=shoe)
    if lab_coat:
        # Coat tails extending over upper legs!
        for lx, ly in [(0, 32), (0, 48)]:
            draw.rectangle([lx, ly + 4, lx + 15, ly + 9], fill=jacket)
            draw.rectangle([lx + 4, ly + 4, lx + 7, ly + 9], fill=(0, 0, 0, 0))

    return img


# ---------------------------------------------------------------------------
# 3D ISOMETRIC SOFTWARE PREVIEW RENDERER (FOR VISUAL QA WITH read_file!)
# ---------------------------------------------------------------------------

def _rot_pt(p, rot_deg, pivot):
    rx, ry, rz = [math.radians(a) for a in rot_deg]
    x, y, z = p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]
    # Rotate X -> Y -> Z (Bedrock cube/bone order)
    if rx:
        cy, sy = math.cos(rx), math.sin(rx)
        y, z = y * cy - z * sy, y * sy + z * cy
    if ry:
        cy, sy = math.cos(ry), math.sin(ry)
        x, z = x * cy + z * sy, -x * sy + z * cy
    if rz:
        cy, sy = math.cos(rz), math.sin(rz)
        x, y = x * cy - y * sy, x * sy + y * cy
    return (x + pivot[0], y + pivot[1], z + pivot[2])


def _solve_affine(dst_pts, src_pts):
    """Solve 6-coeff inverse affine mapping dst(x,y) -> src(u,v) for 3 non-collinear points."""
    (x0, y0), (x1, y1), (x2, y2) = dst_pts
    (u0, v0), (u1, v1), (u2, v2) = src_pts
    det = (x0 - x2) * (y1 - y2) - (x1 - x2) * (y0 - y2)
    if abs(det) < 1e-6:
        return None
    a = ((u0 - u2) * (y1 - y2) - (u1 - u2) * (y0 - y2)) / det
    b = ((x0 - x2) * (u1 - u2) - (x1 - x2) * (u0 - u2)) / det
    c = u0 - a * x0 - b * y0
    d = ((v0 - v2) * (y1 - y2) - (v1 - v2) * (y0 - y2)) / det
    e = ((x0 - x2) * (v1 - v2) - (x1 - x2) * (v0 - v2)) / det
    f = v0 - d * x0 - e * y0
    return (a, b, c, d, e, f)


def _eval_molang(expr, anim_time: float, move_dist: float = 0.0, move_speed: float = 1.0) -> float:
    if isinstance(expr, (int, float)):
        return float(expr)
    if not isinstance(expr, str):
        return 0.0
    s = (expr
         .replace("query.anim_time", f"({anim_time})")
         .replace("query.modified_distance_moved", f"({move_dist})")
         .replace("query.modified_move_speed", f"({move_speed})")
         .replace("query.ground_speed", f"({move_speed})")
         .replace("query.target_x_rotation", "0.0")
         .replace("query.target_y_rotation", "0.0")
         .replace("math.sin(", "_sin(")
         .replace("math.cos(", "_cos(")
         .replace("math.abs(", "abs(")
         .replace("math.max(", "max(")
         .replace("math.min(", "min("))
    try:
        return float(eval(s, {"__builtins__": {}}, {
            "_sin": lambda d: math.sin(math.radians(d)),
            "_cos": lambda d: math.cos(math.radians(d)),
            "abs": abs, "max": max, "min": min,
        }))
    except Exception:
        return 0.0


def _eval_anim_vec3(spec, anim_time: float, move_dist: float, move_speed: float, default=(0.0, 0.0, 0.0)):
    if not spec:
        return default
    if isinstance(spec, list):
        return tuple(_eval_molang(x, anim_time, move_dist, move_speed) for x in spec)
    if isinstance(spec, dict):
        keys = sorted((float(k), k) for k in spec.keys())
        if not keys:
            return default
        max_k = keys[-1][0] if keys[-1][0] > 0 else 1.0
        lt = anim_time % max_k if anim_time > max_k else anim_time
        k0, raw0 = keys[0]
        k1, raw1 = keys[-1]
        for i in range(len(keys) - 1):
            if keys[i][0] <= lt <= keys[i + 1][0]:
                k0, raw0 = keys[i]
                k1, raw1 = keys[i + 1]
                break
        v0 = [_eval_molang(x, anim_time, move_dist, move_speed) for x in spec[raw0]]
        v1 = [_eval_molang(x, anim_time, move_dist, move_speed) for x in spec[raw1]]
        a = (lt - k0) / (k1 - k0) if k1 > k0 else 0.0
        return tuple(v0[i] * (1 - a) + v1[i] * a for i in range(3))
    return default


def render_model_preview(geo: dict, tex_img: Image.Image, size=(220, 220),
                         yaw_deg: float = -30.0, pitch_deg: float = 15.0,
                         bg=(9, 11, 18, 255), label: str = "",
                         anim_bones: dict = None, anim_time: float = 0.0,
                         move_dist: float = 0.0, move_speed: float = 1.0,
                         hitbox: tuple = None, seat_y: float = None) -> Image.Image:
    """Projects every 3D cube in a Bedrock .geo.json with PIXEL-EXACT Box-UV nearest-neighbor textures,
    optional live Molang animation pose evaluation, and optional 1:1 green hitbox + cockpit seat overlay!"""
    out = Image.new("RGBA", size, bg)
    draw = ImageDraw.Draw(out)
    # Subtle dramatic dark-crimson Evangelion radial vignette in background
    W, H = size
    for band in range(6):
        r = int(min(W, H) * (0.48 - band * 0.06))
        col = (14 + band * 4, 12 + band * 2, 22 + band * 4, 255)
        draw.ellipse([W // 2 - r, H // 2 - r, W // 2 + r, H // 2 + r], fill=col)

    bones = geo["minecraft:geometry"][0]["bones"]
    bone_map = {b["name"]: b for b in bones}
    tex_rgba = tex_img.convert("RGBA")
    abones = anim_bones or {}

    def bone_chain(bname):
        chain = []
        cur = bname
        while cur and cur in bone_map:
            chain.append(bone_map[cur])
            cur = bone_map[cur].get("parent")
        return chain

    quads = []
    all_pts = []
    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)

    def to_cam(pt):
        # Bedrock: -Z is front facing viewer; flip Z so front faces +Z camera
        x, y, z = pt[0], pt[1], -pt[2]
        cx = x * math.cos(yaw) + z * math.sin(yaw)
        cz = -x * math.sin(yaw) + z * math.cos(yaw)
        cy = y * math.cos(pitch) - cz * math.sin(pitch)
        cz2 = y * math.sin(pitch) + cz * math.cos(pitch)
        return (cx, cy, cz2)

    for b in bones:
        chain = bone_chain(b["name"])
        for c in b.get("cubes", []):
            ox, oy, oz = c["origin"]
            w, h, d = c["size"]
            inf = c.get("inflate", 0.0)
            ox -= inf; oy -= inf; oz -= inf
            w += 2 * inf; h += 2 * inf; d += 2 * inf
            u, v = c.get("uv", [0, 0])
            uw, uh, ud = clamp_uv_dim(c["size"][0]), clamp_uv_dim(c["size"][1]), clamp_uv_dim(c["size"][2])

            corners = [
                (ox, oy, oz),             # 0: front-bottom-right (-X, -Y, -Z)
                (ox + w, oy, oz),         # 1: front-bottom-left  (+X, -Y, -Z)
                (ox + w, oy + h, oz),     # 2: front-top-left
                (ox, oy + h, oz),         # 3: front-top-right
                (ox, oy, oz + d),         # 4: back-bottom-right  (-X, -Y, +Z)
                (ox + w, oy, oz + d),     # 5: back-bottom-left
                (ox + w, oy + h, oz + d), # 6: back-top-left
                (ox, oy + h, oz + d),     # 7: back-top-right
            ]
            if "rotation" in c:
                cpiv = c.get("pivot", b.get("pivot", [0, 0, 0]))
                corners = [_rot_pt(p, c["rotation"], cpiv) for p in corners]
            for ancestor in chain:
                apiv = ancestor.get("pivot", [0, 0, 0])
                base_rot = ancestor.get("rotation", [0, 0, 0])
                ab = abones.get(ancestor["name"], {})
                arot = _eval_anim_vec3(ab.get("rotation"), anim_time, move_dist, move_speed, (0.0, 0.0, 0.0))
                apos = _eval_anim_vec3(ab.get("position"), anim_time, move_dist, move_speed, (0.0, 0.0, 0.0))
                tot_rot = (base_rot[0] + arot[0], base_rot[1] + arot[1], base_rot[2] + arot[2])
                if any(abs(v) > 1e-4 for v in tot_rot):
                    corners = [_rot_pt(p, tot_rot, apiv) for p in corners]
                if any(abs(v) > 1e-4 for v in apos):
                    corners = [(p[0] + apos[0], p[1] + apos[1], p[2] + apos[2]) for p in corners]

            cam_pts = [to_cam(p) for p in corners]
            all_pts.extend(cam_pts)

            # Face vertex order matches (top-left, top-right, bottom-right, bottom-left) in UV texture space!
            face_defs = [
                ([3, 2, 1, 0], (u + ud, v + ud, uw, uh), 1.04),            # front (-Z)
                ([6, 7, 4, 5], (u + 2 * ud + uw, v + ud, uw, uh), 0.78),   # back (+Z)
                ([2, 6, 5, 1], (u + ud + uw, v + ud, ud, uh), 0.88),       # left (+X)
                ([7, 3, 0, 4], (u, v + ud, ud, uh), 0.84),                 # right (-X)
                ([7, 6, 2, 3], (u + ud, v, uw, ud), 1.14),                 # top (+Y)
                ([0, 1, 5, 4], (u + ud + uw, v, uw, ud), 0.62),            # bottom (-Y)
            ]
            for idxs, uv_rect, shade_f in face_defs:
                pts = [cam_pts[i] for i in idxs]
                # Back-face culling in 2D screen space (note Y is up in cam space -> flip sign for CCW)
                ax, ay = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
                bx, by = pts[2][0] - pts[0][0], pts[2][1] - pts[0][1]
                if ax * by - ay * bx > 0:
                    continue
                ux, uy, fw, fh = uv_rect
                x0 = max(0, min(tex_rgba.width - 1, int(ux)))
                y0 = max(0, min(tex_rgba.height - 1, int(uy)))
                x1 = max(x0 + 1, min(tex_rgba.width, int(ux + max(1, fw))))
                y1 = max(y0 + 1, min(tex_rgba.height, int(uy + max(1, fh))))
                crop = tex_rgba.crop((x0, y0, x1, y1))
                # Skip completely transparent faces (e.g. empty NPC overlay slots)
                if crop.getbbox() is None:
                    continue
                depth = sum(p[2] for p in pts) / 4.0
                quads.append((depth, pts, crop, shade_f))

    if not all_pts:
        return out

    xs = [p[0] for p in all_pts]
    ys = [p[1] for p in all_pts]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    span = max(max_x - min_x, max_y - min_y, 1.0)
    pad = 18
    scale = (min(W, H - 18) - pad * 2) / span
    mid_x = (min_x + max_x) / 2.0
    mid_y = (min_y + max_y) / 2.0

    # Painter's algorithm: far -> near with exact nearest-neighbor affine UV mapping!
    quads.sort(key=lambda q: q[0])
    for _depth, pts, crop, shade_f in quads:
        poly = [
            (W / 2.0 + (p[0] - mid_x) * scale,
             (H - 12) / 2.0 - (p[1] - mid_y) * scale)
            for p in pts
        ]
        # Bounding box of this face on screen
        bx0 = max(0, int(math.floor(min(p[0] for p in poly))) - 1)
        by0 = max(0, int(math.floor(min(p[1] for p in poly))) - 1)
        bx1 = min(W, int(math.ceil(max(p[0] for p in poly))) + 1)
        by1 = min(H, int(math.ceil(max(p[1] for p in poly))) + 1)
        bw, bh = bx1 - bx0, by1 - by0
        if bw <= 0 or bh <= 0:
            continue

        # Shade face texture crisply while preserving alpha
        if abs(shade_f - 1.0) > 0.02:
            r, g, b, a = crop.split()
            lut = [max(0, min(255, int(round(i * shade_f)))) for i in range(256)]
            shaded = Image.merge("RGBA", (r.point(lut), g.point(lut), b.point(lut), a))
        else:
            shaded = crop

        local_poly = [(p[0] - bx0, p[1] - by0) for p in poly]
        cw, ch = shaded.size
        coeffs = _solve_affine(
            (local_poly[0], local_poly[1], local_poly[3]),
            ((0.0, 0.0), (float(cw), 0.0), (0.0, float(ch))),
        )
        if coeffs is None:
            continue
        warped = shaded.transform((bw, bh), Image.Transform.AFFINE, coeffs, resample=Image.Resampling.NEAREST)
        mask = Image.new("L", (bw, bh), 0)
        ImageDraw.Draw(mask).polygon(local_poly, fill=255)
        # Combine polygon clip mask with texture's own alpha channel (critical for 64x64 NPC outer layers!)
        wa = warped.split()[3]
        comb_a = Image.composite(wa, Image.new("L", (bw, bh), 0), mask)
        warped.putalpha(comb_a)
        out.alpha_composite(warped, (bx0, by0))

    # Optional green 1:1 BP/Java Hitbox Wireframe Overlay + Orange EVA Entry Plug Seat Marker!
    if hitbox is not None:
        hw, hh = hitbox[0] * 8.0, hitbox[1] * 16.0
        hpts = [
            (-hw, 0, -hw), (hw, 0, -hw), (hw, hh, -hw), (-hw, hh, -hw),
            (-hw, 0, hw),  (hw, 0, hw),  (hw, hh, hw),  (-hw, hh, hw),
        ]
        hp2 = [
            (W / 2.0 + (to_cam(p)[0] - mid_x) * scale,
             (H - 12) / 2.0 - (to_cam(p)[1] - mid_y) * scale)
            for p in hpts
        ]
        for a_i, b_i in [(0,1),(1,2),(2,3),(3,0),(4,5),(5,6),(6,7),(7,4),(0,4),(1,5),(2,6),(3,7)]:
            draw.line([hp2[a_i], hp2[b_i]], fill=(57, 255, 20, 210), width=2)
    if seat_y is not None:
        sc = to_cam((0.0, seat_y * 16.0, 0.0))
        sx2 = W / 2.0 + (sc[0] - mid_x) * scale
        sy2 = (H - 12) / 2.0 - (sc[1] - mid_y) * scale
        draw.ellipse([sx2 - 6, sy2 - 6, sx2 + 6, sy2 + 6], fill=(255, 159, 28, 255), outline=(255, 255, 255, 255), width=2)

    if label:
        draw.rectangle([0, H - 16, W, H], fill=(8, 10, 16, 235))
        draw.text((6, H - 14), label, fill=(225, 238, 255, 255))
    return out
