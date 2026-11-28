"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type Datum = { label: string; value: number };

const axis = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({ active, payload, label, unit }: { active?: boolean; payload?: { value?: number }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold text-foreground tabular-nums">
        {payload[0]?.value ?? 0} {unit}
      </p>
    </div>
  );
}

/** Accessible fallback: every chart also ships a visually hidden data table. */
function DataTable({ data, title, unit }: { data: Datum[]; title: string; unit?: string }) {
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <tbody>
        {data.map((d) => (
          <tr key={d.label}>
            <th scope="row">{d.label}</th>
            <td>
              {d.value} {unit}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BarTrend({ data, title, unit, height = 220, color = "var(--chart-1)" }: { data: Datum[]; title: string; unit?: string; height?: number; color?: string }) {
  return (
    <figure aria-label={title}>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="0" />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
            <YAxis {...axis} allowDecimals={false} width={44} />
            <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltip unit={unit} />} />
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} title={title} unit={unit} />
    </figure>
  );
}

export function AreaTrend({ data, title, unit, height = 220, color = "var(--chart-2)" }: { data: Datum[]; title: string; unit?: string; height?: number; color?: string }) {
  const id = `grad-${title.replace(/\W/g, "")}`;
  return (
    <figure aria-label={title}>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
            <YAxis {...axis} allowDecimals={false} width={44} />
            <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }} content={<ChartTooltip unit={unit} />} />
            <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} title={title} unit={unit} />
    </figure>
  );
}

/** Ranked horizontal bars rendered in HTML (labels stay in text ink, values direct-labelled). */
export function RankedBars({ data, unit, max, color = "var(--chart-1)" }: { data: Datum[]; unit?: string; max?: number; color?: string }) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3 text-sm" title={`${d.label}: ${d.value} ${unit ?? ""}`}>
          <span className="truncate text-muted-foreground">{d.label}</span>
          <span className="h-2.5 rounded-r bg-muted">
            <span className="block h-full rounded-r" style={{ width: `${Math.min(100, (d.value / top) * 100)}%`, background: color }} />
          </span>
          <span className="tabular-nums">
            {d.value}
            {unit ? <span className="text-muted-foreground"> {unit}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
