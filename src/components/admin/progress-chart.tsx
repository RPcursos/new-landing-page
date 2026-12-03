"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const LABELS = ["0%", "1–24%", "25–49%", "50–74%", "75–99%", "100%"];

/** Distribuição das matrículas por faixa de progresso (série única, sem legenda). */
export function ProgressChart({ values }: { values: number[] }) {
  const data = LABELS.map((label, i) => ({ label, value: values[i] ?? 0 }));
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <figure>
      <div className="h-64 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke="#e5e7e3" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#c9cdc6" }} tick={{ fill: "#4b5a52", fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#4b5a52", fontSize: 12 }} />
            <Tooltip
              cursor={{ fill: "rgba(16,61,45,0.06)" }}
              contentStyle={{ borderRadius: 8, border: "1px solid #e5e7e3", fontSize: 13 }}
              formatter={(v) => [`${v} matrícula(s)`, "Total"]}
              labelFormatter={(l) => `Progresso ${l}`}
            />
            <Bar dataKey="value" fill="#196747" radius={[4, 4, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">Distribuição de {total} matrículas por faixa de progresso.</figcaption>
      <table className="sr-only">
        <caption>Matrículas por faixa de progresso</caption>
        <thead><tr><th>Faixa</th><th>Matrículas</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.label}><td>{d.label}</td><td>{d.value}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
