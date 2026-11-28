#!/usr/bin/env python3
"""
Packages the Bedrock 26.60 Behavior Pack + Resource Pack into a ready-to-import .mcaddon archive.
"""

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BP = ROOT / "bedrock" / "behavior_pack"
RP = ROOT / "bedrock" / "resource_pack"
OUT = ROOT / "dist" / "third-impact-bedrock-26.60.mcaddon"


def add_dir(zf: zipfile.ZipFile, src_dir: Path, prefix: str):
    for p in sorted(src_dir.rglob("*")):
        if p.is_file():
            rel = p.relative_to(src_dir).as_posix()
            zf.write(p, f"{prefix}/{rel}")


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        add_dir(zf, BP, "third_impact_bp")
        add_dir(zf, RP, "third_impact_rp")
    size_kb = OUT.stat().st_size / 1024.0
    print(f"Packaged {OUT.relative_to(ROOT)} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
