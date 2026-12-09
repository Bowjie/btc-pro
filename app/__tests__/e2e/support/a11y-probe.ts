import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

export interface AxeNodeSummary {
  target: string;
  html: string;
  summary: string;
}

export interface AxeRuleSummary {
  id: string;
  impact: string | null;
  help: string;
  nodes: AxeNodeSummary[];
}

export interface AxeSummary {
  violations: AxeRuleSummary[];
  incomplete: AxeRuleSummary[];
  passes: string[];
}

export interface TextContrast {
  text: string;
  where: string;
  fg: string;
  bg: string;
  ratio: number;
  required: number;
  fontSize: number;
  fontWeight: number;
  disabled: boolean;
  positioned: boolean;
  gradient: boolean;
}

export interface GraphicContrast {
  where: string;
  colour: string;
  bg: string;
  ratio: number;
}

export interface FocusRing {
  where: string;
  style: string;
  width: number;
  colour: string;
  bg: string;
  ratio: number;
  shadow: string;
}

export interface Target {
  where: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TargetVerdict extends Target {
  ok: boolean;
  reason: 'size' | 'spacing' | 'too-small';
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ProbeApi {
  parse(css: string): [number, number, number, number];
  resolve(el: Element, fgCss: string | null, override?: { el: Element; colour: string }): { fg: number[]; bg: number[] };
  ratio(a: number[], b: number[]): number;
  hex(c: number[]): string;
  describe(el: Element): string;
  visible(el: Element): boolean;
}

declare global {
  interface Window {
    __qa2?: ProbeApi;
  }
}

export async function installProbe(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (window.__qa2) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const parse = (css: string): [number, number, number, number] => {
      const text = css.trim();
      const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(text);
      if (rgb) {
        const alpha = rgb[4] === undefined ? 1 : rgb[4].endsWith('%') ? Number.parseFloat(rgb[4]) / 100 : Number(rgb[4]);
        return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), alpha];
      }
      const srgb = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+%?))?\s*\)$/.exec(text);
      if (srgb) {
        const alpha = srgb[4] === undefined ? 1 : srgb[4].endsWith('%') ? Number.parseFloat(srgb[4]) / 100 : Number(srgb[4]);
        return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, alpha];
      }
      if (!ctx) return [0, 0, 0, 1];
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000';
      ctx.fillStyle = text;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 255) / 255];
    };
    const over = (top: number[], bottom: number[]): number[] => {
      const a = top[3] ?? 1;
      return [0, 1, 2].map((i) => (top[i] ?? 0) * a + (bottom[i] ?? 0) * (1 - a)).concat(1);
    };
    const mix = (a: number[], b: number[], o: number): number[] => [0, 1, 2].map((i) => (a[i] ?? 0) * o + (b[i] ?? 0) * (1 - o)).concat(1);
    const lum = (c: number[]) => {
      const ch = [0, 1, 2].map((i) => {
        const v = (c[i] ?? 0) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * (ch[0] ?? 0) + 0.7152 * (ch[1] ?? 0) + 0.0722 * (ch[2] ?? 0);
    };
    const ratio = (a: number[], b: number[]) => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const hex = (c: number[]) => `#${[0, 1, 2].map((i) => Math.round(c[i] ?? 0).toString(16).padStart(2, '0')).join('')}`;
    const resolve = (el: Element, fgCss: string | null, override?: { el: Element; colour: string }) => {
      const chain: Element[] = [];
      for (let node: Element | null = el; node; node = node.parentElement) chain.unshift(node);
      const fgColour = fgCss === null ? null : parse(fgCss);
      const start = parse('#ffffff');
      const step = (index: number, backdrop: number[]): { fg: number[]; bg: number[] } => {
        const node = chain[index] as Element;
        const style = getComputedStyle(node);
        const opacity = Number(style.opacity);
        const base = override && override.el === node ? over(parse(override.colour), backdrop) : backdrop;
        const inner = over(parse(style.backgroundColor), base);
        const result =
          index === chain.length - 1 ? { fg: fgColour ? over(fgColour, inner) : inner, bg: inner } : step(index + 1, inner);
        return opacity < 1 ? { fg: mix(result.fg, backdrop, opacity), bg: mix(result.bg, backdrop, opacity) } : result;
      };
      return step(0, start);
    };
    const describe = (el: Element) => {
      const parts: string[] = [];
      for (let node: Element | null = el; node && parts.length < 3; node = node.parentElement) {
        const component = node.getAttribute('data-component');
        const cls = typeof node.className === 'string' ? node.className.split(' ')[0]?.replace(/^_|_[a-z0-9]+_\d+$/g, '') : '';
        parts.unshift(`${node.tagName.toLowerCase()}${component ? `[${component}]` : cls ? `.${cls}` : ''}`);
        if (component) break;
      }
      return parts.join(' > ');
    };
    const visible = (el: Element) => {
      if (el.closest('[hidden]')) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) return false;
      const style = getComputedStyle(el);
      if (style.visibility !== 'visible' || style.display === 'none') return false;
      for (let node: Element | null = el; node; node = node.parentElement) {
        const s = getComputedStyle(node);
        if (s.clip === 'rect(0px, 0px, 0px, 0px)' || Number(s.opacity) === 0) return false;
      }
      return true;
    };
    window.__qa2 = { parse, resolve, ratio, hex, describe, visible };
  });
}

export async function waitForAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document.getAnimations().filter((animation) => {
      const timing = animation.effect?.getComputedTiming();
      return timing !== undefined && timing.endTime !== Number.POSITIVE_INFINITY;
    });
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });
}

export async function runAxe(page: Page, testInfo: TestInfo, label: string): Promise<AxeSummary> {
  const result = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).exclude('canvas').analyze();
  const map = (rules: typeof result.violations): AxeRuleSummary[] =>
    rules.map((rule) => ({
      id: rule.id,
      impact: rule.impact ?? null,
      help: rule.help,
      nodes: rule.nodes.map((node) => ({
        target: node.target.join(' '),
        html: node.html.slice(0, 160),
        summary: (node.failureSummary ?? [...node.any, ...node.all, ...node.none].map((check) => check.message).join(' | ')).replace(/\s+/g, ' '),
      })),
    }));
  const summary: AxeSummary = {
    violations: map(result.violations),
    incomplete: map(result.incomplete),
    passes: result.passes.map((rule) => rule.id),
  };
  await testInfo.attach(`axe-${label}.json`, { body: JSON.stringify(summary, null, 2), contentType: 'application/json' });
  return summary;
}

export function formatAxe(rules: AxeRuleSummary[]): string {
  return rules.map((rule) => `${rule.id} (${rule.impact}): ${rule.help}\n${rule.nodes.map((node) => `  - ${node.target}: ${node.summary}`).join('\n')}`).join('\n');
}

export async function textContrast(page: Page, scope = 'body'): Promise<TextContrast[]> {
  await installProbe(page);
  return page.evaluate((selector) => {
    const probe = window.__qa2 as ProbeApi;
    const root = document.querySelector(selector);
    if (!root) return [];
    const out: TextContrast[] = [];
    const elements = [root, ...Array.from(root.querySelectorAll('*'))];
    for (const el of elements) {
      if (el instanceof SVGElement) continue;
      const direct = Array.from(el.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (direct === '' || !probe.visible(el)) continue;
      const style = getComputedStyle(el);
      const { fg, bg } = probe.resolve(el, style.color);
      const fontSize = Number.parseFloat(style.fontSize);
      const fontWeight = Number(style.fontWeight);
      const large = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      let gradient = false;
      let positioned = false;
      for (let node: Element | null = el; node; node = node.parentElement) {
        const s = getComputedStyle(node);
        if (s.backgroundImage !== 'none') gradient = true;
        if (s.position === 'absolute' || s.position === 'fixed') positioned = true;
      }
      out.push({
        text: direct.replace(/\s+/g, ' ').slice(0, 60),
        where: probe.describe(el),
        fg: probe.hex(fg),
        bg: probe.hex(bg),
        ratio: Math.round(probe.ratio(fg, bg) * 100) / 100,
        required: large ? 3 : 4.5,
        fontSize,
        fontWeight,
        disabled: el.closest('[aria-disabled="true"], :disabled') !== null,
        positioned,
        gradient,
      });
    }
    return out;
  }, scope);
}

export async function legendContrastOver(page: Page, backdrop: string): Promise<TextContrast[]> {
  await installProbe(page);
  return page.evaluate((colour) => {
    const probe = window.__qa2 as ProbeApi;
    const out: TextContrast[] = [];
    for (const legend of Array.from(document.querySelectorAll('[data-component="features/chart/ValueLegend"]'))) {
      for (const el of Array.from(legend.querySelectorAll('*'))) {
        const direct = Array.from(el.childNodes)
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent ?? '')
          .join('')
          .trim();
        if (direct === '' || !probe.visible(el)) continue;
        const style = getComputedStyle(el);
        const { fg, bg } = probe.resolve(el, style.color, { el: legend, colour });
        const fontSize = Number.parseFloat(style.fontSize);
        const fontWeight = Number(style.fontWeight);
        out.push({
          text: direct.slice(0, 40),
          where: probe.describe(el),
          fg: probe.hex(fg),
          bg: probe.hex(bg),
          ratio: Math.round(probe.ratio(fg, bg) * 100) / 100,
          required: fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700) ? 3 : 4.5,
          fontSize,
          fontWeight,
          disabled: false,
          positioned: true,
          gradient: false,
        });
      }
    }
    return out;
  }, backdrop);
}

export async function graphicContrast(page: Page, selector: string): Promise<GraphicContrast[]> {
  await installProbe(page);
  return page.evaluate((sel) => {
    const probe = window.__qa2 as ProbeApi;
    const out: GraphicContrast[] = [];
    for (const svg of Array.from(document.querySelectorAll(sel))) {
      if (!probe.visible(svg)) continue;
      const shapes = Array.from(svg.querySelectorAll('path, circle, rect, line, polyline, polygon'));
      for (const shape of shapes) {
        const style = getComputedStyle(shape);
        const paint = style.stroke !== 'none' && Number.parseFloat(style.strokeWidth) > 0 ? style.stroke : style.fill;
        if (paint === 'none' || paint.startsWith('url(')) continue;
        const host = svg.parentElement ?? svg;
        const { fg, bg } = probe.resolve(host, paint);
        out.push({ where: `${probe.describe(svg)} ${shape.tagName}`, colour: probe.hex(fg), bg: probe.hex(bg), ratio: Math.round(probe.ratio(fg, bg) * 100) / 100 });
      }
    }
    return out;
  }, selector);
}

export interface BackdropContrast {
  text: string;
  colour: string;
  brightest: string;
  p95: string;
  worst: number;
  typical: number;
  required: number;
}

export async function legendBackdropContrast(page: Page): Promise<BackdropContrast[]> {
  await installProbe(page);
  const rows = await page.evaluate(() => {
    const probe = window.__qa2 as ProbeApi;
    const out: { x: number; y: number; width: number; height: number; radius: number; texts: { text: string; colour: string; required: number }[] }[] = [];
    for (const legend of Array.from(document.querySelectorAll('[data-component="features/chart/ValueLegend"]'))) {
      for (const row of Array.from(legend.children)) {
        const rect = row.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) continue;
        const texts = Array.from(row.querySelectorAll('*'))
          .filter((el) => probe.visible(el) && Array.from(el.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== ''))
          .map((el) => {
            const style = getComputedStyle(el);
            const size = Number.parseFloat(style.fontSize);
            const weight = Number(style.fontWeight);
            const direct = Array.from(el.childNodes)
              .filter((node) => node.nodeType === Node.TEXT_NODE)
              .map((node) => node.textContent ?? '')
              .join('')
              .trim();
            return { text: direct.slice(0, 40), colour: style.color, required: size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5 };
          });
        out.push({ x: rect.x, y: rect.y, width: rect.width, height: rect.height, radius: Number.parseFloat(getComputedStyle(row).borderTopLeftRadius) || 0, texts });
      }
    }
    return out;
  });
  const style = await page.addStyleTag({ content: '[data-component="features/chart/ValueLegend"] * { color: transparent !important; text-shadow: none !important; }' });
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const shot = await page.screenshot({ scale: 'css' });
  await style.evaluate((node) => (node as HTMLElement).remove());
  return page.evaluate(
    async ({ data, items }) => {
      const probe = window.__qa2 as ProbeApi;
      const image = new Image();
      image.src = data;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return [];
      ctx.drawImage(image, 0, 0);
      const out: BackdropContrast[] = [];
      for (const row of items) {
        const x = Math.max(0, Math.round(row.x + row.radius));
        const y = Math.max(0, Math.round(row.y));
        const w = Math.max(1, Math.round(row.width - 2 * row.radius));
        const h = Math.max(1, Math.round(row.height));
        const pixels = ctx.getImageData(x, y, w, h).data;
        const samples: { c: number[]; l: number }[] = [];
        for (let i = 0; i < pixels.length; i += 4) {
          const c = [pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0, 1];
          samples.push({ c, l: probe.ratio(c, [0, 0, 0, 1]) });
        }
        samples.sort((a, b) => a.l - b.l);
        const brightest = samples[samples.length - 1]?.c ?? [0, 0, 0, 1];
        const p95 = samples[Math.floor(samples.length * 0.95)]?.c ?? brightest;
        for (const text of row.texts) {
          const fg = probe.parse(text.colour);
          out.push({
            text: text.text,
            colour: probe.hex(fg),
            brightest: probe.hex(brightest),
            p95: probe.hex(p95),
            worst: Math.round(probe.ratio(fg, brightest) * 100) / 100,
            typical: Math.round(probe.ratio(fg, p95) * 100) / 100,
            required: text.required,
          });
        }
      }
      return out;
    },
    { data: `data:image/png;base64,${shot.toString('base64')}`, items: rows },
  );
}

export async function focusRing(page: Page): Promise<FocusRing | null> {
  await waitForAnimations(page);
  await installProbe(page);
  return page.evaluate(() => {
    const probe = window.__qa2 as ProbeApi;
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    const style = getComputedStyle(el);
    const parent = el.parentElement ?? el;
    const { fg, bg } = probe.resolve(parent, style.outlineColor);
    return {
      where: probe.describe(el),
      style: style.outlineStyle,
      width: Number.parseFloat(style.outlineWidth),
      colour: probe.hex(fg),
      bg: probe.hex(bg),
      ratio: Math.round(probe.ratio(fg, bg) * 100) / 100,
      shadow: style.boxShadow,
    };
  });
}

export async function pointerTargets(page: Page): Promise<Target[]> {
  await installProbe(page);
  return page.evaluate(() => {
    const probe = window.__qa2 as ProbeApi;
    const selector = 'a[href], button, [role="switch"], [role="button"], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    return Array.from(document.querySelectorAll(selector))
      .filter((el) => probe.visible(el))
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          where: probe.describe(el),
          name: (el.getAttribute('aria-label') ?? el.getAttribute('title') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        };
      });
  });
}

function circleHitsRect(cx: number, cy: number, r: number, box: Box): boolean {
  const nx = Math.max(box.x, Math.min(cx, box.x + box.width));
  const ny = Math.max(box.y, Math.min(cy, box.y + box.height));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}

export function judgeTargets(targets: Target[], minimum = 24): TargetVerdict[] {
  const small = (t: Target) => t.width < minimum - 0.01 || t.height < minimum - 0.01;
  const centre = (t: Target) => ({ cx: t.x + t.width / 2, cy: t.y + t.height / 2 });
  return targets.map((target, index) => {
    if (!small(target)) return { ...target, ok: true, reason: 'size' };
    const { cx, cy } = centre(target);
    const r = minimum / 2;
    const clash = targets.some((other, j) => {
      if (j === index) return false;
      if (circleHitsRect(cx, cy, r, other)) return true;
      if (!small(other)) return false;
      const o = centre(other);
      return Math.hypot(cx - o.cx, cy - o.cy) < minimum;
    });
    return { ...target, ok: !clash, reason: clash ? 'too-small' : 'spacing' };
  });
}

export async function box(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }, selector);
}

export function overlaps(a: Box, b: Box, tolerance = 0.5): boolean {
  return a.x + a.width - tolerance > b.x && b.x + b.width - tolerance > a.x && a.y + a.height - tolerance > b.y && b.y + b.height - tolerance > a.y;
}

export function inside(inner: Box, outer: Box, tolerance = 0.5): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance
  );
}

export function fmtBox(b: Box | null): string {
  if (!b) return 'missing';
  return `x ${b.x.toFixed(0)}–${(b.x + b.width).toFixed(0)}, y ${b.y.toFixed(0)}–${(b.y + b.height).toFixed(0)} (${b.width.toFixed(0)} × ${b.height.toFixed(0)})`;
}

export interface ClippedText {
  where: string;
  text: string;
  scrollWidth: number;
  clientWidth: number;
  overflow: string;
}

export async function clippedText(page: Page, scope = 'body'): Promise<ClippedText[]> {
  await installProbe(page);
  return page.evaluate((selector) => {
    const probe = window.__qa2 as ProbeApi;
    const root = document.querySelector(selector);
    if (!root) return [];
    const out: ClippedText[] = [];
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (!(el instanceof HTMLElement) || !probe.visible(el)) continue;
      const text = (el.textContent ?? '').trim();
      if (text === '') continue;
      const style = getComputedStyle(el);
      if (style.display === 'inline') continue;
      const horizontal = el.scrollWidth > el.clientWidth + 1;
      const vertical = el.scrollHeight > el.clientHeight + 1 && style.overflowY !== 'visible' && style.overflowY !== 'auto' && style.overflowY !== 'scroll';
      if (!horizontal && !vertical) continue;
      if (horizontal && (style.overflowX === 'auto' || style.overflowX === 'scroll')) continue;
      out.push({
        where: probe.describe(el),
        text: text.replace(/\s+/g, ' ').slice(0, 60),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        overflow: `${style.overflowX}/${style.overflowY}${style.textOverflow === 'ellipsis' ? ' ellipsis' : ''}`,
      });
    }
    return out;
  }, scope);
}

export async function pixelDiff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async ({ first, second }) => {
      const load = async (data: string) => {
        const image = new Image();
        image.src = data;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('no 2d context');
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, image.width, image.height);
      };
      const x = await load(first);
      const y = await load(second);
      if (x.width !== y.width || x.height !== y.height) return 1;
      let changed = 0;
      for (let i = 0; i < x.data.length; i += 4) {
        const delta = Math.max(Math.abs((x.data[i] ?? 0) - (y.data[i] ?? 0)), Math.abs((x.data[i + 1] ?? 0) - (y.data[i + 1] ?? 0)), Math.abs((x.data[i + 2] ?? 0) - (y.data[i + 2] ?? 0)));
        if (delta > 24) changed += 1;
      }
      return changed / (x.width * x.height);
    },
    { first: `data:image/png;base64,${a.toString('base64')}`, second: `data:image/png;base64,${b.toString('base64')}` },
  );
}
