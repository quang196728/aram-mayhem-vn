"""Reproducible Windows x64 ZIP and standalone launcher. No administrator rights needed."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import os
import zipfile

from sources import ROOT, APP, CACHE, get

OUT=ROOT/"dist"
BASE=OUT/"portable"
BIN=BASE/"bin"
VERSION=json.loads((ROOT/'package.json').read_text(encoding='utf-8-sig'))['version']
CSC=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
NUGET="https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg"
EMBED="https://www.python.org/ftp/python/3.13.9/python-3.13.9-embed-amd64.zip"
DEPS={
    'webview.zip':(NUGET,'5ea526bbd728adda0da4d31219267e96460494a427e4894c4e09d9f320f4b9aa'),
    'embed.zip':(EMBED,'91d828c2da3a029b41699e918674a0cb379c02cf20dab9c501306885f837402a')
}


def compile_cs(sources,target,refs,extra=()):
    if isinstance(sources,str):
        sources=[sources]
    inputs=[str(ROOT/'windows'/s) for s in sources]+[str(CACHE/'version.cs')]
    cmd=[str(CSC),'/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+',
         '/out:'+str(target),'/win32icon:'+str(ROOT/'windows'/'mayhem.ico')]
    subprocess.run(cmd+['/r:'+str(r) for r in refs]+list(extra)+inputs,check=True,cwd=ROOT)


def build():
    for file,(url,sha) in DEPS.items():
        get(url,CACHE/file,sha)
    (BIN/'tools').mkdir(exist_ok=True,parents=True)
    for src in ['descriptions.py','sources.py','update.py','release_update.py','build_data.py']:
        shutil.copy2(ROOT/'tools'/src,BIN/'tools'/src)
    (BIN/'version.txt').write_text(VERSION,encoding='ascii')
    with zipfile.ZipFile(CACHE/'webview.zip') as z:
        libs=['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll']
        for f in libs:
            (BIN/f).write_bytes(z.read('lib/net462/'+f))
        (BIN/'WebView2Loader.dll').write_bytes(z.read('runtimes/win-x64/native/WebView2Loader.dll'))
        (BIN/'WebView2-LICENSE.txt').write_bytes(z.read('LICENSE.txt'))
    with zipfile.ZipFile(CACHE/'embed.zip') as z:
        z.extractall(BIN/'python')
    (BIN/'python'/'python313._pth').write_text('python313.zip\n.\n../tools\n',encoding='ascii')
    (CACHE/'version.cs').write_text('[assembly: System.Reflection.AssemblyVersion("'+VERSION+'")]\n'
        '[assembly: System.Reflection.AssemblyProduct("ARAM Mayhem VN")]\n',encoding='utf-8')
    metadata = Path(os.environ["WINDIR"]) / "System32/WinMetadata"
    winrt = [CSC.parent / dll for dll in ("System.Runtime.WindowsRuntime.dll", "System.Runtime.dll",
                                          "System.Runtime.InteropServices.WindowsRuntime.dll")]
    winrt += [metadata / ("Windows." + name + ".winmd") for name in
              ("Media", "Foundation", "Globalization", "Graphics", "Storage", "Networking", "Security")]
    compile_cs(["Mayhem.cs","Preferences.cs","LiveClient.cs","MatchHistory.cs","CardBadges.cs","CardOcr.cs","LeagueEvents.cs","FrameGrabber.cs","LatencyTest.cs"],BIN/'Mayhem.exe',
               ['System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll',
                'System.Web.Extensions.dll']+winrt+[BIN/f for f in libs])
    launcher_refs=['System.dll','System.Windows.Forms.dll','System.IO.Compression.dll',
                   'System.IO.Compression.FileSystem.dll']
    compile_cs('Launcher.cs',BASE/'ARAM-Mayhem-VN.exe',launcher_refs)
    version=json.loads((APP/'data.js').read_text(encoding='utf-8').split(' = ',1)[1].strip().removesuffix(';'))['version']
    for src in APP.rglob('*'):
        rel=src.relative_to(APP)
        if not src.is_file() or (rel.parts[0]=='art' and rel.parts[1]!=version):
            continue
        dst=BIN/'app'/rel
        dst.parent.mkdir(exist_ok=True,parents=True)
        if not dst.exists() or src.stat().st_mtime_ns!=dst.stat().st_mtime_ns:
            shutil.copy2(src,dst)
    for doc in ('HUONG-DAN.txt','NOTICE.md'):
        if (ROOT/doc).exists():shutil.copy2(ROOT/doc,BASE/doc)
    asset=OUT/'ARAM-Mayhem-VN-win-x64.zip'
    with zipfile.ZipFile(asset,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for f in BASE.rglob('*'):
            if f.is_file() and f.name not in ['pending.txt','active.txt'] and '__pycache__' not in f.parts:
                z.write(f,f.relative_to(BASE).as_posix())
    compile_cs('Launcher.cs',OUT/'ARAM-Mayhem-VN.exe',launcher_refs,['/resource:'+str(asset)+',Payload'])
    artifacts=[asset,OUT/'ARAM-Mayhem-VN.exe']
    sums=[hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.name for f in artifacts]
    (OUT/'SHA256SUMS.txt').write_text('\n'.join(sums)+'\n',encoding='ascii')
    print('\n'.join(sums))


if __name__=='__main__':
    build()
