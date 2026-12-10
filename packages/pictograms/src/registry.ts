/**
 * Name → generator registry for the builtin pictogram set.
 *
 * The Record is keyed by the BuiltinPictogram union, so adding a name to the
 * api without providing a drawing here is a compile error (and vice versa).
 */
import { BUILTIN_PICTOGRAMS, type BuiltinPictogram } from './api.js';
import type { GlyphGenerator } from './primitives.js';
import { bolt, bracket, camLock, dowel, nut, panel, screw, shelfBoard, tube, washer } from './glyphs/parts.js';
import {
  allenKey,
  clamp,
  drill,
  hammer,
  pencil,
  screwdriverFlat,
  screwdriverPh,
  tapeMeasure,
  wrench,
} from './glyphs/tools.js';
import { handHold, handPress, twoPeople } from './glyphs/hands.js';
import { arrowAssemble, check, cross, noHammer, phoneHelp, warningTriangle } from './glyphs/signs.js';
import { boxOpen, clock, magnetSensor } from './glyphs/misc.js';

const REGISTRY: Record<BuiltinPictogram, GlyphGenerator> = {
  panel,
  'shelf-board': shelfBoard,
  screw,
  bolt,
  nut,
  washer,
  'cam-lock': camLock,
  dowel,
  bracket,
  'allen-key': allenKey,
  'screwdriver-ph': screwdriverPh,
  'screwdriver-flat': screwdriverFlat,
  wrench,
  hammer,
  drill,
  'hand-press': handPress,
  'hand-hold': handHold,
  'two-people': twoPeople,
  'no-hammer': noHammer,
  pencil,
  'tape-measure': tapeMeasure,
  'warning-triangle': warningTriangle,
  check,
  cross,
  'phone-help': phoneHelp,
  'box-open': boxOpen,
  clock,
  'arrow-assemble': arrowAssemble,
  'magnet-sensor': magnetSensor,
  tube,
  clamp,
};

export function getGlyph(name: string): GlyphGenerator | undefined {
  return Object.prototype.hasOwnProperty.call(REGISTRY, name)
    ? REGISTRY[name as BuiltinPictogram]
    : undefined;
}

/** Error for an unknown pictogram name; the message lists every valid name. */
export function unknownPictogramError(name: string): Error {
  return new Error(`Unknown pictogram "${name}". Valid names: ${BUILTIN_PICTOGRAMS.join(', ')}`);
}
