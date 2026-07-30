export type Rgb = [number, number, number]

export type DitherColor =
  | "green"
  | "blue"
  | "purple"
  | "pink"
  | "orange"
  | "red"
  | "grey"

export type Seed = { fill: Rgb; line: Rgb; star: Rgb }

/** Soft pastels for charts on the cream canvas. */
export const PALETTE: Record<DitherColor, Seed> = {
  green: { fill: [150, 210, 170], line: [90, 170, 120], star: [210, 235, 220] },
  blue: { fill: [150, 190, 230], line: [90, 140, 200], star: [210, 225, 245] },
  purple: {
    fill: [190, 170, 220],
    line: [140, 110, 185],
    star: [225, 215, 240],
  },
  pink: { fill: [230, 180, 200], line: [200, 130, 160], star: [245, 220, 230] },
  // Pastel yellow / butter
  orange: {
    fill: [245, 220, 120],
    line: [210, 175, 40],
    star: [255, 240, 180],
  },
  red: { fill: [230, 160, 160], line: [200, 100, 100], star: [245, 210, 210] },
  grey: { fill: [190, 192, 185], line: [140, 142, 135], star: [220, 222, 215] },
}

export const rgb = ([r, g, b]: Rgb, k = 1, a = 1) =>
  `rgba(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)},${a})`

export const seedOfColor = (color: DitherColor): Seed => PALETTE[color]

export const isDitherColor = (value: unknown): value is DitherColor =>
  typeof value === "string" && value in PALETTE
