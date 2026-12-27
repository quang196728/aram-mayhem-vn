"""Stage an official GitHub release independently of the statistics update."""
from pathlib import Path
import hashlib
import json
import os
import re
import tempfile
import urllib.request
import zipfile

from sources import ROOT, UA

REPO = "quang196728/aram-mayhem-vn"
ASSET = "ARAM-Mayhem-VN-win-x64.zip"
LIMIT = 128 * 1024 * 1024


def version(text):
    if not re.fullmatch(r"\d{1,4}\.\d{1,4}\.\d{1,4}",text):
        raise ValueError("Mã phiên bản không hợp lệ")
    return tuple(map(int,text.split(".")))


def unpack(archive, folder, ver, expected):
    if not re.fullmatch(r"sha256:[a-f0-9]{64}",expected):
        raise ValueError("Bản phát hành thiếu SHA-256")
    if "sha256:"+hashlib.sha256(archive.read_bytes()).hexdigest()!=expected:
        raise ValueError("Tệp tải về không trùng mã kiểm tra GitHub")
    with zipfile.ZipFile(archive) as z:
        if sum(info.file_size for info in z.infolist())>300*1024*1024:
            raise ValueError("Gói quá lớn")
        for info in z.infolist():
            name=info.filename
            if ('\\' in name or ':' in name or name.startswith('/') or '..' in name.split('/')
                    or not (folder/name).resolve().is_relative_to(folder.resolve())):
                raise ValueError("Đường dẫn không hợp lệ trong gói")
        if z.read('bin/version.txt').decode('utf-8-sig').strip()!=ver:
            raise ValueError("Nhãn phiên bản không khớp")
        for path in ('bin/Mayhem.exe','bin/app/index.html','bin/app/data.js','bin/tools/update.py'):
            if z.getinfo(path).file_size==0:
                raise ValueError("Gói chưa đủ tệp")
        z.extractall(folder)


def stage():
    if not os.environ.get("ARAM_PORTABLE"):
        return
    base=Path(os.environ["ARAM_PORTABLE"]).resolve()
    if not ROOT.resolve().is_relative_to(base):
        raise ValueError("Sai thư mục ứng dụng")
    local=version((ROOT/"version.txt").read_text(encoding='utf-8-sig').strip())
    req=urllib.request.Request(f"https://api.github.com/repos/{REPO}/releases/latest",
        headers={'User-Agent':UA,'Accept':'application/vnd.github+json'})
    with urllib.request.urlopen(req,timeout=12) as r:
        release=json.load(r)
    tag=release['tag_name']
    ver=tag.removeprefix("v")
    if release["draft"] or release["prerelease"] or version(ver)<=local:
        return
    expected_url=f'https://github.com/{REPO}/releases/download/v{ver}/{ASSET}'
    match=next((v for v in release['assets'] if v['name']==ASSET and v['browser_download_url']==expected_url),None)
    if not match or match['size']>LIMIT or not match.get('digest'):
        raise ValueError("Thiếu bản ZIP chính thức")
    dest=base/"versions"/ver
    dest.parent.mkdir(parents=True,exist_ok=True)
    if not dest.exists():
        with tempfile.TemporaryDirectory(dir=dest.parent) as work:
            file=Path(work)/"app.zip"
            with urllib.request.urlopen(urllib.request.Request(expected_url,headers={'User-Agent':UA}),timeout=75) as r:
                if not r.geturl().startswith('https://'):
                    raise ValueError('HTTPS bắt buộc')
                raw=r.read(LIMIT+1)
                if len(raw)!=match["size"]:
                    raise ValueError("Kích thước tệp không khớp")
                file.write_bytes(raw)
            folder=Path(work)/"ready"
            unpack(file,folder,ver,match['digest'])
            folder.rename(dest)
    if (dest/'bin/version.txt').read_text(encoding='utf-8-sig').strip()!=ver:
        raise ValueError("Không thể kích hoạt bản mới")
    pending=base/"active.tmp"
    pending.write_text(ver,encoding='ascii')
    pending.replace(base/"active.txt")
    (ROOT/'pending.txt').write_text(ver,encoding="ascii")
