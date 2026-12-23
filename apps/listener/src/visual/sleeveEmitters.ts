export type Rectangle = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Edge = 'top' | 'right' | 'bottom' | 'left';
export type EdgeColors = Readonly<Record<Edge, readonly [number, number, number]>>;
export type SleeveEmitter = Readonly<{
  edge: Edge;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: readonly [number, number, number];
}>;

const edges: readonly Edge[] = ['top', 'right', 'bottom', 'left'];
export const MAX_EMITTERS_PER_EDGE = 4;
const validRectangle = (rect: Rectangle) =>
  [rect.x, rect.y, rect.width, rect.height, rect.x + rect.width, rect.y + rect.height].every(Number.isFinite) &&
  rect.width > 0 && rect.height > 0;

/** Bounds share screen pixels (Y down). Output uses renderer UVs (Y up).
 * rotationDegrees is clockwise about the unrotated sleeve's center; do not pass
 * a rotated bounding box. Colors remain attached to their artwork edges.
 */
export function mapSleeveEmitters({
  sleeve, renderer, colors, rotationDegrees = 0, samplesPerEdge = 1, speedPixels = 1,
}: {
  sleeve: Rectangle;
  renderer: Rectangle;
  colors: EdgeColors;
  rotationDegrees?: number;
  samplesPerEdge?: number;
  speedPixels?: number;
}): SleeveEmitter[] {
  if (!validRectangle(sleeve) || !validRectangle(renderer) ||
      !Number.isFinite(rotationDegrees) || !Number.isInteger(samplesPerEdge) || samplesPerEdge < 1 ||
      !Number.isFinite(speedPixels) || speedPixels <= 0 ||
      !edges.every(edge => colors[edge]?.length === 3 &&
        colors[edge].every(value => Number.isFinite(value) && value >= 0 && value <= 255))) return [];

  const count = Math.min(samplesPerEdge, MAX_EMITTERS_PER_EDGE);
  const degrees = ((rotationDegrees % 360) + 360) % 360;
  const angle = degrees * Math.PI / 180;
  // Exact quarter turns keep boundary samples inside despite trig roundoff.
  const quarter = degrees / 90;
  const cos = Number.isInteger(quarter) ? [1, 0, -1, 0][quarter] : Math.cos(angle);
  const sin = Number.isInteger(quarter) ? [0, 1, 0, -1][quarter] : Math.sin(angle);
  const cx = sleeve.x + sleeve.width / 2, cy = sleeve.y + sleeve.height / 2;
  const result: SleeveEmitter[] = [];
  for (const edge of edges) {
    const horizontal = edge === 'top' || edge === 'bottom';
    const nx = edge === 'left' ? -1 : edge === 'right' ? 1 : 0;
    const ny = edge === 'top' ? -1 : edge === 'bottom' ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      const dx = horizontal ? t * sleeve.width : nx * sleeve.width / 2;
      const dy = horizontal ? ny * sleeve.height / 2 : t * sleeve.height;
      const x = (cx + dx * cos - dy * sin - renderer.x) / renderer.width;
      const y = 1 - (cy + dx * sin + dy * cos - renderer.y) / renderer.height;
      // Skip hidden points rather than pinning their jets to a viewport boundary.
      if (x < 0 || x > 1 || y < 0 || y > 1) continue;
      const vx = (nx * cos - ny * sin) * speedPixels / renderer.width;
      const vy = -(nx * sin + ny * cos) * speedPixels / renderer.height;
      if (![x, y, vx, vy].every(Number.isFinite)) continue;
      result.push({ edge, x, y, vx, vy, color: [...colors[edge]] });
    }
  }
  return result;
}
