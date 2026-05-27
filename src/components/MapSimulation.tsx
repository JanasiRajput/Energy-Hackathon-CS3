import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Search, AlertTriangle, MapPin } from 'lucide-react';
import { generateDetours, lerp } from '../utils/simulation';
import type { SimulationPhaseData, SensitiveReceptorSimulation } from '../utils/simulation';
import type { ConstructionProject } from '../utils/ontario511';

// Detour animation CSS
const detourAnimationCSS = `
@keyframes detour-dash {
  to {
    stroke-dashoffset: -40;
  }
}
.detour-animated-line {
  stroke-dasharray: 10, 8;
  animation: detour-dash 1.2s linear infinite !important;
}
`;

interface MapSimulationProps {
  centerLat: number;
  centerLng: number;
  timelineValue: number;
  constructionType: 'lane_closure' | 'full_reconstruction' | 'resurfacing';
  durationWeeks: number;
  activeProject: ConstructionProject | null;
  onLocationSelect: (lat: number, lng: number, addressName: string) => void;
  metrics: SimulationPhaseData;
  receptors: SensitiveReceptorSimulation[];
}

export const MapSimulation: React.FC<MapSimulationProps> = ({
  centerLat,
  centerLng,
  timelineValue,
  constructionType,
  durationWeeks,
  activeProject,
  onLocationSelect,
  metrics,
  receptors
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Layer references
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const trafficLayerRef = useRef<L.LayerGroup | null>(null);
  const noiseLayerRef = useRef<L.LayerGroup | null>(null);
  const pollutionLayerRef = useRef<L.LayerGroup | null>(null);
  const detourLayerRef = useRef<L.LayerGroup | null>(null);
  const receptorsLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLng],
      zoom: 14,
      zoomControl: true,
      attributionControl: true
    });

    mapRef.current = map;

    // Use CartoDB Voyager for a light, clean map
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
    }).addTo(map);

    // Create layer groups
    markersLayerRef.current = L.layerGroup().addTo(map);
    trafficLayerRef.current = L.layerGroup().addTo(map);
    noiseLayerRef.current = L.layerGroup().addTo(map);
    pollutionLayerRef.current = L.layerGroup().addTo(map);
    detourLayerRef.current = L.layerGroup().addTo(map);
    receptorsLayerRef.current = L.layerGroup().addTo(map);

    // Inject CSS
    const styleEl = document.createElement('style');
    styleEl.textContent = detourAnimationCSS;
    document.head.appendChild(styleEl);

    // Map click handler
    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;

      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`,
          { headers: { 'User-Agent': 'RealImpact-Simulation-App' } }
        );
        if (response.ok) {
          const data = await response.json();
          const name = data.display_name.split(',').slice(0, 2).join(',') || `Point near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          onLocationSelect(lat, lng, name);
        } else {
          onLocationSelect(lat, lng, `Selected Intersection (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        }
      } catch (err) {
        onLocationSelect(lat, lng, `Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      }
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      styleEl.remove();
    };
  }, []);

  // Center on location change
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setView([centerLat, centerLng], mapRef.current.getZoom());
    }
  }, [centerLat, centerLng]);

  // Redraw overlays
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear layers
    markersLayerRef.current?.clearLayers();
    trafficLayerRef.current?.clearLayers();
    noiseLayerRef.current?.clearLayers();
    pollutionLayerRef.current?.clearLayers();
    detourLayerRef.current?.clearLayers();
    receptorsLayerRef.current?.clearLayers();

    const isDuring = timelineValue > 0.15 && timelineValue < 0.85;
    const isAfter = timelineValue >= 0.85;

    // 1. Construction Site Marker — soft, rounded
    let markerColor = '#a8a29e'; // soft neutral before
    if (isDuring) markerColor = '#f97316'; // warm orange
    if (isAfter) markerColor = '#22c55e'; // fresh green

    const markerHtml = `
      <div style="
        width: 32px; height: 32px;
        display: flex; align-items: center; justify-content: center;
        background: ${markerColor};
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 12px rgba(0,0,0,0.15);
        transition: background 0.5s ease;
      " class="${isDuring ? 'pulse-marker-active' : ''}">
        <div style="width: 10px; height: 10px; background: white; border-radius: 50%;"></div>
      </div>
    `;

    const customMarkerIcon = L.divIcon({
      html: markerHtml,
      className: 'custom-leaflet-marker',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    const mainMarker = L.marker([centerLat, centerLng], { icon: customMarkerIcon });

    const popupContent = `
      <div style="padding: 16px; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; max-width: 260px;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
          <span style="width: 10px; height: 10px; border-radius: 50%; background: ${markerColor};"></span>
          <h4 style="font-family: 'Outfit', system-ui; font-weight: 700; font-size: 14px; color: #292524; margin: 0;">
            ${activeProject ? activeProject.title : 'Custom Construction Site'}
          </h4>
        </div>
        <p style="font-size: 12px; color: #78716c; line-height: 1.5; margin: 0 0 12px 0;">
          ${activeProject ? activeProject.description.slice(0, 120) + '…' : 'Custom roadwork simulation point placed via map click.'}
        </p>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border-top: 1px solid #e7e5e4; padding-top: 8px; font-size: 11px;">
          <div>
            <span style="color: #a8a29e; text-transform: uppercase; font-size: 9px; font-weight: 700; letter-spacing: 0.05em; display: block;">Type</span>
            <span style="color: #44403c; font-weight: 600; text-transform: capitalize;">${constructionType.replace('_', ' ')}</span>
          </div>
          <div>
            <span style="color: #a8a29e; text-transform: uppercase; font-size: 9px; font-weight: 700; letter-spacing: 0.05em; display: block;">Duration</span>
            <span style="color: #44403c; font-weight: 600;">${durationWeeks} Weeks</span>
          </div>
        </div>
      </div>
    `;

    mainMarker.bindPopup(popupContent);
    markersLayerRef.current?.addLayer(mainMarker);

    // 2. Traffic Segments — soft green-to-orange-to-red
    const baseOffset = 0.006;

    const roadSegments = [
      { name: 'North', path: [[centerLat, centerLng], [centerLat + baseOffset, centerLng]] },
      { name: 'South', path: [[centerLat, centerLng], [centerLat - baseOffset, centerLng]] },
      { name: 'East', path: [[centerLat, centerLng], [centerLat, centerLng + baseOffset * 1.3]] },
      { name: 'West', path: [[centerLat, centerLng], [centerLat, centerLng - baseOffset * 1.3]] }
    ];

    roadSegments.forEach(road => {
      const value = metrics.trafficCongestion;
      let strokeColor = '#4ade80'; // fresh green
      let opacity = 0.7;

      if (isDuring) {
        // Smooth gradient: green → orange → red
        if (value > 80) strokeColor = '#ef4444';
        else if (value > 65) strokeColor = '#f97316';
        else if (value > 50) strokeColor = '#fb923c';
        else strokeColor = '#fbbf24';
        opacity = 0.8;
      } else if (isAfter) {
        strokeColor = '#4ade80';
        opacity = 0.65;
      } else {
        strokeColor = '#86efac';
        opacity = 0.6;
      }

      const polyline = L.polyline(road.path as [number, number][], {
        color: strokeColor,
        weight: 6,
        opacity: opacity,
        lineCap: 'round'
      });

      polyline.bindTooltip(`${road.name}: ${value}% congestion`, {
        sticky: true,
        className: 'leaflet-tooltip-custom'
      });
      trafficLayerRef.current?.addLayer(polyline);
    });

    // 3. Noise Radius — soft dotted orange circle
    if (metrics.noiseLevel > 55) {
      const noiseDistanceFactor = (metrics.noiseLevel - 52) / (85 - 52);
      const noiseRadius = lerp(50, 650, noiseDistanceFactor);

      const noiseOuterCircle = L.circle([centerLat, centerLng], {
        radius: noiseRadius,
        color: '#fb923c',
        weight: 1.5,
        fillColor: '#f97316',
        fillOpacity: 0.06 + (0.05 * noiseDistanceFactor),
        dashArray: '6, 6'
      });

      noiseOuterCircle.bindTooltip(`Noise: ${metrics.noiseLevel} dB (${Math.round(noiseRadius)}m radius)`, { sticky: true });
      noiseLayerRef.current?.addLayer(noiseOuterCircle);

      // Inner intense zone
      const noiseInnerCircle = L.circle([centerLat, centerLng], {
        radius: noiseRadius * 0.35,
        color: 'transparent',
        weight: 0,
        fillColor: '#f97316',
        fillOpacity: 0.1
      });
      noiseLayerRef.current?.addLayer(noiseInnerCircle);
    }

    // 4. PM2.5 Pollution Plume — soft amber
    if (metrics.pm25 > 15) {
      const pmFactor = (metrics.pm25 - 12) / (68 - 12);
      const pollutionRadius = lerp(100, 1000, pmFactor);

      const windShiftLat = centerLat + 0.0008 * pmFactor;
      const windShiftLng = centerLng + 0.0015 * pmFactor;

      const pollutionCircle = L.circle([windShiftLat, windShiftLng], {
        radius: pollutionRadius,
        color: '#fdba74',
        weight: 0.5,
        opacity: 0.25,
        fillColor: '#fb923c',
        fillOpacity: 0.04 + (0.06 * pmFactor)
      });

      pollutionCircle.bindTooltip(`PM2.5: ${metrics.pm25} µg/m³ (Downwind)`, { sticky: true });
      pollutionLayerRef.current?.addLayer(pollutionCircle);
    }

    // 5. Detour Routes
    if (metrics.activeDetoursCount > 0) {
      const detours = generateDetours(centerLat, centerLng, constructionType);
      detours.forEach(det => {
        const detourPolyline = L.polyline(det.path, {
          color: '#fb923c',
          weight: 3.5,
          opacity: 0.8,
          className: 'detour-animated-line'
        });

        detourPolyline.bindTooltip(`${det.name} (Detour)`, { sticky: true });
        detourLayerRef.current?.addLayer(detourPolyline);
      });
    }

    // 6. Sensitive Receptors — cute rounded markers
    receptors.forEach((rec) => {
      let currentExp = rec.baseExposure;
      if (timelineValue <= 0.5) {
        currentExp = lerp(rec.baseExposure, rec.peakExposure, timelineValue / 0.5);
      } else {
        currentExp = lerp(rec.peakExposure, rec.baseExposure - (constructionType === 'full_reconstruction' ? 3 : 1), (timelineValue - 0.5) / 0.5);
      }

      const isExceeded = currentExp > 70;
      let borderColor = '#4ade80';
      let textColor = '#16a34a';
      if (rec.type === 'hospital') { borderColor = '#f97316'; textColor = '#ea580c'; }
      else if (rec.type === 'school') { borderColor = '#fb923c'; textColor = '#f97316'; }

      const receptorHtml = `
        <div style="
          width: 24px; height: 24px;
          display: flex; align-items: center; justify-content: center;
          background: white;
          border: 2px solid ${isExceeded && isDuring ? '#f97316' : borderColor};
          border-radius: 50%;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          font-size: 9px; font-weight: 700; text-transform: uppercase;
          color: ${isExceeded && isDuring ? '#f97316' : textColor};
          transition: border-color 0.3s, color 0.3s;
          ${isExceeded && isDuring ? 'animation: pulse-ring 2s infinite;' : ''}
        ">${rec.type[0]}</div>
      `;

      const receptorIcon = L.divIcon({
        html: receptorHtml,
        className: 'receptor-marker',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const recMarker = L.marker([rec.lat, rec.lng], { icon: receptorIcon });

      const recPopupContent = `
        <div style="padding: 12px; font-family: 'Plus Jakarta Sans', system-ui; max-width: 220px;">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
            <span style="font-size: 9px; text-transform: uppercase; font-weight: 700; padding: 2px 6px; background: #f5f5f4; border-radius: 6px; color: #78716c;">${rec.type}</span>
            <span style="font-size: 10px; color: #a8a29e;">${rec.distanceMeters}m away</span>
          </div>
          <h5 style="font-family: 'Outfit', system-ui; font-weight: 700; font-size: 13px; color: #292524; margin: 0 0 8px 0;">${rec.name}</h5>
          <div style="border-top: 1px solid #e7e5e4; padding-top: 8px; font-size: 11px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
              <span style="color: #a8a29e;">Baseline</span>
              <span style="font-weight: 600; color: #57534e;">${rec.baseExposure} dB</span>
            </div>
            <div style="display: flex; justify-content: space-between; color: ${isExceeded ? '#f97316' : '#22c55e'}; font-weight: 600;">
              <span>Current</span>
              <span>${Math.round(currentExp)} dB</span>
            </div>
          </div>
        </div>
      `;

      recMarker.bindPopup(recPopupContent);
      receptorsLayerRef.current?.addLayer(recMarker);
    });

  }, [centerLat, centerLng, timelineValue, constructionType, durationWeeks, activeProject, metrics, receptors]);

  // Handle search
  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchInputRef.current?.value;
    if (!query) return;

    setIsSearching(true);
    setSearchError('');

    try {
      const localQuery = query.toLowerCase().includes('ontario') ? query : `${query}, Ontario, Canada`;
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(localQuery)}&limit=1`,
        { headers: { 'User-Agent': 'RealImpact-Simulation-App' } }
      );

      if (!response.ok) throw new Error('Search failed');

      const data = await response.json();
      if (data && data.length > 0) {
        const { lat, lon, display_name } = data[0];
        const newLat = parseFloat(lat);
        const newLng = parseFloat(lon);
        const cleanName = display_name.split(',').slice(0, 2).join(',') || query;
        onLocationSelect(newLat, newLng, cleanName);
      } else {
        setSearchError('Location not found. Try "Steeles & Chinguacousy Brampton"');
      }
    } catch (err) {
      setSearchError('Geocoder error. Click the map directly instead.');
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden" style={{ borderRadius: 0 }}>
      {/* Search overlay - top center */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] w-[360px] max-w-[80vw]">
        <form onSubmit={handleSearchSubmit} className="flex items-center glass-card-sm px-3 py-2">
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search location (e.g., Yonge & Finch)..."
            defaultValue={activeProject ? activeProject.locationName.split('(')[0].trim() : ''}
            className="flex-1 bg-transparent px-2 py-0.5 text-sm text-soft-800 outline-none placeholder-soft-400"
            style={{ fontFamily: "var(--font-sans)" }}
          />
          <button
            type="submit"
            disabled={isSearching}
            className="p-1.5 rounded-lg hover:bg-soft-100 text-soft-500 hover:text-soft-700 transition-colors cursor-pointer"
          >
            {isSearching ? (
              <div className="w-4 h-4 border-2 border-fresh-500 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <Search className="w-4 h-4" />
            )}
          </button>
        </form>
        {searchError && (
          <div className="mt-2 glass-card-sm bg-warm-50/90 text-warm-700 text-[11px] px-3 py-2 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-warm-500 shrink-0" />
            <span>{searchError}</span>
          </div>
        )}
      </div>

      {/* Bottom-right: map tip */}
      <div className="absolute bottom-20 right-4 z-[1000] glass-card-sm px-3 py-2 text-[11px] text-soft-500 flex items-center gap-1.5">
        <MapPin className="w-3 h-3 text-warm-400" />
        <span>Click map to place marker</span>
      </div>

      {/* Leaflet Map */}
      <div ref={mapContainerRef} className="w-full h-full z-10" />
    </div>
  );
};
