from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]

class StaticTests(unittest.TestCase):
    def test_relative_assets_exist(self):
        html = (ROOT/'public/index.html').read_text(encoding='utf-8')
        for path in re.findall(r'(?:src|href)="(\./[^"]+)"', html):
            self.assertTrue((ROOT/'public'/path.split('?')[0]).exists(), path)
        self.assertNotIn('authDialog', html)
        self.assertNotIn('signin', html)

    def test_no_gpu_or_transcript_storage(self):
        js = (ROOT/'public/app.js').read_text(encoding='utf-8')
        for forbidden in ['navigator.gpu', 'localStorage', 'sessionStorage', 'document.cookie', 'GEMINI_API_KEY']:
            self.assertNotIn(forbidden, js)

    def test_deployment_only_uploads_public(self):
        workflow = (ROOT/'.github/workflows/pages.yml').read_text(encoding='utf-8')
        self.assertIn('path: public', workflow)
        self.assertIn('actions/deploy-pages@v5.0.1', workflow)

if __name__ == '__main__': unittest.main()
