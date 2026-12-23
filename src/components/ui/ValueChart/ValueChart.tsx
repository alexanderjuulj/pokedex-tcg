import type React from "react";
import { useState } from "react";
import { formatValue } from "@/lib/money";
import { daysBetween, formatDate } from "@/lib/utils";
import { valueScale } from "./scale";
import styles from "./ValueChart.module.scss";

type ValueChartProps = {
  // Two or more, oldest first, in cents.
  points: { day: string; value: number }[];
  label: string;
};

// A line of amounts over time. Touch or hover to read a day; the numbers are
// under it too. The line stretches with the page (its viewBox is percent),
// so everything with a shape or text of its own is HTML on top.
const ValueChart: React.FC<ValueChartProps> = ({ points, label }) => {
  const [active, setActive] = useState<number | null>(null);
  const first = points[0].day;
  const last = points[points.length - 1];
  const span = daysBetween(first, last.day);
  const { low, high, ticks } = valueScale(points.map((point) => point.value));
  const x = (day: string) => (daysBetween(first, day) / span) * 100;
  const y = (value: number) => 100 - ((value - low) / (high - low)) * 100;
  const shown = points[active ?? points.length - 1] ?? last;

  const pick = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * 100;
    let nearest = 0;
    points.forEach((point, index) => {
      if (Math.abs(x(point.day) - at) < Math.abs(x(points[nearest].day) - at)) nearest = index;
    });
    setActive(nearest);
  };

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chart_reading}>
        <strong>{formatValue(shown.value)}</strong> {formatDate(shown.day)}
      </figcaption>
      <div className={styles.chart_body}>
        <div className={styles.chart_scale} aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} style={{ top: `${y(tick)}%` }}>
              {formatValue(tick)}
            </span>
          ))}
        </div>
        <div
          className={styles.chart_plot}
          role="img"
          aria-label={`${label}: ${formatValue(points[0].value)} on ${formatDate(first)}, ${formatValue(last.value)} on ${formatDate(last.day)}`}
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((tick) => (
            <div key={tick} className={styles.chart_grid} style={{ top: `${y(tick)}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline points={points.map((point) => `${x(point.day)},${y(point.value)}`).join(" ")} />
          </svg>
          {active !== null && (
            <div className={styles.chart_cross} style={{ left: `${x(shown.day)}%` }} />
          )}
          <div
            className={styles.chart_dot}
            style={{ left: `${x(shown.day)}%`, top: `${y(shown.value)}%` }}
          />
        </div>
      </div>
      <div className={styles.chart_days} aria-hidden>
        <span>{formatDate(first)}</span>
        <span>{formatDate(last.day)}</span>
      </div>
      <details className={styles.chart_numbers}>
        <summary>Day by day</summary>
        <table>
          <tbody>
            {[...points].reverse().map((point) => (
              <tr key={point.day}>
                <th scope="row">{formatDate(point.day)}</th>
                <td>{formatValue(point.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
};

export default ValueChart;
