export interface SimulationPhaseData {
  phase: 'before' | 'during' | 'after';
  sliderValue: number; // 0 for before, 0.5 for during, 1.0 for after
  overallScore: number;
  trafficCongestion: number; // 0 - 100
  pm25: number; // µg/m³
  noiseLevel: number; // dB
  activeDetoursCount: number;
  avgDelayMinutes: number;
}

export interface GridCellSimulation {
  lat: number;
  lng: number;
  trafficValue: number; // 0 - 100
  pollutionValue: number; // 0 - 100 (proxy for PM2.5 overlay)
  noiseValue: number; // 0 - 100 (proxy for noise level)
  compositeImpact: number; // 0 - 100
}

export interface DetourRoute {
  name: string;
  path: [number, number][]; // lat, lng pairs
  color: string;
}

export interface SensitiveReceptorSimulation {
  name: string;
  type: 'school' | 'hospital' | 'park' | 'residential' | 'cultural';
  lat: number;
  lng: number;
  distanceMeters: number;
  baseExposure: number;
  peakExposure: number;
  currentExposure: number; // interpolated
}

// Simple interpolation helper
export function lerp(start: number, end: number, amt: number): number {
  return (1 - amt) * start + amt * end;
}

// Calculate the simulation metrics at a specific timeline point (0.0 to 1.0)
export function getPhaseMetrics(
  timelineValue: number, // 0.0 (Before) -> 0.5 (During) -> 1.0 (After)
  type: 'lane_closure' | 'full_reconstruction' | 'resurfacing',
  durationWeeks: number
): SimulationPhaseData {
  // 1. Establish baseline parameters (Before)
  const baseTraffic = 35; // 35% congestion baseline
  const basePM25 = 12; // 12 µg/m³ clean standard
  const baseNoise = 52; // 52 dB baseline city noise
  const baseDelay = 3; // 3 minutes standard delay

  // 2. Establish construction parameters (During)
  let peakTraffic = 65;
  let peakPM25 = 32;
  let peakNoise = 72;
  let peakDelay = 8;
  
  if (type === 'full_reconstruction') {
    peakTraffic = 92;
    peakPM25 = 68;
    peakNoise = 85;
    peakDelay = 22 + (durationWeeks > 8 ? 6 : 0);
  } else if (type === 'lane_closure') {
    peakTraffic = 78;
    peakPM25 = 44;
    peakNoise = 75;
    peakDelay = 12 + (durationWeeks > 4 ? 3 : 0);
  } else if (type === 'resurfacing') {
    peakTraffic = 55;
    peakPM25 = 26;
    peakNoise = 80;
    peakDelay = 6;
  }

  // 3. Establish recovery parameters (After)
  // Construction leads to improvements!
  let recoveryTraffic = baseTraffic - 4;
  let recoveryPM25 = basePM25 - 2;
  let recoveryNoise = baseNoise - 1; // smoother asphalt = less tyre hum
  let recoveryDelay = baseDelay - 1;

  if (type === 'full_reconstruction') {
    // Large infrastructure improvements
    recoveryTraffic = baseTraffic - 12; // -12% congestion due to added lanes/better turning design
    recoveryPM25 = basePM25 - 4; // less idling cars
    recoveryNoise = baseNoise - 3; // optimized flow reduces truck stop-start noise
    recoveryDelay = baseDelay - 2;
  } else if (type === 'resurfacing') {
    recoveryTraffic = baseTraffic - 2;
    recoveryPM25 = basePM25 - 1;
    recoveryNoise = baseNoise - 4; // brand new asphalt reduces tire friction noise significantly
    recoveryDelay = baseDelay - 0.5;
  }

  // Interpolate based on timeline value
  let traffic: number;
  let pm25: number;
  let noise: number;
  let delay: number;
  let detours = 0;
  let phaseName: 'before' | 'during' | 'after' = 'before';

  if (timelineValue <= 0.5) {
    // Before -> During transition
    const t = timelineValue / 0.5; // normalize to 0-1
    traffic = lerp(baseTraffic, peakTraffic, t);
    pm25 = lerp(basePM25, peakPM25, t);
    noise = lerp(baseNoise, peakNoise, t);
    delay = lerp(baseDelay, peakDelay, t);
    detours = timelineValue > 0.15 ? (type === 'full_reconstruction' ? 3 : 1) : 0;
    phaseName = timelineValue < 0.2 ? 'before' : 'during';
  } else {
    // During -> After transition
    const t = (timelineValue - 0.5) / 0.5; // normalize to 0-1
    traffic = lerp(peakTraffic, recoveryTraffic, t);
    pm25 = lerp(peakPM25, recoveryPM25, t);
    noise = lerp(peakNoise, recoveryNoise, t);
    delay = lerp(peakDelay, recoveryDelay, t);
    detours = timelineValue > 0.85 ? 0 : (type === 'full_reconstruction' ? 3 : 1);
    phaseName = timelineValue > 0.8 ? 'after' : 'during';
  }

  // Compute composite score (formula: 0.5*Traffic + 0.3*Air + 0.2*Noise)
  // We normalize each component between 0 and 100 first
  // Traffic: already 0-100
  // PM2.5: baseline 12 (0 impact) -> peak 75 (100 impact). Score = (pm25 - 12) / 63 * 100
  const normalizedPM25 = Math.max(0, Math.min(100, ((pm25 - 12) / 60) * 100));
  // Noise: baseline 50 (0 impact) -> peak 85 (100 impact). Score = (noise - 50) / 35 * 100
  const normalizedNoise = Math.max(0, Math.min(100, ((noise - 50) / 35) * 100));

  const rawScore = (0.5 * traffic) + (0.3 * normalizedPM25) + (0.2 * normalizedNoise);
  const overallScore = Math.max(10, Math.min(100, rawScore));

  return {
    phase: phaseName,
    sliderValue: timelineValue,
    overallScore: Math.round(overallScore),
    trafficCongestion: Math.round(traffic),
    pm25: Math.round(pm25 * 10) / 10,
    noiseLevel: Math.round(noise),
    activeDetoursCount: detours,
    avgDelayMinutes: Math.round(delay * 10) / 10
  };
}

// Generate detour paths dynamically around a center coordinate
export function generateDetours(centerLat: number, centerLng: number, type: string): DetourRoute[] {
  if (type === 'resurfacing') {
    // Resurfacing rarely needs major detours, maybe just a lane redirect
    return [
      {
        name: 'Single Lane Redirect',
        color: '#d97706',
        path: [
          [centerLat - 0.0015, centerLng - 0.0003],
          [centerLat - 0.0005, centerLng - 0.0001],
          [centerLat, centerLng + 0.0002],
          [centerLat + 0.0005, centerLng - 0.0001],
          [centerLat + 0.0015, centerLng - 0.0003]
        ]
      }
    ];
  }

  // Generate a standard box-detour routing traffic around the intersection block
  const offset = 0.0035; // approx 400m
  return [
    {
      name: 'Primary Arterial Detour (Eastbound)',
      color: '#ea580c',
      path: [
        [centerLat, centerLng - 0.006],
        [centerLat, centerLng - 0.003],
        [centerLat - offset, centerLng - 0.003],
        [centerLat - offset, centerLng + 0.003],
        [centerLat, centerLng + 0.003],
        [centerLat, centerLng + 0.006]
      ]
    },
    {
      name: 'Secondary Transit Detour (Northbound)',
      color: '#ca8a04',
      path: [
        [centerLat - 0.006, centerLng],
        [centerLat - 0.003, centerLng],
        [centerLat - 0.003, centerLng + offset],
        [centerLat + 0.003, centerLng + offset],
        [centerLat + 0.003, centerLng],
        [centerLat + 0.006, centerLng]
      ]
    }
  ];
}

// Generates dynamic receptors if the user clicks a custom point
export function generateDynamicReceptors(centerLat: number, centerLng: number): SensitiveReceptorSimulation[] {
  const receptorTemplates = [
    { name: 'District Public School', type: 'school' as const, dLat: 0.0018, dLng: -0.0022 },
    { name: 'Community Care Medical Clinic', type: 'hospital' as const, dLat: -0.0028, dLng: 0.0015 },
    { name: 'Memorial Green Park', type: 'park' as const, dLat: 0.0009, dLng: 0.0032 },
    { name: 'Multi-Family Residence Complex', type: 'residential' as const, dLat: -0.0012, dLng: -0.0015 }
  ];

  return receptorTemplates.map((t) => {
    const lat = centerLat + t.dLat;
    const lng = centerLng + t.dLng;
    
    // Approximate distance in meters
    const R = 6371e3; // metres
    const φ1 = centerLat * Math.PI / 180;
    const φ2 = lat * Math.PI / 180;
    const Δφ = (lat - centerLat) * Math.PI / 180;
    const Δλ = (lng - centerLng) * Math.PI / 180;
    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distanceMeters = Math.round(R * c);

    // Exposures
    const baseExposure = t.type === 'hospital' ? 45 : t.type === 'school' ? 48 : 52;
    const peakExposure = baseExposure + Math.round(25 * (1 - Math.min(1, distanceMeters / 800)));

    return {
      name: t.name,
      type: t.type,
      lat,
      lng,
      distanceMeters,
      baseExposure,
      peakExposure,
      currentExposure: baseExposure
    };
  });
}

// Helper to determine the color of a specific impact level
export function getImpactColor(score: number): {
  bg: string;
  text: string;
  border: string;
  fill: string;
  badge: string;
  label: string;
} {
  if (score <= 30) {
    return {
      bg: 'bg-forest-50',
      text: 'text-forest-700',
      border: 'border-forest-200',
      fill: '#2d5a27',
      badge: 'bg-forest-100 text-forest-700 border-forest-200',
      label: 'Low Impact'
    };
  } else if (score <= 70) {
    return {
      bg: 'bg-yellow-50',
      text: 'text-yellow-800',
      border: 'border-yellow-200',
      fill: '#ca8a04',
      badge: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      label: 'Moderate Impact'
    };
  } else {
    return {
      bg: 'bg-orange-50 border-orange-200',
      text: 'text-orange-800',
      border: 'border-orange-200',
      fill: '#ea580c',
      badge: 'bg-orange-100 text-orange-800 border-orange-200',
      label: 'Severe Disruption'
    };
  }
}

// Calculate Social Equity / Environmental Justice Vulnerability Index
// Lower Income Percentile = higher vulnerability
// Higher Density/Pedestrian Activity = higher vulnerability
export function calculateEJVulnerability(
  incomePercentile: number,
  density: 'high' | 'medium' | 'low',
  pedestrian: 'high' | 'medium' | 'low'
): {
  score: number; // 0 - 100
  level: 'Low' | 'Medium' | 'High' | 'Critical';
  vulnerabilityFactors: string[];
  recommendedMitigations: string[];
} {
  // Income weight: 40% (inverted)
  const incomeScore = 100 - incomePercentile;

  // Density weight: 30%
  const densityScore = density === 'high' ? 100 : density === 'medium' ? 60 : 20;

  // Pedestrian weight: 30%
  const pedestrianScore = pedestrian === 'high' ? 100 : pedestrian === 'medium' ? 65 : 30;

  const score = Math.round(0.4 * incomeScore + 0.3 * densityScore + 0.3 * pedestrianScore);

  let level: 'Low' | 'Medium' | 'High' | 'Critical' = 'Low';
  if (score > 75) level = 'Critical';
  else if (score > 50) level = 'High';
  else if (score > 30) level = 'Medium';

  // Build factors list
  const vulnerabilityFactors: string[] = [];
  if (incomePercentile < 35) {
    vulnerabilityFactors.push(`Low-income community census block (bottom ${incomePercentile}% decile)`);
  }
  if (density === 'high') {
    vulnerabilityFactors.push('High-density residential neighborhood (elevated exposure counts)');
  }
  if (pedestrian === 'high') {
    vulnerabilityFactors.push('High pedestrian activity zone (exposure to localized air emissions)');
  }
  if (vulnerabilityFactors.length === 0) {
    vulnerabilityFactors.push('Standard residential density profile');
  }

  // Recommended mitigations
  const recommendedMitigations: string[] = [];
  if (score > 70) {
    recommendedMitigations.push('Mandatory overnight noise barriers next to residential facades');
    recommendedMitigations.push('Install temporary HEPA air filtration units for sensitive receptors');
    recommendedMitigations.push('Enforce zero-idling compliance for heavy construction vehicles');
  } else if (score > 40) {
    recommendedMitigations.push('Limit heavy drilling and concrete cutting to non-peak school/office hours');
    recommendedMitigations.push('Water-spray active soils twice daily to suppress dust particulate (PM2.5)');
    recommendedMitigations.push('Clear, multi-lingual road signs explaining detour walkways');
  } else {
    recommendedMitigations.push('Standard dust suppression and standard municipal construction hours (7 AM - 7 PM)');
  }

  return {
    score,
    level,
    vulnerabilityFactors,
    recommendedMitigations
  };
}
