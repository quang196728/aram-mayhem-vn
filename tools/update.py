"""Synchronize local stats without accepting executable code from data sources."""
import json
import sys
import traceback
from release_update import stage

from sources import ARAM, HEX, DD, APP, CACHE, batch, read, download_art, download_data
from build_data import fingerprint, build


def sync(force=False):
    installed = (APP / 'data.js').read_text(encoding='utf-8')
    current = json.loads(installed.split(' = ', 1)[1].strip().removesuffix(';'))
    batch([(HEX + "latest.json", CACHE / "hex.json", None, True),
           (ARAM + "index.json", CACHE / "index.json", None, True),
           (DD + "api/versions.json", CACHE / "versions.json", None, True),
           ("https://raw.githubusercontent.com/czgreat/aramhex/main/lolhex/data/hero_bundled.json",
            CACHE / "hero_bundled.json", None, True)])
    meta, index = read("hex"), read("index")
    patch = meta['patch']
    major, minor = map(int, patch.split('.'))
    version = next((v for v in read('versions') if v.startswith(patch + '.')), None)
    if (not version or index['latestPatch'] != f'{major+10}.{minor}'
            or read("hero_bundled")["patch"] != patch
            or tuple(map(int, version.split('.'))) < tuple(map(int, current['version'].split('.')))):
        return 20
    if not force and current.get('sources') == fingerprint(meta,index,version):
        return 0
    download_data(force)
    download_art()
    build()
    return 10


if __name__ == '__main__':
    try:
        CACHE.mkdir(parents=True,exist_ok=True)
        try:
            stage()
            (CACHE / 'release-error.txt').unlink(missing_ok=True)
        except Exception:
            (CACHE / 'release-error.txt').write_text(traceback.format_exc(),encoding='utf-8')
        sys.exit(sync('--force' in sys.argv))
    except Exception:
        CACHE.mkdir(parents=True,exist_ok=True)
        (CACHE / 'update-error.txt').write_text(traceback.format_exc(),encoding='utf-8')
        sys.exit(1)
