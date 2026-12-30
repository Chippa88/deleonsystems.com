import { useMemo, useState } from 'react';
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import usStatesTopology from 'us-atlas/states-10m.json';
import { regionByFips, regionName } from '../domain/geo';
import { formatInt, formatUsd } from '../domain/format';
import type { Opportunity } from '../domain/opportunity';

interface StateStat {
  code: string;
  name: string;
  count: number;
  verifiedCount: number;
  demoCount: number;
  totalValueUsd: number;
}

interface Props {
  opportunities: Opportunity[];
  selectedRegion: string | null;
  onSelectRegion: (code: string | null) => void;
}

const WIDTH = 960;
const HEIGHT = 580;

function fillForCount(count: number, max: number): string {
  if (count === 0) return '#131f33';
  const ratio = Math.min(1, count / Math.max(1, max));
  if (ratio > 0.75) return '#0f766e';
  if (ratio > 0.4) return '#115e59';
  if (ratio > 0.15) return '#164e63';
  return '#1e3a5f';
}

export function UsOpportunityMap({ opportunities, selectedRegion, onSelectRegion }: Props) {
  const [hovered, setHovered] = useState<string | null>(null);

  const { features, projection } = useMemo(() => {
    const topo = usStatesTopology as unknown as Topology<{ states: GeometryCollection }>;
    const fc = feature(topo, topo.objects.states);
    const proj = geoAlbersUsa().fitSize([WIDTH - 24, HEIGHT - 24], fc);
    proj.translate([WIDTH / 2, HEIGHT / 2]);
    return { features: fc.features, projection: proj };
  }, []);

  const pathGen = useMemo(() => geoPath(projection), [projection]);

  const { byState, nationalCount, maxCount } = useMemo(() => {
    const map = new Map<string, StateStat>();
    let national = 0;
    for (const o of opportunities) {
      if (o.location.region === 'US') {
        national++;
        continue;
      }
      const code = o.location.region;
      const cur = map.get(code) ?? {
        code,
        name: regionName(code),
        count: 0,
        verifiedCount: 0,
        demoCount: 0,
        totalValueUsd: 0,
      };
      cur.count++;
      if (o.isDemonstration) cur.demoCount++;
      else cur.verifiedCount++;
      cur.totalValueUsd += o.opportunity.estimatedValueUsd ?? 0;
      map.set(code, cur);
    }
    let max = 0;
    for (const s of map.values()) max = Math.max(max, s.count);
    return { byState: map, nationalCount: national, maxCount: max };
  }, [opportunities]);

  const activeInfo = hovered
    ? byState.get(hovered) ?? { code: hovered, name: regionName(hovered), count: 0, verifiedCount: 0, demoCount: 0, totalValueUsd: 0 }
    : selectedRegion && selectedRegion !== 'US'
      ? byState.get(selectedRegion) ?? null
      : null;

  return (
    <div className="panel stack-md">
      <div className="row-between">
        <div>
          <strong style={{ fontSize: '0.95rem' }}>United States opportunity coverage</strong>
          <div className="dim" style={{ fontSize: '0.8rem' }}>
            Click or focus any state to filter records. Self-hosted Albers USA geometry (zero external map APIs).
          </div>
        </div>
        <div className="row-wrap" style={{ gap: '0.4rem' }}>
          <button
            type="button"
            className="chip"
            aria-pressed={selectedRegion === null}
            onClick={() => onSelectRegion(null)}
          >
            All ({formatInt(opportunities.length)})
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={selectedRegion === 'US'}
            onClick={() => onSelectRegion(selectedRegion === 'US' ? null : 'US')}
          >
            Nationwide ({formatInt(nationalCount)})
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="us-map-svg"
        role="group"
        aria-label="Interactive choropleth map of United States commercial opportunities by state"
      >
        <g>
          {features.map((f) => {
            const fips = String(f.id ?? '').padStart(2, '0');
            const region = regionByFips(fips);
            if (!region) return null;
            const d = pathGen(f);
            if (!d) return null;
            const stat = byState.get(region.code);
            const count = stat?.count ?? 0;
            const isSelected = selectedRegion === region.code;
            return (
              <path
                key={region.code}
                d={d}
                className={`us-state${isSelected ? ' selected' : ''}`}
                fill={isSelected ? '#14b8a6' : fillForCount(count, maxCount)}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`${region.name}: ${count} ${count === 1 ? 'opportunity' : 'opportunities'}`}
                onMouseEnter={() => setHovered(region.code)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(region.code)}
                onBlur={() => setHovered(null)}
                onClick={() => onSelectRegion(isSelected ? null : region.code)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRegion(isSelected ? null : region.code);
                  }
                }}
              >
                <title>
                  {region.name} ({region.code}): {count} opportunity record(s)
                </title>
              </path>
            );
          })}
        </g>
      </svg>

      <div className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem', fontSize: '0.84rem' }}>
        <div role="status" aria-live="polite">
          {activeInfo ? (
            <span>
              <strong>
                {activeInfo.name} ({activeInfo.code})
              </strong>
              : <span className="mono">{formatInt(activeInfo.count)}</span> records (
              <span className="mono teal">{formatInt(activeInfo.verifiedCount)}</span> verified,{' '}
              <span className="mono">{formatInt(activeInfo.demoCount)}</span> demo)
              {activeInfo.totalValueUsd > 0 && (
                <span>
                  {' '}
                  · Reported value <span className="mono">{formatUsd(activeInfo.totalValueUsd, true)}</span>
                </span>
              )}
            </span>
          ) : (
            <span className="muted">Hover or select a state to inspect counts and reported values.</span>
          )}
        </div>

        <div className="row-wrap" style={{ fontSize: '0.74rem' }} aria-label="Map density legend">
          <span className="dim">Density:</span>
          {[
            ['#131f33', '0'],
            ['#1e3a5f', 'Low'],
            ['#164e63', 'Med'],
            ['#0f766e', 'High'],
            ['#14b8a6', 'Selected'],
          ].map(([color, label]) => (
            <span key={label} className="row-wrap" style={{ gap: '0.28rem' }}>
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 2,
                  background: color,
                  border: '1px solid var(--border-strong)',
                  display: 'inline-block',
                }}
              />
              <span className="dim">{label}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
