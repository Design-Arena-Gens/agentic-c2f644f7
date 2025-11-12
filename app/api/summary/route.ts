import { NextResponse } from "next/server";
import { dataset } from "@/lib/sample-data";

export function GET() {
  const { alerts, metrics, runHistory } = dataset;

  const totals = metrics.at(-1);
  const riskScore =
    alerts.reduce((score, alert) => {
      const base = alert.severity === "critical" ? 4 : alert.severity === "high" ? 3 : alert.severity === "medium" ? 2 : 1;
      return score + base * alert.confidence;
    }, 0) / alerts.length;

  return NextResponse.json({
    alerts,
    metrics,
    runHistory,
    totals,
    riskScore: Math.round(riskScore * 25)
  });
}
