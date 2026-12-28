"""Collect negative reference icons for ARAM stat shards at build/test time."""
from pathlib import Path
import re
import json
from sources import CD, CACHE, batch, get, read


def fetch():
    patch = read("hex")["patch"]
    if not re.fullmatch(r"\d+\.\d+", patch):
        raise ValueError("Sai phiên bản dữ liệu")
    folder = CACHE / "anvils"
    base = CD + patch + "/game/"
    meta = folder / ("statanvils-" + patch + ".json")
    get(base + "maps/modespecificdata/statanvils.bin.json", meta)
    catalog = json.loads(meta.read_bytes())
    paths = {a['AugmentLargeIconPath'].lower().removesuffix('.tex') + '.png'
             for k, a in catalog.items() if isinstance(a, dict) and 'ARAM_' in k
             and a.get('__type') == 'AnvilData' and a.get('AugmentLargeIconPath')}
    if not paths or any(not re.fullmatch(r'assets/[a-z0-9_/]+\.png', name) for name in paths):
        raise ValueError("Thiếu ảnh mảnh chỉ số")
    batch([(base + name, folder / patch / Path(name).name) for name in sorted(paths)])
    (folder / "files.json").write_text(json.dumps({
        "patch": patch, "names": sorted(Path(p).name for p in paths)
    }), encoding='utf-8')
    print("Stat shard reference icons", len(paths), patch)


if __name__ == "__main__":
    fetch()
