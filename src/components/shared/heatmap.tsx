import { cn } from "@/core/utils";

/** GitHub-style contribution heatmap. Columns are weeks (Mon → Sun). */
export function Heatmap({
  data,
  unit = "min",
  thresholds = [1, 30, 60, 120],
  className,
  label,
}: {
  data: { date: string; value: number }[];
  unit?: string;
  thresholds?: [number, number, number, number];
  className?: string;
  label: string;
}) {
  if (data.length === 0) return null;
  const first = new Date(`${data[0]!.date}T00:00:00Z`).getUTCDay();
  const pad = first === 0 ? 6 : first - 1;
  const cells: ({ date: string; value: number } | null)[] = [...Array.from({ length: pad }, () => null), ...data];
  const weeks: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const level = (v: number) => (v >= thresholds[3] ? 4 : v >= thresholds[2] ? 3 : v >= thresholds[1] ? 2 : v >= thresholds[0] ? 1 : 0);

  return (
    <div className={cn("overflow-x-auto", className)} role="img" aria-label={label}>
      <div className="flex gap-[3px]">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-[3px]">
            {week.map((cell, di) =>
              cell ? (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.value} ${unit}`}
                  className="size-[11px] rounded-[3px]"
                  style={{ background: `var(--heat-${level(cell.value)})` }}
                />
              ) : (
                <div key={`pad-${di}`} className="size-[11px]" />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
