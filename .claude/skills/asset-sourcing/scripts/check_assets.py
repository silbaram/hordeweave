"""Check an asset-sourcing ledger: every wanted asset is listed, its rights are recorded, and its files fit the budget.

Standard library only. Reads files, never edits them. Exit code 1 when there are errors.
Conditions are listed in references/ledger-format.md ("검사 표").
The GLB reading is a small deliberate copy of skills/roblox-art-pipeline/scripts/inspect_glb.py:
skills are installed one by one, so this script cannot import from another skill.
"""
import argparse
import base64
import binascii
import datetime
import io
import json
import re
import struct
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

FORMAT = "asset-sourcing-v1"
ROUTES = ("made", "pack", "generated", "commissioned")
STATUSES = ("planned", "placeholder", "draft", "approved")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
IMAGE_EXT = {".png", ".gif", ".jpg", ".jpeg"}
MODEL_EXT = {".glb", ".gltf"}
# Code-drawn assets (CSS, scripts, markup, shaders, SVG) have no pixel size to read; listed in summary, not warned.
# Keep in step with art-integration's check_screen_colors.CODE_EXT (each installed skill keeps its own copy).
CODE_EXT = {".css", ".scss", ".less", ".html", ".htm", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".vue", ".svelte",
            ".svg", ".gd", ".tscn", ".tres", ".gdshader", ".shader", ".glsl", ".hlsl", ".wgsl", ".cs", ".lua"}
ID = re.compile(r"^[a-z][a-z0-9_]*$")
# License-name hints only cross-check license.commercial_use and license.attribution.
BY = re.compile(r"(^|[^A-Z])BY([^A-Z]|$)|ATTRIBUTION")
NC = re.compile(r"(^|[^A-Z])NC([^A-Z]|$)|NON-?COMMERCIAL")


def _text(value):
    return isinstance(value, str) and value.strip() != ""


def _dict(value):
    return value if isinstance(value, dict) else {}


def _list(value):
    return value if isinstance(value, list) else []


def _date(value):
    if not isinstance(value, str) or not DATE.match(value):
        return False
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _positive_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def _key(value):
    """The value when it can be a name (a string), else None, so lookups never meet unhashable values."""
    return value if isinstance(value, str) else None


def inside(root, rel):
    """Resolve a project-relative path; None when it is absolute or leaves the project."""
    if not _text(rel) or Path(rel).is_absolute() or re.match(r"^[A-Za-z]:", rel):
        return None
    target = (root / rel).resolve()
    try:
        target.relative_to(root.resolve())
    except ValueError:
        return None
    return target


def image_size(raw):
    """(width, height) of PNG, GIF or JPEG bytes; None when the header is not readable."""
    return image_size_stream(io.BytesIO(raw))


def image_size_stream(handle):
    """Read only headers: PNG and GIF from the start, JPEG by skipping segments up to its frame header."""
    head = handle.read(24)
    if head[:8] == b"\x89PNG\r\n\x1a\n" and len(head) >= 24 and head[12:16] == b"IHDR":
        return struct.unpack(">II", head[16:24])
    if head[:6] in (b"GIF87a", b"GIF89a") and len(head) >= 10:
        return struct.unpack("<HH", head[6:10])
    if head[:2] != b"\xff\xd8":
        return None
    handle.seek(2)
    while True:
        byte = handle.read(1)
        if byte != b"\xff":
            return None
        marker = handle.read(1)
        while marker == b"\xff":          # fill bytes before a marker
            marker = handle.read(1)
        if not marker:
            return None
        code = marker[0]
        if code in (0xD8, 0x01) or 0xD0 <= code <= 0xD7:
            continue
        body = handle.read(2)
        if len(body) < 2:
            return None
        length = struct.unpack(">H", body)[0]
        if 0xC0 <= code <= 0xCF and code not in (0xC4, 0xC8, 0xCC):
            frame = handle.read(5)
            if len(frame) < 5:
                return None
            height, width = struct.unpack(">HH", frame[1:5])
            return width, height
        if length < 2:
            return None
        handle.seek(length - 2, io.SEEK_CUR)


def file_image_size(path):
    with path.open("rb") as handle:
        return image_size_stream(handle)


def read_gltf(path):
    """Return (document, binary chunk or None). Raises ValueError on a broken container."""
    raw = path.read_bytes()
    if path.suffix.lower() == ".gltf":
        document = json.loads(raw.decode("utf-8"))
        if not isinstance(document, dict):
            raise ValueError("glTF가 JSON 객체가 아니다")
        return document, None
    if len(raw) < 20:
        raise ValueError("GLB가 잘렸다")
    magic, version, length = struct.unpack_from("<4sII", raw)
    if magic != b"glTF" or version != 2 or length != len(raw):
        raise ValueError("GLB 머리나 길이가 틀렸다")
    offset, document, binary = 12, None, None
    while offset + 8 <= length:
        size, kind = struct.unpack_from("<II", raw, offset)
        offset += 8
        if offset + size > length:
            raise ValueError("GLB 덩어리 길이가 틀렸다")
        if kind == 0x4E4F534A and document is None:
            document = json.loads(raw[offset:offset + size].decode("utf-8"))
            if not isinstance(document, dict):
                raise ValueError("GLB의 JSON이 객체가 아니다")
        elif kind == 0x004E4942 and binary is None:
            binary = raw[offset:offset + size]
        offset += size
    if document is None:
        raise ValueError("GLB에 JSON 덩어리가 없다")
    return document, binary


def model_stats(path, root):
    """Return (triangles, [(texture name, size or None)], notes, problems) for a .glb or .gltf file.

    notes become warnings, problems become errors. External textures must stay inside root.
    """
    document, binary = read_gltf(path)
    accessors, notes, problems, triangles = _list(document.get("accessors")), [], [], 0
    for mesh in _list(document.get("meshes")):
        for primitive in _list(_dict(mesh).get("primitives")):
            primitive = _dict(primitive)
            mode = primitive.get("mode", 4)
            index = primitive.get("indices", _dict(primitive.get("attributes")).get("POSITION"))
            if not isinstance(index, int) or not 0 <= index < len(accessors):
                notes.append("정점이나 인덱스 접근자가 없는 프리미티브는 세지 않았다")
                continue
            count = _dict(accessors[index]).get("count", 0)
            count = count if isinstance(count, int) else 0
            if mode == 4:
                triangles += count // 3
            elif mode in (5, 6):
                triangles += max(count - 2, 0)
            else:
                notes.append(f"면이 아닌 프리미티브(mode {mode})는 세지 않았다")
    buffers, views, textures = _list(document.get("buffers")), _list(document.get("bufferViews")), []
    for n, image in enumerate(_list(document.get("images"))):
        image = _dict(image)
        uri = image.get("uri")
        name = image.get("name") or (uri if isinstance(uri, str) and not uri.startswith("data:") else f"images[{n}]")
        size = None
        if isinstance(uri, str) and uri.startswith("data:"):
            try:
                size = image_size(base64.b64decode(uri.split(",", 1)[1], validate=False))
            except (IndexError, binascii.Error, ValueError):
                size = None
        elif isinstance(uri, str):
            parsed = urlsplit(uri)
            if parsed.scheme or parsed.netloc:
                notes.append(f"텍스처 {name}는 바깥 주소라 따로 확인한다")
                textures.append((name, None))
                continue
            local = (path.parent / unquote(parsed.path)).resolve()
            try:
                local.relative_to(root.resolve())
            except ValueError:
                problems.append(f"텍스처 {name}가 프로젝트 밖을 가리킨다")
                continue
            size = file_image_size(local) if local.is_file() else None
        elif isinstance(image.get("bufferView"), int) and 0 <= image["bufferView"] < len(views):
            view = _dict(views[image["bufferView"]])
            if view.get("buffer", 0) == 0 and binary is not None and "uri" not in _dict(buffers[0] if buffers else {}):
                start = view.get("byteOffset", 0)
                size = image_size(binary[start:start + view.get("byteLength", 0)])
        textures.append((name, size))
    return triangles, textures, notes, problems


def load_data_ids(root, wanted):
    """Return (ids, error). ids excludes entries whose skip field holds a skip value."""
    path = inside(root, wanted.get("file"))
    if path is None:
        return None, "file이 프로젝트 안의 상대 경로가 아니다"
    if not path.is_file():
        return None, f"데이터 파일 {wanted.get('file')}이 없다"
    try:
        node = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        return None, f"데이터 파일을 읽지 못함: {exc}"
    for part in [p for p in str(wanted.get("list") or "").split(".") if p]:
        node = node.get(part) if isinstance(node, dict) else None
    if not isinstance(node, list):
        return None, f"{wanted.get('file')}에서 list {wanted.get('list')!r}가 목록이 아니다"
    key = wanted.get("key") or "id"
    skip = _dict(wanted.get("skip"))
    if skip and _key(skip.get("field")) is None:
        return None, "skip.field는 칸 이름(글자)이다"
    if not isinstance(key, str):
        return None, "key는 칸 이름(글자)이다"
    ids = []
    for item in node:
        if not isinstance(item, dict) or key not in item:
            continue
        if skip and item.get(_key(skip.get("field"))) in _list(skip.get("values")):
            continue
        ids.append(str(item[key]))
    return ids, None


def check(data, root, release=False):
    """Return (errors, warnings, summary). root is the game project folder."""
    errors, warnings = [], []
    summary = {"assets": 0, "status": {}, "route": {}, "code_files": []}
    if not isinstance(data, dict):
        return ["파일 최상위가 JSON 객체가 아니다"], warnings, summary
    if data.get("format") != FORMAT:
        errors.append(f"format이 {FORMAT}가 아니다")
    commercial = data.get("commercial")
    if commercial is None and "commercial" in data:
        warnings.append("commercial이 아직 null이다(상업적으로 낼지 사용자에게 묻지 않음): 비상업 라이선스를 거르지 못한다")
        if release:
            errors.append("출시 전에는 commercial(상업적으로 낼지)을 사용자가 정한다: 아직 null이다")
    elif not isinstance(commercial, bool):
        errors.append("commercial(상업적으로 낼지)은 true·false이고, 아직 묻지 않았으면 null이다")

    direction_path = inside(root, data.get("direction") or "art/direction.json")
    direction = {}
    if direction_path is None or not direction_path.is_file():
        errors.append("direction이 가리키는 그림 방향 파일이 없다(art-direction을 먼저 한다)")
    else:
        try:
            direction = _dict(json.loads(direction_path.read_text(encoding="utf-8")))
        except (OSError, ValueError) as exc:
            errors.append(f"그림 방향 파일을 읽지 못함: {exc}")
    budgets = {b.get("asset_class"): b for b in map(_dict, _list(direction.get("budgets"))) if _text(b.get("asset_class"))}
    meanings = {_key(m.get("id")) for m in map(_dict, _list(direction.get("meanings")))} - {None}
    action_lists = {k: [a for a in v if isinstance(a, str)] for k, v in _dict(_dict(direction.get("motion")).get("actions")).items()
                    if isinstance(v, list)}
    direction_approved = direction.get("status") == "approved"
    if release and direction and not direction_approved:
        errors.append("출시 전 검사: 그림 방향이 approved가 아니다")

    wanted_ids = {}
    wanted_list = data.get("wanted", [])
    if not isinstance(wanted_list, list):
        errors.append("wanted가 목록이 아니다")
        wanted_list = []
    for i, wanted in enumerate(wanted_list):
        if not isinstance(wanted, dict) or not _text(wanted.get("name")):
            errors.append(f"wanted[{i}]에 name이 없다")
            continue
        name = wanted["name"]
        if name in wanted_ids:
            errors.append(f"wanted {name}이 겹친다")
            continue
        if wanted.get("asset_class") is not None and _key(wanted["asset_class"]) not in budgets:
            errors.append(f"wanted {name}의 asset_class {wanted['asset_class']}가 그림 방향의 budgets에 없다")
        ids, problem = load_data_ids(root, wanted)
        if problem:
            errors.append(f"wanted {name}: {problem}")
            ids = []
        wanted_ids[name] = (wanted, ids)

    assets = data.get("assets")
    if not isinstance(assets, list):
        errors.append("assets가 목록이 아니다")
        assets = []
    seen, covered = set(), {name: {} for name in wanted_ids}
    for i, asset in enumerate(assets):
        if not isinstance(asset, dict) or not _text(asset.get("id")):
            errors.append(f"assets[{i}]에 id가 없다")
            continue
        aid = asset["id"]
        if aid in seen:
            errors.append(f"에셋 {aid}의 id가 겹친다(겹친 항목은 더 보지 않는다)")
            continue
        seen.add(aid)
        if not ID.match(aid):
            errors.append(f"에셋 {aid}의 id는 영문 소문자로 시작하고 영문 소문자, 숫자, 밑줄만 쓴다")
        summary["assets"] += 1
        status, route = asset.get("status"), asset.get("route")
        summary["status"][str(status)] = summary["status"].get(str(status), 0) + 1
        summary["route"][str(route)] = summary["route"].get(str(route), 0) + 1
        if status not in STATUSES:
            errors.append(f"에셋 {aid}의 status는 {', '.join(STATUSES)} 중 하나다")
        if route not in ROUTES:
            errors.append(f"에셋 {aid}의 route는 {', '.join(ROUTES)} 중 하나다")
        if release and status != "approved":
            errors.append(f"출시 전 검사: 에셋 {aid}이 approved가 아니다({status})")
        budget = budgets.get(_key(asset.get("asset_class")))
        if budget is None:
            errors.append(f"에셋 {aid}의 asset_class {asset.get('asset_class')}가 그림 방향의 budgets에 없다")

        if "wanted" in asset or "covers" in asset:
            name, covers = _key(asset.get("wanted")), asset.get("covers")
            if name not in wanted_ids:
                errors.append(f"에셋 {aid}의 wanted {asset.get('wanted')}가 wanted 목록에 없다")
            elif not isinstance(covers, list) or not covers or not all(_text(c) for c in covers):
                errors.append(f"에셋 {aid}의 covers는 데이터 id의 목록이다")
            else:
                wanted, ids = wanted_ids[name]
                if wanted.get("asset_class") is not None and asset.get("asset_class") != wanted["asset_class"]:
                    errors.append(f"에셋 {aid}의 asset_class가 wanted {name}의 {wanted['asset_class']}와 다르다")
                for c in covers:
                    if c in ids:
                        covered[name].setdefault(c, []).append(aid)
                    else:
                        warnings.append(f"에셋 {aid}이 덮는 {c}가 {wanted.get('file')}에 없다(지워졌거나 안 쓰는 항목)")
        for m in _list(asset.get("meanings")):
            if _key(m) not in meanings:
                errors.append(f"에셋 {aid}의 meanings {m}가 그림 방향의 meanings에 없다")

        actions = check_actions(aid, asset, status, budget, action_lists, root, errors, warnings, summary)
        if status == "planned":
            for rel in _list(asset.get("files")) + [r for a in actions.values() for r in _list(_dict(a).get("files"))]:
                if inside(root, rel) is None:
                    errors.append(f"에셋 {aid}의 파일 {rel}이 프로젝트 안의 상대 경로가 아니다")
            continue

        source, license_ = _dict(asset.get("source")), _dict(asset.get("license"))
        if not _text(source.get("author")):
            errors.append(f"에셋 {aid}에 source.author(누가 만들었나)가 없다")
        if not _text(license_.get("name")) or not _text(license_.get("terms")):
            errors.append(f"에셋 {aid}에 license.name과 license.terms(무엇까지 쓸 수 있나)가 없다")
        if route in ("pack", "generated", "commissioned") and not _date(license_.get("checked")):
            errors.append(f"에셋 {aid}에 조건을 확인한 날짜 license.checked(YYYY-MM-DD)가 없다")
        if route == "pack" and not _text(source.get("url")):
            errors.append(f"에셋 {aid}(pack)에 받은 곳 source.url이 없다")
        if route == "generated" and (not _text(source.get("tool")) or not _text(source.get("terms_url"))):
            errors.append(f"에셋 {aid}(generated)에 source.tool과 서비스 약관 source.terms_url이 없다")
        commercial_use, attribution = license_.get("commercial_use"), license_.get("attribution")
        for field, value in (("commercial_use", commercial_use), ("attribution", attribution)):
            if not isinstance(value, bool):
                errors.append(f"에셋 {aid}에 license.{field}(true·false)가 없다")
        if attribution is True and not _text(license_.get("credit")):
            errors.append(f"에셋 {aid}의 라이선스가 표기를 요구하는데 license.credit이 없다")
        if commercial is True and commercial_use is False:
            errors.append(f"에셋 {aid}의 라이선스가 상업 사용을 허락하지 않는데 commercial이 true다")
        if commercial is None and commercial_use is False:
            warnings.append(f"에셋 {aid}: 라이선스가 상업 사용을 허락하지 않는다. commercial을 true로 정하면 오류다")
        name = license_.get("name").upper() if isinstance(license_.get("name"), str) else ""
        if NC.search(name) and commercial_use is True:
            warnings.append(f"에셋 {aid}: 라이선스 이름은 비상업으로 보이는데 license.commercial_use가 true다(원문을 다시 본다)")
        if BY.search(name) and attribution is False:
            warnings.append(f"에셋 {aid}: 라이선스 이름은 표기를 요구하는 것으로 보이는데 license.attribution이 false다(원문을 다시 본다)")
        if status == "approved":
            approved = _dict(asset.get("approved"))
            if not _date(approved.get("date")) or not _text(approved.get("by")):
                errors.append(f"에셋 {aid}이 approved인데 approved.date(YYYY-MM-DD)와 by가 없다")
            if direction and not direction_approved:
                warnings.append(f"에셋 {aid}이 approved인데 그림 방향은 아직 approved가 아니다")

        files = asset.get("files")
        if not isinstance(files, list) or not files:
            errors.append(f"에셋 {aid}에 files가 없다(planned가 아니면 파일이 있어야 한다)")
            continue
        frames = asset.get("frames", [1, 1])
        if not (isinstance(frames, list) and len(frames) == 2 and all(_positive_int(f) for f in frames)):
            errors.append(f"에셋 {aid}의 frames는 [가로 칸, 세로 칸] 양의 정수다")
            frames = [1, 1]
        check_files(aid, aid, files, budget, frames, root, errors, warnings, summary)

    for name, (wanted, ids) in wanted_ids.items():
        for data_id, owners in covered[name].items():
            if len(owners) > 1:
                warnings.append(f"wanted {name}: 데이터 id {data_id}를 에셋 {', '.join(owners)}가 함께 덮는다(게임에 들어갈 하나만 남긴다)")
        missing = [i for i in ids if i not in covered[name]]
        if missing:
            errors.append(f"wanted {name}: 에셋이 덮지 않는 데이터 id {', '.join(missing)} (planned로라도 적는다)")
    return errors, warnings, summary


def check_files(aid, label, files, budget, frames, root, errors, warnings, summary):
    """Each file exists inside the project; code files are listed, images and models measured against the budget."""
    for rel in files:
        path = inside(root, rel)
        if path is None:
            errors.append(f"에셋 {aid}의 파일 {rel}이 프로젝트 안의 상대 경로가 아니다")
            continue
        if not path.is_file():
            errors.append(f"에셋 {aid}의 파일 {rel}이 없다")
            continue
        if path.suffix.lower() in CODE_EXT:
            summary["code_files"].append(f"{label}: {rel}")
        elif budget is not None:
            check_file(aid, rel, path, budget, frames, root, errors, warnings)


def check_actions(aid, asset, status, budget, action_lists, root, errors, warnings, summary):
    """Per-action frames: the direction's motion.actions list for this asset class, checked once the asset exists.

    Returns the asset's actions object (empty when missing or malformed) so planned paths can still be checked.
    """
    if "actions" not in asset:
        actions = {}
    elif isinstance(asset["actions"], dict):
        actions = asset["actions"]
    else:
        errors.append(f"에셋 {aid}의 actions는 동작 이름 → {{files, frames}} 객체다")
        return {}
    asset_class = _key(asset.get("asset_class"))
    wanted = action_lists.get(asset_class)
    if actions and wanted is None:
        warnings.append(f"에셋 {aid}에 동작이 있는데 그림 방향의 motion.actions에 {asset_class}가 없다(동작 목록을 정한다)")
    if status == "planned":
        return actions
    for name in wanted or []:
        if name not in actions:
            message = f"에셋 {aid}에 동작 {name}이 없다(그림 방향의 motion.actions.{asset_class})"
            (warnings if status == "placeholder" else errors).append(message)
    for name, action in actions.items():
        if wanted is not None and name not in wanted:
            warnings.append(f"에셋 {aid}의 동작 {name}는 그림 방향의 motion.actions.{asset_class}에 없다")
        if not isinstance(action, dict):
            errors.append(f"에셋 {aid}의 동작 {name}은 files와 frames를 가진 객체다")
            continue
        files = action.get("files")
        if not isinstance(files, list) or not files:
            errors.append(f"에셋 {aid}의 동작 {name}에 files가 없다")
            continue
        if _dict(budget).get("kind") == "3d":
            check_model_action(aid, name, files, _list(asset.get("files")), budget, root, errors, warnings, summary)
            continue
        frames = action.get("frames", [1, 1])
        if not (isinstance(frames, list) and len(frames) == 2 and all(_positive_int(f) for f in frames)):
            errors.append(f"에셋 {aid}의 동작 {name}의 frames는 [가로 칸, 세로 칸] 양의 정수다")
            continue
        check_files(aid, f"{aid}/{name}", files, budget, frames, root, errors, warnings, summary)
    return actions


def check_model_action(aid, name, files, asset_files, budget, root, errors, warnings, summary):
    """A 3D action is an animation clip named after the action inside a GLB/glTF (or code that plays it)."""
    for rel in files:
        path = inside(root, rel)
        if path is None:
            errors.append(f"에셋 {aid}의 파일 {rel}이 프로젝트 안의 상대 경로가 아니다")
            continue
        if not path.is_file():
            errors.append(f"에셋 {aid}의 파일 {rel}이 없다")
            continue
        ext = path.suffix.lower()
        if ext in CODE_EXT:
            summary["code_files"].append(f"{aid}/{name}: {rel}")
            continue
        if ext not in MODEL_EXT:
            errors.append(f"에셋 {aid}의 동작 {name}: 3D 동작은 모델 파일(GLB·glTF) 안의 애니메이션이다({rel})")
            continue
        if rel not in asset_files:   # the asset's own files are measured once already
            check_file(aid, rel, path, budget, [1, 1], root, errors, warnings)
        try:
            document, _ = read_gltf(path)
        except (OSError, ValueError, UnicodeDecodeError) as exc:
            errors.append(f"에셋 {aid}의 {rel}을 읽지 못함: {exc}")
            continue
        clips = {_dict(a).get("name") for a in _list(document.get("animations"))}
        if name not in clips:
            errors.append(f"에셋 {aid}의 동작 {name}: {rel}에 이름이 {name}인 애니메이션이 없다")


def check_file(aid, rel, path, budget, frames, root, errors, warnings):
    kind, ext = budget.get("kind"), path.suffix.lower()
    if ext in MODEL_EXT:
        if kind != "3d":
            errors.append(f"에셋 {aid}의 {rel}은 3D 모델인데 예산 {budget.get('asset_class')}은 2d다")
            return
        try:
            triangles, textures, notes, problems = model_stats(path, root)
        except (OSError, ValueError, UnicodeDecodeError) as exc:
            errors.append(f"에셋 {aid}의 {rel}을 읽지 못함: {exc}")
            return
        for note in sorted(set(notes)):
            warnings.append(f"에셋 {aid}의 {rel}: {note}")
        for problem in problems:
            errors.append(f"에셋 {aid}의 {rel}: {problem}")
        if _positive_int(budget.get("max_tris")) and triangles > budget["max_tris"]:
            errors.append(f"에셋 {aid}의 {rel}: 삼각형 {triangles}개가 예산 {budget['max_tris']}개를 넘는다")
        for name, size in textures:
            if size is None:
                warnings.append(f"에셋 {aid}의 {rel}: 텍스처 {name}의 크기를 읽지 못했다")
            elif _positive_int(budget.get("texture_px")) and max(size) > budget["texture_px"]:
                errors.append(f"에셋 {aid}의 {rel}: 텍스처 {name} {size[0]}x{size[1]}가 예산 {budget['texture_px']}px를 넘는다")
        return
    if ext not in IMAGE_EXT:
        warnings.append(f"에셋 {aid}의 {rel}: 이 형식({ext or '확장자 없음'})은 크기를 보지 않는다")
        return
    size = file_image_size(path)
    if size is None:
        warnings.append(f"에셋 {aid}의 {rel}: 이미지 크기를 읽지 못했다")
        return
    if kind == "3d":
        if _positive_int(budget.get("texture_px")) and max(size) > budget["texture_px"]:
            errors.append(f"에셋 {aid}의 {rel}: 텍스처 {size[0]}x{size[1]}가 예산 {budget['texture_px']}px를 넘는다")
        return
    target = budget.get("size_px")
    if not (isinstance(target, list) and len(target) == 2 and all(_positive_int(t) for t in target)):
        return
    if size[0] % frames[0] or size[1] % frames[1]:
        errors.append(f"에셋 {aid}의 {rel}: {size[0]}x{size[1]}가 frames {frames[0]}x{frames[1]}로 나뉘지 않는다")
        return
    frame = (size[0] // frames[0], size[1] // frames[1])
    if frame[0] > target[0] or frame[1] > target[1]:
        errors.append(f"에셋 {aid}의 {rel}: 한 칸 {frame[0]}x{frame[1]}가 예산 {target[0]}x{target[1]}보다 크다")
    elif tuple(frame) != tuple(target):
        warnings.append(f"에셋 {aid}의 {rel}: 한 칸 {frame[0]}x{frame[1]}가 예산 {target[0]}x{target[1]}보다 작다(화면에서 늘어난다)")


def credits(data):
    """Markdown lines for assets that need a credit or came from someone else."""
    lines = ["# 에셋 출처", ""]
    for asset in map(_dict, _list(_dict(data).get("assets"))):
        if asset.get("status") == "planned" or asset.get("route") == "made" and not _text(_dict(asset.get("license")).get("credit")):
            continue
        source, license_ = _dict(asset.get("source")), _dict(asset.get("license"))
        credit = license_.get("credit") or source.get("author")
        parts = [str(credit), str(license_.get("name", ""))]
        if _text(source.get("url")):
            parts.append(source["url"])
        lines.append(f"- {asset.get('id')}: " + " · ".join(p for p in parts if p))
    return "\n".join(lines) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ledger", help="asset ledger JSON (art/assets.json)")
    parser.add_argument("--project", help="game project folder; default is the folder above the ledger's folder")
    parser.add_argument("--release", action="store_true", help="also fail on anything not approved")
    parser.add_argument("--credits", help="write a Markdown credits list to this path")
    args = parser.parse_args(argv)
    path = Path(args.ledger)
    root = Path(args.project) if args.project else path.resolve().parent.parent
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"result": "FAIL", "errors": [f"읽지 못함: {exc}"], "warnings": []}, ensure_ascii=False))
        return 1
    errors, warnings, summary = check(data, root, args.release)
    if args.credits:
        Path(args.credits).write_text(credits(data), encoding="utf-8")
    result = {"result": "FAIL" if errors else "PASS", "errors": errors, "warnings": warnings, "summary": summary}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
