import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { brandArtwork, brandIllustrations, defaultBrandIllustration } from '../public/js/brand-artwork.mjs';
import { providerMark, recordMark } from '../public/js/brand.mjs';

test('the brand registry references only bundled raster images', () => {
  const directory = new URL('../public/assets/logos/', import.meta.url);
  const files = [...Object.values(brandArtwork).flatMap(({file, dark}) => dark ? [file, dark] : [file]),
    ...brandIllustrations.values(), defaultBrandIllustration];
  assert.deepEqual([...new Set(files)].sort(),
    readdirSync(directory).filter(file => /\.(png|webp|svg)$/i.test(file)).sort());
  for (const file of files) {
    assert.match(file, /^[a-z0-9-]+\.(png|webp)$/);
    const data = readFileSync(new URL(file, directory));
    if (file.endsWith('.png')) assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    else {
      assert.equal(data.subarray(0, 4).toString('ascii'), 'RIFF');
      assert.equal(data.subarray(8, 12).toString('ascii'), 'WEBP');
    }
  }
});

function mockDocument(t) {
  globalThis.document = {
    createElement(tag) {
      const listeners = new Map();
      return { tag, children: [], dataset: {}, classList: new Set(), append(...children) {
        for (const child of children) child.parent = this;
        this.children.push(...children);
      }, setAttribute() {}, addEventListener(event, listener) {
        listeners.set(event, listener);
      }, dispatchEvent(event) {
        listeners.get(event.type)?.();
      }, remove() {
        this.parent.children = this.parent.children.filter(child => child !== this);
      } };
    }
  };
  t.after(() => { delete globalThis.document; });
}

test('aliases, offer partners and model families resolve to the intended identities', t => {
  mockDocument(t);
  const keys = mark => mark.children.map(slot => slot.dataset.brand);
  const item = (provider, title, fields = {}) => ({provider, title, ...fields});
  assert.deepEqual(keys(providerMark('  SHADCN / UI  ')), ['shadcnui']);
  assert.deepEqual(keys(providerMark('OpenAI / ChatGPT')), ['openai']);
  assert.deepEqual(keys(recordMark('offers', item('Airtel / Adobe', 'Airtel Adobe Express Premium'))), ['airtel', 'adobe-express']);
  assert.deepEqual(keys(recordMark('offers', item('Jio', 'Canva Pro with Jio'))), ['jio', 'canva']);
  assert.deepEqual(keys(recordMark('offers', item('Jio / Gemini', 'Jio Xiaomi Google AI Pro'))), ['jio', 'gemini', 'xiaomi']);
  assert.deepEqual(keys(recordMark('models', item('GOOGLE', 'Carbon', {family: 'Gemini 4'}))), ['gemini']);
  assert.deepEqual(keys(recordMark('models', item('Google', 'Gemma 3'))), ['google']);
  assert.deepEqual(keys(recordMark('news', item('GitHub', 'Using Copilot in your editor'))), ['github-copilot']);
});

test('project artwork is shared across surfaces and missing art keeps a quiet fallback', t => {
  mockDocument(t);
  for (const [group, id, provider, file] of [
    ['tools', 'lightrag', 'HKUDS', 'lightrag.png'],
    ['tools', 'sadtalker', 'OpenTalker', 'sadtalker.png'],
    ['tools', 'llama-cpp', 'ggml-org', 'llamacpp.webp'],
    ['developer', 'playwright-mcp', 'Microsoft', 'playwright.png']
  ]) {
    const slot = recordMark(group, {id, provider, title: id}).children[0];
    assert.ok(slot.children.some(child => child.tag === 'img' &&
      new URL(child.src).pathname.endsWith('/public/assets/logos/' + file)), id);
  }
  const whisper = recordMark('tools', {id: 'whisper-cpp', provider: 'ggml-org', title: 'Whisper.cpp'}).children[0];
  assert.equal(whisper.dataset.brand, 'whispercpp');
  assert.ok(whisper.children.find(child => child.tag === 'img').src.endsWith('/illustration-audio.png'));
});

test('owner-supplied artwork takes precedence over the local pictograms', t => {
  mockDocument(t);
  for (const [mark, file] of [
    [recordMark('offers', {provider: 'Airtel / Adobe', title: 'Airtel Adobe Express Premium'}), 'adobe.png'],
    [providerMark('Adobe Firefly'), 'adobe-firefly.png'],
    [providerMark('Claude'), 'claude.png'],
    [providerMark('Claude Code'), 'claude.png'],
    [providerMark('Anthropic'), 'anthropic.png'],
    [providerMark('Microsoft'), 'microsoft.png'],
    [providerMark('Cloudflare'), 'cloudflare.png']
  ]) {
    const image = mark.children.at(-1).children.find(child => child.tag === 'img');
    assert.ok(!image.classList.has('brand-logo-illustration'));
    assert.ok(image.src.endsWith('/' + file), file);
  }
});

test('missing and failed brand images use local pictograms', t => {
  mockDocument(t);
  const unknown = providerMark('Unknown provider').children[0].children.find(child => child.tag === 'img');
  assert.ok(unknown.classList.has('brand-logo-illustration'));
  assert.ok(unknown.src.endsWith('/illustration-general.png'));
  const airtel = providerMark('Airtel').children[0];
  const image = airtel.children.find(child => child.tag === 'img');
  assert.ok(image.src.endsWith('/airtel.png'));
  image.dispatchEvent(new Event('error'));
  assert.ok(airtel.children.find(child => child.tag === 'img').src.endsWith('/illustration-general.png'));
  const claude = providerMark('Claude').children[0];
  claude.children.find(child => child.tag === 'img').dispatchEvent(new Event('error'));
  assert.ok(claude.children.find(child => child.tag === 'img').src.endsWith('/illustration-chat.png'));
});

test('Windsurf and Devin use distinct artwork in the shared provider tile', () => {
  const directory = new URL('../public/assets/logos/', import.meta.url);
  const logo = file => readFileSync(new URL(file, directory));
  assert.notDeepEqual(logo(brandArtwork.windsurf.file), logo(brandArtwork.devin.file));
  assert.notDeepEqual(logo(brandArtwork.windsurf.file), logo(brandArtwork.windsurf.dark));
});
