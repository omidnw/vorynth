#!/usr/bin/env python3
"""Check launcher permissions in generated AppImages without running them."""

import mmap
import re
import struct
import subprocess
import sys
from pathlib import Path


def squashfs_offset(path):
    with path.open("rb") as stream, mmap.mmap(
        stream.fileno(), 0, access=mmap.ACCESS_READ
    ) as image:
        offset = image.find(b"hsqs")
        while offset != -1 and offset + 96 <= len(image):
            _, inodes, _, block, _, comp, log, _, _, major, minor, _, used = (
                struct.unpack_from("<5I6H2Q", image, offset)
            )
            if (
                (major, minor) == (4, 0)
                and inodes > 0
                and 1 <= comp <= 6
                and 12 <= log <= 20
                and (1 << log) == block
                and 96 <= used <= len(image) - offset
            ):
                return offset
            offset = image.find(b"hsqs", offset + 1)
    raise ValueError(f"{path}: SquashFS header not found")


def check(path):
    listing = subprocess.check_output(
        ["unsquashfs", "-offset", str(squashfs_offset(path)), "-ll", str(path.resolve())],
        text=True,
    )
    entries = {}
    for line in listing.splitlines():
        match = re.match(r"^([dl-][^\s]{9})\s+.*?\s+squashfs-root(/[^ ]+)?(?: -> .*|$)", line)
        if match:
            entries[match[2] or "/"] = match[1]

    required = ("/", "/AppRun", "/AppRun.wrapped", "/usr", "/usr/bin", "/usr/bin/vorynth-desktop")
    for entry in required:
        mode = entries.get(entry)
        if not mode or mode[9] != "x":
            raise ValueError(f"{path.name}: {entry} must be executable by other users (found {mode or 'missing'})")

    print(f"{path.name}: AppImage launcher permissions OK")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Usage: check-appimage-permissions.py APPIMAGE [APPIMAGE ...]")
    try:
        for arg in sys.argv[1:]:
            check(Path(arg))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
