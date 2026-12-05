"use client";

import { useEffect, useState } from "react";

export type ChartTheme = {
  income: string;
  expense: string;
  line: string;
  grid: string;
  axis: string;
  text: string;
  surface: string;
  fg: string;
};

const FALLBACK: ChartTheme = {
  income: "#0d9488",
  expense: "#e8622a",
  line: "#257de0",
  grid: "#ececee",
  axis: "#c2c2c2",
  text: "#6b6b73",
  surface: "#ffffff",
  fg: "#18181b",
};

function read(): ChartTheme {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string, fb: string) => s.getPropertyValue(name).trim() || fb;
  return {
    income: v("--chart-income", FALLBACK.income),
    expense: v("--chart-expense", FALLBACK.expense),
    line: v("--chart-line", FALLBACK.line),
    grid: v("--chart-grid", FALLBACK.grid),
    axis: v("--chart-axis", FALLBACK.axis),
    text: v("--chart-text", FALLBACK.text),
    surface: v("--surface", FALLBACK.surface),
    fg: v("--fg", FALLBACK.fg),
  };
}

/** Cores dos gráficos lidas dos tokens CSS; acompanha a troca de tema claro/escuro. */
export function useChartTheme() {
  const [theme, setTheme] = useState<ChartTheme>(FALLBACK);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(read());
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return theme;
}
