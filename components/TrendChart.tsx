'use client';

import React, { useMemo, useState } from 'react';
import { formatDayLabel, formatRupiah } from '@/lib/format';

export interface DailyTrendPoint {
  dateKey: string;
  grossTotal: number;
  capsterRights: number;
  netResult: number;
  count: number;
}

interface TrendChartProps {
  points: DailyTrendPoint[];
  role: 'owner' | 'capster';
}

export function TrendChart({ points, role }: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visiblePoints = useMemo(() => points.slice(-14), [points]);

  const maxValue = useMemo(() => {
    const peaks = visiblePoints.flatMap((p) => [
      p.grossTotal,
      p.capsterRights,
      Math.max(0, p.netResult),
    ]);
    return Math.max(100000, ...peaks);
  }, [visiblePoints]);

  if (visiblePoints.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
        Belum ada aktivitas pada rentang tanggal ini.
      </div>
    );
  }

  const activePoint =
    hoveredIdx !== null && visiblePoints[hoveredIdx]
      ? visiblePoints[hoveredIdx]
      : visiblePoints[visiblePoints.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span
              className="w-2 h-2 rounded-full bg-[var(--accent-gold)] inline-block"
              aria-hidden="true"
            />
            {role === 'owner' ? 'Omzet' : 'Hak Saya'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span
              className="w-2 h-2 rounded-full bg-[var(--text-muted)]/50 inline-block"
              aria-hidden="true"
            />
            {role === 'owner' ? 'Laba Toko' : 'Total Tagihan'}
          </span>
        </div>

        {activePoint ? (
          <div className="text-right tabular-nums">
            <span className="text-[var(--text-muted)] mr-2">
              {formatDayLabel(activePoint.dateKey)} ({activePoint.count}x)
            </span>
            <span className="font-semibold text-[var(--text-primary)]">
              {formatRupiah(
                role === 'owner'
                  ? activePoint.grossTotal
                  : activePoint.capsterRights
              )}
            </span>
          </div>
        ) : null}
      </div>

      <div
        className="relative h-44 flex items-end gap-1.5 sm:gap-2 pt-3 pb-1 border-b border-[var(--border-subtle)]"
        role="img"
        aria-label="Grafik tren harian transaksi"
      >
        {visiblePoints.map((pt, idx) => {
          const primaryVal =
            role === 'owner' ? pt.grossTotal : pt.capsterRights;
          const secondaryVal =
            role === 'owner' ? Math.max(0, pt.netResult) : pt.grossTotal;

          const primaryPct = Math.max(
            4,
            Math.round((primaryVal / maxValue) * 100)
          );
          const secondaryPct = Math.max(
            4,
            Math.round((secondaryVal / maxValue) * 100)
          );
          const isActive = hoveredIdx === idx;

          return (
            <button
              key={pt.dateKey}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onClick={() => setHoveredIdx(idx)}
              className={`group flex-1 h-full flex flex-col justify-end items-center gap-1.5 rounded-lg px-0.5 transition-colors ${
                isActive ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/50'
              }`}
              aria-label={`${formatDayLabel(pt.dateKey)}: ${pt.count} cukur, ${formatRupiah(primaryVal)}`}
            >
              <div className="w-full flex items-end justify-center gap-1 h-[82%]">
                <div
                  className="w-1/2 max-w-[12px] rounded-t bg-[var(--accent-gold)] transition-all duration-300"
                  style={{ height: `${primaryPct}%` }}
                />
                <div
                  className="w-1/2 max-w-[12px] rounded-t bg-[var(--text-muted)]/35 transition-all duration-300"
                  style={{ height: `${secondaryPct}%` }}
                />
              </div>
              <span className="text-[10px] leading-none text-[var(--text-muted)] tabular-nums truncate max-w-full">
                {formatDayLabel(pt.dateKey)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
