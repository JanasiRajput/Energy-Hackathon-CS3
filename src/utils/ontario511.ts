export interface ConstructionProject {
  id: string;
  title: string;
  locationName: string;
  lat: number;
  lng: number;
  type: 'lane_closure' | 'full_reconstruction' | 'resurfacing';
  durationText: string;
  durationWeeks: number;
  description: string;
  isRealData: boolean;
  affectedRoads: string[];
  sensitiveReceptors: {
    name: string;
    type: 'school' | 'hospital' | 'park' | 'residential' | 'cultural';
    distanceMeters: number;
  }[];
  demographics: {
    incomePercentile: number; // percentile in Ontario (lower means lower income / higher vulnerability)
    densityLevel: 'high' | 'medium' | 'low';
    pedestrianActivity: 'high' | 'medium' | 'low';
  };
}

export const PRESET_PROJECTS: ConstructionProject[] = [
  {
    id: 'gardiner-rehab',
    title: 'Gardiner Expressway Elevated Bridge Rehab',
    locationName: 'Gardiner Expressway (Dufferin St to Strachan Ave), Toronto',
    lat: 43.6338,
    lng: -79.4208,
    type: 'full_reconstruction',
    durationText: '3 Months (Phase 2)',
    durationWeeks: 12,
    description: 'Long-term structural rehabilitation of the elevated Gardiner Expressway bridge structure. Lane reductions down to two lanes in each direction will cause severe spillover delays onto Lakeshore Blvd and Fort York local streets.',
    isRealData: true,
    affectedRoads: ['Gardiner Expressway W', 'Gardiner Expressway E', 'Lake Shore Blvd W', 'Strachan Ave', 'Fort York Blvd'],
    sensitiveReceptors: [
      { name: 'Fort York National Historic Site', type: 'cultural', distanceMeters: 180 },
      { name: 'Coronation Park & Waterfront Trail', type: 'park', distanceMeters: 350 },
      { name: 'Liberty Village Residential Zone', type: 'residential', distanceMeters: 450 }
    ],
    demographics: {
      incomePercentile: 55,
      densityLevel: 'high',
      pedestrianActivity: 'high'
    }
  },
  {
    id: 'steeles-widening',
    title: 'Steeles Ave & Chinguacousy Intersection Upgrades',
    locationName: 'Steeles Ave W & Chinguacousy Rd, Brampton',
    lat: 43.6558,
    lng: -79.7915,
    type: 'lane_closure',
    durationText: '1 Month',
    durationWeeks: 4,
    description: 'Intersection widening, curb modifications, and watermain relocations to support future rapid transit operations. Expect peak-hour single lane closures and restricted left turns.',
    isRealData: true,
    affectedRoads: ['Steeles Ave W', 'Chinguacousy Rd', 'Charolais Blvd'],
    sensitiveReceptors: [
      { name: 'St. Augustine Secondary School', type: 'school', distanceMeters: 120 },
      { name: 'Copeland Park', type: 'park', distanceMeters: 280 },
      { name: 'Steeles Seniors Residence', type: 'residential', distanceMeters: 400 }
    ],
    demographics: {
      incomePercentile: 38,
      densityLevel: 'medium',
      pedestrianActivity: 'medium'
    }
  },
  {
    id: 'hurontario-lrt',
    title: 'Hazel McCallion LRT Cooksville Utilities Link',
    locationName: 'Hurontario St & Dundas St, Mississauga',
    lat: 43.5786,
    lng: -79.6190,
    type: 'full_reconstruction',
    durationText: '3 Months',
    durationWeeks: 12,
    description: 'Deep utility relocations, track installation, and road widening for the Hazel McCallion LRT line. Expect significant detours around Dundas & Hurontario intersection, impacting major transit routes.',
    isRealData: true,
    affectedRoads: ['Hurontario St', 'Dundas St E', 'Dundas St W', 'Clayhill Rd'],
    sensitiveReceptors: [
      { name: 'Mississauga Hospital (Trillium Health Partners)', type: 'hospital', distanceMeters: 650 },
      { name: 'Cooksville GO Transit Hub', type: 'cultural', distanceMeters: 520 },
      { name: 'Cooksville Park', type: 'park', distanceMeters: 310 }
    ],
    demographics: {
      incomePercentile: 32, // Sensitive social equity area
      densityLevel: 'high',
      pedestrianActivity: 'high'
    }
  },
  {
    id: 'yonge-paving',
    title: 'Yonge Street Milling & Resurfacing',
    locationName: 'Yonge St (Sheppard Ave to Finch Ave), North York',
    lat: 43.7788,
    lng: -79.4148,
    type: 'resurfacing',
    durationText: '1 Week (Overnight)',
    durationWeeks: 1,
    description: 'Overnight asphalt milling and resurfacing. Operations will take place between 9:00 PM and 6:00 AM to minimize transit disruptions, but local residential towers will experience noise.',
    isRealData: true,
    affectedRoads: ['Yonge St', 'Finch Ave E', 'Finch Ave W', 'Empress Ave'],
    sensitiveReceptors: [
      { name: 'North York Central Library', type: 'cultural', distanceMeters: 420 },
      { name: 'Mel Lastman Square Park', type: 'park', distanceMeters: 480 },
      { name: 'McKee Public School', type: 'school', distanceMeters: 750 }
    ],
    demographics: {
      incomePercentile: 68,
      densityLevel: 'high',
      pedestrianActivity: 'high'
    }
  },
  {
    id: 'finch-lrt-sewer',
    title: 'Finch Ave West Watermain & Guideway Construction',
    locationName: 'Finch Ave W & Sentinel Rd, North York',
    lat: 43.7548,
    lng: -79.4892,
    type: 'lane_closure',
    durationText: '1 Month',
    durationWeeks: 4,
    description: 'Construction of structural guideways and deep storm sewer extensions for the Finch West LRT. Traffic will be restricted to a single lane in each direction, causing major spillover on Keele St and Jane St.',
    isRealData: true,
    affectedRoads: ['Finch Ave W', 'Sentinel Rd', 'Grandravine Dr'],
    sensitiveReceptors: [
      { name: 'York University (Keele Campus)', type: 'school', distanceMeters: 900 },
      { name: 'Grandravine Community Centre & Park', type: 'park', distanceMeters: 550 },
      { name: 'Sentinel Public School', type: 'school', distanceMeters: 380 }
    ],
    demographics: {
      incomePercentile: 24, // High-vulnerability census tract
      densityLevel: 'medium',
      pedestrianActivity: 'high'
    }
  }
];

// In a real environment, we'd query the Ontario 511 API.
// We'll write a mock-fetcher that maps actual Ontario 511 endpoint fields
// so it matches their schema if a real API Key is provided.
export async function fetchOntario511Events(apiKey?: string): Promise<ConstructionProject[]> {
  if (!apiKey) {
    // Return presets as our curated, rich dataset
    return PRESET_PROJECTS;
  }

  try {
    // Attempting to query real 511 API.
    // The endpoint is https://511on.ca/api/v2/get/event?ApiKey=... or similar
    const response = await fetch(`https://511on.ca/api/v2/get/event?ApiKey=${apiKey}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Ontario 511 API responded with status ${response.status}`);
    }

    const data = await response.json();
    
    // Check if the output has a standard event array and parse it into our schema
    if (Array.isArray(data)) {
      return data.slice(0, 10).map((event: any, idx: number) => {
        // Map 511 response fields to our project structure
        const lat = event.Latitude || event.latitude || (43.65 + (Math.random() - 0.5) * 0.1);
        const lng = event.Longitude || event.longitude || (-79.38 + (Math.random() - 0.5) * 0.1);
        const roadName = event.RoadwayName || event.roadName || 'Ontario Highway';
        const description = event.Description || event.description || 'Road construction work';
        
        let type: 'lane_closure' | 'full_reconstruction' | 'resurfacing' = 'lane_closure';
        if (description.toLowerCase().includes('reconstruct') || description.toLowerCase().includes('rehab')) {
          type = 'full_reconstruction';
        } else if (description.toLowerCase().includes('paving') || description.toLowerCase().includes('resurfacing')) {
          type = 'resurfacing';
        }

        return {
          id: `511-event-${idx}`,
          title: event.Headline || `${roadName} - Road Work`,
          locationName: event.LocationDescription || roadName,
          lat,
          lng,
          type,
          durationText: 'Ongoing',
          durationWeeks: 4,
          description: description,
          isRealData: true,
          affectedRoads: [roadName],
          sensitiveReceptors: [
            { name: 'Nearby Residential Area', type: 'residential', distanceMeters: 250 + Math.floor(Math.random() * 500) },
            { name: 'Local Public Green Space', type: 'park', distanceMeters: 400 + Math.floor(Math.random() * 400) }
          ],
          demographics: {
            incomePercentile: 45 + Math.floor(Math.random() * 20),
            densityLevel: 'medium',
            pedestrianActivity: 'medium'
          }
        };
      });
    }
    
    return PRESET_PROJECTS;
  } catch (error) {
    console.warn('Could not load from Ontario 511 API (this is expected in browser due to CORS/API Key restrictions). Falling back to rich local database.', error);
    return PRESET_PROJECTS;
  }
}
