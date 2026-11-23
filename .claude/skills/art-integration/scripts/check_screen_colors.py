"""Find colors in screen code that are not in the art direction's palette, and meaning colors the code never uses.

Standard library only. Reads files, never edits them. Exit code 1 only when the inputs cannot be read.
Conditions and limits are listed in references/color-check.md ("검사 표").
"""
import argparse
import json
import re
import sys
from pathlib import Path

HEX = re.compile(r"^#[0-9A-Fa-f]{6}$")
# #RGB, #RGBA, #RRGGBB, #RRGGBBAA not glued to a word or an HTML entity (&#123456;).
FOUND = re.compile(r"(?<![&\w])#([0-9A-Fa-f]{8}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{3})(?![0-9A-Za-z_])")
# 0xRRGGBB and 0xRRGGBBAA / 0xAARRGGBB number literals (Phaser, PixiJS, three.js, C#, Lua).
NUMBER = re.compile(r"(?<![\w])0[xX]([0-9A-Fa-f]{8}|[0-9A-Fa-f]{6})(?![0-9A-Za-z_])")
# A '#' right after url( or in an href value names an element or anchor, not a color.
REFERENCE = re.compile(r"(url\(\s*|href\s*=\s*[\"']?)$")
# Keep in step with asset-sourcing's check_assets.CODE_EXT (skills are installed one by one, so each keeps a copy).
CODE_EXT = {".css", ".scss", ".less", ".html", ".htm", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".vue", ".svelte",
            ".svg", ".gd", ".tscn", ".tres", ".gdshader", ".shader", ".glsl", ".hlsl", ".wgsl", ".cs", ".lua"}
SKIP_DIRS = {"node_modules", ".git", "dist", "build", "out", ".godot", "Library", "Temp", "__pycache__"}


def normalize(digits):
    """#RRGGBB for a hex body of 3, 4, 6 or 8 digits; alpha is dropped."""
    if len(digits) in (3, 4):
        digits = "".join(c * 2 for c in digits[:3])
    return "#" + digits[:6].upper()


def code_files(paths, errors):
    files = []
    for path in paths:
        if path.is_file():
            if path.suffix.lower() in CODE_EXT:
                files.append(path)
        elif path.is_dir():
            for child in sorted(path.rglob("*")):
                rel_parts = child.relative_to(path).parts
                if child.is_file() and child.suffix.lower() in CODE_EXT and not SKIP_DIRS.intersection(rel_parts[:-1]):
                    files.append(child)
        else:
            errors.append(f"{path}가 없다")
    return files


def _shown(path, root):
    try:
        return path.resolve().relative_to(root.resolve()).as_posix()
    except ValueError:
        return path.as_posix()


def check(direction, paths, root):
    """Return (errors, warnings, summary). paths are screen code files or folders; root shortens printed paths."""
    errors, warnings = [], []
    summary = {"files": 0, "colors": 0, "outside": 0}
    palette = direction.get("palette") if isinstance(direction, dict) else None
    colors = palette.get("colors") if isinstance(palette, dict) else None
    if not isinstance(colors, dict) or not colors or \
            not all(isinstance(v, str) and HEX.match(v) for v in colors.values()):
        errors.append("그림 방향의 palette.colors가 없거나 #RRGGBB가 아닌 값이 있다(check_direction.py로 먼저 고친다)")
        return errors, warnings, summary
    known = {v.upper(): k for k, v in colors.items()}
    files = code_files(paths, errors)
    if not files and not errors:
        errors.append("주어진 곳에 화면 코드 파일이 없다(확장자 목록은 references/color-check.md)")
    used = set()
    for path in files:
        try:
            lines = path.read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError) as exc:
            warnings.append(f"{_shown(path, root)}를 읽지 못했다: {exc}")
            continue
        summary["files"] += 1
        for number, line in enumerate(lines, 1):
            found = [(m.group(0), [normalize(m.group(1))]) for m in FOUND.finditer(line)
                     if not REFERENCE.search(line[:m.start()])]
            for m in NUMBER.finditer(line):
                digits = m.group(1).upper()
                found.append((m.group(0), ["#" + digits[:6]] + (["#" + digits[2:]] if len(digits) == 8 else [])))
            for raw, candidates in found:
                summary["colors"] += 1
                hit = next((c for c in candidates if c in known), None)
                value = candidates[0]
                if hit:
                    used.add(hit)
                else:
                    summary["outside"] += 1
                    warnings.append(f"{_shown(path, root)}:{number} {value}가 팔레트에 없다({raw})")
    for meaning in direction.get("meanings", []) if isinstance(direction.get("meanings"), list) else []:
        if not isinstance(meaning, dict):
            continue
        value = colors.get(meaning.get("color")) if isinstance(meaning.get("color"), str) else None
        if value and value.upper() not in used and files:
            warnings.append(f"뜻 {meaning.get('id')}의 색 {meaning['color']}({value.upper()})가 화면 코드에 없다")
    return errors, warnings, summary


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("direction", help="art direction JSON (art/direction.json)")
    parser.add_argument("paths", nargs="+", help="screen code files or folders")
    parser.add_argument("--project", help="folder that printed paths are relative to; default is the folder above art/")
    args = parser.parse_args(argv)
    path = Path(args.direction)
    root = Path(args.project) if args.project else path.resolve().parent.parent
    try:
        direction = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"result": "FAIL", "errors": [f"읽지 못함: {exc}"], "warnings": []}, ensure_ascii=False))
        return 1
    errors, warnings, summary = check(direction, [Path(p) for p in args.paths], root)
    result = {"result": "FAIL" if errors else "PASS", "errors": errors, "warnings": warnings, "summary": summary}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
