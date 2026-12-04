import { icon, node } from './ui.mjs';

const providerAssets = new Map([
  ['adobe', 'adobe'],
  ['ai2', 'ai2'],
  ['airtel', 'airtel'],
  ['anthropic', 'anthropic'],
  ['assemblyai', 'assemblyai'],
  ['automatic1111', 'automatic'],
  ['aws', 'aws'],
  ['cerebras', 'cerebras'],
  ['claude', 'claude'],
  ['cline', 'cline'],
  ['cohere', 'cohere'],
  ['comfy org', 'comfyui'],
  ['continue', 'continue'],
  ['crewai', 'crewai'],
  ['cursor', 'cursor'],
  ['deepgram', 'deepgram'],
  ['deepl', 'deepl'],
  ['deepseek', 'deepseek'],
  ['devin', 'devin'],
  ['elevenlabs', 'elevenlabs'],
  ['fireworks ai', 'fireworks'],
  ['gemini', 'googlegemini'],
  ['ggml-org', 'llamacpp'],
  ['github', 'github'],
  ['github copilot', 'github-copilot'],
  ['github education', 'github'],
  ['google gemini', 'googlegemini'],
  ['grammarly', 'grammarly'],
  ['grok', 'grok'],
  ['groq', 'groq'],
  ['hugging face', 'hugging-face'],
  ['infiniflow', 'ragflow'],
  ['invoke ai', 'invokeai'],
  ['jetbrains', 'jetbrains'],
  ['jina ai', 'jina'],
  ['jio', 'jio'],
  ['langchain', 'langchain'],
  ['langflow', 'langflow'],
  ['litellm', 'litellm'],
  ['lm studio', 'lmstudio'],
  ['localai', 'localai'],
  ['lovable', 'lovable'],
  ['lucide', 'lucide'],
  ['meta', 'meta'],
  ['midjourney', 'midjourney'],
  ['mistral ai', 'mistral'],
  ['model context protocol', 'mcp'],
  ['n8n', 'n8n'],
  ['notion', 'notion'],
  ['ollama', 'ollama'],
  ['open webui', 'openwebui'],
  ['openai', 'openai'],
  ['opencode', 'opencode'],
  ['openhands', 'openhands'],
  ['openrouter', 'openrouter'],
  ['perplexity', 'perplexity'],
  ['pytorch', 'pytorch'],
  ['qwen', 'qwen'],
  ['radix ui', 'radixui'],
  ['replit', 'replit'],
  ['runway', 'runway'],
  ['shadcn', 'shadcnui'],
  ['shadcn/ui', 'shadcnui'],
  ['tencent hunyuan', 'hunyuan'],
  ['together ai', 'together'],
  ['vercel', 'vercel'],
  ['vllm', 'vllm'],
  ['vllm project', 'vllm'],
  ['voyage ai', 'voyage'],
  ['windsurf', 'windsurf'],
]);

const productAssets = new Map([
  ['adobe-firefly', 'adobefirefly'],
  ['claude', 'claude'],
  ['claude-code', 'claudecode'],
  ['codex', 'codex'],
  ['codex-cli', 'codex'],
  ['dify', 'dify'],
  ['gemini', 'googlegemini'],
  ['gemini-cli', 'geminicli'],
  ['gemini-cli-agent', 'geminicli'],
  ['goose', 'goose'],
  ['notebooklm', 'notebooklm'],
  ['openvoice', 'myshell'],
]);

const darkAssets = new Map([['openai', 'openai-dark']]);
const originalColors = new Set(['continue', 'invokeai', 'litellm', 'localai', 'ragflow']);
const normalize = name => name.trim().toLowerCase().replace(/\s+/g, ' ');

function addLogo(slot, asset, dark = false) {
  const img = node('img', dark ? 'brand-logo brand-logo-dark' : 'brand-logo');
  img.alt = '';
  img.width = 24;
  img.height = 24;
  img.decoding = 'async';
  img.addEventListener('load', () => slot.classList.add(dark ? 'loaded-dark' : 'loaded'));
  img.addEventListener('error', () => img.remove());
  slot.append(img);
  img.src = `assets/logos/${asset}.svg`;
}

function brandMark(assets, fallback) {
  const mark = node('span', 'provider-mark');
  mark.setAttribute('aria-hidden', 'true');
  if (assets.length > 1) mark.classList.add('partner-mark');

  for (const asset of assets) {
    const slot = node('span', 'brand-slot');
    slot.append(icon(fallback));
    mark.append(slot);
    if (!asset) continue;
    slot.dataset.logo = asset;
    const dark = darkAssets.get(asset);
    if (originalColors.has(asset)) slot.classList.add('brand-original');
    addLogo(slot, asset);
    if (dark) {
      slot.classList.add('brand-variants');
      addLogo(slot, dark, true);
    }
  }
  return mark;
}

export function providerMark(name, fallback = 'bot') {
  const label = normalize(String(name ?? ''));
  if (providerAssets.has(label)) return brandMark([providerAssets.get(label)], fallback);
  const assets = [...new Set(label.split('/').map(name => providerAssets.get(normalize(name))).filter(Boolean))].slice(0, 2);
  return brandMark(assets.length ? assets : [null], fallback);
}

export function sourceMark(name) {
  return providerMark(name, 'globe');
}

export function modelMark(item) {
  const provider = normalize(item.provider);
  const title = item.title.trim();
  if (provider === 'anthropic' && /^claude\b/i.test(title)) return providerMark('Claude', 'cpu');
  if (provider === 'meta' && /^llama\b/i.test(title)) return brandMark(['llama'], 'cpu');
  const googleFamily = provider === 'google' && /^(gemma|gemini)\b/i.exec(title);
  if (googleFamily) return brandMark([googleFamily[1].toLowerCase() === 'gemma' ? 'gemma' : 'googlegemini'], 'cpu');
  return providerMark(item.provider, 'cpu');
}

export function productMark(item, fallback = 'layers') {
  const asset = productAssets.get(item.id);
  return asset ? brandMark([asset], fallback) : providerMark(item.provider, fallback);
}

export function newsMark(item) {
  if (item.provider === 'GitHub' && item.tags?.includes('Copilot')) return providerMark('GitHub Copilot', 'globe');
  if (item.provider === 'Google' && (/\bGemini\b/i.test(item.title) || item.products?.includes('Google Gen AI Python SDK'))) {
    return providerMark('Gemini', 'globe');
  }
  return providerMark(item.provider, 'globe');
}
