import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { brandArtwork } from '../public/js/brand-artwork.mjs';

test('the brand registry references only bundled raster images', () => {
  const directory = new URL('../public/assets/logos/', import.meta.url);
  const files = Object.values(brandArtwork).flatMap(({file, dark}) => dark ? [file, dark] : [file]);
  assert.deepEqual([...new Set(files)].sort(),
    readdirSync(directory).filter(file => /\.(png|webp|svg)$/.test(file)).sort());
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

test('Windsurf and Devin use distinct artwork in the shared provider tile', () => {
  const directory = new URL('../public/assets/logos/', import.meta.url);
  const logo = file => readFileSync(new URL(file, directory));
  assert.notDeepEqual(logo(brandArtwork.windsurf.file), logo(brandArtwork.devin.file));
  assert.notDeepEqual(logo(brandArtwork.windsurf.file), logo(brandArtwork.windsurf.dark));
});
