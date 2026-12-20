import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/library-search-journey.md');
const libraryPath = resolve(root, 'apps/listener/src/Library.tsx');
const catalogPath = resolve(root, 'apps/listener/src/useCatalog.ts');
const artistPath = resolve(root, 'apps/listener/src/ArtistCard.tsx');
const sourceCheckout = existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && !sourceCheckout && 'Library search journey is checked on a full checkout';
const skipSources = (!existsSync(libraryPath) || !existsSync(catalogPath) || !existsSync(artistPath)) && !sourceCheckout
  && 'Listener TSX inventory is checked on a full checkout';

function loadDoc() {
  return readFileSync(docPath, 'utf8');
}

test('library search journey walks one filtered query through required views and states', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    'filtered query',
    'list',
    'artist',
    'map',
    'edition comparison',
    'empty results',
    'prior item',
    'album grid',
    'grouped artist',
    'genre map',
    'incomplete library',
    'inspect',
    'play now',
    'queue after this album',
    'identical names',
    'zero results',
    'partial results',
    'clear filters',
    'removed album',
    'Back',
    'virtualized row',
    'non-drag'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});

test('inspect, play and queue stay separate, and a silent pressing change is refused', {skip: skipDoc}, () => {
  const doc = loadDoc();
  assert.match(doc, /Do not silently choose a different pressing/);
  assert.match(doc, /observed/i);
  assert.match(doc, /proposed/i);
});

test('production library sources stay the inventory inputs', {skip: skipSources}, () => {
  const library = readFileSync(libraryPath, 'utf8');
  const catalog = readFileSync(catalogPath, 'utf8');
  const artist = readFileSync(artistPath, 'utf8');
  assert.match(library, /Search your music/);
  assert.match(library, /Artist cards/);
  assert.match(library, /All albums/);
  assert.match(library, /Clear filters/);
  assert.match(library, /No records match these filters. Try clearing one./);
  assert.match(catalog, /loading library|setLoading/);
  assert.match(artist, /This does not start playback/);
});
