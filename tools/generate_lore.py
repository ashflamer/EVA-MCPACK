#!/usr/bin/env python3
"""Generates LORE.md directly from spec/*.json so lore, scripts, and questions never drift."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / "spec"


def load(name):
    return json.loads((SPEC / name).read_text(encoding="utf-8"))


def main():
    branding = load("branding.json")
    angels = load("angels.json")
    quests = load("quests.json")
    voices = load("npcs_voices.json")
    cutscenes = load("cutscenes.json")
    questions = load("lcl_questions.json")

    lines = [
        f"# {branding['rename_layer']['display_name']} — Complete Lore, Voice Bible & Archive",
        "",
        f"> *{branding['rename_layer']['tagline']}*",
        "",
        "---",
        "",
        "## 1. The Five Acts (In-Universe Story Chronicle)",
        ""
    ]
    for a in quests["acts"]:
        lines.append(f"### {a['title']}")
        lines.append(a["summary"])
        lines.append("")

    lines.extend(["---", "", "## 2. Complete Voice Bible & Dialogue Scripts", ""])
    lines.append(f"*Policy: {voices['voice_bible_policy']}*")
    lines.append("")
    for ch in voices["characters"]:
        lines.append(f"### {ch['name']} — {ch['role']} (`{ch['timbre']}`)")
        for k, v in ch["lines"].items():
            lines.append(f"- **{k}:** \"{v}\"")
        lines.append("")

    lines.append("### System, Facility & Entity Voices")
    for sv in voices["system_and_entity_voices"]:
        lines.append(f"- **{sv['name']}** (`{sv['timbre']}`)")
        if "lines" in sv:
            for k, v in sv["lines"].items():
                lines.append(f"  - *{k}:* \"{v}\"")
        if "variants" in sv:
            lines.append(f"  - *Audio Variants:* {', '.join(sv['variants'])}")
    lines.append("")

    lines.append("### Unprompted Story Monologues (5)")
    for m in voices["unprompted_monologues"]:
        lines.append(f"- **{m['id']} ({m['trigger']} — {m['npc']}):** \"{m['text']}\"")
    lines.append("")

    lines.extend(["---", "", "## 3. MAGI Angel Telemetry Entries (All 10 Angels)", ""])
    for a in angels["angels"]:
        hard_tag = " [HARD TIER]" if a["is_hard_tier"] else ""
        lines.append(f"### Angel #{a['number']}: {a['name']} ({a['designation']}){hard_tag}")
        lines.append(f"- **Difficulty:** {a['difficulty']} | **HP:** {a['max_health']} | **A.T. Layers:** {a['at_field_layers']} | **Learning Role:** `{a['learning_role']}`")
        lines.append(f"- **Attacks:** {', '.join(a['attacks'])}")
        lines.append(f"- **Tactical File:** {a['special_mechanic']}")
        lines.append(f"- **Solo/Duo Scaling:** {a['solo_scaling']}")
        lines.append("")

    lines.extend(["---", "", "## 4. SEELE Monolith Dossiers (12 Classified Fragments)", ""])
    monoliths = [
        "MONOLITH 01 — SOUND ONLY: Antarctica expedition records confirm Adam's Egg was awakened ahead of schedule. The red ocean is merely the preface.",
        "MONOLITH 02 — SOUND ONLY: NERV believes Tokyo-2 is a fortress. It is an altar.",
        "MONOLITH 03 — SOUND ONLY: Bio-Units 00 and 02 are engineered from Adam's lineage. Equal in chassis, bound by mortal power cables.",
        "MONOLITH 04 — SOUND ONLY: Bio-Unit 01 was shaped from Lilith's own flesh in Terminal Dogma. Watch its pilot closely.",
        "MONOLITH 05 — SOUND ONLY: The MAGI triad (Melchior, Balthasar, Casper) must be probed externally via night recon flights.",
        "MONOLITH 06 — SOUND ONLY: Scenario 10 authorizes blackout conditions across the Geofront to test pilot resilience against Matarael.",
        "MONOLITH 07 — SOUND ONLY: The Dummy System strips hesitation from combat telemetry. Humans hesitate; algorithms do not.",
        "MONOLITH 08 — SOUND ONLY: Super Solenoid (S2) Engines liberate bio-units from umbilical cables. Our Mass-Production Squadron nears completion.",
        "MONOLITH 09 — SOUND ONLY: The Spear of Longinus cannot be forged by ore alone; a pilot must surrender their neural link to zero.",
        "MONOLITH 10 — SOUND ONLY: When Units 00 and 02 deploy first against the S2-Engine Squadron, their fall is accounted for in Scenario 21.",
        "MONOLITH 11 — SOUND ONLY: Unit 01 must rise last, suspended above the cracked Geofront dome, encircled by the white wings.",
        "MONOLITH 12 — SOUND ONLY: Scenario 23 — Human Instrumentality. Inside the black void, only those who answer with an unbroken self may return."
    ]
    for m in monoliths:
        lines.append(f"- **{m}**")
    lines.append("")

    lines.extend(["---", "", "## 5. Cutscene Script Index (CS-01 through CS-25 + Per-Angel Emergency Slots)", ""])
    for cs in cutscenes["cutscenes"]:
        lines.append(f"- **{cs['id']} — {cs['name']}** (`{cs['duration_sec']}s`, camera: `{cs['camera']}`, bgm: `{cs['bgm']}`): Triggered by *{cs['trigger']}*.")
    lines.append("")

    lines.extend([
        "---",
        "",
        "## 6. LCL Void Psychological Question Pool (30 Standard + 30 NG+)",
        "",
        f"*{questions['evaluation_rules']['description']}*",
        "",
        "### Standard Pool (Q01–Q30)",
        ""
    ])
    for q in questions["standard_questions"]:
        lines.append(f"#### {q['id']} (`{q['weight_tag']}`): \"{q['prompt']}\"")
        for idx, c in enumerate(q["choices"], 1):
            lines.append(f"  {idx}. {c['label']} *(Self: {c['self']}, Accept: {c['accept']}, Affirm: {c['affirm']}%)*")
    lines.append("")
    lines.append("### New Game+ Exclusive Pool (NG01–NG30)")
    lines.append("")
    for q in questions["ng_plus_questions"]:
        lines.append(f"#### {q['id']}: \"{q['prompt']}\"")
        for idx, c in enumerate(q["choices"], 1):
            lines.append(f"  {idx}. {c['label']} *(Self: {c['self']}, Accept: {c['accept']}, Affirm: {c['affirm']}%)*")
    lines.append("")

    (ROOT / "LORE.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"Generated LORE.md ({len(lines)} lines).")


if __name__ == "__main__":
    main()
