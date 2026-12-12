#!/usr/bin/env python3
"""Assert the built AppImage carries Vorynth's AppStream metadata.

The AppImage catalog reads screenshots from
`usr/share/metainfo/<id>.metainfo.xml`; without it the catalog shows its
automated first-run capture instead of the real Today's Brief window.

Usage:
  check-appimage-metainfo.py APPIMAGE [APPIMAGE ...]
  check-appimage-metainfo.py --xml path/to/<id>.metainfo.xml   # local check
"""

import json
import mmap
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

METAINFO_PATH = "usr/share/metainfo/com.vorynth.desktop.metainfo.xml"
DESKTOP_PATH = "usr/share/applications/Vorynth.desktop"
EXPECTED_ID = "com.vorynth.desktop"
EXPECTED_LAUNCHABLE = "Vorynth.desktop"
EXPECTED_IMAGE = (
    "https://raw.githubusercontent.com/omidnw/vorynth/v1.8.5/"
    "apps/landing/public/screenshots/todays-brief.png"
)


def squashfs_offset(path: Path) -> int:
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


def read_member(path: Path, offset: int, member: str) -> str:
    try:
        return subprocess.check_output(
            [
                "unsquashfs",
                "-offset",
                str(offset),
                "-cat",
                str(path.resolve()),
                member,
            ],
            text=True,
            stderr=subprocess.PIPE,
        )
    except subprocess.CalledProcessError as error:
        detail = (error.stderr or "").strip()
        raise ValueError(
            f"{path.name}: missing {member} ({detail or 'not found'})"
        ) from error


def read_metainfo(path: Path) -> tuple[str, str]:
    offset = squashfs_offset(path)
    return (
        read_member(path, offset, METAINFO_PATH),
        read_member(path, offset, DESKTOP_PATH),
    )


def validate(xml: str, source: str) -> None:
    try:
        root = ET.fromstring(xml)
    except ET.ParseError as error:
        raise ValueError(f"{source}: invalid metainfo XML: {error}") from error

    if root.tag != "component":
        raise ValueError(f"{source}: root element must be <component>")
    if root.get("type") != "desktop-application":
        raise ValueError(
            f"{source}: component type must be desktop-application"
        )
    component_id = (root.findtext("id") or "").strip()
    if component_id != EXPECTED_ID:
        raise ValueError(f"{source}: id is {component_id!r}, expected {EXPECTED_ID!r}")

    launchable = root.find("launchable")
    if launchable is None or launchable.get("type") != "desktop-id":
        raise ValueError(f"{source}: missing <launchable type=\"desktop-id\">")
    launchable_text = (launchable.text or "").strip()
    if launchable_text != EXPECTED_LAUNCHABLE:
        raise ValueError(
            f"{source}: launchable is {launchable_text!r}, expected {EXPECTED_LAUNCHABLE!r}"
        )

    default = None
    for screenshot in root.findall("./screenshots/screenshot"):
        if screenshot.get("type") == "default":
            default = screenshot
            break
    if default is None:
        raise ValueError(f"{source}: no screenshot with type=\"default\"")
    image = (default.findtext("image") or "").strip()
    if image != EXPECTED_IMAGE:
        raise ValueError(
            f"{source}: default screenshot is {image!r}, expected {EXPECTED_IMAGE!r}"
        )


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(
            "Usage: check-appimage-metainfo.py APPIMAGE [APPIMAGE ...] | --xml FILE"
        )
    try:
        if sys.argv[1] == "--xml":
            if len(sys.argv) != 3:
                sys.exit("Usage: check-appimage-metainfo.py --xml FILE")
            path = Path(sys.argv[2])
            validate(path.read_text(encoding="utf-8"), str(path))
            print(f"{path}: AppStream metainfo OK")
        else:
            for arg in sys.argv[1:]:
                path = Path(arg)
                xml, desktop = read_metainfo(path)
                validate(xml, path.name)
                if "Name=Vorynth" not in desktop:
                    raise ValueError(
                        f"{path.name}: {DESKTOP_PATH} does not name Vorynth"
                    )
                print(
                    f"{path.name}: AppStream metainfo OK "
                    f"({METAINFO_PATH}, {DESKTOP_PATH}, default screenshot verified)"
                )
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))