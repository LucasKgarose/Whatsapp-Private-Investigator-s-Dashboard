import { useRef, useEffect } from "react";
import { Chart, Tooltip } from "chart.js";
import { MatrixController, MatrixElement } from "chartjs-chart-matrix";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { HeatmapCell } from "@/types";

Chart.register(MatrixController, MatrixElement, Tooltip);

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface HeatmapViewProps {
  heatmapData: HeatmapCell[][];
  onCellClick: (day: number, hour: number) => void;
}

function HeatmapViewInner({ heatmapData, onCellClick }: HeatmapViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Flatten the 7x24 matrix into data points
    const dataPoints: { x: number; y: number; v: number }[] = [];
    for (let day = 0; day < heatmapData.length; day++) {
      const row = heatmapData[day];
      if (!row) continue;
      for (let hour = 0; hour < row.length; hour++) {
        const cell = row[hour];
        if (cell) {
          dataPoints.push({ x: hour, y: day, v: cell.count });
        }
      }
    }

    const maxCount = Math.max(1, ...dataPoints.map((d) => d.v));

    // Destroy any existing chart on this canvas (handles React strict mode double-render)
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    const existingChart = Chart.getChart(canvasRef.current);
    if (existingChart) {
      existingChart.destroy();
    }

    chartRef.current = new Chart(canvasRef.current, {
      type: "matrix" as unknown as "bar",
      data: {
        datasets: [
          {
            label: "Message Count",
            data: dataPoints as never,
            backgroundColor(ctx: { raw?: { v: number } }) {
              const value = ctx.raw?.v ?? 0;
              const alpha = Math.max(0.1, value / maxCount);
              return `rgba(59, 130, 246, ${alpha})`;
            },
            width: () => 20,
            height: () => 20,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          tooltip: {
            callbacks: {
              title: () => "",
              label(ctx: { raw?: { x: number; y: number; v: number } }) {
                const raw = ctx.raw;
                if (!raw) return "";
                return `${DAY_LABELS[raw.y]} ${raw.x}:00 — ${raw.v} messages`;
              },
            },
          },
        },
        onClick(_event: unknown, elements: { index: number }[]) {
          if (elements.length > 0) {
            const el = elements[0]!;
            const point = dataPoints[el.index];
            if (point) {
              onCellClick(point.y, point.x);
            }
          }
        },
        scales: {
          x: {
            type: "linear",
            position: "bottom",
            title: { display: true, text: "Hour of Day" },
            min: -0.5,
            max: 23.5,
            ticks: { stepSize: 1 },
          },
          y: {
            type: "linear",
            title: { display: true, text: "Day of Week" },
            min: -0.5,
            max: 6.5,
            ticks: {
              stepSize: 1,
              callback(value: string | number) {
                return DAY_LABELS[Number(value)] ?? "";
              },
            },
          },
        },
      },
    } as never);

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [heatmapData, onCellClick]);

  return (
    <section data-testid="heatmap-view" aria-label="Heatmap View" style={{ padding: "1rem" }}>
      <h2>Activity Heatmap</h2>
      <canvas ref={canvasRef} data-testid="heatmap-canvas" />
    </section>
  );
}

export function HeatmapView({ heatmapData, onCellClick }: HeatmapViewProps) {
  return (
    <ErrorBoundary
      fallbackRender={(error, retry) => (
        <section data-testid="heatmap-error" role="alert" style={{ padding: "1rem" }}>
          <h2>Activity Heatmap</h2>
          <p>Failed to render heatmap: {error.message}</p>
          <button type="button" onClick={retry} data-testid="heatmap-retry">
            Retry
          </button>
        </section>
      )}
    >
      <HeatmapViewInner heatmapData={heatmapData} onCellClick={onCellClick} />
    </ErrorBoundary>
  );
}
