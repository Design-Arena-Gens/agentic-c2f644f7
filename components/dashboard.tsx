'use client';

import { useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format } from "date-fns";
import { dataset as defaultDataset, type DashboardDataset, type MailAlert, type ThreatSeverity } from "@/lib/sample-data";
import clsx from "clsx";

const severityPalette: Record<ThreatSeverity, string> = {
  low: "bg-emerald-500/30 text-emerald-300 ring-emerald-500/40",
  medium: "bg-amber-500/20 text-amber-200 ring-amber-500/40",
  high: "bg-orange-500/30 text-orange-200 ring-orange-500/40",
  critical: "bg-rose-500/30 text-rose-200 ring-rose-500/40"
};

const severityOrder: ThreatSeverity[] = ["critical", "high", "medium", "low"];

const threatPalette: Record<MailAlert["threatType"], string> = {
  phishing: "text-sky-200",
  malware: "text-emerald-200",
  spam: "text-purple-200",
  spoofing: "text-indigo-200",
  "credential theft": "text-rose-200"
};

interface DashboardProps {
  data?: DashboardDataset;
}

export function Dashboard({ data = defaultDataset }: DashboardProps) {
  const [severityFilter, setSeverityFilter] = useState<ThreatSeverity | "all">("all");
  const [dispositionFilter, setDispositionFilter] = useState<MailAlert["disposition"] | "all">("all");

  const filteredAlerts = useMemo(() => {
    return data.alerts.filter((alert) => {
      if (severityFilter !== "all" && alert.severity !== severityFilter) {
        return false;
      }
      if (dispositionFilter !== "all" && alert.disposition !== dispositionFilter) {
        return false;
      }
      return true;
    });
  }, [data.alerts, severityFilter, dispositionFilter]);

  const aggregate = useMemo(() => {
    const latest = data.metrics.at(-1);
    const maliciousCount = latest?.malicious ?? 0;
    const totalScanned = latest?.totalScanned ?? 0;
    const quarantineRate = latest ? Math.round((latest.quarantined / latest.malicious) * 100) : 0;
    const falsePositiveRate = latest ? ((latest.falsePositive / latest.quarantined) * 100).toFixed(1) : "0";
    const topThreats = Object.entries(
      data.alerts.reduce<Record<MailAlert["threatType"], number>>((acc, alert) => {
        acc[alert.threatType] = (acc[alert.threatType] ?? 0) + 1;
        return acc;
      }, {} as Record<MailAlert["threatType"], number>)
    )
      .map(([threat, count]) => ({ threat, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return {
      latest,
      maliciousCount,
      totalScanned,
      quarantineRate,
      falsePositiveRate,
      topThreats
    };
  }, [data]);

  return (
    <div className="mx-auto flex min-h-screen w-full flex-col gap-8 px-6 py-8 lg:max-w-7xl lg:px-12">
      <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-2xl shadow-blue-500/10 backdrop-blur lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">Realtime Email Defense</p>
          <h1 className="text-3xl font-semibold text-white">SentinelMail Operations Center</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Monitor inbound threats, automated playbook runs, and containment outcomes across your enterprise mail flow.
            All metrics refresh continuously from the detection pipeline.
          </p>
        </div>
        <div className="flex gap-3">
          <FilterBadge
            label="Severity"
            value={severityFilter === "all" ? "All" : severityFilter}
            options={["all", ...severityOrder]}
            onSelect={(value) => setSeverityFilter(value as typeof severityFilter)}
          />
          <FilterBadge
            label="Disposition"
            value={dispositionFilter}
            options={["all", "quarantined", "blocked", "delivered"]}
            onSelect={(value) => setDispositionFilter(value as typeof dispositionFilter)}
          />
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Malicious detections"
          value={aggregate.maliciousCount.toLocaleString()}
          caption={`${Math.round((aggregate.maliciousCount / (aggregate.totalScanned || 1)) * 100)}% of inbound volume`}
          accent="from-sky-400/60 via-sky-500/25 to-transparent"
        />
        <MetricCard
          label="Quarantine effectiveness"
          value={`${aggregate.quarantineRate}%`}
          caption="Automated containment success over last 24h"
          accent="from-emerald-400/60 via-emerald-500/25 to-transparent"
        />
        <MetricCard
          label="False positive rate"
          value={`${aggregate.falsePositiveRate}%`}
          caption="Manual release requests trending downward"
          accent="from-amber-400/60 via-amber-500/25 to-transparent"
        />
        <MetricCard
          label="Playbook coverage"
          value={`${data.runHistory.filter((run) => run.status === "success").length}/${data.runHistory.length}`}
          caption="Automations executed successfully this shift"
          accent="from-violet-400/60 via-violet-500/25 to-transparent"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <div className="col-span-3 rounded-3xl border border-white/5 bg-slate-900/70 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Threat Volume Trend</h2>
            <span className="text-xs uppercase tracking-wide text-slate-400">24 Hour Window</span>
          </div>
          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.metrics}>
                <defs>
                  <linearGradient id="scanVolume" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="maliciousVolume" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#f87171" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#f87171" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={(value) => format(new Date(value), "HH:mm")}
                  stroke="#64748b"
                  fontSize={12}
                />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "#0f172a",
                    border: "1px solid rgba(148, 163, 184, 0.2)",
                    borderRadius: 12
                  }}
                  labelFormatter={(label) => format(new Date(label), "MMM d, HH:mm")}
                />
                <Area type="monotone" dataKey="totalScanned" stroke="#38bdf8" fillOpacity={1} fill="url(#scanVolume)" />
                <Area type="monotone" dataKey="malicious" stroke="#f87171" fillOpacity={1} fill="url(#maliciousVolume)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-300">
            {aggregate.topThreats.map(({ threat, count }) => (
              <div key={threat} className="flex items-center gap-2 rounded-xl border border-slate-700/60 px-4 py-2">
                <span className={clsx("inline-flex h-2 w-2 rounded-full bg-white/70", threatPalette[threat as keyof typeof threatPalette])} />
                <span className="font-medium capitalize tracking-wide text-white">
                  {threat}
                </span>
                <span className="text-xs text-slate-400">{count} detections</span>
              </div>
            ))}
          </div>
        </div>
        <div className="col-span-2 rounded-3xl border border-white/5 bg-slate-900/70 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Automation Runbook</h2>
            <span className="text-xs uppercase tracking-wide text-slate-400">SOAR integrations</span>
          </div>
          <ul className="mt-6 flex flex-col gap-4">
            {data.runHistory.map((run) => (
              <li
                key={run.id}
                className="rounded-2xl border border-slate-700/50 bg-slate-800/30 p-4 transition hover:border-slate-500/70"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{run.name}</h3>
                    <p className="text-xs text-slate-400">
                      {format(new Date(run.executedAt), "MMM d, HH:mm")} · {run.durationSeconds}s runtime
                    </p>
                  </div>
                  <StatusChip status={run.status} />
                </div>
                <p className="mt-3 text-sm text-slate-300">{run.summary}</p>
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
                  <span className="rounded-full border border-slate-600 px-3 py-1">
                    Impacted users: {run.impactedUsers}
                  </span>
                  <span className="rounded-full border border-slate-600 px-3 py-1">{run.id}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <div className="col-span-3 rounded-3xl border border-white/5 bg-slate-900/70 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Threat Inbox</h2>
            <span className="text-xs text-slate-400">{filteredAlerts.length} matches</span>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-700/50">
            <table className="min-w-full divide-y divide-slate-800 text-sm">
              <thead className="bg-slate-900/80">
                <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-4 py-3 font-medium">Alert</th>
                  <th className="px-4 py-3 font-medium">Threat</th>
                  <th className="px-4 py-3 font-medium">Disposition</th>
                  <th className="px-4 py-3 font-medium">Indicators</th>
                  <th className="px-4 py-3 font-medium">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredAlerts.map((alert) => (
                  <tr key={alert.id} className="bg-slate-900/30 transition hover:bg-slate-900/60">
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-col">
                        <span className="font-medium text-white">{alert.subject}</span>
                        <span className="text-xs text-slate-400">
                          {alert.sender} → {alert.recipient}
                        </span>
                        <span className="mt-1 text-xs text-slate-500">
                          Detected {format(new Date(alert.detectedAt), "MMM d, HH:mm")}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-col gap-2">
                        <span
                          className={clsx(
                            "inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset",
                            severityPalette[alert.severity]
                          )}
                        >
                          <span className="h-2 w-2 rounded-full bg-current" />
                          {alert.severity.toUpperCase()}
                        </span>
                        <span className={clsx("text-xs font-medium capitalize", threatPalette[alert.threatType])}>
                          {alert.threatType}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top capitalize text-slate-300">{alert.disposition}</td>
                    <td className="px-4 py-3 align-top">
                      <ul className="flex flex-wrap gap-2 text-xs text-slate-300">
                        {alert.indicators.map((ioc) => (
                          <li key={ioc} className="rounded-full bg-slate-800/60 px-3 py-1">
                            {ioc}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <span className="text-sm font-semibold text-white">{Math.round(alert.confidence * 100)}%</span>
                      <p className="text-xs text-slate-500">{alert.attachments} attachments</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="col-span-2 rounded-3xl border border-white/5 bg-slate-900/70 p-6">
          <h2 className="text-lg font-semibold text-white">Response Checklist</h2>
          <ul className="mt-4 flex flex-col gap-3 text-sm text-slate-300">
            {playbookItems.map((item) => (
              <li
                key={item.title}
                className="rounded-2xl border border-slate-700/50 bg-slate-800/30 p-4 transition hover:border-slate-500/70"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                  </div>
                  <span className={clsx("rounded-full px-3 py-1 text-xs font-medium uppercase", item.badgeClass)}>
                    {item.badge}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-2xl border border-blue-500/40 bg-blue-500/10 p-4 text-sm text-blue-200">
            <p className="font-semibold">Enterprise Risk Posture</p>
            <p className="mt-1 text-slate-200">
              Current risk score:{" "}
              <span className="font-semibold text-white">
                {Math.round(
                  data.alerts.reduce((acc, alert) => acc + severityOrder.indexOf(alert.severity) * alert.confidence, 0)
                )}
              </span>
              . Automated containment continues to reduce lateral movement likelihood.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

const playbookItems = [
  {
    title: "Review quarantined VIP mail for targeted phishing",
    description: "Prioritize executive and finance distribution groups with credential theft indicators.",
    badge: "Priority 1",
    badgeClass: "bg-rose-500/30 text-rose-100"
  },
  {
    title: "Correlate malware attachments across endpoints",
    description: "Cross-reference SHA256 hashes with EDR telemetry to verify containment success.",
    badge: "Priority 2",
    badgeClass: "bg-amber-500/20 text-amber-100"
  },
  {
    title: "Notify affected recipients",
    description: "Raise ServiceNow ticket for high-confidence threats to inform recipients and track remediation.",
    badge: "Ticket",
    badgeClass: "bg-sky-500/20 text-sky-100"
  },
  {
    title: "Handoff to threat intelligence",
    description: "Share red team artifacts to enrich detection signatures and block future campaigns.",
    badge: "Intel",
    badgeClass: "bg-emerald-500/20 text-emerald-100"
  }
] as const;

function MetricCard({
  label,
  value,
  caption,
  accent
}: {
  label: string;
  value: string;
  caption: string;
  accent: string;
}) {
  return (
    <article className="relative overflow-hidden rounded-3xl border border-white/5 bg-slate-900/70 p-6 shadow-lg shadow-blue-500/10">
      <div className={clsx("pointer-events-none absolute inset-0 opacity-80", `bg-gradient-to-br ${accent}`)} />
      <div className="relative">
        <p className="text-xs uppercase tracking-wide text-slate-300">{label}</p>
        <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
        <p className="mt-3 text-xs text-slate-200">{caption}</p>
      </div>
    </article>
  );
}

function FilterBadge({
  label,
  value,
  options,
  onSelect
}: {
  label: string;
  value: string;
  options: readonly string[];
  onSelect: (value: string) => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="rounded-full border border-slate-700/70 bg-slate-900/50 px-4 py-2 text-sm text-white transition hover:border-sky-500/70 hover:text-sky-100">
          <span className="text-xs uppercase text-slate-400">{label}</span>
          <span className="ml-2 font-semibold capitalize text-white">{value}</span>
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={8}
          className="min-w-[160px] rounded-2xl border border-slate-700/50 bg-slate-900/95 p-1 text-sm text-white shadow-xl shadow-blue-500/10"
        >
          {options.map((option) => (
            <DropdownMenu.Item
              key={option}
              onSelect={() => onSelect(option)}
              className={clsx(
                "flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 capitalize text-slate-300 outline-none transition hover:bg-slate-800/80 hover:text-white data-[highlighted]:bg-slate-800/80",
                option === value && "bg-sky-500/10 text-white"
              )}
            >
              {option}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function StatusChip({ status }: { status: "success" | "warning" | "failed" }) {
  const map = {
    success: "bg-emerald-500/20 text-emerald-200",
    warning: "bg-amber-500/20 text-amber-200",
    failed: "bg-rose-500/20 text-rose-200"
  } as const;

  return (
    <span className={clsx("rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide", map[status])}>
      {status}
    </span>
  );
}

export default Dashboard;
