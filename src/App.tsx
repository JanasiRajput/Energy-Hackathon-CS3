import { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  MapPin,
  Sliders,
  Database,
  Key,
  AlertTriangle,
  Car,
  Wind,
  Volume2,
  ShieldAlert,
  Info,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  PanelLeftOpen,
  PanelRightOpen,
  Leaf,
  Zap
} from 'lucide-react';
import { MapSimulation } from './components/MapSimulation';
import { PRESET_PROJECTS, fetchOntario511Events } from './utils/ontario511';
import type { ConstructionProject } from './utils/ontario511';
import {
  getPhaseMetrics,
  generateDynamicReceptors,
  calculateEJVulnerability,
  getImpactColor,
  lerp
} from './utils/simulation';

function App() {
  // Ontario 511 API State
  const [apiKey, setApiKey] = useState('');
  const [showApiPanel, setShowApiPanel] = useState(false);
  const [apiStatus, setApiStatus] = useState<'idle' | 'connected' | 'error'>('idle');
  const [projects, setProjects] = useState<ConstructionProject[]>(PRESET_PROJECTS);

  // Simulation State
  const [selectedProjectId, setSelectedProjectId] = useState<string>('gardiner-rehab');
  const [customLocation, setCustomLocation] = useState(false);
  const [locationName, setLocationName] = useState('Gardiner Expressway (Dufferin St to Strachan Ave), Toronto');
  const [centerLat, setCenterLat] = useState(43.6338);
  const [centerLng, setCenterLng] = useState(-79.4208);

  const [constructionType, setConstructionType] = useState<'lane_closure' | 'full_reconstruction' | 'resurfacing'>('full_reconstruction');
  const [durationWeeks, setDurationWeeks] = useState(12);

  // Custom Demographics
  const [incomePercentile, setIncomePercentile] = useState(55);
  const [densityLevel, setDensityLevel] = useState<'high' | 'medium' | 'low'>('high');
  const [pedestrianActivity, setPedestrianActivity] = useState<'high' | 'medium' | 'low'>('high');

  // Timeline Slider State
  const [timelineValue, setTimelineValue] = useState(0.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playIntervalRef = useRef<number | null>(null);

  // Panel visibility state (closeable)
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [showDetails, setShowDetails] = useState(false);

  // Load from preset projects
  const activeProject = customLocation
    ? null
    : projects.find(p => p.id === selectedProjectId) || projects[0];

  // Sync state with selected preset
  useEffect(() => {
    if (activeProject) {
      setCenterLat(activeProject.lat);
      setCenterLng(activeProject.lng);
      setLocationName(activeProject.locationName);
      setConstructionType(activeProject.type);
      setDurationWeeks(activeProject.durationWeeks);
      setIncomePercentile(activeProject.demographics.incomePercentile);
      setDensityLevel(activeProject.demographics.densityLevel);
      setPedestrianActivity(activeProject.demographics.pedestrianActivity);
    }
  }, [selectedProjectId, activeProject]);

  // Handle map selection of custom location
  const handleLocationSelect = (lat: number, lng: number, addressName: string) => {
    setCustomLocation(true);
    setSelectedProjectId('custom');
    setCenterLat(lat);
    setCenterLng(lng);
    setLocationName(addressName);
    setIncomePercentile(Math.floor(25 + Math.random() * 55));
    const densities: ('high' | 'medium' | 'low')[] = ['low', 'medium', 'high'];
    setDensityLevel(densities[Math.floor(Math.random() * 3)]);
    setPedestrianActivity(densities[Math.floor(Math.random() * 3)]);
    setConstructionType('lane_closure');
    setDurationWeeks(4);
    setTimelineValue(0.0);
    setIsPlaying(false);
  };

  // Play / Pause loop controller
  useEffect(() => {
    if (isPlaying) {
      playIntervalRef.current = window.setInterval(() => {
        setTimelineValue((prev) => {
          const next = prev + 0.02;
          if (next > 1.0) {
            return 0.0;
          }
          return parseFloat(next.toFixed(2));
        });
      }, 150);
    } else {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
        playIntervalRef.current = null;
      }
    }

    return () => {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
      }
    };
  }, [isPlaying]);

  // Dynamic calculations
  const receptors = generateDynamicReceptors(centerLat, centerLng);

  const activeMetrics = getPhaseMetrics(
    timelineValue,
    constructionType,
    durationWeeks
  );

  const ejVulnerability = calculateEJVulnerability(
    incomePercentile,
    densityLevel,
    pedestrianActivity
  );

  const scoreColors = getImpactColor(activeMetrics.overallScore);

  // Phase label
  const phaseLabel = timelineValue <= 0.15 ? 'Before' : timelineValue >= 0.85 ? 'After' : 'During';
  const phaseSub = timelineValue <= 0.15 ? 'Baseline Conditions' : timelineValue >= 0.85 ? 'Recovery & Improvement' : 'Active Construction';

  // Dynamic phase color for the bottom slider card
  const phaseCardBg = timelineValue <= 0.15
    ? 'rgba(240, 253, 244, 0.95)'
    : timelineValue >= 0.85
      ? 'rgba(240, 253, 244, 0.95)'
      : 'rgba(255, 247, 237, 0.95)';

  const phaseAccent = timelineValue <= 0.15
    ? '#22c55e'
    : timelineValue >= 0.85
      ? '#22c55e'
      : '#f97316';

  // Handle API connection
  const handleConnectApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey) {
      setProjects(PRESET_PROJECTS);
      setApiStatus('idle');
      return;
    }

    setApiStatus('idle');
    try {
      const results = await fetchOntario511Events(apiKey);
      if (results && results.length > 0) {
        setProjects(results);
        setApiStatus('connected');
        setSelectedProjectId(results[0].id);
        setCustomLocation(false);
      } else {
        setApiStatus('error');
      }
    } catch (err) {
      setApiStatus('error');
    }
  };

  // Helper: bar color from value
  const getBarColor = (value: number, thresholds: [number, number]) => {
    if (value > thresholds[1]) return '#f97316';
    if (value > thresholds[0]) return '#fb923c';
    return '#4ade80';
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-soft-50" style={{ fontFamily: "var(--font-sans)" }}>

      {/* ━━━ FULL-SCREEN MAP ━━━ */}
      <div className="absolute inset-0 z-0">
        <MapSimulation
          centerLat={centerLat}
          centerLng={centerLng}
          timelineValue={timelineValue}
          constructionType={constructionType}
          durationWeeks={durationWeeks}
          activeProject={activeProject}
          onLocationSelect={handleLocationSelect}
          metrics={activeMetrics}
          receptors={receptors}
        />
      </div>

      {/* ━━━ TOP-LEFT: App Title Badge ━━━ */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
        <div className="glass-card-sm px-4 py-2 flex items-center gap-2.5 animate-fade-left">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #4ade80, #22c55e)' }}>
            <Leaf className="w-4.5 h-4.5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-soft-800 tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
              RealImpact
            </h1>
            <p className="text-[10px] text-soft-400 font-medium -mt-0.5">Ontario Climate Dashboard</p>
          </div>
        </div>
      </div>

      {/* ━━━ TOGGLE BUTTONS (when panels are closed) ━━━ */}
      {!showLeftPanel && (
        <button
          onClick={() => setShowLeftPanel(true)}
          className="panel-toggle-btn absolute top-20 left-4 z-20 animate-fade-in"
          title="Open controls"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}
      {!showRightPanel && (
        <button
          onClick={() => setShowRightPanel(true)}
          className="panel-toggle-btn absolute top-20 right-4 z-20 animate-fade-in"
          title="Open metrics"
        >
          <PanelRightOpen className="w-4 h-4" />
        </button>
      )}

      {/* ━━━ FLOATING LEFT PANEL: Controls ━━━ */}
      {showLeftPanel && (
        <aside className="absolute top-20 left-4 z-20 w-80 max-h-[calc(100vh-10rem)] overflow-y-auto glass-card animate-fade-left">
          {/* Panel header with close */}
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h2 className="text-sm font-bold text-soft-800 flex items-center gap-2" style={{ fontFamily: "var(--font-display)" }}>
              <MapPin className="w-4 h-4 text-fresh-500" />
              Project Controls
            </h2>
            <button onClick={() => setShowLeftPanel(false)} className="p-1 rounded-lg hover:bg-soft-100 text-soft-400 hover:text-soft-600 transition-colors cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Project Selection */}
          <div className="px-5 pb-4">
            <label className="block text-[11px] font-semibold text-soft-400 uppercase tracking-wider mb-2">
              Select Project
            </label>
            <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
              {projects.map((proj) => {
                const isActive = selectedProjectId === proj.id && !customLocation;
                return (
                  <button
                    key={proj.id}
                    onClick={() => {
                      setSelectedProjectId(proj.id);
                      setCustomLocation(false);
                      setTimelineValue(0.0);
                      setIsPlaying(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'bg-fresh-50 border-2 border-fresh-400 shadow-sm'
                        : 'bg-soft-50 border border-soft-200 hover:border-soft-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-semibold text-soft-800 truncate pr-2 max-w-[180px]" style={{ fontFamily: "var(--font-display)" }}>
                        {proj.title.length > 28 ? proj.title.slice(0, 28) + '…' : proj.title}
                      </span>
                      <span className={`text-[8px] uppercase px-1.5 py-0.5 rounded-full font-bold tracking-wide ${
                        proj.type === 'full_reconstruction' ? 'bg-warm-100 text-warm-700' :
                        proj.type === 'lane_closure' ? 'bg-warm-50 text-warm-600' : 'bg-fresh-100 text-fresh-700'
                      }`}>
                        {proj.type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-[10px] text-soft-400 truncate">{proj.locationName}</p>
                  </button>
                );
              })}

              {/* Custom Map Location */}
              <button
                onClick={() => {
                  setCustomLocation(true);
                  setSelectedProjectId('custom');
                  setTimelineValue(0.0);
                  setIsPlaying(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                  customLocation
                    ? 'bg-fresh-50 border-2 border-fresh-400 shadow-sm'
                    : 'bg-soft-50/50 border border-dashed border-soft-300 hover:border-soft-400'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="w-2 h-2 rounded-full bg-fresh-500"></span>
                  <span className="font-semibold text-soft-700" style={{ fontFamily: "var(--font-display)" }}>Custom Map Location</span>
                </div>
                <p className="text-[10px] text-soft-400">
                  {customLocation ? locationName : 'Click on the map to place a marker'}
                </p>
              </button>
            </div>
          </div>

          {/* Simulation Parameters */}
          <div className="px-5 pb-4 border-t border-soft-100 pt-4">
            <label className="block text-[11px] font-semibold text-soft-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Sliders className="w-3 h-3" />
              Parameters
            </label>

            {/* Type */}
            <div className="mb-3">
              <span className="text-[10px] text-soft-500 font-medium block mb-1">Construction Type</span>
              <select
                value={constructionType}
                onChange={(e) => {
                  setConstructionType(e.target.value as any);
                  setTimelineValue(0.0);
                  setIsPlaying(false);
                }}
                disabled={!customLocation && !!activeProject}
                className="w-full bg-soft-50 border border-soft-200 rounded-xl px-3 py-2 text-xs text-soft-700 focus:outline-none focus:border-fresh-400 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                <option value="lane_closure">Lane Closure / Utility</option>
                <option value="full_reconstruction">Full Reconstruction</option>
                <option value="resurfacing">Resurfacing / Paving</option>
              </select>
            </div>

            {/* Duration */}
            <div className="mb-3">
              <span className="text-[10px] text-soft-500 font-medium block mb-1.5">Duration</span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: '1 Week', weeks: 1 },
                  { label: '1 Month', weeks: 4 },
                  { label: '3 Months', weeks: 12 }
                ].map((dur) => {
                  const isSelected = durationWeeks === dur.weeks;
                  const disabled = !customLocation && !!activeProject;
                  return (
                    <button
                      key={dur.weeks}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setDurationWeeks(dur.weeks);
                        setTimelineValue(0.0);
                        setIsPlaying(false);
                      }}
                      className={`text-center py-1.5 rounded-xl text-[11px] font-medium transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-soft-800 text-white shadow-sm'
                          : 'bg-soft-50 text-soft-600 border border-soft-200 hover:border-soft-300'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {dur.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Demographics (collapsible) */}
          <div className="px-5 pb-4 border-t border-soft-100 pt-3">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="flex items-center justify-between w-full text-[11px] font-semibold text-soft-400 uppercase tracking-wider mb-2 cursor-pointer hover:text-soft-600 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-3 h-3" />
                Demographics
              </span>
              {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {showDetails && (
              <div className="space-y-3 animate-fade-in">
                {/* Income */}
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-soft-500">Income Percentile</span>
                    <span className="font-bold text-soft-700">{incomePercentile}th</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value={incomePercentile}
                    onChange={(e) => setIncomePercentile(parseInt(e.target.value))}
                    disabled={!customLocation}
                    className="w-full h-1.5 bg-soft-200 rounded-full appearance-none cursor-pointer accent-fresh-500 disabled:opacity-40 disabled:cursor-default"
                  />
                </div>

                {/* Density */}
                <div>
                  <span className="text-[10px] text-soft-500 block mb-1">Residential Density</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as const).map((d) => (
                      <button
                        key={d}
                        disabled={!customLocation}
                        onClick={() => setDensityLevel(d)}
                        className={`py-1 capitalize rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
                          densityLevel === d
                            ? 'bg-fresh-500 text-white shadow-sm'
                            : 'bg-soft-50 border border-soft-200 text-soft-600'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pedestrian */}
                <div>
                  <span className="text-[10px] text-soft-500 block mb-1">Pedestrian Traffic</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as const).map((p) => (
                      <button
                        key={p}
                        disabled={!customLocation}
                        onClick={() => setPedestrianActivity(p)}
                        className={`py-1 capitalize rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
                          pedestrianActivity === p
                            ? 'bg-fresh-500 text-white shadow-sm'
                            : 'bg-soft-50 border border-soft-200 text-soft-600'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* EJ Score Badge */}
                <div className="flex items-center justify-between p-2.5 bg-soft-50 rounded-xl border border-soft-100">
                  <div>
                    <span className="text-[9px] text-soft-400 uppercase font-bold tracking-wider block">Equity Index</span>
                    <span className="text-sm font-bold text-soft-800" style={{ fontFamily: "var(--font-display)" }}>{ejVulnerability.score}/100</span>
                  </div>
                  <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                    ejVulnerability.level === 'Critical' ? 'bg-warm-100 text-warm-700' :
                    ejVulnerability.level === 'High' ? 'bg-warm-50 text-warm-600' :
                    ejVulnerability.level === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-fresh-100 text-fresh-700'
                  }`}>
                    {ejVulnerability.level}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* API Connection */}
          <div className="px-5 pb-4 border-t border-soft-100 pt-3">
            <button
              onClick={() => setShowApiPanel(!showApiPanel)}
              className="flex items-center gap-1.5 text-[10px] text-soft-400 hover:text-soft-600 font-medium cursor-pointer transition-colors"
            >
              <Database className="w-3 h-3" />
              {apiStatus === 'connected' ? (
                <span className="text-fresh-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-fresh-500 rounded-full animate-pulse"></span>
                  511 API Connected
                </span>
              ) : (
                <span>Connect Ontario 511 API</span>
              )}
            </button>

            {showApiPanel && (
              <form onSubmit={handleConnectApi} className="mt-2 flex gap-1.5 animate-fade-in">
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="API Key..."
                  className="flex-1 bg-soft-50 border border-soft-200 px-2.5 py-1.5 rounded-lg text-[11px] text-soft-700 focus:outline-none focus:border-fresh-400 font-mono"
                />
                <button
                  type="submit"
                  className="bg-fresh-500 hover:bg-fresh-600 text-white font-medium px-3 py-1.5 rounded-lg text-[11px] transition-colors cursor-pointer"
                >
                  Go
                </button>
              </form>
            )}
            {apiStatus === 'error' && (
              <p className="text-[10px] text-warm-600 mt-1 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Connection failed
              </p>
            )}
          </div>
        </aside>
      )}

      {/* ━━━ FLOATING RIGHT PANEL: Impact Score & Metrics ━━━ */}
      {showRightPanel && (
        <aside className="absolute top-20 right-4 z-20 w-80 max-h-[calc(100vh-10rem)] overflow-y-auto glass-card animate-fade-right">
          {/* Close */}
          <div className="flex items-center justify-between px-5 pt-4 pb-1">
            <span className="text-[10px] font-bold text-soft-400 uppercase tracking-widest">Live Analysis</span>
            <button onClick={() => setShowRightPanel(false)} className="p-1 rounded-lg hover:bg-soft-100 text-soft-400 hover:text-soft-600 transition-colors cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ── Big Impact Score ── */}
          <div className="px-5 pt-2 pb-4 text-center">
            {/* Location Name */}
            <p className="text-xs text-soft-500 font-medium mb-3 leading-snug truncate" title={locationName}>
              <MapPin className="w-3 h-3 inline -mt-0.5 mr-1 text-warm-400" />
              {locationName.length > 42 ? locationName.slice(0, 42) + '…' : locationName}
            </p>

            {/* Big Score */}
            <div className="relative inline-flex items-center justify-center mb-3">
              <svg className="w-32 h-32" viewBox="0 0 100 100">
                {/* Background track */}
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="fill-none"
                  stroke="#f5f5f4"
                  strokeWidth="6"
                />
                {/* Score arc */}
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="fill-none"
                  stroke={phaseAccent}
                  strokeWidth="6.5"
                  strokeDasharray="263.89"
                  strokeDashoffset={263.89 - (263.89 * activeMetrics.overallScore) / 100}
                  strokeLinecap="round"
                  transform="rotate(-90 50 50)"
                  style={{ transition: 'stroke-dashoffset 0.6s ease, stroke 0.5s ease' }}
                />
              </svg>
              <div className="absolute text-center">
                <span
                  className="block text-4xl font-black tracking-tight text-soft-800 phase-transition"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {activeMetrics.overallScore}
                </span>
                <span className="text-[9px] uppercase font-bold tracking-widest text-soft-400 block -mt-1">
                  Impact
                </span>
              </div>
            </div>

            {/* Impact badge */}
            <span
              className="inline-block text-[11px] px-3.5 py-1 font-bold rounded-full phase-transition"
              style={{
                backgroundColor: activeMetrics.overallScore <= 30 ? '#dcfce7' : activeMetrics.overallScore <= 70 ? '#ffedd5' : '#fee2e2',
                color: activeMetrics.overallScore <= 30 ? '#15803d' : activeMetrics.overallScore <= 70 ? '#c2410c' : '#b91c1c',
              }}
            >
              {scoreColors.label}
            </span>

            <p className="text-[11px] text-soft-400 mt-2.5 leading-relaxed max-w-[240px] mx-auto">
              {activeMetrics.overallScore <= 30 && "Baseline or recovery phase. Safe levels for public health."}
              {activeMetrics.overallScore > 30 && activeMetrics.overallScore <= 70 && "Moderate disruptions. Traffic detours active, elevated noise during work hours."}
              {activeMetrics.overallScore > 70 && "Critical impact. Heavy particulates and noise exceed healthy guidelines."}
            </p>
          </div>

          {/* ── Impact Indicators ── */}
          <div className="px-5 pb-4 border-t border-soft-100 pt-4 space-y-3.5">
            <h4 className="text-[10px] uppercase font-bold text-soft-400 tracking-widest mb-1">Indicators</h4>

            {/* Traffic */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-1.5 text-soft-700 text-[11px] font-semibold">
                  <Car className="w-3.5 h-3.5 text-soft-400" />
                  <span>Traffic Delay</span>
                </div>
                <span className="text-[11px] font-bold text-soft-800" style={{ fontFamily: "var(--font-display)" }}>
                  +{activeMetrics.avgDelayMinutes} min
                </span>
              </div>
              <div className="w-full h-1.5 bg-soft-100 rounded-full overflow-hidden">
                <div
                  className="impact-bar"
                  style={{
                    width: `${activeMetrics.trafficCongestion}%`,
                    backgroundColor: getBarColor(activeMetrics.trafficCongestion, [50, 75])
                  }}
                />
              </div>
            </div>

            {/* PM2.5 */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-1.5 text-soft-700 text-[11px] font-semibold">
                  <Wind className="w-3.5 h-3.5 text-soft-400" />
                  <span>Air Quality (PM2.5)</span>
                </div>
                <span className="text-[11px] font-bold text-soft-800" style={{ fontFamily: "var(--font-display)" }}>
                  {activeMetrics.pm25} µg/m³
                </span>
              </div>
              <div className="w-full h-1.5 bg-soft-100 rounded-full overflow-hidden">
                <div
                  className="impact-bar"
                  style={{
                    width: `${Math.min(100, (activeMetrics.pm25 / 75) * 100)}%`,
                    backgroundColor: getBarColor(activeMetrics.pm25, [15, 35])
                  }}
                />
              </div>
              {activeMetrics.pm25 > 15 && (
                <p className="text-[9px] text-soft-400 mt-0.5 flex items-center gap-1">
                  <Info className="w-2.5 h-2.5 shrink-0" />
                  WHO 24-hr threshold is 15 µg/m³
                </p>
              )}
            </div>

            {/* Noise */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-1.5 text-soft-700 text-[11px] font-semibold">
                  <Volume2 className="w-3.5 h-3.5 text-soft-400" />
                  <span>Noise Level</span>
                </div>
                <span className="text-[11px] font-bold text-soft-800" style={{ fontFamily: "var(--font-display)" }}>
                  {activeMetrics.noiseLevel} dBA
                </span>
              </div>
              <div className="w-full h-1.5 bg-soft-100 rounded-full overflow-hidden">
                <div
                  className="impact-bar"
                  style={{
                    width: `${Math.min(100, ((activeMetrics.noiseLevel - 45) / 45) * 100)}%`,
                    backgroundColor: getBarColor(activeMetrics.noiseLevel, [55, 75])
                  }}
                />
              </div>
              {activeMetrics.noiseLevel > 70 && (
                <p className="text-[9px] text-soft-400 mt-0.5 flex items-center gap-1">
                  <Info className="w-2.5 h-2.5 shrink-0" />
                  Prolonged &gt;70 dBA damages hearing
                </p>
              )}
            </div>
          </div>

          {/* ── Sensitive Receptors ── */}
          <div className="px-5 pb-4 border-t border-soft-100 pt-3">
            <h4 className="text-[10px] uppercase font-bold text-soft-400 tracking-widest mb-2">Nearby Receptors</h4>
            <div className="space-y-1.5">
              {receptors.slice(0, 3).map((rec, i) => {
                let currentExp = rec.baseExposure;
                if (timelineValue <= 0.5) {
                  currentExp = lerp(rec.baseExposure, rec.peakExposure, timelineValue / 0.5);
                } else {
                  currentExp = lerp(rec.peakExposure, rec.baseExposure - (constructionType === 'full_reconstruction' ? 3 : 1), (timelineValue - 0.5) / 0.5);
                }
                const alert = currentExp > 70 && timelineValue > 0.2 && timelineValue < 0.8;

                return (
                  <div key={i} className="flex justify-between items-center text-[11px] p-2 bg-soft-50 rounded-xl">
                    <div>
                      <span className="font-semibold text-soft-700 block leading-tight" style={{ fontFamily: "var(--font-display)" }}>{rec.name}</span>
                      <span className="text-[9px] text-soft-400 capitalize">{rec.type} · {rec.distanceMeters}m</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-bold text-[11px] block ${alert ? 'text-warm-600' : 'text-soft-700'}`} style={{ fontFamily: "var(--font-display)" }}>
                        {Math.round(currentExp)} dBA
                      </span>
                      {alert && (
                        <span className="text-[7px] bg-warm-100 text-warm-700 px-1.5 py-0.5 rounded-full font-bold uppercase animate-pulse">
                          Exceeded
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Mitigations ── */}
          {ejVulnerability.score > 40 && (
            <div className="px-5 pb-5 border-t border-soft-100 pt-3">
              <h4 className="text-[10px] uppercase font-bold text-fresh-600 tracking-widest mb-2 flex items-center gap-1">
                <Leaf className="w-3 h-3" />
                Mitigations
              </h4>
              <ul className="text-[11px] space-y-1.5 text-soft-600">
                {ejVulnerability.recommendedMitigations.map((mit, i) => (
                  <li key={i} className="flex items-start gap-1.5 leading-snug">
                    <span className="text-fresh-400 shrink-0 mt-0.5">•</span>
                    <span>{mit}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      )}

      {/* ━━━ FLOATING BOTTOM SLIDER ━━━ */}
      <div
        className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 w-[620px] max-w-[92vw] animate-fade-in"
        style={{
          background: phaseCardBg,
          backdropFilter: 'blur(20px) saturate(1.8)',
          WebkitBackdropFilter: 'blur(20px) saturate(1.8)',
          border: `1px solid ${timelineValue > 0.15 && timelineValue < 0.85 ? 'rgba(249,115,22,0.15)' : 'rgba(34,197,94,0.15)'}`,
          borderRadius: '20px',
          boxShadow: `0 8px 40px rgba(0,0,0,0.08), 0 0 0 1px rgba(255,255,255,0.5) inset`,
          transition: 'background-color 0.6s ease, border-color 0.6s ease',
        }}
      >
        <div className="px-6 py-4">
          {/* Phase label + Play */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              {/* Play / Pause */}
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-10 h-10 flex items-center justify-center rounded-full text-white cursor-pointer transition-all shadow-md hover:shadow-lg active:scale-95"
                style={{
                  background: phaseAccent,
                  transition: 'background-color 0.5s ease, box-shadow 0.3s ease',
                }}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-white" />
                ) : (
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                )}
              </button>

              {/* Phase text */}
              <div>
                <span
                  className="block text-base font-bold phase-transition"
                  style={{ fontFamily: "var(--font-display)", color: phaseAccent, transition: 'color 0.5s ease' }}
                >
                  {phaseLabel}
                </span>
                <span className="text-[10px] text-soft-400 font-medium -mt-0.5 block">{phaseSub}</span>
              </div>
            </div>

            {/* Timeline % */}
            <span className="text-[11px] font-bold text-soft-500 tabular-nums" style={{ fontFamily: "var(--font-display)" }}>
              {Math.round(timelineValue * 100)}%
            </span>
          </div>

          {/* Slider */}
          <input
            type="range"
            min="0.0"
            max="1.0"
            step="0.01"
            value={timelineValue}
            onChange={(e) => {
              setTimelineValue(parseFloat(e.target.value));
              setIsPlaying(false);
            }}
            className="phase-slider w-full"
          />

          {/* Phase labels below */}
          <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider mt-2 px-1">
            <span className={`transition-colors duration-500 ${timelineValue <= 0.15 ? 'text-fresh-600' : 'text-soft-300'}`}>
              Before
            </span>
            <span className={`transition-colors duration-500 ${timelineValue > 0.15 && timelineValue < 0.85 ? 'text-warm-500' : 'text-soft-300'}`}>
              During
            </span>
            <span className={`transition-colors duration-500 ${timelineValue >= 0.85 ? 'text-fresh-600' : 'text-soft-300'}`}>
              After
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
