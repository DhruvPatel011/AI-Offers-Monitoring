import { brandArtwork } from './brand-artwork.mjs';
import { node } from './ui.mjs';

const providerAliases = new Map([
  ['ai offers monitoring', 'ai-offers-monitoring'],
  ['adobe firefly', 'firefly'],
  ['agent skills', 'agent-skills'],
  ['agentic ai foundation', 'aaif'],
  ['automatic1111', 'automatic'],
  ['brisk teaching', 'brisk'],
  ['comfy org', 'comfyui'],
  ['docling project', 'dokk'],
  ['fireworks ai', 'fireworks'],
  ['ggml-org', 'llamacpp'],
  ['github copilot', 'github-copilot'],
  ['github education', 'github'],
  ['google ai', 'google'],
  ['google gemini', 'gemini'],
  ['hugging face', 'hugging-face'],
  ['infiniflow', 'ragflow'],
  ['invoke ai', 'invokeai'],
  ['jina ai', 'jina'],
  ['khan academy', 'khan'],
  ['langgenius', 'dify'],
  ['lm studio', 'lmstudio'],
  ['microsoft azure', 'microsoft'],
  ['mistral ai', 'mistral'],
  ['model context protocol', 'mcp'],
  ['myshell and mit collaborators', 'myshell'],
  ['open webui', 'openwebui'],
  ['radix ui', 'radixui'],
  ['shadcn', 'shadcnui'],
  ['shadcn/ui', 'shadcnui'],
  ['tencent hunyuan', 'hunyuan'],
  ['together ai', 'together'],
  ['vllm project', 'vllm'],
  ['voyage ai', 'voyage'],
]);

const productAssets = new Map([
  ['adobe-firefly', 'firefly'],
  ['anythingllm', 'anythingllm'],
  ['claude', 'claude'],
  ['claude-code', 'claudecode'],
  ['codex', 'openai'],
  ['codex-cli', 'openai'],
  ['dify', 'dify'],
  ['gemini', 'gemini'],
  ['gemini-cli', 'geminicli'],
  ['gemini-cli-agent', 'geminicli'],
  ['goose', 'goose'],
  ['mineru', 'mineru'],
  ['notebooklm', 'notebooklm'],
  ['openvoice', 'myshell'],
  ['wan-2-1', 'wan'],
]);

const normalize = name => name.trim().toLowerCase().replace(/\s+/g, ' ');

function providerNames(provider) {
  const name = String(provider ?? '').trim();
  return providerAliases.has(normalize(name)) ? [name] : name.split(/\s*\/\s*/).filter(Boolean);
}

function initials(name) {
  const words = name.match(/[\p{L}\p{N}]+/gu) || [];
  return words.slice(0, 2).map(word => [...word][0]).join('').toUpperCase() || '?';
}

function addLogo(slot, file, dark = false) {
  const img = node('img', dark ? 'brand-logo brand-logo-dark' : 'brand-logo');
  img.alt = '';
  img.width = 28;
  img.height = 28;
  img.decoding = 'async';
  img.addEventListener('load', () => img.classList.add('loaded'), {once: true});
  img.addEventListener('error', () => img.remove(), {once: true});
  slot.append(img);
  img.src = 'assets/logos/' + file;
}

function brandMark(names, productAsset) {
  const mark = node('span', 'provider-mark');
  mark.setAttribute('aria-hidden', 'true');
  const seen = new Set();
  for (const name of names.length ? names : ['']) {
    const asset = productAsset || providerAliases.get(normalize(name)) || normalize(name);
    if (seen.has(asset)) continue;
    seen.add(asset);
    const slot = node('span', 'brand-slot');
    slot.append(node('span', 'brand-initials', initials(name)));
    mark.append(slot);
    if (!Object.hasOwn(brandArtwork, asset)) continue;
    const art = brandArtwork[asset];
    slot.dataset.logo = asset;
    addLogo(slot, art.file);
    if (art.dark) addLogo(slot, art.dark, true);
  }
  return mark;
}

export function providerMark(provider) {
  return brandMark(providerNames(provider));
}

export function offerMark(item) {
  const names = providerNames(item.provider);
  const terms = [item.title, item.plan].join(' ');
  for (const [brand, pattern] of [
    ['Adobe', /\bAdobe Express\b/i], ['Canva', /\bCanva\b/i],
    ['Gemini', /\b(?:Google AI (?:Plus|Pro)|Gemini)\b/i],
    ['Perplexity', /\bPerplexity\b/i], ['Xiaomi', /\bXiaomi\b/i]
  ]) {
    if (pattern.test(terms)) names.push(brand);
  }
  return brandMark(names);
}

export function modelMark(item) {
  const provider = normalize(item.provider);
  const title = item.title.trim();
  if (provider === 'anthropic' && /^claude\b/i.test(title)) return providerMark('Claude');
  if (provider === 'google' && /^gemini\b/i.test(title)) return providerMark('Gemini');
  return providerMark(item.provider);
}

export function productMark(item) {
  const asset = productAssets.get(item.id);
  return asset ? brandMark([item.title], asset) : providerMark(item.provider);
}

export function newsMark(item) {
  if (item.provider === 'GitHub' && item.tags?.includes('Copilot')) return providerMark('GitHub Copilot');
  if (item.provider === 'Google' && (/\bGemini\b/i.test(item.title) || item.products?.includes('Google Gen AI Python SDK'))) {
    return providerMark('Gemini');
  }
  return providerMark(item.provider);
}

export function recordMark(group, item) {
  if (group === 'offers') return offerMark(item);
  if (group === 'models') return modelMark(item);
  if (group === 'news') return newsMark(item);
  return productMark(item);
}
