'use client';

/**
 * Login location map — Leaflet + OpenStreetMap tiles, centred on India.
 * Loaded client-only via next/dynamic (ssr:false) from page.tsx, and
 * Leaflet itself is imported inside useEffect, so no window access
 * happens during SSR. Markers are custom orange circle markers sized
 * by login count — no default Leaflet pins / marker image URLs.
 * City/state coordinates are the built-in dictionary (major Indian
 * cities + state centroids); places that cannot be plotted are listed
 * beside the map ("Elsewhere / not on map"), never dropped.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';

export interface MapPlace {
  label: string; city: string; region: string; country: string;
  count: number; accounts: string[];
}

interface Plotted extends MapPlace { lat: number; lng: number; approx: boolean }

/* Built-in coordinates, stored as [longitude, latitude]. */
const CITY_COORDS: Record<string, [number, number]> = {
  mumbai: [72.88, 19.08], delhi: [77.21, 28.61], 'new delhi': [77.21, 28.61],
  bengaluru: [77.59, 12.97], bangalore: [77.59, 12.97], hyderabad: [78.49, 17.39],
  chennai: [80.27, 13.08], kolkata: [88.36, 22.57], pune: [73.86, 18.52],
  ahmedabad: [72.57, 23.03], jaipur: [75.79, 26.91], lucknow: [80.95, 26.85],
  kanpur: [80.33, 26.45], nagpur: [79.09, 21.15], indore: [75.86, 22.72],
  bhopal: [77.41, 23.26], patna: [85.14, 25.59], vadodara: [73.18, 22.31],
  ghaziabad: [77.45, 28.67], ludhiana: [75.86, 30.90], agra: [78.01, 27.18],
  nashik: [73.79, 20.00], meerut: [77.71, 28.98], rajkot: [70.80, 22.30],
  varanasi: [82.97, 25.32], srinagar: [74.80, 34.08], aurangabad: [75.34, 19.88],
  'chhatrapati sambhajinagar': [75.34, 19.88], dhanbad: [86.43, 23.80],
  amritsar: [74.87, 31.63], prayagraj: [81.85, 25.44], allahabad: [81.85, 25.44],
  ranchi: [85.31, 23.34], coimbatore: [76.96, 11.02], jabalpur: [79.99, 23.18],
  gwalior: [78.18, 26.22], vijayawada: [80.65, 16.51], jodhpur: [73.02, 26.24],
  madurai: [78.12, 9.93], raipur: [81.63, 21.25], kota: [75.86, 25.21],
  guwahati: [91.74, 26.14], chandigarh: [76.78, 30.73], solapur: [75.91, 17.66],
  mysuru: [76.64, 12.30], mysore: [76.64, 12.30], bareilly: [79.43, 28.37],
  aligarh: [78.09, 27.88], gurugram: [77.03, 28.46], gurgaon: [77.03, 28.46],
  noida: [77.39, 28.54], beed: [75.76, 18.99], ambajogai: [76.39, 18.74],
  latur: [76.56, 18.41], nanded: [77.32, 19.16], kolhapur: [74.24, 16.71],
  sangli: [74.58, 16.85], satara: [74.02, 17.68], ahmednagar: [74.75, 19.09],
  ahilyanagar: [74.75, 19.09], jalgaon: [75.56, 21.01], akola: [77.01, 20.71],
  amravati: [77.75, 20.93], chandrapur: [79.30, 19.96], parbhani: [76.78, 19.26],
  dharashiv: [76.04, 18.19], osmanabad: [76.04, 18.19], hingoli: [77.15, 19.72],
  jalna: [75.88, 19.83], thane: [72.98, 19.22], palghar: [72.77, 19.70],
  ratnagiri: [73.31, 16.99], panaji: [73.83, 15.49], goa: [73.83, 15.49],
  kochi: [76.27, 9.93], thiruvananthapuram: [76.94, 8.52], kozhikode: [75.78, 11.26],
  surat: [72.83, 21.17], bhavnagar: [72.15, 21.76], jamnagar: [70.07, 22.47],
  udaipur: [73.71, 24.59], ajmer: [74.64, 26.45], bikaner: [73.31, 28.02],
  dehradun: [78.03, 30.32], haridwar: [78.16, 29.95], shimla: [77.17, 31.10],
  jammu: [74.86, 32.73], bhubaneswar: [85.82, 20.30], cuttack: [85.88, 20.46],
  siliguri: [88.43, 26.73], durgapur: [87.31, 23.52], asansol: [86.98, 23.67],
  shillong: [91.88, 25.58], imphal: [93.94, 24.82], aizawl: [92.72, 23.73],
  kohima: [94.11, 25.67], itanagar: [93.62, 27.10], agartala: [91.29, 23.83],
  gangtok: [88.61, 27.33], gaya: [85.00, 24.79], muzaffarpur: [85.39, 26.12],
  jamshedpur: [86.20, 22.80], bokaro: [86.15, 23.67], bilaspur: [82.14, 22.08],
  bhilai: [81.35, 21.21], ujjain: [75.78, 23.18], gorakhpur: [83.37, 26.76],
  jhansi: [78.57, 25.45], mathura: [77.67, 27.49], saharanpur: [77.55, 29.97],
  hubballi: [75.12, 15.36], hubli: [75.12, 15.36], tiruchirappalli: [78.70, 10.79],
  salem: [78.15, 11.66], warangal: [79.59, 17.97], guntur: [80.44, 16.31],
  nellore: [79.99, 14.44], visakhapatnam: [83.22, 17.69], vizag: [83.22, 17.69],
  tirupati: [79.42, 13.63], mangaluru: [74.86, 12.91], mangalore: [74.86, 12.91],
};
const STATE_COORDS: Record<string, [number, number]> = {
  maharashtra: [75.71, 19.75], gujarat: [71.19, 22.26], rajasthan: [74.22, 27.02],
  'madhya pradesh': [78.66, 22.97], 'uttar pradesh': [80.95, 26.85],
  karnataka: [76.71, 15.32], 'tamil nadu': [78.66, 11.13], kerala: [76.27, 10.85],
  'west bengal': [87.85, 22.99], bihar: [85.31, 25.10], punjab: [75.34, 31.15],
  haryana: [76.09, 29.06], delhi: [77.21, 28.61], telangana: [79.02, 18.11],
  'andhra pradesh': [79.74, 15.91], odisha: [85.10, 20.95], assam: [92.94, 26.20],
  jharkhand: [85.28, 23.61], chhattisgarh: [81.87, 21.28], uttarakhand: [79.02, 30.07],
  'himachal pradesh': [77.17, 31.10], goa: [73.83, 15.49],
  'jammu and kashmir': [74.80, 34.08], ladakh: [77.58, 34.15],
  'arunachal pradesh': [94.73, 28.22], nagaland: [94.56, 26.16], manipur: [93.91, 24.66],
  mizoram: [92.94, 23.16], tripura: [91.99, 23.94], meghalaya: [91.37, 25.47],
  sikkim: [88.51, 27.53], puducherry: [79.81, 11.94], chandigarh: [76.78, 30.73],
};

const ORANGE = '#f26a36';
const ORANGE_DEEP = '#9a3412';
const MUTED = '#5d6d84';
const INK = '#1c2434';

function esc(s: string) {
  return s.replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));
}

function pinIcon(size = 15) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

export default function LocationMap({ places }: { places: MapPlace[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [tileError, setTileError] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, Leaflet.CircleMarker>());
  const leafletRef = useRef<typeof Leaflet | null>(null);

  const { plotted, unplotted } = useMemo(() => {
    const plotted: Plotted[] = [];
    const unplotted: MapPlace[] = [];
    for (const p of places) {
      const cityKey = p.city.trim().toLowerCase();
      const regionKey = p.region.trim().toLowerCase();
      const coords = CITY_COORDS[cityKey] || STATE_COORDS[regionKey];
      const inIndia = !p.country || /^(in|india)$/i.test(p.country.trim());
      if (coords && inIndia) {
        plotted.push({ ...p, lng: coords[0], lat: coords[1], approx: !CITY_COORDS[cityKey] });
      } else {
        unplotted.push(p);
      }
    }
    plotted.sort((a, b) => b.count - a.count);
    unplotted.sort((a, b) => b.count - a.count);
    return { plotted, unplotted };
  }, [places]);

  const maxCount = Math.max(1, ...plotted.map((p) => p.count));
  const sel = plotted.find((p) => p.label === selected) || null;
  // Stable signature so markers rebuild only when the data changes.
  const plottedKey = plotted.map((p) => `${p.label}:${p.count}:${p.accounts.join(',')}`).join('|');

  /* Create the map once (client-only dynamic import of Leaflet). */
  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let timers: ReturnType<typeof setTimeout>[] = [];
    (async () => {
      const L = await import('leaflet');
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: [22.5, 79],
        zoom: 5,
        minZoom: 4,
        maxZoom: 12,
        scrollWheelZoom: false,
        attributionControl: true,
        zoomControl: true,
      });
      map.zoomControl.setPosition('bottomright');
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      });
      tiles.on('tileerror', () => { if (!cancelled) setTileError(true); });
      tiles.on('tileload', () => { if (!cancelled) setTileError(false); });
      tiles.addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
      // The section may have just become visible — fix tile sizing.
      const fix = () => { try { map.invalidateSize(); } catch { /* map removed */ } };
      timers = [setTimeout(fix, 60), setTimeout(fix, 350)];
      if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
        resizeObserver = new ResizeObserver(fix);
        resizeObserver.observe(containerRef.current);
      }
    })().catch(() => { if (!cancelled) setTileError(true); });
    const markers = markersRef.current;
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      resizeObserver?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      markers.clear();
    };
  }, []);

  /* (Re)draw orange circle markers whenever the plotted data changes. */
  useEffect(() => {
    const L = leafletRef.current;
    const layer = layerRef.current;
    if (!mapReady || !L || !layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    for (const p of plotted) {
      const r = 7 + Math.sqrt(p.count / maxCount) * 13;
      L.circleMarker([p.lat, p.lng], {
        radius: r + 8, color: 'transparent', weight: 0,
        fillColor: ORANGE, fillOpacity: 0.16, interactive: false,
      }).addTo(layer);
      const marker = L.circleMarker([p.lat, p.lng], {
        radius: r, color: '#ffffff', weight: 2,
        fillColor: ORANGE, fillOpacity: 0.82,
      }).addTo(layer);
      marker.bindPopup(
        `<div class="sa-map-popup">` +
        `<strong>${esc(p.label)}</strong>` +
        `<span>${p.count} login${p.count > 1 ? 's' : ''} · ${p.accounts.length} account${p.accounts.length > 1 ? 's' : ''}` +
        `${p.approx ? ' · plotted at state centre (city not in map data)' : ''}</span>` +
        `<small>${esc(p.accounts.join(', '))}</small></div>`,
        { closeButton: true, maxWidth: 280 }
      );
      marker.on('click', () => setSelected(p.label));
      markersRef.current.set(p.label, marker);
    }
    mapRef.current?.invalidateSize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, plottedKey]);

  /* Highlight + focus the selected place (list click or marker click). */
  const focusPlace = (p: Plotted) => {
    const next = selected === p.label ? null : p.label;
    setSelected(next);
    const map = mapRef.current;
    const marker = markersRef.current.get(p.label);
    if (!map || !marker) return;
    if (next) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const zoom = Math.max(map.getZoom(), 6);
      if (reduced) map.setView([p.lat, p.lng], zoom);
      else map.flyTo([p.lat, p.lng], zoom, { duration: 0.7 });
      marker.openPopup();
    } else {
      marker.closePopup();
    }
  };

  useEffect(() => {
    markersRef.current.forEach((marker, label) => {
      marker.setStyle({
        fillColor: label === selected ? ORANGE_DEEP : ORANGE,
        fillOpacity: label === selected ? 0.95 : 0.82,
      });
    });
  }, [selected, mapReady, plottedKey]);

  return (
    <div>
      {tileError && (
        <div role="alert" style={{
          display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 12,
          background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a',
          borderRadius: 14, padding: '12px 15px', fontSize: 13.5, lineHeight: 1.55,
        }}>
          <span style={{ flex: 'none', marginTop: 1 }}>{pinIcon(17)}</span>
          <span>
            <strong>Map tiles could not load.</strong> Check the internet connection and
            refresh — login places are still listed beside the map, so nothing is hidden.
          </span>
        </div>
      )}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(280px,100%),1fr))',
        gap: 18, alignItems: 'start',
      }}>
        <div style={{ position: 'relative' }}>
          <div ref={containerRef} className="sa-leaflet" role="application"
            aria-label="Map of login locations in India"
            style={{
              height: 'min(460px, 72dvh)', width: '100%', borderRadius: 18, overflow: 'hidden',
              border: '1px solid #e9e1d2', background: '#fdf3e7', zIndex: 0,
            }} />
          {!mapReady && (
            <div style={{
              position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
              color: MUTED, fontSize: 13.5, fontWeight: 650, pointerEvents: 'none',
            }}>
              Loading map of India…
            </div>
          )}
          {mapReady && plotted.length === 0 && (
            <div style={{
              position: 'absolute', left: 12, right: 12, bottom: 28, textAlign: 'center',
              pointerEvents: 'none',
            }}>
              <span style={{
                background: 'rgba(255,255,255,.92)', border: '1px solid #e9e1d2',
                borderRadius: 999, padding: '7px 14px', fontSize: 13, fontWeight: 700, color: MUTED,
              }}>
                No plottable locations yet — new logins will appear here
              </span>
            </div>
          )}
        </div>
        <div>
          {sel ? (
            <div style={{ background: '#fdeadd', border: '1px solid #fdba9b', borderRadius: 14, padding: '13px 15px', marginBottom: 12 }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 7, color: ORANGE_DEEP }}>
                {pinIcon()} {sel.label}
              </strong>
              <span style={{ fontSize: 13.5, color: ORANGE_DEEP }}>
                {sel.count} login{sel.count > 1 ? 's' : ''} · {sel.accounts.length} account{sel.accounts.length > 1 ? 's' : ''}
                {sel.approx ? ' · plotted at state centre (city not in map data)' : ''}
              </span>
              <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginTop: 4, overflowWrap: 'anywhere' }}>
                {sel.accounts.join(', ')}
              </span>
            </div>
          ) : (
            <p style={{ color: MUTED, fontSize: 13.5, margin: '0 0 12px', lineHeight: 1.6 }}>
              Tap a marker or a place below to see it on the map. Bigger marker = more logins.
              Markers are city-level, or state-centre when the city is not in map data.
              Scroll-zoom is off so the page keeps scrolling — use the + / − buttons or pinch.
            </p>
          )}
          <div style={{ display: 'grid', gap: 2 }}>
            {plotted.slice(0, 8).map((p) => (
              <button key={p.label} onClick={() => focusPlace(p)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
                  textAlign: 'left', background: selected === p.label ? '#fff7ed' : 'none',
                  border: selected === p.label ? '1px solid #fdba9b' : '1px solid transparent',
                  cursor: 'pointer', padding: '8px 10px', borderRadius: 10,
                  fontFamily: 'inherit', color: INK, fontSize: 13.5,
                }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span style={{ color: ORANGE, flex: 'none', display: 'inline-flex' }}>{pinIcon(14)}</span>
                  <span style={{ overflowWrap: 'anywhere' }}>{p.label}</span>
                </span>
                <strong>{p.count}</strong>
              </button>
            ))}
          </div>
          {unplotted.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '.08em', color: MUTED }}>
                ELSEWHERE / NOT ON MAP
              </div>
              {unplotted.slice(0, 8).map((p) => (
                <div key={p.label} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 4px',
                  borderTop: '1px solid #f3ecdd', fontSize: 14,
                }}>
                  <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 13.5 }}>{p.label}</span>
                  <strong>{p.count}</strong>
                </div>
              ))}
              {unplotted.length > 8 && (
                <p style={{ color: MUTED, fontSize: 12.5, margin: '6px 4px 0' }}>
                  +{unplotted.length - 8} more places in the Locations list below.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
