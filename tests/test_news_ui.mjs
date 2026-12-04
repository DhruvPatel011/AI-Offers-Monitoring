import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { validCatalog } from '../public/js/catalog.mjs';
import { featuredNews, hasNewsDetails, indiaNews, newsDay, newsHref, newsProvider, newsRank, newsTime, newsTimestamp } from '../public/js/news-data.mjs';

const snapshot = JSON.parse(readFileSync(new URL('../public/data/news.json', import.meta.url), 'utf8'));

test('News accepts both exact and day-only evidence and rejects unsafe related resources', () => {
  assert.equal(validCatalog(snapshot, 'news'), true);
  assert.ok(snapshot.feeds.length >= 20);
  const article = snapshot.records.find(item => item.topic === 'Deprecations' && item.event);
  assert.ok(article);
  assert.equal(hasNewsDetails(article), true);
  assert.equal(validCatalog({...snapshot, records:[{...article, event:{date:'2026-02-30', label:'Retirement'}}]}, 'news'), false);
  assert.equal(validCatalog({...snapshot, records:[{...article, links:[{label:'Unsafe',href:'javascript:void(0)'}]}]}, 'news'), false);
  assert.equal(validCatalog({...snapshot, records:[{...article, id:'news-legacy', event:null, topic:null, summary:null}]}, 'news'), true);
  assert.equal(newsDay('2026-12-01T22:00:00Z'), '2026-12-02');
  assert.equal(newsHref(article.id), '#/news?article=' + article.id);
});

test('News ranks exact headlines and features distinct providers using explicit topics', () => {
  const latest = Date.parse(snapshot.checked);
  const first = featuredNews(snapshot.records, latest);
  assert.ok(first.length > 0 && first.length <= 3);
  assert.equal(new Set(first.map(item => item.provider)).size, first.length);
  assert.ok(first.every(item => Date.parse(item.published) <= latest));
  const launch = snapshot.records.find(item => item.published === '2025-12-10');
  assert.ok(indiaNews(launch));
  assert.equal(newsRank(launch, launch.title), 0);
  assert.ok(Number.isFinite(newsRank(launch, 'India NotebookLM')));
  assert.equal(newsRank(launch, 'unrelated capability'), Infinity);
  assert.equal(newsProvider('GitHub Copilot'), 'GitHub');
});

test('News timestamps show the India date and preserve date-only evidence', () => {
  assert.match(newsTimestamp('2026-12-01T22:00:00Z'), /^02\/12\/2026, 3:30\s*am IST$/i);
  assert.equal(newsTimestamp('2026-12-01'), '01/12/2026');
  assert.equal(newsTime('2026-12-01'), '');
});
