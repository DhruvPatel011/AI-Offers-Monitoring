import { brandArtwork, brandIllustrations, defaultBrandIllustration } from './brand-artwork.mjs';
import { node } from './ui.mjs';

const providerAliases = new Map([
  ['ai offers monitoring', 'ai-offers-monitoring'],
  ['adobe express', 'adobe-express'],
  ['adobe express premium', 'adobe-express'],
  ['adobe firefly', 'firefly'],
  ['agent skills', 'agent-skills'],
  ['agentic ai foundation', 'aaif'],
  ['automatic1111', 'automatic'],
  ['brisk teaching', 'brisk'],
  ['chatgpt', 'openai'],
  ['claude code', 'claudecode'],
  ['codex', 'openai'],
  ['comfy org', 'comfyui'],
  ['docling project', 'dokk'],
  ['fireworks ai', 'fireworks'],
  ['gemini api', 'gemini'],
  ['gemini cli', 'geminicli'],
  ['github copilot', 'github-copilot'],
  ['github copilot cli', 'github-copilot'],
  ['github education', 'github'],
  ['google ai', 'google'],
  ['google ai studio', 'google'],
  ['google gemini', 'gemini'],
  ['hugging face', 'hugging-face'],
  ['infiniflow', 'ragflow'],
  ['invoke ai', 'invokeai'],
  ['jina ai', 'jina'],
  ['khan academy', 'khan'],
  ['llama.cpp', 'llamacpp'],
  ['langgenius', 'dify'],
  ['lm studio', 'lmstudio'],
  ['microsoft azure', 'microsoft'],
  ['mistral ai', 'mistral'],
  ['model context protocol', 'mcp'],
  ['myshell and mit collaborators', 'myshell'],
  ['open webui', 'openwebui'],
  ['openai api', 'openai'],
  ['radix ui', 'radixui'],
  ['shadcn', 'shadcnui'],
  ['shadcn/ui', 'shadcnui'],
  ['tencent hunyuan', 'hunyuan'],
  ['together ai', 'together'],
  ['vllm project', 'vllm'],
  ['voyage ai', 'voyage'],
  ['whisper.cpp', 'whispercpp'],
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
  ['lightrag', 'lightrag'],
  ['llama-cpp', 'llamacpp'],
  ['mineru', 'mineru'],
  ['notebooklm', 'notebooklm'],
  ['openvoice', 'myshell'],
  ['playwright-mcp', 'playwright'],
  ['sadtalker', 'sadtalker'],
  ['wan-2-1', 'wan'],
  ['whisper-cpp', 'whispercpp'],
]);

const normalize = name => String(name ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '/');
function brandKey(name) {
  const key = normalize(name);
  return providerAliases.get(key) ?? key;
}
const logoDirectory = new URL('../assets/logos/', import.meta.url);

function providerNames(provider) {
  const name = String(provider ?? '').trim();
  return providerAliases.has(normalize(name)) ? [name] : name.split(/\s*\/\s*/).filter(Boolean);
}

function initials(name) {
  const words = name.match(/[\p{L}\p{N}]+/gu) || [];
  return words.slice(0, 2).map(word => [...word][0]).join('').toUpperCase() || '?';
}

function addLogo(slot, file, {dark = false, illustration = false, onError} = {}) {
  const img = node('img', 'brand-logo');
  if (dark) img.classList.add('brand-logo-dark');
  if (illustration) img.classList.add('brand-logo-illustration');
  img.alt = '';
  img.width = 28;
  img.height = 28;
  img.decoding = 'async';
  img.addEventListener('load', () => img.classList.add('loaded'), {once: true});
  img.addEventListener('error', () => {
    img.remove();
    onError?.();
  }, {once: true});
  slot.append(img);
  img.src = new URL(file, logoDirectory).href;
}

function brandMark(names, productAsset) {
  const mark = node('span', 'provider-mark');
  mark.setAttribute('aria-hidden', 'true');
  const seen = new Set();
  for (const name of names.length ? names : ['']) {
    const asset = productAsset ?? brandKey(name);
    if (seen.has(asset)) continue;
    seen.add(asset);
    const slot = node('span', 'brand-slot');
    slot.dataset.brand = asset;
    slot.append(node('span', 'brand-initials', initials(name)));
    mark.append(slot);
    slot.dataset.logo = asset;
    const illustrate = () => addLogo(slot, brandIllustrations.get(asset) ?? defaultBrandIllustration, {illustration: true});
    if (Object.hasOwn(brandArtwork, asset)) {
      const art = brandArtwork[asset];
      addLogo(slot, art.file, {onError: illustrate});
      if (art.dark) addLogo(slot, art.dark, {dark: true});
    } else {
      illustrate();
    }
  }
  return mark;
}

export function providerMark(provider) {
  return brandMark(providerNames(provider));
}

export function offerMark(item) {
  const terms = [item.title, item.plan].join(' ');
  const express = /\bAdobe Express\b/i.test(terms);
  const names = providerNames(item.provider).map(name => express && brandKey(name) === 'adobe' ? 'Adobe Express' : name);
  if (express) names.push('Adobe Express');
  const copilot = /\bGitHub Copilot\b/i.test(terms);
  if (copilot && names.length === 1 && brandKey(names[0]) === 'github') return providerMark('GitHub Copilot');
  for (const [brand, pattern] of [
    ['Canva', /\bCanva\b/i],
    ['Gemini', /\b(?:Google AI (?:Plus|Pro)|Gemini)\b/i],
    ['Perplexity', /\bPerplexity\b/i], ['Xiaomi', /\bXiaomi\b/i]
  ]) {
    if (pattern.test(terms)) names.push(brand);
  }
  return brandMark(names);
}

export function modelMark(item) {
  const provider = brandKey(item.provider);
  const family = normalize(item.family || item.title);
  if (provider === 'anthropic' && /^claude\b/.test(family)) return providerMark('Claude');
  if (provider === 'google' && /^gemini\b/.test(family)) return providerMark('Gemini');
  return providerMark(item.provider);
}

export function productMark(item) {
  const asset = productAssets.get(item.id);
  return asset ? brandMark([item.title], asset) : providerMark(item.provider);
}

export function newsMark(item) {
  const provider = brandKey(item.provider);
  const subjects = [item.title, ...(item.tags || []), ...(item.products || [])].join(' ');
  if (provider === 'github' && /\bcopilot\b/i.test(subjects)) return providerMark('GitHub Copilot');
  if (provider === 'google' && /\b(?:gemini|google gen ai python sdk)\b/i.test(subjects)) {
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
