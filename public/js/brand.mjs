import { icon, node } from './ui.mjs';

const providerAssets = new Map([
  ['github copilot', 'github-copilot'],
  ['elevenlabs', 'elevenlabs'],
  ['hugging face', 'hugging-face'],
  ['github', 'github'],
  ['claude', 'claude'],
  ['gemini', 'googlegemini'],
  ['google gemini', 'googlegemini'],
  ['github education', 'github'],
  ['deepseek', 'deepseek'],
  ['perplexity', 'perplexity'],
  ['jio', 'jio'],
  ['airtel', 'airtel'],
  ['replit', 'replit'],
  ['cursor', 'cursor']
]);

const normalize = name => name.trim().toLowerCase().replace(/\s+/g, ' ');

function brandMark(assets, fallback) {
  const mark = node('span', 'provider-mark');
  mark.setAttribute('aria-hidden', 'true');
  if (assets.length > 1) mark.classList.add('partner-mark');

  for (const asset of assets) {
    const slot = node('span', 'brand-slot');
    slot.append(icon(fallback));
    mark.append(slot);
    if (!asset) continue;

    const img = node('img', 'brand-logo');
    img.alt = '';
    img.width = 24;
    img.height = 24;
    img.decoding = 'async';
    img.addEventListener('load', () => slot.classList.add('loaded'));
    img.addEventListener('error', () => img.remove());
    slot.append(img);
    img.src = `assets/logos/${asset}.svg`;
  }
  return mark;
}

export function providerMark(name, fallback = 'bot') {
  const names = String(name ?? '').split('/').map(normalize).filter(Boolean).slice(0, 2);
  return brandMark(names.length ? names.map(name => providerAssets.get(name)) : [null], fallback);
}

export function sourceMark(name) {
  return providerMark(name, 'globe');
}

export function modelMark(item) {
  const provider = normalize(item.provider);
  const isLlama = provider === 'meta' && /^llama\b/i.test(item.title.trim());
  return brandMark([isLlama ? 'llama' : providerAssets.get(provider)], 'layers');
}
