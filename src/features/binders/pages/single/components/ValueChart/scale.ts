// The amounts (in cents) a chart runs between, on round numbers, with a grid
// line at each step: 31240–33810 → €310, €320, €330, €340.
export function valueScale(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  // A flat line still gets some room around it, in the middle.
  const room = max > min ? max - min : Math.max(min * 0.1, 100);
  const rough = room / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 5, 10].find((n) => n * power >= rough) ?? 10) * power);
  const low = Math.max(0, Math.floor((max > min ? min : min - room / 2) / step) * step);
  const high = Math.max(low + step, Math.ceil((max > min ? max : max + room / 2) / step) * step);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) =>
    Math.round(low + i * step),
  );
  return { low, high, ticks };
}
