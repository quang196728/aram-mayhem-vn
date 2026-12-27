"""Download public snapshots and original static game assets. Python 3.10+."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import hashlib
import json
import os
import re
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
APP, CACHE = ROOT / "app", Path(os.environ.get("ARAM_DATA_CACHE", ROOT / ".cache"))
ARAM = "https://arammayhem.com/data/v1/"
HEX = "https://raw.githubusercontent.com/czgreat/aramhex-data/main/"
DD = "https://ddragon.leagueoflegends.com/"
CD = "https://raw.communitydragon.org/"
UA = "ARAM-VN/1.0 (non-commercial build)"
SKINS = {"Yasuo": 55}


def get(url, path, sha=None, refresh=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not refresh and path.is_file():
        if not sha or hashlib.sha256(path.read_bytes()).hexdigest() == sha:
            return
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as response:
                body = response.read()
            if sha and hashlib.sha256(body).hexdigest() != sha:
                raise ValueError(f"Sai mã kiểm tra của {path.name}")
            if path.suffix == ".json":
                json.loads(body)
            elif path.suffix in (".jpg", ".png") and not body.startswith((b"\xff\xd8", b"\x89PNG")):
                raise ValueError(f"Dữ liệu ảnh không hợp lệ {url}")
            tmp = path.with_suffix(path.suffix + ".download")
            tmp.write_bytes(body)
            tmp.replace(path)
            return
        except Exception:
            if attempt == 2:
                raise
            time.sleep(1 + attempt)


def batch(entries):
    errors = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        jobs = {pool.submit(get, *row): row[0] for row in entries}
        for n, job in enumerate(as_completed(jobs), 1):
            try:
                job.result()
            except Exception as error:
                errors.append(jobs[job])
                print(error, jobs[job], flush=True)
            if n % 100 == 0:
                print(f"{n}/{len(jobs)}", flush=True)
    if errors:
        raise RuntimeError(f"Không tải được {len(errors)} tệp. Chạy lại để tiếp tục.")


def read(name):
    return json.loads((CACHE / f"{name}.json").read_bytes())


def download_data(refresh=False):
    batch([(HEX + "latest.json", CACHE / "hex.json", None, refresh),
           (ARAM + "index.json", CACHE / "index.json", None, refresh),
           (DD + "api/versions.json", CACHE / "versions.json", None, refresh)])
    meta, index = read("hex"), read("index")
    patch = meta["patch"]
    if not re.fullmatch(r"\d+\.\d+", patch) or meta["mode"] != "normal":
        raise ValueError("Hãy kiểm tra phiên bản và chế độ chơi của AramHex.")
    version = next(v for v in read("versions") if v.startswith(patch + "."))
    if not re.fullmatch(r"\d+\.\d+\.\d+", version) or meta["path"] != "patches/" + patch + "/normal":
        raise ValueError("Đường dẫn dữ liệu không hợp lệ.")
    cd = CD + patch + "/"
    dd = DD + f"cdn/{version}/data/vi_VN/"
    old = (CACHE / "snapshot.txt").read_text() if (CACHE / "snapshot.txt").is_file() else ""
    static_changed = refresh or not old.endswith("|" + version)
    refresh = refresh or old != index["releaseId"] + "|" + version
    files = [(HEX + meta["path"] + "/" + name + ".json", CACHE / f"{name}.json",
              meta["files"][name + ".json"]["sha256"]) for name in
             ("heroes", "hero_augments", "augments", "core_builds", "hero_spells",
              "hero_item_recommendations", "item_metadata", "hero_augment_items", "meta")]
    for band in ("casual", "mid", "high"):
        for name in ("heroes", "hero_augments", "hero_spells"):
            key = f"bands/{band}/{name}.json"
            files.append((HEX + meta["path"] + "/" + key, CACHE / key, meta["files"][key]["sha256"]))
    files.extend((ARAM + f"latest/{name}.json", CACHE / f"latest/{name}.json", None, refresh)
                 for name in ("champions", "augments", "combos", "items"))
    files.extend((dd + f"{name}.json", CACHE / f"{name}.json", None, static_changed)
                 for name in ("championFull", "item", "summoner"))
    for name, url in {
        "cdaug": cd + "plugins/rcp-be-lol-game-data/global/vi_vn/v1/cherry-augments.json",
        "mode": cd + "game/maps/modespecificdata/kiwi.bin.json",
        "vi": cd + "game/vi_vn/data/menu/en_us/lol.stringtable.json",
        "hero_bundled": "https://raw.githubusercontent.com/czgreat/aramhex/main/lolhex/data/hero_bundled.json",
    }.items():
        files.append((url, CACHE / (name + ".json"), None, refresh if name == "hero_bundled" else static_changed))
    batch(files)
    for name in ("champions", "augments", "combos", "items"):
        if read("latest/" + name)["meta"]["releaseId"] != index["releaseId"]:
            raise ValueError("Dữ liệu ARAM Mayhem thay đổi khi tải. Chạy lại với --refresh.")
    if read("hero_bundled")["patch"] != patch or read("championFull")["version"] != version:
        raise ValueError("Phiên bản tướng và dữ liệu trận đấu chưa đồng bộ.")
    (CACHE / "snapshot.txt").write_text(index["releaseId"] + "|" + version)


def download_art():
    heroes = read("championFull")
    version = heroes["version"]
    patch = read("hex")["patch"]
    base = DD + "cdn/" + version + "/img/"
    files = {}
    for name, hero in heroes["data"].items():
        hero_id = hero["key"]
        files[f"portraits/{hero_id}.png"] = base + "champion/" + hero["image"]["full"]
        skin = SKINS.get(name, 0)
        files[f"splash/{hero_id}.jpg"] = DD + f"cdn/img/champion/splash/{name}_{skin}.jpg"
        for spell in hero["spells"]:
            sprite = spell["image"]["sprite"]
            files["spells/" + sprite] = base + "sprite/" + sprite
    for spell in read("summoner")["data"].values():
        if int(spell["key"]) < 40:
            files["spells/" + spell["key"] + ".png"] = base + "spell/" + spell["image"]["full"]
    read_items = read("item")["data"]
    for key in read("item_metadata"):
        files[f"items/{key}.png"] = base + "item/" + read_items[key]["image"]["full"]
    ids = set(read("augments")) | {"1337"}
    for row in read("cdaug"):
        if str(row["id"]) in ids:
            url = row["augmentLargeIconPath"].lower().split("/lol-game-data/assets/")[-1]
            files[f"augments/{row['id']}.png"] = CD + patch + "/game/" + url
    folder = APP / "art" / version
    for name in files:
        if not re.fullmatch(r"[a-z]+/[a-zA-Z0-9_]+\.(jpg|png)", name):
            raise ValueError("Tên ảnh không hợp lệ")
    batch([(url, folder / name) for name, url in files.items()])


if __name__ == "__main__":
    import sys
    download_data("--refresh" in sys.argv)
    download_art()
