#!/usr/bin/env python3
"""Freeze Diamond Desk into a single executable with PyInstaller."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> int:
    spec = ROOT / "diamond_desk.spec"
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--upgrade", "pyinstaller"])
    subprocess.check_call([sys.executable, "-m", "PyInstaller", "--noconfirm", str(spec)], cwd=ROOT)
    dist = ROOT / "dist"
    print(f"Built executable in {dist}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
