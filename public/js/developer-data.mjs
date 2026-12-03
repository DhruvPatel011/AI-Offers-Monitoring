import { httpsUrl, scanTimestamp } from './data.mjs';
import { recordHref } from './routes.mjs';

export const developerSections = {
  overview: ['Overview', 'dashboard'], agents: ['Coding Agents', 'git'], prompts: ['Prompt Library', 'list'],
  skills: ['Agent Skills', 'layers'], templates: ['Templates', 'download'], setup: ['Setup Guides', 'settings'],
  students: ['Student Benefits', 'student']
};
export const developerSystems = ['Windows', 'macOS', 'Linux'];
export const developerHref = id => recordHref('developer', id);
const assets = new Set(['AGENTS.md', 'Design.md', 'PROJECT_BLUEPRINT.md', 'MEMORY.md', 'TASKS.md', 'CHANGELOG.md', 'SKILL.md',
  'static-web-starter.zip', 'python-cli-starter.zip']);
const optional = (value, valid) => value == null || valid(value);
const list = (value, max, valid) => Array.isArray(value) && value.length <= max && value.every(valid);
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const relatedGroups = ['tools', 'models', 'apis', 'offers'];

export function validDeveloperResource(item) {
  return optional(item.section, section => section !== 'overview' && Object.hasOwn(developerSections, section)) &&
    optional(item.verified, scanTimestamp) && optional(item.asset, asset => assets.has(asset)) &&
    optional(item.commands, rows => list(rows, 12, row => row && text(row.label, 100) && text(row.text, 500) &&
      optional(row.os, systems => list(systems, 3, os => developerSystems.includes(os))))) &&
    optional(item.guides, rows => list(rows, 3, row => row && developerSystems.includes(row.os) && httpsUrl(row.url))) &&
    optional(item.related, groups => typeof groups === 'object' && !Array.isArray(groups) && Object.entries(groups)
      .every(([group, ids]) => relatedGroups.includes(group) && list(ids, 8, id => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id))));
}

export function developerRank(item, input) {
  const query = input.trim().toLowerCase();
  if (!query) return 0;
  const title = item.title.toLowerCase();
  if (title === query) return 0;
  if (title.includes(query)) return 1;
  const words = [item.title, item.provider, item.category, item.summary, item.access, ...item.platforms].join(' ').toLowerCase();
  return query.split(/\s+/).every(word => words.includes(word)) ? 2 : Infinity;
}
