import hashlib
import io
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import release_update
import update


class TestReleases(unittest.TestCase):
    def test_install_and_digest(self):
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            files=['bin/Mayhem.exe','bin/app/data.js','bin/app/index.html','bin/tools/update.py']
            archive=root/'update.zip'
            with zipfile.ZipFile(archive,'w') as z:
                z.writestr('bin/version.txt','1.1.0')
                for filename in files:
                    z.writestr(filename,'mock')
            data=archive.read_bytes()
            digest='sha256:'+hashlib.sha256(data).hexdigest()
            with self.assertRaises(ValueError):
                release_update.unpack(archive,root/'bad','1.1.0','sha256:'+'a'*64)
            self.assertFalse((root/'bad').exists())
            with self.assertRaises(ValueError):
                release_update.unpack(archive,root/'bad','1.4.0',digest)
            asset=release_update.ASSET
            url=f'https://github.com/{release_update.REPO}/releases/download/v1.1.0/{asset}'
            record={'tag_name':'v1.1.0','draft':False,'prerelease':False,
                    'assets':[{'name':asset,'browser_download_url':url,'size':len(data),'digest':digest}]}
            stream=io.BytesIO(data)
            stream.geturl=lambda:url
            (root/'bin').mkdir()
            (root/'bin/version.txt').write_text('1.0.0')
            with patch.object(release_update,'ROOT',root/'bin'),patch.dict(os.environ,ARAM_PORTABLE=tmp),\
                    patch.object(release_update.urllib.request,'urlopen',side_effect=[
                        io.BytesIO(json.dumps(record).encode()), stream]):
                release_update.stage()
            self.assertEqual((root/'active.txt').read_text(),'1.1.0')
            self.assertTrue((root/'versions/1.1.0/bin/Mayhem.exe').is_file())
            self.assertEqual((root/'bin/version.txt').read_text(),'1.0.0')

    def test_reject_unsafe_path(self):
        with TemporaryDirectory() as tmp:
            archive=Path(tmp)/'bad.zip'
            with zipfile.ZipFile(archive,'w') as z:
                z.writestr('../outside','x')
            digest='sha256:'+hashlib.sha256(archive.read_bytes()).hexdigest()
            with self.assertRaises(ValueError):
                release_update.unpack(archive,Path(tmp)/'folder','1.0.0',digest)
            self.assertFalse((Path(tmp)/'outside').exists())

    def test_data_decisions(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/'data.js'
            path.write_text('globalThis.ARAM = {"version":"16.24.1","sources":{"sequence":1}};\n')
            original=path.read_bytes()
            data={'hex':{'patch':'16.24'},'index':{'latestPatch':'26.24'},
                  'versions':['16.24.1'],'hero_bundled':{'patch':'16.24'}}
            with patch.object(update,'APP',Path(tmp)),patch.object(update,'batch'),\
                    patch.object(update,'read',side_effect=data.get),patch.object(update,'fingerprint') as fingerprint,\
                    patch.object(update,'download_data') as fetch,patch.object(update,'download_art'),\
                    patch.object(update,'build') as publish:
                fingerprint.return_value={'sequence':1}
                self.assertEqual(update.sync(),0)
                publish.assert_not_called()
                data['index']['latestPatch']='26.25'
                self.assertEqual(update.sync(),20)
                self.assertEqual(path.read_bytes(),original)
                data['index']['latestPatch']='26.24'
                fingerprint.return_value={'sequence':2}
                fetch.side_effect=TimeoutError
                with self.assertRaises(TimeoutError):
                    update.sync()
                publish.assert_not_called()
                self.assertEqual(path.read_bytes(),original)
                fetch.side_effect=None
                self.assertEqual(update.sync(),10)
                publish.assert_called_once()


if __name__=='__main__':
    unittest.main()
