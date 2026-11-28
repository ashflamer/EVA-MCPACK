#!/usr/bin/env python3
"""
Packages Bedrock 26.60 release artifacts in dist/:
 1. third-impact-bedrock-26.60.mcaddon   (one-click combined BP + RP import)
 2. third-impact-bp-26.60.mcpack         (standalone Behavior Pack with manifest.json at root)
 3. third-impact-rp-26.60.mcpack         (standalone Resource Pack with manifest.json at root)
 4. third-impact-gametest-26.60.mcpack   (optional @minecraft/server-gametest live verification pack)
"""

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BP = ROOT / "bedrock" / "behavior_pack"
RP = ROOT / "bedrock" / "resource_pack"
GT = ROOT / "bedrock" / "gametest_pack"
DIST = ROOT / "dist"


def add_dir(zf: zipfile.ZipFile, src_dir: Path, prefix: str = ""):
    for p in sorted(src_dir.rglob("*")):
        if p.is_file():
            rel = p.relative_to(src_dir).as_posix()
            arcname = f"{prefix}/{rel}" if prefix else rel
            zf.write(p, arcname)


def build_zip(out_path: Path, entries):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for src, prefix in entries:
            if src.exists():
                add_dir(zf, src, prefix)
    return out_path.stat().st_size / 1024.0


def main():
    kb_addon = build_zip(DIST / "third-impact-bedrock-26.60.mcaddon", [(BP, "third_impact_bp"), (RP, "third_impact_rp")])
    kb_bp = build_zip(DIST / "third-impact-bp-26.60.mcpack", [(BP, "")])
    kb_rp = build_zip(DIST / "third-impact-rp-26.60.mcpack", [(RP, "")])
    print(f"Packaged dist/third-impact-bedrock-26.60.mcaddon ({kb_addon:.1f} KB)")
    print(f"Packaged dist/third-impact-bp-26.60.mcpack       ({kb_bp:.1f} KB)")
    print(f"Packaged dist/third-impact-rp-26.60.mcpack       ({kb_rp:.1f} KB)")
    if GT.exists():
        kb_gt = build_zip(DIST / "third-impact-gametest-26.60.mcpack", [(GT, "")])
        print(f"Packaged dist/third-impact-gametest-26.60.mcpack ({kb_gt:.1f} KB)")


if __name__ == "__main__":
    main()
