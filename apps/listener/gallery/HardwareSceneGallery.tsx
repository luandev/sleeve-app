import React from 'react';
import { Action } from '../src/design';
import { TrackRow } from '../src/TrackRow';
import { PreferencesProvider } from '../src/Preferences';
import { MotionPolicyProvider } from '../src/MotionPolicy';

export type HardwareScene = {
  name: string;
  title: string;
  missing: boolean;
  textScale: number;
  discAngle: number;
  audioDbfs: number;
  visualDrive: number;
};

// Browser-only, opt-in illustration. No audio, timers, image loader or live data.
export default function HardwareSceneGallery({ scene }: { scene: HardwareScene }) {
  return <PreferencesProvider><MotionPolicyProvider>
    <style>{`
      html, body, #root { height: auto; min-height: 100%; }
      body { overflow: auto; }
      #root { display: block; }
    `}</style>
    <main data-testid="hardware-frame" style={{
      boxSizing: 'border-box', flex: '0 0 auto', minHeight: '100vh', width: '100%', padding: 24,
      background: '#0E0D0C', color: '#EFEAE2', fontFamily: 'sans-serif',
    }}>
      <section style={{ maxWidth: 880, margin: '0 auto', display: 'grid', gap: 24 }}>
        <header>
          <h1 style={{ fontFamily: 'serif', fontSize: 28 }}>Hardware · {scene.name}</h1>
          <p>Synthetic component scene · frozen inputs</p>
        </header>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
          <svg data-testid="hardware-disc" data-angle={scene.discAngle} role="img"
            aria-label={scene.missing ? 'Cover unavailable' : 'Synthetic Amber Ledger cover and disc'}
            viewBox="0 0 240 160" style={{ width: 240, maxWidth: '100%', flexShrink: 0 }}>
            <rect x="2" y="2" width="156" height="156" rx="6" fill={scene.missing ? '#181818' : '#C45E35'} stroke="#8E8887" />
            {!scene.missing && <><circle cx="65" cy="64" r="38" fill="#EFEAE2" /><path d="M4 134L154 30V156H4Z" fill="#9C784E" /></>}
            <g transform={`rotate(${scene.discAngle} 160 80)`}>
              <circle cx="160" cy="80" r="76" fill="#181818" stroke="#8E8887" />
              {[32, 44, 56, 66].map(r => <circle key={r} cx="160" cy="80" r={r} fill="none" stroke="#383331" />)}
              <circle cx="160" cy="80" r="20" fill="#9C784E" />
              <path d="M160 80V15" stroke="#EFEAE2" strokeWidth="2" />
            </g>
          </svg>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <h2 style={{ fontFamily: 'serif', overflowWrap: 'anywhere' }}>{scene.missing ? 'Cover unavailable' : 'Amber Ledger'}</h2>
            <p>North Desk · synthetic artwork</p>
            <p style={{ fontVariantNumeric: 'tabular-nums' }}>00:12 / 03:00</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          {[
            { label: 'Audio level', value: `${scene.audioDbfs} dBFS`, fraction: (scene.audioDbfs + 60) / 60 },
            { label: 'Visual drive', value: `${scene.visualDrive}%`, fraction: scene.visualDrive / 100 },
          ].map(meter => <div key={meter.label} style={{ flex: '1 1 180px', padding: 16,
            border: '1px solid #8E8887', borderTopColor: '#EFEAE2', borderRadius: 8, background: '#181818' }}>
            <p>{meter.label}</p>
            <svg aria-hidden="true" viewBox="0 0 160 54" style={{ width: 160, maxWidth: '100%' }}>
              <path d="M10 48Q80 -30 150 48" fill="none" stroke="#9C784E" strokeWidth="2" />
              <g transform={`rotate(${scene.missing ? -60 : -60 + meter.fraction * 120} 80 50)`}>
                <path d="M80 50V5" stroke="#EFEAE2" strokeWidth="3" />
              </g>
            </svg>
            <p data-testid="hardware-reading" style={{ fontVariantNumeric: 'tabular-nums' }}>{scene.missing ? 'Unavailable' : meter.value}</p>
          </div>)}
        </div>
        <div data-testid="hardware-row">
          <TrackRow title={scene.title} index={1} disc={1} duration={180000}
            selected={false} inspected={false} playing={false}
            disabled={scene.missing} onInspect={() => {}} onPlay={() => {}} />
        </div>
        <div data-testid="hardware-action"><Action label="Play Amber" disabled={scene.missing} onPress={() => {}} /></div>
        <p>Disc and gauges are injected illustrations. Action and TrackRow use current shared components.</p>
      </section>
    </main>
  </MotionPolicyProvider></PreferencesProvider>;
}
