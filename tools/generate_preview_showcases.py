#!/usr/bin/env python3
"""
Neon Genesis: Third Impact (v2.6.0) — GitHub Showcase & Visual QA Renderer
Generates all 5 crisp high-resolution showcase sheets in preview/ directly from the
real Bedrock 26.60 .geo.json models, Box-UV textures, animations, Plugsuits & HUD!
"""

import copy
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

from voxel_engine import render_model_preview

ROOT = Path(__file__).resolve().parent.parent
RP = ROOT / "bedrock" / "resource_pack"
OUT = ROOT / "preview"
OUT.mkdir(parents=True, exist_ok=True)


def load_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


FONT_TITLE = load_font(22, bold=True)
FONT_SUB = load_font(13, bold=False)
FONT_CARD_TITLE = load_font(14, bold=True)
FONT_CARD_SUB = load_font(11, bold=False)
FONT_BADGE = load_font(11, bold=True)

ALL_ANIMS = json.loads((RP / "animations" / "ngtimpact.animation.json").read_text(encoding="utf-8"))["animations"]


def load_geo(rel_path: str, hide_bones=None):
    geo = json.loads((RP / "models" / "entity" / rel_path).read_text(encoding="utf-8"))
    if hide_bones:
        geo = copy.deepcopy(geo)
        hide_set = set(hide_bones)
        bones = geo["minecraft:geometry"][0]["bones"]
        geo["minecraft:geometry"][0]["bones"] = [b for b in bones if b["name"] not in hide_set]
    return geo


def load_tex(rel_path: str):
    return Image.open(RP / "textures" / rel_path).convert("RGBA")


def eva_clean_hidden(keep=()):
    all_opt = {
        "eva_wpn_knife",
        "eva_wpn_pallet",
        "eva_wpn_positron",
        "eva_wpn_spear",
        "eva_at_field_shield",
    }
    return all_opt - set(keep)


def render_card(title: str, subtitle: str, badge: str, img: Image.Image,
                card_w: int, card_h: int, accent=(220, 48, 86), badge_col=(52, 232, 130)):
    card = Image.new("RGBA", (card_w, card_h), (12, 13, 21, 255))
    d = ImageDraw.Draw(card)
    d.rectangle([0, 0, card_w - 1, card_h - 1], outline=(*accent, 210), width=2)
    render_h = card_h - 62
    fitted = img.resize((card_w - 4, render_h), Image.Resampling.LANCZOS)
    card.paste(fitted, (2, 2), fitted)
    d.line([(2, render_h + 2), (card_w - 3, render_h + 2)], fill=(45, 50, 72, 255), width=1)
    d.text((10, render_h + 8), title, fill=(244, 246, 255, 255), font=FONT_CARD_TITLE)
    d.text((10, render_h + 27), subtitle, fill=(176, 184, 206, 255), font=FONT_CARD_SUB)
    d.text((10, render_h + 43), badge, fill=(*badge_col, 255), font=FONT_BADGE)
    return card


def compose_grid(header_title: str, header_sub: str, cards, cols: int, card_w: int, card_h: int,
                 accent=(225, 42, 78)):
    rows = (len(cards) + cols - 1) // cols
    pad = 14
    header_h = 68
    W = pad + cols * (card_w + pad)
    H = header_h + pad + rows * (card_h + pad)
    sheet = Image.new("RGBA", (W, H), (8, 9, 15, 255))
    d = ImageDraw.Draw(sheet)
    d.rectangle([0, 0, W, header_h], fill=(15, 16, 28, 255))
    d.line([(0, header_h - 1), (W, header_h - 1)], fill=(*accent, 255), width=2)
    d.text((pad, 12), header_title, fill=(*accent, 255), font=FONT_TITLE)
    d.text((pad, 41), header_sub, fill=(195, 204, 224, 255), font=FONT_SUB)
    for idx, card in enumerate(cards):
        r, c = divmod(idx, cols)
        x = pad + c * (card_w + pad)
        y = header_h + pad + r * (card_h + pad)
        sheet.paste(card, (x, y), card)
    return sheet.convert("RGB")


def generate_closeups():
    cw, ch = 390, 415
    rs = (cw - 4, ch - 62)
    specs = [
        ("EVA UNIT-01 — STUDIO ANIME SCULPT", "Tapered blade pylons, athletic A-stance, matte-black cord", "Scale: 49.9m (7.1x) • Shinji Ikari (Third Child)",
         load_geo("eva_unit_01.geo.json", eva_clean_hidden()), load_tex("entity/eva_unit_01.png"), -26, 12, None, 0.0, (158, 72, 240)),
        ("EVA UNIT-00 — PROTOTYPE REMODEL", "Cobalt-azure anime chassis, cyclops optic visor, white trim", "Scale: 48.9m (7.1x) • Rei Ayanami (First Child / AI)",
         load_geo("eva_unit_00.geo.json", eva_clean_hidden()), load_tex("entity/eva_unit_00.png"), -24, 12, None, 0.0, (46, 168, 255)),
        ("EVA UNIT-02 — PRODUCTION MODEL", "Scarlet-crimson 4-eye visor, swept shoulder blade pylons", "Scale: 48.9m (7.1x) • Asuka Langley (Second Child / AI)",
         load_geo("eva_unit_02.geo.json", eva_clean_hidden()), load_tex("entity/eva_unit_02.png"), -28, 12, None, 0.0, (240, 56, 56)),
        ("MP-EVA S2 — END OF EVANGELION", "Porcelain grinning head, huge swept feathered wings", "Scale: 51.3m (5.6x) • SEELE S2 Finale Boss",
         load_geo("mp_eva_s2.geo.json"), load_tex("entity/mp_eva_s2.png"), -24, 14, ALL_ANIMS["animation.ngtimpact.mp_eva.fly"]["bones"], 0.4, (220, 224, 236)),
        ("3RD ANGEL: SACHIEL (ANIME OVERHAUL)", "Curved plague-beak mask, flared bone gills, ruby S2 core", "Scale: 45.2m (9.5x) • Episode 01 Boss",
         load_geo("angel_sachiel.geo.json"), load_tex("entity/angel_sachiel.png"), -26, 12, None, 0.0, (230, 54, 72)),
        ("5TH ANGEL: RAMIEL (24-TIER OCTAHEDRON)", "Razor-faceted cobalt crystal diamond + pulsing core", "Scale: 52.5m (15.0x) • Operation Yashima Boss",
         load_geo("angel_ramiel.geo.json"), load_tex("entity/angel_ramiel.png"), -32, 16, ALL_ANIMS["animation.ngtimpact.ramiel.spin"]["bones"], 0.6, (44, 198, 255)),
        ("13TH ANGEL: BARDIEL (INFECTED EVA-03)", "Shattered V-chest, flared clawed arms & 6 parasite tendrils", "Scale: 50.9m (6.8x) • Episode 18 Boss",
         load_geo("angel_bardiel_rogue.geo.json"), load_tex("entity/angel_bardiel_rogue.png"), -26, 12, None, 0.0, (196, 62, 255)),
        ("LILITH — TERMINAL DOGMA HORROR", "7-eyed SEELE mask, double-helical Spear piercing chest", "Scale: 53.4m (9.5x) • Secret Terminal Dogma",
         load_geo("lilith.geo.json"), load_tex("entity/lilith.png"), -24, 12, None, 0.0, (218, 42, 66)),
    ]
    cards = []
    for title, sub, badge, geo, tex, yaw, pitch, anim, t, acc in specs:
        im = render_model_preview(geo, tex, size=rs, yaw_deg=yaw, pitch_deg=pitch, anim_bones=anim, anim_time=t)
        cards.append(render_card(title, sub, badge, im, cw, ch, accent=acc))
    sheet = compose_grid(
        "NEON GENESIS: THIRD IMPACT v2.6.0 — STUDIO ANIME 3D HERO CLOSE-UPS",
        "Upgraded Studio Anime EVAs (00/01/02) • Studio Anime Angels (Sachiel, Ramiel, Bardiel, MP-EVA S2) • Chest-Impaled Lilith",
        cards, cols=4, card_w=cw, card_h=ch
    )
    sheet.save(OUT / "visual_showcase_closeups.png", optimize=True)


def generate_all_angels_overhaul():
    cw, ch = 315, 355
    rs = (cw - 4, ch - 62)
    angels = [
        ("3RD ANGEL: SACHIEL", "Beak skull, flared gills & wrist lances", "Ep.01 • 45.2m • Ground Walker",
         "angel_sachiel.geo.json", "entity/angel_sachiel.png", -26, 12, None, 0.0, (235, 58, 72)),
        ("4TH ANGEL: SHAMSHEL", "Flared cephalopod hood & connected plasma whips", "Ep.03 • 45.6m • Hover Lash",
         "angel_shamshel.geo.json", "entity/angel_shamshel.png", -22, 12, ALL_ANIMS["animation.ngtimpact.shamshel.hover"]["bones"], 0.3, (242, 66, 152)),
        ("5TH ANGEL: RAMIEL", "24-tier sapphire crystal octahedron + core", "Ep.06 • 52.5m • Positron Beam",
         "angel_ramiel.geo.json", "entity/angel_ramiel.png", -32, 16, ALL_ANIMS["animation.ngtimpact.ramiel.spin"]["bones"], 0.4, (44, 200, 255)),
        ("6TH ANGEL: GAGHIEL", "Abyssal leviathan, brow mask & throat core", "Ep.08 • 72.9m • Aquatic Hunter",
         "angel_gaghiel.geo.json", "entity/angel_gaghiel.png", -36, 14, ALL_ANIMS["animation.ngtimpact.gaghiel.swim"]["bones"], 0.5, (76, 158, 224)),
        ("7TH ANGEL: ISRAFEL", "Split Yin-Yang mask, twin cores & scythes", "Ep.09 • 44.8m • Twin Sync Boss",
         "angel_israfel.geo.json", "entity/angel_israfel.png", -24, 12, ALL_ANIMS["animation.ngtimpact.israfel.dance"]["bones"], 0.3, (226, 56, 98)),
        ("8TH ANGEL: SANDALPHON", "Volcanic basalt armor & molten jaws", "Ep.10 • 43.2m • Mt. Hakone Caldera",
         "angel_sandalphon.geo.json", "entity/angel_sandalphon.png", -34, 16, ALL_ANIMS["animation.ngtimpact.sandalphon.swim"]["bones"], 0.4, (255, 134, 34)),
        ("9TH ANGEL: MATARAEL", "9-eyed spider dome & jointed stilt legs", "Ep.11 • 43.7m • Blackout Acid",
         "angel_matarael.geo.json", "entity/angel_matarael.png", -30, 16, ALL_ANIMS["animation.ngtimpact.matarael.crawl"]["bones"], 0.4, (152, 246, 62)),
        ("10TH ANGEL: SAHAQUIEL", "Sweeping orbital eye-wings & blazing core", "Ep.12 • 75.7m • Orbital Drop",
         "angel_sahaquiel.geo.json", "entity/angel_sahaquiel.png", -26, 22, ALL_ANIMS["animation.ngtimpact.sahaquiel.glide"]["bones"], 0.3, (246, 174, 42)),
        ("13TH ANGEL: BARDIEL", "Corrupted EVA-03, claws & 6 tendrils", "Ep.18 • 50.9m • Rogue Evangelion",
         "angel_bardiel_rogue.geo.json", "entity/angel_bardiel_rogue.png", -26, 12, ALL_ANIMS["animation.ngtimpact.bardiel.stalk"]["bones"], 0.3, (198, 62, 255)),
        ("MP-EVA S2 SERIES", "Porcelain eyeless grin & giant wings", "End of Eva • 51.3m • Finale Boss",
         "mp_eva_s2.geo.json", "entity/mp_eva_s2.png", -24, 14, ALL_ANIMS["animation.ngtimpact.mp_eva.fly"]["bones"], 0.5, (224, 228, 240)),
    ]
    cards = []
    for title, sub, badge, gpath, tpath, yaw, pitch, anim, t, acc in angels:
        im = render_model_preview(load_geo(gpath), load_tex(tpath), size=rs, yaw_deg=yaw, pitch_deg=pitch, anim_bones=anim, anim_time=t)
        cards.append(render_card(title, sub, badge, im, cw, ch, accent=acc))
    sheet = compose_grid(
        "ALL 10 STUDIO ANIME ANGELS & MP-EVA S2 — v2.6.0 COMPLETE ANIME OVERHAUL",
        "Zero-glitch smooth locomotion, 1:1 matched hitboxes, bone-verified Bedrock animations & authentic Neon Genesis Evangelion silhouettes",
        cards, cols=5, card_w=cw, card_h=ch, accent=(62, 198, 255)
    )
    sheet.save(OUT / "visual_overhaul_showcase.png", optimize=True)


def generate_full_roster():
    cw, ch = 315, 345
    rs = (cw - 4, ch - 62)
    npc_geo = load_geo("nerv_npc.geo.json")
    items = [
        ("EVA UNIT-01 [SHINJI]", "Studio Anime Test Type • Purple/Neon-Green", "49.9m • Player 1 (Third Child)",
         load_geo("eva_unit_01.geo.json", eva_clean_hidden()), load_tex("entity/eva_unit_01.png"), -26, 12, None, (158, 72, 240)),
        ("EVA UNIT-00 [REI]", "Studio Anime Prototype • Cobalt/White", "48.9m • Player 2 or AI NPC Co-Pilot",
         load_geo("eva_unit_00.geo.json", eva_clean_hidden()), load_tex("entity/eva_unit_00.png"), -24, 12, None, (46, 168, 255)),
        ("EVA UNIT-02 [ASUKA]", "Studio Anime Production • Crimson/Orange", "48.9m • Player 3 or AI NPC Co-Pilot",
         load_geo("eva_unit_02.geo.json", eva_clean_hidden()), load_tex("entity/eva_unit_02.png"), -28, 12, None, (240, 56, 56)),
        ("MP-EVA S2 [SEELE]", "Mass-Production S2 Winged Series", "51.3m • End of Evangelion Boss",
         load_geo("mp_eva_s2.geo.json"), load_tex("entity/mp_eva_s2.png"), -24, 14, ALL_ANIMS["animation.ngtimpact.mp_eva.fly"]["bones"], (220, 224, 236)),
        ("SACHIEL (3RD ANGEL)", "Avian skull mask, flared gills & light spears", "45.2m • Episode 01",
         load_geo("angel_sachiel.geo.json"), load_tex("entity/angel_sachiel.png"), -26, 12, None, (235, 58, 72)),
        ("SHAMSHEL (4TH ANGEL)", "Flared mantle hood & connected plasma whips", "45.6m • Episode 03",
         load_geo("angel_shamshel.geo.json"), load_tex("entity/angel_shamshel.png"), -22, 12, None, (242, 66, 152)),
        ("RAMIEL (5TH ANGEL)", "24-tier crystal sapphire octahedron", "52.5m • Episode 06",
         load_geo("angel_ramiel.geo.json"), load_tex("entity/angel_ramiel.png"), -32, 16, None, (44, 200, 255)),
        ("LILITH (TERMINAL DOGMA)", "7-eyed SEELE mask & impaling Spear", "53.4m • Terminal Dogma",
         load_geo("lilith.geo.json"), load_tex("entity/lilith.png"), -24, 12, None, (218, 42, 66)),
        ("COMMANDER GENDO IKARI", "NERV Supreme Commander • Central Dogma", "1.8m • Anime NPC (v2.4+)",
         npc_geo, load_tex("entity/npc_gendo.png"), -24, 12, None, (238, 178, 52)),
        ("REI AYANAMI (FIRST CHILD)", "EVA-00 Pilot • Auto AI Co-Pilot in Solo", "1.8m • Anime NPC (v2.4+)",
         npc_geo, load_tex("entity/npc_rei.png"), -24, 12, None, (84, 204, 255)),
        ("ASUKA LANGLEY SORYU", "EVA-02 Pilot • Auto AI Co-Pilot in Solo/Duo", "1.8m • Anime NPC (v2.4+)",
         npc_geo, load_tex("entity/npc_asuka.png"), -24, 12, None, (246, 78, 66)),
        ("MISATO KATSURAGI", "Operations Director • Tactical Commands", "1.8m • Anime NPC",
         npc_geo, load_tex("entity/npc_misato.png"), -24, 12, None, (214, 62, 108)),
        ("DR. RITSUKO AKAGI", "Chief Scientist • 13-Factor Win Advisor", "1.8m • Anime NPC",
         npc_geo, load_tex("entity/npc_ritsuko.png"), -24, 12, None, (244, 214, 82)),
        ("KAWORU NAGISA", "Fifth Child • Episode 24 Terminal Dogma", "1.8m • Anime NPC",
         npc_geo, load_tex("entity/npc_kaworu.png"), -24, 12, None, (172, 124, 255)),
        ("PROGRESSIVE KNIFE", "3D Vibrating High-Frequency Combat Blade", "3D Attachable Weapon",
         load_geo("weapon_progressive_knife.geo.json"), load_tex("entity/weapon_progressive_knife.png"), -36, 16, None, (255, 144, 48)),
        ("SPEAR OF LONGINUS", "3D Double-Helical Twin-Pronged Lance", "3D Attachable Weapon",
         load_geo("weapon_spear_of_longinus.geo.json"), load_tex("entity/weapon_spear_of_longinus.png"), -32, 14, None, (226, 36, 62)),
    ]
    cards = []
    for title, sub, badge, geo, tex, yaw, pitch, anim, acc in items:
        im = render_model_preview(geo, tex, size=rs, yaw_deg=yaw, pitch_deg=pitch, anim_bones=anim, anim_time=0.4)
        cards.append(render_card(title, sub, badge, im, cw, ch, accent=acc))
    sheet = compose_grid(
        "NEON GENESIS: THIRD IMPACT v2.6.0 — COMPLETE 3D ROSTER (EVAs, ANGELS, NPCs & WEAPONS)",
        "Rendered directly from live Bedrock 26.60 .geo.json models & pixel-exact Box-UV textures (43m–76m Giants vs 1.8m NERV Cast)",
        cards, cols=4, card_w=cw, card_h=ch, accent=(92, 162, 255)
    )
    sheet.save(OUT / "visual_showcase_3d.png", optimize=True)


def generate_motion_and_weapons():
    cw, ch = 390, 405
    rs = (cw - 4, ch - 62)
    poses = [
        ("EVA-01: PROG KNIFE + COMBAT STRIDE", "Live walk kinematics + 3D held Progressive Knife", "Molang stride + weapon bone sync",
         load_geo("eva_unit_01.geo.json", eva_clean_hidden(keep=("eva_wpn_knife",))), load_tex("entity/eva_unit_01.png"),
         -32, 12, ALL_ANIMS["animation.ngtimpact.eva.walk"]["bones"], 0.65, 2.2, (166, 78, 246)),
        ("EVA-00: POSITRON SNIPER OVERWATCH", "Rei's EVA-00 with colossal 3D Positron Rifle", "Unit-00 Private Order: Sniper Support",
         load_geo("eva_unit_00.geo.json", eva_clean_hidden(keep=("eva_wpn_positron",))), load_tex("entity/eva_unit_00.png"),
         -36, 12, ALL_ANIMS["animation.ngtimpact.eva.attack"]["bones"], 0.25, 0.0, (46, 182, 255)),
        ("EVA-02: 3D OCTAGONAL A.T. FIELD", "Glowing layered A.T. Field + Pallet Rifle ready", "Common Order: Synchronize A.T. Field!",
         load_geo("eva_unit_02.geo.json", eva_clean_hidden(keep=("eva_wpn_pallet", "eva_at_field_shield"))), load_tex("entity/eva_unit_02.png"),
         -30, 12, ALL_ANIMS["animation.ngtimpact.eva.idle"]["bones"], 0.4, 0.0, (255, 148, 38)),
        ("EVA-01: SPEAR OF LONGINUS + BERSERK", "Unhinged jaw roar wielding twin-pronged Spear", "Lilith Pilot <=35% HP Awakening",
         load_geo("eva_unit_01.geo.json", eva_clean_hidden(keep=("eva_wpn_spear",))), load_tex("entity/eva_unit_01.png"),
         -28, 12, ALL_ANIMS["animation.ngtimpact.eva.berserk"]["bones"], 0.45, 0.0, (236, 40, 74)),
        ("SACHIEL: LIGHT-SPEAR LUNGE", "Bone-verified melee lunge + active stride AI", "Zero-glitch movement & smooth turn",
         load_geo("angel_sachiel.geo.json"), load_tex("entity/angel_sachiel.png"),
         -32, 12, ALL_ANIMS["animation.ngtimpact.sachiel.attack"]["bones"], 0.25, 0.0, (232, 54, 72)),
        ("SHAMSHEL: CONNECTED PLASMA WHIPS", "5-segment undulating plasma whips in mid-lash", "100% seamless joint kinematics",
         load_geo("angel_shamshel.geo.json"), load_tex("entity/angel_shamshel.png"),
         -24, 12, ALL_ANIMS["animation.ngtimpact.shamshel.hover"]["bones"], 0.7, 0.0, (242, 66, 152)),
        ("BARDIEL: PARASITE TENDRIL STALK", "6 writhing tendrils + unhinged demon jaw", "Corrupted EVA-03 pursuit pose",
         load_geo("angel_bardiel_rogue.geo.json"), load_tex("entity/angel_bardiel_rogue.png"),
         -28, 12, ALL_ANIMS["animation.ngtimpact.bardiel.stalk"]["bones"], 0.6, 1.8, (198, 62, 255)),
        ("MP-EVA S2: SWEEPING WING FLIGHT", "Full articulated wingbeat + heavy lance", "Sky ascension & End of Eva finale",
         load_geo("mp_eva_s2.geo.json"), load_tex("entity/mp_eva_s2.png"),
         -26, 15, ALL_ANIMS["animation.ngtimpact.mp_eva.fly"]["bones"], 0.75, 0.0, (224, 228, 240)),
    ]
    cards = []
    for title, sub, badge, geo, tex, yaw, pitch, anim, t, md, acc in poses:
        im = render_model_preview(geo, tex, size=rs, yaw_deg=yaw, pitch_deg=pitch, anim_bones=anim, anim_time=t, move_dist=md)
        cards.append(render_card(title, sub, badge, im, cw, ch, accent=acc))
    sheet = compose_grid(
        "LIVE MOTION, 3D WEAPONS, OCTAGONAL A.T. FIELD & ZERO-GLITCH ANGEL ANIMATIONS (v2.6.0)",
        "Real Molang keyframe evaluation across EVA combat stances, 3D held weaponry, and studio-anime Angel movement cycles",
        cards, cols=4, card_w=cw, card_h=ch, accent=(255, 136, 42)
    )
    sheet.save(OUT / "visual_motion_and_weapons.png", optimize=True)


def generate_hud_and_squad_sheet():
    """Creates a clean studio info + asset graphic showcasing:
    - Real 640x360 Entry Plug Visor HUD texture
    - Wearable 3D Plugsuit Icons (Shinji 01 / Rei 00 / Asuka 02) & 1-to-3 Player + AI NPC Auto-Squad Matrix
    - Private Individual EVA Commands (strictly isolated) vs Common Squad-Wide Commands!"""
    W, H = 1480, 880
    canvas = Image.new("RGBA", (W, H), (8, 9, 15, 255))
    d = ImageDraw.Draw(canvas)

    # Header
    d.rectangle([0, 0, W, 70], fill=(15, 17, 29, 255))
    d.line([(0, 69), (W, 69)], fill=(66, 206, 255, 255), width=2)
    d.text((18, 12), "v2.6.0 ENTRY PLUG HUD, 1-TO-3 PLAYER AI CO-PILOT SQUAD & PRIVATE/COMMON EVA COMMANDS", fill=(80, 214, 255, 255), font=FONT_TITLE)
    d.text((18, 42), "Seamless Solo (1 Human + 2 AI) / Duo (2 Human + 1 AI) / Trio (3 Human) Story Parity • Wearable 3D Plugsuits 01/00/02 • Strict Private Unit Orders", fill=(195, 204, 224, 255), font=FONT_SUB)

    # Left panel: Real 640x360 Entry Plug HUD Visor composite
    px, py, pw, ph = 18, 88, 720, 420
    d.rectangle([px, py, px + pw, py + ph], fill=(12, 14, 24, 255), outline=(230, 56, 86, 220), width=2)
    # Render a dramatic battle scene behind the translucent HUD visor!
    scene = render_model_preview(load_geo("angel_sachiel.geo.json"), load_tex("entity/angel_sachiel.png"), size=(716, 360), yaw_deg=-18, pitch_deg=8, bg=(26, 12, 18, 255))
    visor_path = RP / "textures" / "ui" / "eva_visor_frame.png"
    if visor_path.exists():
        visor = Image.open(visor_path).convert("RGBA").resize((716, 360), Image.Resampling.LANCZOS)
        scene.alpha_composite(visor)
    # Also composite the real dynamic HUD widgets (Unit-01 badge, 10/10 HP Bar, Power Tether, Boss Bar & Crosshair)!
    for rel, pos, sz in [
        ("eva_unit_01.png", (18, 16), (110, 28)),
        ("eva_hp_bar_10.png", (18, 52), (32, 168)),
        ("eva_pwr_tether.png", (590, 16), (112, 28)),
        ("eva_boss_6.png", (210, 16), (296, 26)),
        ("eva_crosshair.png", (334, 156), (48, 48)),
    ]:
        wp = RP / "textures" / "ui" / rel
        if wp.exists():
            wimg = Image.open(wp).convert("RGBA").resize(sz, Image.Resampling.NEAREST)
            scene.alpha_composite(wimg, pos)
    canvas.paste(scene, (px + 2, py + 2), scene)
    # Simulated sleek ActionBar ticker at bottom of visor
    d.rectangle([px + 18, py + 324, px + pw - 18, py + 354], fill=(6, 8, 14, 215), outline=(146, 78, 242, 220), width=1)
    d.text((px + 24, py + 332), "EVA-01  ▪  1000 HP  ▪  PWR: INF  ▪  SYNC 82%★  ▪  AT FIELD 01:48  ▪  PRIVATE ORDER 60%  ▪  CORE  ▪  SACHIEL 64%", fill=(235, 242, 255, 255), font=FONT_BADGE)
    d.text((px + 14, py + 370), "LIVE 640×360 ENTRY PLUG PANORAMIC VISOR HUD (BEDROCK 26.60)", fill=(244, 246, 255, 255), font=FONT_CARD_TITLE)
    d.text((px + 14, py + 392), "Displays ONLY this pilot's private order progress (ORDER 60%), vertical HP, umbilical timer, A.T. Field & Angel Boss Bar.", fill=(176, 184, 208, 255), font=FONT_CARD_SUB)

    # Right panel: 1-to-3 Player + AI NPC Auto-Squad Matrix & Wearable Plugsuits!
    rx, ry, rw, rh = 758, 88, 704, 420
    d.rectangle([rx, ry, rx + rw, ry + rh], fill=(12, 14, 24, 255), outline=(66, 206, 255, 220), width=2)
    d.text((rx + 16, ry + 14), "1-TO-3 PLAYER + AUTONOMOUS AI NPC CO-PILOT MATRIX", fill=(84, 214, 255, 255), font=FONT_CARD_TITLE)

    # Show all 3 Plugsuit icons + Pilot NPC faces side-by-side!
    pilots = [
        ("PLAYER 1: SHINJI", "EVA Unit-01 (Test)", "plugsuit_standard.png", "npc_gendo.png", "Always Human Lead", (176, 98, 255)),
        ("PLAYER 2 / AI: REI", "EVA Unit-00 (Proto)", "plugsuit_rei.png", "npc_rei.png", "Human (2P+) or AI NPC (1P)", (78, 208, 255)),
        ("PLAYER 3 / AI: ASUKA", "EVA Unit-02 (Prod)", "plugsuit_asuka.png", "npc_asuka.png", "Human (3P) or AI NPC (1P/2P)", (248, 82, 74)),
    ]
    for idx, (pname, uname, suit_file, _, mode_txt, col) in enumerate(pilots):
        bx = rx + 16 + idx * 226
        by = ry + 48
        d.rectangle([bx, by, bx + 214, by + 166], fill=(18, 21, 34, 255), outline=(*col, 220), width=2)
        suit_img = Image.open(RP / "textures" / "items" / suit_file).convert("RGBA").resize((76, 76), Image.Resampling.NEAREST)
        canvas.paste(suit_img, (bx + 69, by + 10), suit_img)
        d.text((bx + 10, by + 96), pname, fill=(*col, 255), font=FONT_CARD_TITLE)
        d.text((bx + 10, by + 116), uname, fill=(230, 236, 248, 255), font=FONT_CARD_SUB)
        d.text((bx + 10, by + 138), mode_txt, fill=(108, 238, 152, 255), font=FONT_BADGE)

    # Mode table
    modes = [
        ("1 PLAYER (SOLO):", "P1 = Shinji (EVA-01)   |   Rei = AI NPC (EVA-00)   |   Asuka = AI NPC (EVA-02)   → Full 3-EVA Story!", (176, 128, 255)),
        ("2 PLAYERS (DUO):", "P1 = Shinji (EVA-01)   |   P2 = Rei (EVA-00)       |   Asuka = AI NPC (EVA-02)   → Full 3-EVA Story!", (80, 210, 255)),
        ("3 PLAYERS (TRIO):", "P1 = Shinji (EVA-01)   |   P2 = Rei (EVA-00)       |   P3 = Asuka (EVA-02)       → Full 3-Human Co-Op!", (248, 96, 86)),
    ]
    for idx, (m_hdr, m_body, col) in enumerate(modes):
        my = ry + 234 + idx * 54
        d.rectangle([rx + 16, my, rx + rw - 16, my + 44], fill=(18, 22, 36, 255), outline=(*col, 170), width=1)
        d.text((rx + 26, my + 6), m_hdr, fill=(*col, 255), font=FONT_BADGE)
        d.text((rx + 26, my + 24), m_body, fill=(224, 232, 246, 255), font=FONT_CARD_SUB)

    # Bottom wide panel: STRICT PRIVATE INDIVIDUAL COMMANDS vs COMMON SQUAD BROADCASTS!
    bx, by, bw, bh = 18, 526, W - 36, 336
    d.rectangle([bx, by, bx + bw, by + bh], fill=(12, 14, 24, 255), outline=(255, 178, 46, 220), width=2)
    d.text((bx + 18, by + 14), "MULTI-EVA COMMAND ARCHITECTURE (>1 EVA DEPLOYED — HUMAN OR AI NPC)", fill=(255, 196, 68, 255), font=FONT_TITLE)

    # 3 Private Individual Command Columns
    priv_boxes = [
        ("PRIVATE CHANNEL: UNIT-01 (SHINJI)", "Visible ONLY to Unit-01 Pilot (Hidden from 00 & 02!)",
         "[PRIVATE ORDER — UNIT-01]", "VANGUARD CORE STRIKE",
         "Engage Sachiel head-on with Progressive Knife & breach S2 Core!", "Progress: 60 / 100%  •  ISOLATED", (176, 98, 255)),
        ("PRIVATE CHANNEL: UNIT-00 (REI / AI)", "Visible ONLY to Unit-00 Pilot (or Silent AI Execution!)",
         "[PRIVATE ORDER — UNIT-00]", "SNIPER OVERWATCH & SHIELD",
         "Hold 20m range with Positron Rifle & shield Unit-01's flank!", "Progress: 80 / 100%  •  ISOLATED", (72, 206, 255)),
        ("PRIVATE CHANNEL: UNIT-02 (ASUKA / AI)", "Visible ONLY to Unit-02 Pilot (or Silent AI Execution!)",
         "[PRIVATE ORDER — UNIT-02]", "HIGH-SPEED FLANK INTERCEPT",
         "Circle right flank at max speed and sever target limbs!", "Progress: 40 / 100%  •  ISOLATED", (246, 82, 74)),
    ]
    for idx, (hdr, iso_note, tag, title, body, prog, col) in enumerate(priv_boxes):
        cx = bx + 18 + idx * 474
        cy = by + 54
        d.rectangle([cx, cy, cx + 458, cy + 168], fill=(18, 20, 34, 255), outline=(*col, 230), width=2)
        d.text((cx + 12, cy + 10), hdr, fill=(*col, 255), font=FONT_CARD_TITLE)
        d.text((cx + 12, cy + 30), iso_note, fill=(142, 228, 162, 255), font=FONT_CARD_SUB)
        d.line([(cx + 12, cy + 50), (cx + 446, cy + 50)], fill=(54, 60, 86, 255), width=1)
        d.text((cx + 12, cy + 60), tag, fill=(102, 224, 255, 255), font=FONT_BADGE)
        d.text((cx + 12, cy + 80), title, fill=(248, 248, 255, 255), font=FONT_CARD_TITLE)
        d.text((cx + 12, cy + 104), body, fill=(208, 216, 232, 255), font=FONT_CARD_SUB)
        d.rectangle([cx + 12, cy + 132, cx + 446, cy + 156], fill=(10, 12, 20, 255), outline=(*col, 160), width=1)
        d.text((cx + 22, cy + 138), prog, fill=(116, 244, 152, 255), font=FONT_BADGE)

    # Bottom Shared Common Broadcast Bar
    cy2 = by + 236
    d.rectangle([bx + 18, cy2, bx + bw - 18, cy2 + 82], fill=(38, 24, 12, 255), outline=(255, 196, 56, 255), width=2)
    d.text((bx + 34, cy2 + 10), "[BROADCAST] COMMON SQUAD ORDER — RECEIVED BY ALL DEPLOYED EVAs AT THE EXACT SAME TIME (HUMAN + AI NPC SYNCED)", fill=(255, 212, 84, 255), font=FONT_CARD_TITLE)
    d.text((bx + 34, cy2 + 34), "[COMMON SQUAD ORDER — ALL UNITS]  SYNCHRONIZE A.T. FIELD  |  CONVERGE ON ANGEL CORE  |  OPERATION YASHIMA FORMATION  |  REGROUP AT CENTRAL DOGMA", fill=(255, 242, 212, 255), font=FONT_SUB)
    d.text((bx + 34, cy2 + 56), "Trigger anytime via Gendo's Summons Letter → 'Broadcast Common Squad Order (All EVAs)' — instantly synchronizes every human pilot & AI NPC EVA!", fill=(220, 194, 148, 255), font=FONT_CARD_SUB)

    canvas.convert("RGB").save(OUT / "visual_hud_battle_states.png", optimize=True)


def main():
    generate_closeups()
    generate_all_angels_overhaul()
    generate_full_roster()
    generate_motion_and_weapons()
    generate_hud_and_squad_sheet()
    print("Generated all 5 v2.6.0 GitHub Showcase images in preview/!")


if __name__ == "__main__":
    main()
