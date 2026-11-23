"""Check an art-direction file: structure, meaning-color contrast, and color-vision separation.

Standard library only. Reads the file, never edits it. Exit code 1 when there are errors.
Conditions and thresholds are listed in references/direction-format.md ("검사 표").
"""
import argparse
import datetime
import html
import json
import math
import re
import struct
import sys
from pathlib import Path

FORMAT = "art-direction-v1"
DEFAULT_MIN_CONTRAST = 3.0  # WCAG 2.1 SC 1.4.11 non-text contrast
DEFAULT_MIN_DELTA_E = 15.0  # agent starting value; projects may override with a reason
HEX = re.compile(r"^#[0-9A-Fa-f]{6}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
AXES = {"+X", "-X", "+Y", "-Y", "+Z", "-Z"}
MAX_FLASHES_PER_SEC = 3  # WCAG 2.1 SC 2.3.1 three flashes in any one second
# Moving pictures; stills cannot show motion. GIF, WebP and PNG/APNG are opened to count frames.
CLIP_EXT = {".gif", ".webp", ".png", ".apng", ".webm", ".mp4", ".mov"}

# Machado, Oliveira & Fernandes (2009), severity 1.0, applied to linear RGB.
VISION = {
    "protan": ((0.152286, 1.052583, -0.204868), (0.114503, 0.786281, 0.099216), (-0.003882, -0.048116, 1.051998)),
    "deutan": ((0.367322, 0.860646, -0.227968), (0.280085, 0.672501, 0.047413), (-0.011820, 0.042940, 0.968881)),
    "tritan": ((1.255528, -0.076749, -0.178779), (-0.078411, 0.930809, 0.147602), (0.004733, 0.691367, 0.303900)),
}
VISION_KO = {"normal": "일반", "protan": "적색맹", "deutan": "녹색맹", "tritan": "청색맹"}


def hex_to_rgb(value):
    return tuple(int(value[i:i + 2], 16) / 255 for i in (1, 3, 5))


def rgb_to_hex(rgb):
    return "#" + "".join(f"{round(max(0.0, min(1.0, c)) * 255):02X}" for c in rgb)


def to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def to_srgb(c):
    c = max(0.0, min(1.0, c))
    return c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def luminance(rgb):
    r, g, b = (to_linear(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(rgb1, rgb2):
    hi, lo = sorted((luminance(rgb1), luminance(rgb2)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def simulate(rgb, vision):
    if vision == "normal":
        return rgb
    lin = [to_linear(c) for c in rgb]
    return tuple(to_srgb(sum(m * v for m, v in zip(row, lin))) for row in VISION[vision])


def to_lab(rgb):
    r, g, b = (to_linear(c) for c in rgb)
    x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
    y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b
    z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883

    def f(t):
        return t ** (1 / 3) if t > (6 / 29) ** 3 else t / (3 * (6 / 29) ** 2) + 4 / 29

    fx, fy, fz = f(x), f(y), f(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


def ciede2000(lab1, lab2):
    """CIEDE2000 colour difference (Sharma, Wu & Dalal 2005)."""
    l1, a1, b1 = lab1
    l2, a2, b2 = lab2
    cbar = (math.hypot(a1, b1) + math.hypot(a2, b2)) / 2
    g = 0.5 * (1 - math.sqrt(cbar ** 7 / (cbar ** 7 + 25 ** 7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1p, c2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360 if c1p else 0.0
    h2p = math.degrees(math.atan2(b2, a2p)) % 360 if c2p else 0.0
    dlp, dcp = l2 - l1, c2p - c1p
    if c1p * c2p == 0:
        dhp = 0.0
    else:
        dhp = h2p - h1p
        if dhp > 180:
            dhp -= 360
        elif dhp < -180:
            dhp += 360
    dhp_big = 2 * math.sqrt(c1p * c2p) * math.sin(math.radians(dhp / 2))
    lbp, cbp = (l1 + l2) / 2, (c1p + c2p) / 2
    if c1p * c2p == 0:
        hbp = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        hbp = (h1p + h2p) / 2
    elif h1p + h2p < 360:
        hbp = (h1p + h2p + 360) / 2
    else:
        hbp = (h1p + h2p - 360) / 2
    t = (1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp))
         + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63)))
    dtheta = 30 * math.exp(-((hbp - 275) / 25) ** 2)
    rc = 2 * math.sqrt(cbp ** 7 / (cbp ** 7 + 25 ** 7))
    sl = 1 + 0.015 * (lbp - 50) ** 2 / math.sqrt(20 + (lbp - 50) ** 2)
    sc = 1 + 0.045 * cbp
    sh = 1 + 0.015 * cbp * t
    rt = -math.sin(math.radians(2 * dtheta)) * rc
    return math.sqrt((dlp / sl) ** 2 + (dcp / sc) ** 2 + (dhp_big / sh) ** 2 + rt * (dcp / sc) * (dhp_big / sh))


def delta_e(rgb1, rgb2, vision="normal"):
    return ciede2000(to_lab(simulate(rgb1, vision)), to_lab(simulate(rgb2, vision)))


def _text(value):
    return isinstance(value, str) and value.strip() != ""


def _positive_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def _number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _date(value):
    if not isinstance(value, str) or not DATE.match(value):
        return False
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _dict(value):
    return value if isinstance(value, dict) else {}


def _list(value):
    return value if isinstance(value, list) else []


def _inside(base_dir, rel):
    """The resolved file for a path relative to base_dir; None when it is absolute or leaves the folder."""
    path = Path(rel)
    root = base_dir.resolve()
    target = (base_dir / path).resolve()
    if path.is_absolute() or path.drive or (target != root and root not in target.parents):
        return None
    return target


def gif_frames(raw):
    """Number of images in GIF bytes; None when the block structure cannot be walked."""
    if raw[:6] not in (b"GIF87a", b"GIF89a") or len(raw) < 13:
        return None
    pos, frames = 13, 0
    if raw[10] & 0x80:
        pos += 3 * 2 ** ((raw[10] & 0x07) + 1)
    while pos < len(raw):
        block = raw[pos]
        if block == 0x3B:
            return frames
        if block == 0x21:
            pos += 2
        elif block == 0x2C:
            if pos + 10 > len(raw):
                return None
            flags = raw[pos + 9]
            pos += 10
            if flags & 0x80:
                pos += 3 * 2 ** ((flags & 0x07) + 1)
            pos += 1
            frames += 1
        else:
            return None
        while True:  # data sub-blocks up to the zero-length terminator
            if pos >= len(raw):
                return None
            size = raw[pos]
            pos += 1 + size
            if size == 0:
                break
    return None


def clip_frames(path):
    """2 when the file can hold motion (counted frames > 1 or a video container), 1 for a still, None if unreadable.

    Video containers (WebM, MP4, MOV) are not opened: a video is taken as moving.
    """
    ext = path.suffix.lower()
    if ext in (".webm", ".mp4", ".mov"):
        return 2
    raw = path.read_bytes()
    if ext == ".gif":
        frames = gif_frames(raw)
        return None if frames is None else frames
    if ext == ".webp":
        if raw[:4] != b"RIFF" or raw[8:12] != b"WEBP":
            return None
        if raw[12:16] == b"VP8X" and len(raw) >= 21:
            return 2 if raw[20] & 0x02 else 1
        return 1 if raw[12:16] in (b"VP8 ", b"VP8L") else None
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    pos = 8
    while pos + 8 <= len(raw):  # an APNG has acTL before the first IDAT
        length, kind = struct.unpack(">I4s", raw[pos:pos + 8])
        if kind == b"acTL":
            return 2
        if kind in (b"IDAT", b"IEND"):
            return 1
        pos += 12 + length
    return None


def check_motion(motion, present, status, meaning_ids, classes, base_dir, errors, warnings):
    """The motion section: feel, timings, reduced setting, moves, actions per asset class, real-speed clips."""
    if not present:
        if status == "approved":
            errors.append("approved 상태는 motion(움직임 방향)이 있어야 한다")
        else:
            warnings.append("motion이 없다: 승인 전에 움직임 방향을 정한다")
        return
    if not isinstance(motion, dict):
        errors.append("motion은 객체다")
        return
    for key in ("feel", "reduced"):
        if not _text(motion.get(key)):
            errors.append(f"motion.{key}가 비었다")
    timings = motion.get("timings")
    if not isinstance(timings, dict):
        errors.append("motion.timings는 이름 → 밀리초 객체다")
        timings = {}
    elif not timings:
        errors.append("motion.timings가 비었다")
    if "rule" in timings:
        errors.append("motion.timings에 rule이라는 이름은 쓰지 않는다(규칙이 정하는 시간을 뜻하는 말이다)")
    for name, ms in timings.items():
        if not _positive_int(ms):
            errors.append(f"motion.timings.{name}는 양의 정수(밀리초)다")
    if "fps" in motion and not _positive_int(motion["fps"]):
        errors.append("motion.fps는 양의 정수다")

    moves = motion.get("moves", [])
    if not isinstance(moves, list):
        errors.append("motion.moves가 목록이 아니다")
        moves = []
    if not moves:
        warnings.append("motion.moves가 비었다: 화면에서 움직이는 것이 정말 없는지 사용자와 확인한다")
    move_ids, meaning_moves = set(), set()
    for i, m in enumerate(moves):
        if not isinstance(m, dict) or not _text(m.get("id")):
            errors.append(f"motion.moves[{i}]에 id가 없다")
            continue
        mid = m["id"]
        if mid in move_ids:
            errors.append(f"motion.moves의 id {mid}가 겹친다")
            continue
        move_ids.add(mid)
        for key in ("what", "trigger", "reduced"):
            if not _text(m.get(key)):
                errors.append(f"움직임 {mid}의 {key}가 비었다")
        timing = m.get("timing")
        if timing == "rule":
            if not _text(m.get("rule")):
                errors.append(f"움직임 {mid}의 timing이 rule이면 rule에 그 시간을 정하는 규칙이나 데이터를 적는다")
        elif not isinstance(timing, str) or timing not in timings:
            errors.append(f"움직임 {mid}의 timing {timing}가 motion.timings에 없다(규칙이 정하는 시간이면 rule)")
        meanings = m.get("meanings", [])
        if not isinstance(meanings, list):
            errors.append(f"움직임 {mid}의 meanings가 목록이 아니다")
            meanings = []
        for name in meanings:
            if not isinstance(name, str) or name not in meaning_ids:
                errors.append(f"움직임 {mid}의 meanings {name}가 meanings에 없다")
        if meanings:
            meaning_moves.add(mid)
        for key in ("blocks_input", "shake"):
            if key in m and not isinstance(m[key], bool):
                errors.append(f"움직임 {mid}의 {key}는 true·false다")
        if "flashes_per_sec" in m:
            flashes = m["flashes_per_sec"]
            if not _number(flashes) or flashes < 0:
                errors.append(f"움직임 {mid}의 flashes_per_sec는 0 이상의 수다")
            elif flashes > MAX_FLASHES_PER_SEC:
                errors.append(f"움직임 {mid}가 초당 {flashes}번 번쩍인다: 초당 {MAX_FLASHES_PER_SEC}번 이하로 줄인다")

    actions = motion.get("actions", {})
    if not isinstance(actions, dict):
        errors.append("motion.actions는 에셋 종류 → 동작 이름 목록 객체다")
        actions = {}
    for name, names in actions.items():
        if name not in classes:
            errors.append(f"motion.actions의 {name}가 budgets의 asset_class에 없다")
        if not isinstance(names, list) or not names or not all(_text(n) for n in names) \
                or len(set(names)) != len(names):
            errors.append(f"motion.actions.{name}는 겹치지 않는 동작 이름의 목록이다")

    samples = motion.get("samples", [])
    if not isinstance(samples, list):
        errors.append("motion.samples가 목록이 아니다")
        samples = []
    reduced_meaning_clip = False
    for i, s in enumerate(samples):
        if not isinstance(s, dict) or not _text(s.get("move")) or not _text(s.get("clip")):
            errors.append(f"motion.samples[{i}]에 move와 clip이 있어야 한다")
            continue
        if s["move"] not in move_ids:
            errors.append(f"motion.samples의 move {s['move']}가 motion.moves에 없다")
        if "reduced" in s and not isinstance(s["reduced"], bool):
            errors.append(f"motion.samples[{i}]의 reduced는 true·false다")
        target = _inside(base_dir, s["clip"])
        if target is None:
            errors.append(f"motion.samples {s['move']}의 clip {s['clip']}는 이 파일이 있는 폴더 안의 상대 경로다")
        elif target.suffix.lower() not in CLIP_EXT:
            errors.append(f"motion.samples {s['move']}의 clip {s['clip']}가 움직이는 영상이 아니다"
                          f"({', '.join(sorted(CLIP_EXT))})")
        elif not target.is_file():
            errors.append(f"motion.samples {s['move']}의 clip {s['clip']}가 없다")
        else:
            frames = clip_frames(target)
            if frames is None:
                errors.append(f"motion.samples {s['move']}의 clip {s['clip']}를 읽지 못했다(프레임 수를 모른다)")
            elif frames < 2:
                errors.append(f"motion.samples {s['move']}의 clip {s['clip']}가 한 장짜리 그림이다: 실제 속도로 움직이는 영상을 둔다")
        if s.get("reduced") is True and s["move"] in meaning_moves:
            reduced_meaning_clip = True
    if status == "approved":
        if moves and not samples:
            errors.append("approved 상태는 사용자가 실제 속도로 본 motion.samples가 하나 이상 있어야 한다")
        elif meaning_moves and not reduced_meaning_clip:
            errors.append("approved 상태는 뜻을 나르는 움직임 하나를 줄인 모습(reduced: true)으로 본 motion.samples가 있어야 한다")


def check(data, base_dir):
    """Return (errors, warnings, pairs). base_dir resolves style_samples[].image."""
    errors, warnings, pairs = [], [], []
    if not isinstance(data, dict):
        return ["파일 최상위가 JSON 객체가 아니다"], warnings, pairs
    if data.get("format") != FORMAT:
        errors.append(f"format이 {FORMAT}가 아니다")
    status = data.get("status")
    if status not in ("draft", "approved"):
        errors.append("status는 draft 또는 approved다")
    dimension = data.get("dimension")
    if dimension not in ("2d", "3d", "mixed"):
        errors.append("dimension은 2d, 3d, mixed 중 하나다")
    if not _text(data.get("camera")):
        errors.append("camera가 비었다")

    style = data.get("style")
    if not isinstance(style, dict) or not _text(style.get("family")):
        errors.append("style.family가 비었다")
    else:
        mood = style.get("mood")
        if not isinstance(mood, list) or not 1 <= len(mood) <= 3 or not all(_text(m) for m in mood):
            errors.append("style.mood는 낱말 1~3개의 목록이다")
        references = style.get("references", [])
        if not isinstance(references, list):
            errors.append("style.references가 목록이 아니다")
            references = []
        for i, ref in enumerate(references):
            if not isinstance(ref, dict) or not _text(ref.get("ref")) or not _text(ref.get("rights")):
                errors.append(f"style.references[{i}]에 ref와 rights가 함께 있어야 한다")

    palette = data.get("palette")
    colors = {}
    backgrounds = []
    if not isinstance(palette, dict) or not isinstance(palette.get("colors"), dict) or not palette["colors"]:
        errors.append("palette.colors가 비었다")
    else:
        for name, value in palette["colors"].items():
            if isinstance(value, str) and HEX.match(value):
                colors[name] = hex_to_rgb(value)
            else:
                errors.append(f"palette.colors.{name}가 #RRGGBB 형식이 아니다")
        backgrounds = palette.get("backgrounds")
        if not isinstance(backgrounds, list) or not backgrounds:
            errors.append("palette.backgrounds가 비었다")
            backgrounds = []
        for name in backgrounds:
            if not isinstance(name, str) or name not in palette["colors"]:
                errors.append(f"palette.backgrounds의 {name}가 palette.colors에 없다")
        backgrounds = [b for b in backgrounds if isinstance(b, str) and b in colors]

    checks = data.get("checks")
    min_contrast, min_delta_e = DEFAULT_MIN_CONTRAST, DEFAULT_MIN_DELTA_E
    if checks not in (None, {}):
        if not isinstance(checks, dict) or not _text(checks.get("reason")):
            errors.append("checks로 문턱을 바꾸면 checks.reason을 적는다")
        else:
            value = checks.get("min_contrast", min_contrast)
            if _number(value) and 1 <= value <= 21:
                min_contrast = value
            else:
                errors.append("checks.min_contrast는 1 이상 21 이하의 수다")
            value = checks.get("min_delta_e", min_delta_e)
            if _number(value) and value > 0:
                min_delta_e = value
            else:
                errors.append("checks.min_delta_e는 0보다 큰 수다")

    meanings = data.get("meanings")
    if not isinstance(meanings, list):
        errors.append("meanings가 목록이 아니다")
        meanings = []
    if not meanings:
        warnings.append("meanings가 비었다: 화면에서 구분해야 할 것이 정말 없는지 사용자와 확인한다")
    seen, groups = set(), {}
    for i, m in enumerate(meanings):
        label = m.get("id") if isinstance(m, dict) and _text(m.get("id")) else f"meanings[{i}]"
        if not isinstance(m, dict) or not _text(m.get("id")):
            errors.append(f"{label}에 id가 없다")
            continue
        if m["id"] in seen:
            errors.append(f"meanings의 id {m['id']}가 겹친다")
            continue
        seen.add(m["id"])
        for key in ("what", "group", "cue", "source"):
            if not _text(m.get(key)):
                errors.append(f"{label}의 {key}가 비었다")
        color = m.get("color")
        if not isinstance(color, str) or color not in colors:
            errors.append(f"{label}의 color {color}가 palette.colors에 없다")
            continue
        on = m.get("on", backgrounds)
        if not isinstance(on, list) or not on or not all(isinstance(b, str) and b in backgrounds for b in on):
            errors.append(f"{label}의 on은 palette.backgrounds에 있는 이름의 목록이다")
            on = []
        for bg in on:
            ratio = contrast(colors[color], colors[bg])
            if ratio < min_contrast:
                errors.append(f"{label}({color})와 배경 {bg}의 대비 {ratio:.2f}가 {min_contrast} 미만이다")
        if _text(m.get("group")):
            groups.setdefault(m["group"], []).append((m["id"], color))

    for group, items in groups.items():
        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                (id1, c1), (id2, c2) = items[i], items[j]
                values = {v: delta_e(colors[c1], colors[c2], v) for v in ("normal", *VISION)}
                pairs.append({"group": group, "a": id1, "b": id2,
                              "delta_e": {v: round(d, 1) for v, d in values.items()}})
                if values["normal"] < min_delta_e:
                    errors.append(f"묶음 {group}의 {id1}와 {id2}가 일반 시각에서 색 차이 {values['normal']:.1f}로 "
                                  f"{min_delta_e} 미만이다")
                    continue
                for vision in VISION:
                    if values[vision] < min_delta_e:
                        warnings.append(f"묶음 {group}의 {id1}와 {id2}가 {VISION_KO[vision]} 시뮬레이션에서 색 차이 "
                                        f"{values[vision]:.1f}: cue로 구분되는지 화면에서 확인한다")

    budgets = data.get("budgets")
    if not isinstance(budgets, list) or not budgets:
        errors.append("budgets가 비었다")
        budgets = []
    classes = set()
    for i, b in enumerate(budgets):
        if not isinstance(b, dict) or not _text(b.get("asset_class")):
            errors.append(f"budgets[{i}]에 asset_class가 없다")
            continue
        name = b["asset_class"]
        if name in classes:
            errors.append(f"budgets의 asset_class {name}가 겹친다")
        classes.add(name)
        kind = b.get("kind")
        if kind == "2d":
            size = b.get("size_px")
            if not isinstance(size, list) or len(size) != 2 or not all(_positive_int(v) for v in size):
                errors.append(f"budgets {name}의 size_px는 [가로, 세로] 양의 정수다")
        elif kind == "3d":
            for key in ("max_tris", "texture_px"):
                if not _positive_int(b.get(key)):
                    errors.append(f"budgets {name}의 {key}는 양의 정수다")
            if dimension == "2d":
                errors.append(f"budgets {name}가 3d인데 dimension이 2d다")
        else:
            errors.append(f"budgets {name}의 kind는 2d 또는 3d다")

    if dimension in ("3d", "mixed"):
        units = data.get("units")
        if not isinstance(units, dict):
            errors.append("3d나 mixed는 units가 있어야 한다")
        else:
            mpu = units.get("meters_per_unit")
            if isinstance(mpu, bool) or not isinstance(mpu, (int, float)) or mpu <= 0:
                errors.append("units.meters_per_unit는 양수다")
            up, forward = units.get("up"), units.get("forward")
            if up not in AXES or forward not in AXES:
                errors.append("units.up과 units.forward는 +X, -X, +Y, -Y, +Z, -Z 중 하나다")
            elif up[1] == forward[1]:
                errors.append("units.up과 units.forward가 같은 축이다")

    samples = data.get("style_samples", [])
    if not isinstance(samples, list):
        errors.append("style_samples가 목록이 아니다")
        samples = []
    for i, s in enumerate(samples):
        if not isinstance(s, dict) or not _text(s.get("asset")) or not _text(s.get("image")):
            errors.append(f"style_samples[{i}]에 asset과 image가 있어야 한다")
            continue
        target = _inside(base_dir, s["image"])
        if target is None:
            errors.append(f"style_samples {s['asset']}의 image {s['image']}는 이 파일이 있는 폴더 안의 상대 경로다")
        elif not target.is_file():
            errors.append(f"style_samples {s['asset']}의 image {s['image']}가 없다")
    check_motion(data.get("motion"), "motion" in data, status, seen, classes, base_dir, errors, warnings)
    if status == "approved":
        approved = data.get("approved")
        if not isinstance(approved, dict) or not _date(approved.get("date")) or not _text(approved.get("by")):
            errors.append("approved 상태는 approved.date(YYYY-MM-DD)와 approved.by가 있어야 한다")
        if not samples:
            errors.append("approved 상태는 사용자가 본 style_samples가 하나 이상 있어야 한다")
    history = data.get("history", [])
    if not isinstance(history, list):
        errors.append("history가 목록이 아니다")
        history = []
    for i, h in enumerate(history):
        if not isinstance(h, dict) or not _date(h.get("date")) \
                or not _text(h.get("change")) or not _text(h.get("reason")):
            errors.append(f"history[{i}]에 date, change, reason이 있어야 한다")
    return errors, warnings, pairs


def preview(data, out):
    """Write a standalone HTML page: palette and each meaning group under four visions."""
    data = _dict(data)
    palette, style = _dict(data.get("palette")), _dict(data.get("style"))
    colors = {k: v for k, v in _dict(palette.get("colors")).items() if isinstance(v, str) and HEX.match(v)}
    backgrounds = [b for b in _list(palette.get("backgrounds")) if isinstance(b, str) and b in colors]
    groups = {}
    for m in _list(data.get("meanings")):
        if isinstance(m, dict) and isinstance(m.get("color"), str) and m["color"] in colors:
            groups.setdefault(str(m.get("group", "")), []).append(m)
    esc = html.escape
    parts = ["<!doctype html><meta charset='utf-8'><title>Art direction preview</title>",
             "<style>body{font:14px sans-serif;margin:16px;background:#fff;color:#111}"
             ".sw{display:inline-block;width:88px;margin:4px;text-align:center;font-size:12px}"
             ".sw i{display:block;height:40px;border:1px solid #888}"
             ".bg{padding:8px;margin:4px 0;border:1px solid #888}"
             ".m{display:inline-block;margin:4px 8px;text-align:center;font-size:12px}"
             ".m i{display:block;width:36px;height:36px;margin:0 auto 2px;border-radius:6px}"
             ".t{background:#fff;color:#111;padding:0 4px;border-radius:3px}</style>",
             f"<h1>{esc(str(style.get('family', '')))}</h1>",
             f"<p>{esc(', '.join(map(str, _list(style.get('mood')))))}</p><h2>palette</h2>"]
    for name, value in colors.items():
        parts.append(f"<span class='sw'><i style='background:{value}'></i>{esc(name)}<br>{value}</span>")
    for group, items in groups.items():
        parts.append(f"<h2>{esc(group)}</h2>")
        for vision in ("normal", *VISION):
            for bg in backgrounds or [None]:
                bg_hex = colors[bg] if bg else "#FFFFFF"
                shown = [m for m in items if bg is None or bg in _list(m.get("on")) or "on" not in m]
                if not shown:
                    continue
                bg_sim = rgb_to_hex(simulate(hex_to_rgb(bg_hex), vision))
                row = [f"<div class='bg' style='background:{bg_sim}'><b class='t'>{VISION_KO[vision]} / "
                       f"{esc(bg or '배경 없음')}</b><br>"]
                for m in shown:
                    sim = rgb_to_hex(simulate(hex_to_rgb(colors[m['color']]), vision))
                    row.append(f"<span class='m'><i style='background:{sim}'></i>"
                               f"<span class='t'>{esc(str(m.get('id')))}</span></span>")
                parts.append("".join(row) + "</div>")
    Path(out).write_text("\n".join(parts), encoding="utf-8")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("direction", help="art direction JSON file")
    parser.add_argument("--preview", help="write an HTML preview to this path")
    args = parser.parse_args(argv)
    path = Path(args.direction)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"errors": [f"읽지 못함: {exc}"], "warnings": [], "pairs": []}, ensure_ascii=False))
        return 1
    errors, warnings, pairs = check(data, path.parent)
    if args.preview:
        preview(data, args.preview)
    result = {"result": "FAIL" if errors else "PASS", "errors": errors, "warnings": warnings, "pairs": pairs}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
