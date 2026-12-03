"""Rebuild the two dependency-free starter archives shipped in Developer."""

from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

DOWNLOADS = Path(__file__).resolve().parents[1] / 'public/downloads/developer'
DOCS = ('AGENTS.md', 'Design.md', 'PROJECT_BLUEPRINT.md', 'MEMORY.md', 'TASKS.md', 'CHANGELOG.md', 'SKILL.md')
STARTERS = {
    'static-web-starter.zip': {
        'README.md': '# Static web starter\n\nRun `python -m http.server 8000 --directory public` and open http://localhost:8000.\n'
                     '\nThe Vercel configuration serves the public directory. Replace the starter text and document your design decisions.\n',
        'public/index.html': '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n'
                             '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
                             '<title>Static web starter</title>\n<main><h1>Static web starter</h1>'
                             '<p>Replace this page with your project’s first workflow.</p></main>\n</html>\n',
        'vercel.json': '{"framework":null,"outputDirectory":"public"}\n',
    },
    'python-cli-starter.zip': {
        'README.md': '# Python CLI starter\n\nRun `python app.py Ada`. Verify the starter with `python -m unittest -v`.\n'
                     '\nReplace the example command and document how to test the first real workflow.\n',
        'app.py': '"""A dependency-free CLI entry point."""\n\nimport argparse\n\n\ndef greet(name):\n'
                  '    return f"Hello, {name}!"\n\n\nif __name__ == "__main__":\n'
                  '    parser = argparse.ArgumentParser(description="Greet someone")\n'
                  '    parser.add_argument("name")\n    print(greet(parser.parse_args().name))\n',
        'test_app.py': 'import unittest\n\nfrom app import greet\n\n\nclass GreetTests(unittest.TestCase):\n'
                       '    def test_greet(self):\n        self.assertEqual(greet("Ada"), "Hello, Ada!")\n',
    },
}


if __name__ == '__main__':
    documents = {name if name != 'SKILL.md' else 'skills/static-site-regression/SKILL.md':
                 (DOWNLOADS / name).read_text(encoding='utf-8-sig') for name in DOCS}
    for filename, files in STARTERS.items():
        with ZipFile(DOWNLOADS / filename, 'w') as archive:
            for name, content in sorted({**documents, **files}.items()):
                archive.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED)
