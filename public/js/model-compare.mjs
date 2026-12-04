import { calendarDate, formatDate } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { downloadText } from './download.mjs';
import { box, button, link, node } from './ui.mjs';
import { modelMark } from './brand.mjs';

export function comparableBenchmarks(records) {
  if (records.length < 2) return [];
  const first = records[0].benchmarks || [];
  return first.map(benchmark => records.map(record => (record.benchmarks || []).find(item =>
    item.name === benchmark.name && item.method === benchmark.method && item.evaluator === benchmark.evaluator)))
    .filter(matches => matches.every(Boolean));
}

export function modelComparisonExport(records) {
  return {
    schema: 1,
    models: records.map(({id,title,provider,access,source,facts}) => ({id,title,provider,access,source,facts})),
    comparableBenchmarks: comparableBenchmarks(records).map(matches => ({
      name: matches[0].name, method: matches[0].method, evaluator: matches[0].evaluator,
      results: matches.map(({score,source}, index) => ({id:records[index].id,score,source}))
    }))
  };
}

export function openModelComparison(records, trigger) {
  const table = node('table');
  const head = node('thead');
  const row = node('tr');
  const specification = node('th', '', 'Specification');
  specification.scope = 'col';
  row.append(specification);
  for (const item of records) {
    const th = node('th');
    th.scope = 'col';
    th.append(box('provider', modelMark(item), node('span', '', item.title)));
    row.append(th);
  }
  head.append(row);
  const body = node('tbody');
  function add(label, values) {
    const tr = node('tr');
    const th = node('th', '', label);
    th.scope = 'row';
    tr.append(th);
    for (const value of values) {
      const cell = node('td');
      cell.append(value);
      tr.append(cell);
    }
    body.append(tr);
  }
  add('Provider', records.map(item => item.provider));
  add('Access', records.map(item => item.access));
  for (const label of new Set(records.flatMap(item => Object.keys(item.facts)))) {
    add(label, records.map(item => {
      const value = item.facts[label];
      return calendarDate(value) ? formatDate(value) : value || 'Unknown';
    }));
  }
  const comparable = comparableBenchmarks(records);
  for (const values of comparable) {
    const sample = values[0];
    add(`${sample.name} · ${sample.method} · ${sample.evaluator}`,
      values.map(item => link(item.score, item.source)));
  }
  table.append(head, body);
  const scroll = box('table-wrap', table);
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Model specifications');
  const note = comparable.length ? 'Benchmark scores link to the published evaluation.'
    : 'The selected models have no documented benchmark with matching methodology.';
  const exportButton = button('Export comparison JSON', () =>
    downloadText('model-comparison.json',JSON.stringify(modelComparisonExport(records),null,2),'application/json'), 'download');
  openDrawer('Compare models', box('model-comparison', box('actions',exportButton), scroll, node('p', 'muted result-count', note)), trigger);
}
