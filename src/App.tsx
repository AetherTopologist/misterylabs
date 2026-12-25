import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import Atlas from "./pages/Atlas.tsx";
import Archive from "./pages/Archive.tsx";
import Research from "./pages/Research.tsx";
import Media from "./pages/Media.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import ProjectDetail from "./pages/ProjectDetail.tsx";
import BrochSphere from "./pages/BrochSphere.tsx";
import NotFound from "./pages/NotFound.tsx";
import Observatory from "./pages/Observatory.tsx";
import ErrorBoundary from "@/components/ErrorBoundary";

// Heavy observatory demo pages — lazy-loaded so they don't bloat the main bundle
const ForceGraphPage        = lazy(() => import("./pages/observatory/ForceGraph.tsx"));
const ResonanceSpheresPage  = lazy(() => import("./pages/observatory/ResonanceSpheres.tsx"));
const FractalInspirationPage = lazy(() => import("./pages/observatory/FractalInspiration.tsx"));
const TransportSpherePage   = lazy(() => import("./pages/observatory/TransportSphere.tsx"));
const PoissonDotPage        = lazy(() => import("./pages/observatory/PoissonDot.tsx"));
const QuaternionPage        = lazy(() => import("./pages/observatory/Quaternion.tsx"));
const HigherDimensionalPage = lazy(() => import("./pages/observatory/HigherDimensional.tsx"));
const HollowGeniusPage = lazy(() => import("./pages/observatory/HollowGenius.tsx"));
const AmbiguousDancerPage = lazy(() => import("./pages/observatory/AmbiguousDancer.tsx"));
const InsideOutUniversePage = lazy(() => import("./pages/observatory/InsideOutUniverse.tsx"));
const HypercrossPage = lazy(() => import("./pages/observatory/Hypercross.tsx"));
const CubicWormPage = lazy(() => import("./pages/observatory/CubicWorm.tsx"));
const CavendishPaisPage     = lazy(() => import("./pages/observatory/CavendishPais.tsx"));
const PolarGrinPage         = lazy(() => import("./pages/observatory/PolarGrin.tsx"));
const SaturnPolygonPage     = lazy(() => import("./pages/observatory/SaturnPolygon.tsx"));
const DomeInversionPage     = lazy(() => import("./pages/arcade/DomeInversion.tsx"));
const TriadPage             = lazy(() => import("./pages/observatory/Triad.tsx"));
const HydrogenPage          = lazy(() => import("./pages/observatory/Hydrogen.tsx"));
const PhotonJourneyPage     = lazy(() => import("./pages/observatory/PhotonJourney.tsx"));
const HydrogenBaselinePage  = lazy(() => import("./pages/observatory/HydrogenBaseline.tsx"));
const FieldResonancePage    = lazy(() => import("./pages/observatory/FieldResonance.tsx"));
const HollowFlamePage       = lazy(() => import("./pages/observatory/HollowFlame.tsx"));
const PrimePage             = lazy(() => import("./pages/observatory/Prime.tsx"));
const FlatMoonPage          = lazy(() => import("./pages/observatory/FlatMoon.tsx"));
const LiminalGreyPage      = lazy(() => import("./pages/observatory/LiminalGrey.tsx"));
const EvertPage             = lazy(() => import("./pages/observatory/Evert.tsx"));
const Apollo17Page          = lazy(() => import("./pages/observatory/Apollo17.tsx"));
const FingerLakesPage       = lazy(() => import("./pages/observatory/FingerLakes.tsx"));
const BrokenCirclePage      = lazy(() => import("./pages/observatory/BrokenCircle.tsx"));
const VacuumObservatoryPage = lazy(() => import("./pages/observatory/VacuumObservatory.tsx"));
const ResidualChamberPage   = lazy(() => import("./pages/observatory/ResidualChamber.tsx"));
const AtmosphericLensPage    = lazy(() => import("./pages/observatory/AtmosphericLens.tsx"));
const InteractiveAtlasPage  = lazy(() => import("./interactive-atlas/InteractiveAtlas.tsx"));

function DemoLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center font-mono text-sm tracking-widest text-muted-foreground/50">
      Loading…
    </div>
  );
}

function DemoError() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-sm text-muted-foreground">This instrument failed to initialize.</p>
      <Link
        to="/atlas"
        className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/60 transition-colors hover:text-primary"
      >
        ← Back to Atlas
      </Link>
    </div>
  );
}

function DemoWrapper({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DemoLoading />}>
      <ErrorBoundary fallback={<DemoError />}>
        {children}
      </ErrorBoundary>
    </Suspense>
  );
}

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/atlas" element={<Atlas />} />
          <Route path="/atlas/interactive" element={<DemoWrapper><InteractiveAtlasPage /></DemoWrapper>} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/research" element={<Research />} />
          <Route path="/media" element={<Media />} />
          <Route path="/observatory" element={<Observatory />} />
          <Route path="/broch-sphere" element={<BrochSphere />} />
          {/* Heavy demo routes — lazy-loaded */}
          <Route path="/observatory/force-graph"         element={<DemoWrapper><ForceGraphPage /></DemoWrapper>} />
          <Route path="/observatory/resonance-spheres"   element={<DemoWrapper><ResonanceSpheresPage /></DemoWrapper>} />
          <Route path="/observatory/fractal-inspiration" element={<DemoWrapper><FractalInspirationPage /></DemoWrapper>} />
          <Route path="/observatory/transport-sphere"    element={<DemoWrapper><TransportSpherePage /></DemoWrapper>} />
          <Route path="/observatory/poisson-dot"         element={<DemoWrapper><PoissonDotPage /></DemoWrapper>} />
          <Route path="/observatory/quaternion"          element={<DemoWrapper><QuaternionPage /></DemoWrapper>} />
          <Route path="/observatory/higher-dimensional"  element={<DemoWrapper><HigherDimensionalPage /></DemoWrapper>} />
          <Route path="/observatory/higher-dimensional/hollow-genius" element={<DemoWrapper><HollowGeniusPage /></DemoWrapper>} />
          <Route path="/observatory/higher-dimensional/ambiguous-dancer" element={<DemoWrapper><AmbiguousDancerPage /></DemoWrapper>} />
          <Route path="/observatory/higher-dimensional/inside-out" element={<DemoWrapper><InsideOutUniversePage /></DemoWrapper>} />
          <Route path="/observatory/higher-dimensional/hypercross" element={<DemoWrapper><HypercrossPage /></DemoWrapper>} />
          <Route path="/observatory/higher-dimensional/cubic-worm" element={<DemoWrapper><CubicWormPage /></DemoWrapper>} />
          <Route path="/observatory/cavendish-pais"      element={<DemoWrapper><CavendishPaisPage /></DemoWrapper>} />
          <Route path="/observatory/polar-grin"          element={<DemoWrapper><PolarGrinPage /></DemoWrapper>} />
          <Route path="/observatory/saturn-polygon"      element={<DemoWrapper><SaturnPolygonPage /></DemoWrapper>} />
          <Route path="/arcade/dome-inversion"           element={<DemoWrapper><DomeInversionPage /></DemoWrapper>} />
          <Route path="/observatory/triad"               element={<DemoWrapper><TriadPage /></DemoWrapper>} />
          <Route path="/observatory/hydrogen"            element={<DemoWrapper><HydrogenPage /></DemoWrapper>} />
          <Route path="/observatory/photon-journey"     element={<DemoWrapper><PhotonJourneyPage /></DemoWrapper>} />
          <Route path="/observatory/hydrogen-baseline"   element={<DemoWrapper><HydrogenBaselinePage /></DemoWrapper>} />
          <Route path="/observatory/field-resonance"    element={<DemoWrapper><FieldResonancePage /></DemoWrapper>} />
          <Route path="/observatory/hollow-flame"       element={<DemoWrapper><HollowFlamePage /></DemoWrapper>} />
          <Route path="/observatory/prime"             element={<DemoWrapper><PrimePage /></DemoWrapper>} />
          <Route path="/observatory/flat-moon"        element={<DemoWrapper><FlatMoonPage /></DemoWrapper>} />
          <Route path="/observatory/liminal-grey"    element={<DemoWrapper><LiminalGreyPage /></DemoWrapper>} />
          <Route path="/observatory/evert"          element={<DemoWrapper><EvertPage /></DemoWrapper>} />
          <Route path="/observatory/apollo17"       element={<DemoWrapper><Apollo17Page /></DemoWrapper>} />
          <Route path="/observatory/finger-lakes"   element={<DemoWrapper><FingerLakesPage /></DemoWrapper>} />
          <Route path="/observatory/finger-lakes/broken-circle" element={<DemoWrapper><BrokenCirclePage /></DemoWrapper>} />
          <Route path="/observatory/finger-lakes/vacuum" element={<DemoWrapper><VacuumObservatoryPage /></DemoWrapper>} />
          <Route path="/observatory/finger-lakes/residual" element={<DemoWrapper><ResidualChamberPage /></DemoWrapper>} />
          <Route path="/observatory/finger-lakes/atmosphere" element={<DemoWrapper><AtmosphericLensPage /></DemoWrapper>} />
          {/* Unadvertised maintainer surface — no auth gate, not in public nav */}
          <Route path="/mission" element={<Dashboard />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
