/**
 * Scene renderer: turns a declarative `Illustration` from the IR into one
 * self-contained <svg> string.
 *
 * Coordinates: the scene is 100 units wide and 100/aspect tall. When an
 * illustration carries no explicit aspect, the per-kind defaults mirror the
 * layout engine's assumptions (exploded 4:3, action 1:1, detail 1:1,
 * placeholder 4:3). Actors draw in declaration order, arrows draw above them,
 * and the zoom inset draws last. Everything strokes in `currentColor`; the
 * only other paint is the white backing of badges and the zoom disc, which
 * consumers may restyle via the emitted classes.
 */
import {
  lstr,
  type ArrowSpec,
  type IllustrationKind,
  type LangCode,
  type Part,
  type PartSceneRef,
  type PictogramRef,
  type SceneActor,
  type ZoomSpec,
} from '@atlas/core';
import type { RenderIllustrationFn } from './api.js';
import {
  GHOST_DASH,
  GHOST_OPACITY,
  circle,
  el,
  escapeXml,
  fmt,
  glyphRoot,
  group,
  line,
  nextId,
  path,
  rect,
  resetIds,
  text,
  type Attrs,
} from './primitives.js';
import { getGlyph, unknownPictogramError } from './registry.js';

/** Aspect defaults per illustration kind — keep in sync with the layout engine. */
const KIND_ASPECT: Record<IllustrationKind, number> = {
  exploded: 4 / 3,
  action: 1,
  detail: 1,
  placeholder: 4 / 3,
};

/** Glyphs draw in a 24-unit box; actors are anchored at the box centre. */
const GLYPH_HALF = 12;

interface Pt {
  x: number;
  y: number;
}

interface SceneEnv {
  parts: Map<string, Part>;
  /** Stroke width in scene units. */
  sw: number;
  /** Accumulated magnification (zoom insets), compensated out of glyph strokes. */
  magnify: number;
  lang: LangCode;
  fallback: LangCode;
}

export const renderIllustration: RenderIllustrationFn = (illustration, doc, opts) => {
  resetIds();
  // Same resolution rule as the layout engine: a declared aspect must be
  // positive, otherwise the per-kind default applies.
  const declared = illustration.aspect;
  const aspect = declared !== undefined && declared > 0 ? declared : KIND_ASPECT[illustration.kind];
  const w = 100;
  const h = w / aspect;
  const env: SceneEnv = {
    parts: new Map(doc.parts.map((p) => [p.id, p])),
    sw: opts.strokeWidth ?? 1.1,
    magnify: 1,
    lang: opts.lang,
    fallback: opts.fallback,
  };

  const body: string[] = [];
  if (illustration.kind === 'placeholder') {
    // No authored scene: a dashed frame with the step's first part pictograms
    // centred, so imported text-only documents still get a calm visual slot.
    body.push(
      rect(3, 3, w - 6, h - 6, {
        rx: 2,
        class: 'aa-placeholder',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': fmt(env.sw),
        'stroke-dasharray': '3 3',
      }),
    );
    const partActors = illustration.actors.filter((a) => a.ref.kind === 'part');
    const picks = (partActors.length > 0 ? partActors : illustration.actors).slice(0, 3);
    picks.forEach((actor, i) => {
      const x = w / 2 + (i - (picks.length - 1) / 2) * 30;
      body.push(renderActor({ ref: actor.ref }, env, x, h / 2));
    });
  } else {
    for (const actor of illustration.actors) body.push(renderActor(actor, env, w / 2, h / 2));
    for (const arrow of illustration.arrows) body.push(renderArrow(arrow, env));
    if (illustration.zoom) body.push(renderZoom(illustration.zoom, env, w, h));
  }

  const size = opts.width !== undefined ? ` width="${fmt(opts.width)}" height="${fmt(opts.width / aspect)}"` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(w)} ${fmt(h)}"${size}` +
    ` class="aa-scene aa-scene-${illustration.kind}" role="img">${body.join('')}</svg>`
  );
};

/* ---------------------------------------------------------------- *
 * Actors
 * ---------------------------------------------------------------- */

function renderActor(actor: SceneActor, env: SceneEnv, dx: number, dy: number): string {
  const t = actor.transform ?? {};
  const x = t.x ?? dx;
  const y = t.y ?? dy;
  const s = t.scale === undefined || t.scale === 0 ? 1 : t.scale;
  const abs = Math.abs(s);
  const resolved = resolveRef(actor.ref, env, abs * env.magnify);

  let tf = `translate(${fmt(x)} ${fmt(y)})`;
  if (t.rotate) tf += ` rotate(${fmt(t.rotate)})`;
  tf += ` scale(${fmt(t.flip ? -s : s)} ${fmt(s)}) translate(${fmt(-GLYPH_HALF)} ${fmt(-GLYPH_HALF)})`;

  const children =
    resolved.title !== undefined
      ? [el('title', {}, escapeXml(resolved.title)), resolved.markup]
      : [resolved.markup];
  let out = group(children, { class: 'aa-actor', transform: tf });
  if (actor.ghost) {
    out = group([out], { class: 'aa-ghost', opacity: fmt(GHOST_OPACITY), 'stroke-dasharray': GHOST_DASH });
  }
  if (typeof actor.count === 'number') {
    out += countBadge(x + GLYPH_HALF * abs, y - GLYPH_HALF * abs, actor.count, env);
  }
  return out;
}

/**
 * Resolve a scene reference to glyph markup. Glyph strokes are divided by the
 * total scale applied above them so rendered line weight stays uniform at
 * `env.sw` scene units everywhere, including inside the 2× zoom inset.
 */
function resolveRef(
  ref: PictogramRef | PartSceneRef,
  env: SceneEnv,
  totalScale: number,
): { markup: string; title?: string } {
  const strokeWidth = env.sw / (totalScale > 0 ? totalScale : 1);
  if (ref.kind === 'pictogram') {
    return { markup: requireGlyph(ref.name)({ strokeWidth }) };
  }
  const part = env.parts.get(ref.partId);
  if (part?.icon) {
    return {
      markup: requireGlyph(part.icon.name)({ strokeWidth }),
      title: lstr(part.name, env.lang, env.fallback) || part.id,
    };
  }
  // No pictogram authored for this part (or the part is unknown — validation
  // flags that separately): draw a labelled generic outline box.
  return {
    markup: partBox(ref.partId, strokeWidth),
    title: part ? lstr(part.name, env.lang, env.fallback) || part.id : undefined,
  };
}

function requireGlyph(name: string) {
  const gen = getGlyph(name);
  if (!gen) throw unknownPictogramError(name);
  return gen;
}

function partBox(id: string, strokeWidth: number): string {
  return glyphRoot(
    strokeWidth,
    [
      rect(2.5, 6.5, 19, 11, { rx: 1 }),
      text(12, 13.8, id, { 'font-size': 5, 'text-anchor': 'middle', fill: 'currentColor', stroke: 'none' }),
    ],
    { class: 'aa-part-box' },
  );
}

function countBadge(x: number, y: number, count: number, env: SceneEnv): string {
  return group(
    [
      circle(x, y, 4.5, { fill: 'white', 'stroke-width': fmt(env.sw) }),
      text(x, y + 1.5, `×${count}`, {
        'font-size': 4.2,
        'text-anchor': 'middle',
        fill: 'currentColor',
        stroke: 'none',
      }),
    ],
    { class: 'aa-count-badge', stroke: 'currentColor' },
  );
}

/* ---------------------------------------------------------------- *
 * Arrows
 * ---------------------------------------------------------------- */

function renderArrow(a: ArrowSpec, env: SceneEnv): string {
  const sw = env.sw;
  const base: Attrs = {
    class: `aa-arrow aa-arrow-${a.kind}`,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': fmt(sw),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  };
  const d: Pt = { x: a.to.x - a.from.x, y: a.to.y - a.from.y };
  const len = Math.hypot(d.x, d.y);
  const u: Pt = len > 0 ? { x: d.x / len, y: d.y / len } : { x: 1, y: 0 };

  switch (a.kind) {
    case 'straight': {
      // Stop the shaft short of the tip so it does not poke past the head.
      const e: Pt = { x: a.to.x - u.x * 2.4, y: a.to.y - u.y * 2.4 };
      return group([line(a.from.x, a.from.y, e.x, e.y), head(a.to, Math.atan2(u.y, u.x))], base);
    }
    case 'curved': {
      const mid: Pt = { x: (a.from.x + a.to.x) / 2, y: (a.from.y + a.to.y) / 2 };
      const bulge = Math.max(len * 0.35, 4);
      // Control point perpendicular-left of the travel direction.
      const ctrl: Pt = { x: mid.x + u.y * bulge, y: mid.y - u.x * bulge };
      const tan = unitOf({ x: a.to.x - ctrl.x, y: a.to.y - ctrl.y });
      const e: Pt = { x: a.to.x - tan.x * 2.4, y: a.to.y - tan.y * 2.4 };
      return group(
        [
          path(`M ${fmt(a.from.x)} ${fmt(a.from.y)} Q ${fmt(ctrl.x)} ${fmt(ctrl.y)} ${fmt(e.x)} ${fmt(e.y)}`),
          head(a.to, Math.atan2(tan.y, tan.x)),
        ],
        base,
      );
    }
    case 'rotate-cw':
    case 'rotate-ccw': {
      // `from` is the rotation centre, `to` a point on the radius. A 270° arc
      // reads unambiguously as rotation; the head sits on the arc tangent.
      const cw = a.kind === 'rotate-cw';
      const r = len > 0 ? len : 7;
      const a0 = len > 0 ? Math.atan2(d.y, d.x) : -Math.PI / 2;
      const a1 = a0 + (cw ? 1 : -1) * Math.PI * 1.5;
      const start: Pt = { x: a.from.x + r * Math.cos(a0), y: a.from.y + r * Math.sin(a0) };
      const end: Pt = { x: a.from.x + r * Math.cos(a1), y: a.from.y + r * Math.sin(a1) };
      return group(
        [
          path(
            `M ${fmt(start.x)} ${fmt(start.y)} A ${fmt(r)} ${fmt(r)} 0 1 ${cw ? 1 : 0} ${fmt(end.x)} ${fmt(end.y)}`,
          ),
          head(end, a1 + (cw ? Math.PI / 2 : -Math.PI / 2)),
        ],
        base,
      );
    }
    case 'press': {
      const p: Pt = { x: u.y, y: -u.x };
      const chevron = (tip: Pt): string =>
        path(
          `M ${fmt(tip.x - u.x * 2.4 + p.x * 2.8)} ${fmt(tip.y - u.y * 2.4 + p.y * 2.8)}` +
            ` L ${fmt(tip.x)} ${fmt(tip.y)}` +
            ` L ${fmt(tip.x - u.x * 2.4 - p.x * 2.8)} ${fmt(tip.y - u.y * 2.4 - p.y * 2.8)}`,
          { 'stroke-width': fmt(sw * 1.5) },
        );
      return group([chevron(a.to), chevron({ x: a.to.x - u.x * 4, y: a.to.y - u.y * 4 })], base);
    }
    case 'no': {
      // Prohibition over the from→to action line. Stays currentColor; the
      // aa-arrow-no class is the hook for consumers to restyle (e.g. red).
      const mid: Pt = { x: (a.from.x + a.to.x) / 2, y: (a.from.y + a.to.y) / 2 };
      const r = Math.min(12, Math.max(6, len / 2 + 2));
      const k = r * Math.SQRT1_2;
      return group(
        [
          line(a.from.x, a.from.y, a.to.x, a.to.y),
          circle(mid.x, mid.y, r, { 'stroke-width': fmt(sw * 1.4) }),
          line(mid.x - k, mid.y - k, mid.x + k, mid.y + k, { 'stroke-width': fmt(sw * 1.4) }),
        ],
        base,
      );
    }
  }
}

/** Filled triangular arrow head with its tip at `tip`. */
function head(tip: Pt, angle: number): string {
  const hl = 3.2;
  const hw = 1.9;
  const bx = tip.x - Math.cos(angle) * hl;
  const by = tip.y - Math.sin(angle) * hl;
  const px = -Math.sin(angle);
  const py = Math.cos(angle);
  return path(
    `M ${fmt(tip.x)} ${fmt(tip.y)} L ${fmt(bx + px * hw)} ${fmt(by + py * hw)} L ${fmt(bx - px * hw)} ${fmt(by - py * hw)} Z`,
    { class: 'aa-arrow-head', fill: 'currentColor', stroke: 'none' },
  );
}

/* ---------------------------------------------------------------- *
 * Zoom inset
 * ---------------------------------------------------------------- */

function renderZoom(z: ZoomSpec, env: SceneEnv, w: number, h: number): string {
  // Target 2× magnification, but never let the inset disc dominate the
  // scene: its radius is capped at 30% of the short scene side, and the
  // magnification follows (R / z.r) so the disc always shows exactly the
  // ringed source region.
  const R = Math.min(z.r * 2, 0.3 * Math.min(w, h));
  const mag = R / z.r;
  const inset = Math.min(R + 3, Math.min(w, h) / 2);
  const corners: Pt[] = [
    { x: inset, y: inset },
    { x: w - inset, y: inset },
    { x: inset, y: h - inset },
    { x: w - inset, y: h - inset },
  ];
  // Deterministic placement: the corner farthest from the zoomed region.
  let zc: Pt = corners[0] ?? { x: inset, y: inset };
  let best = -1;
  for (const c of corners) {
    const dd = (c.x - z.cx) ** 2 + (c.y - z.cy) ** 2;
    if (dd > best) {
      best = dd;
      zc = c;
    }
  }

  const u = unitOf({ x: zc.x - z.cx, y: zc.y - z.cy });
  const clipId = nextId('clip');
  const contentEnv: SceneEnv = { ...env, magnify: env.magnify * mag };
  const content = z.content.map((actor) => renderActor(actor, contentEnv, z.cx, z.cy)).join('');

  return group(
    [
      // Ring around the source region and a leader to the inset.
      circle(z.cx, z.cy, z.r, { class: 'aa-zoom-src', 'stroke-width': fmt(env.sw * 0.7) }),
      line(z.cx + u.x * z.r, z.cy + u.y * z.r, zc.x - u.x * R, zc.y - u.y * R, {
        class: 'aa-zoom-leader',
        'stroke-width': fmt(env.sw * 0.7),
      }),
      el('defs', {}, el('clipPath', { id: clipId }, circle(zc.x, zc.y, R))),
      circle(zc.x, zc.y, R, { class: 'aa-zoom-bg', fill: 'white', 'stroke-width': fmt(env.sw) }),
      // Clip in outer coordinates, then magnify the scene region into the disc.
      group(
        [
          group([content], {
            transform: `translate(${fmt(zc.x)} ${fmt(zc.y)}) scale(${fmt(mag)}) translate(${fmt(-z.cx)} ${fmt(-z.cy)})`,
          }),
        ],
        { 'clip-path': `url(#${clipId})` },
      ),
      circle(zc.x, zc.y, R, { class: 'aa-zoom-rim', fill: 'none', 'stroke-width': fmt(env.sw) }),
    ],
    { class: 'aa-zoom', stroke: 'currentColor', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
  );
}

function unitOf(p: Pt): Pt {
  const l = Math.hypot(p.x, p.y);
  return l > 0 ? { x: p.x / l, y: p.y / l } : { x: 1, y: 0 };
}
