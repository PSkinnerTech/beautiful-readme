export interface ReadmeContext {
  path: string;
  title: string;
  summary: string;
  content: string;
}

export interface ReadmeReaderOptions {
  cwd: string;
  readmePath?: string;
}

export interface MotionBrief {
  readme: {
    title: string;
    summary: string;
    audience: string;
  };
  designPrompt: string;
  animation: {
    width: number;
    height: number;
    durationSeconds: number;
    loop: "seamless";
    style: string;
    beats: string[];
  };
  constraints: {
    readableAtSmallSize: boolean;
    avoidTinyText: boolean;
    avoidFlashing: boolean;
    githubReadmeSafe: boolean;
  };
  outputs: {
    source: string;
    gif: string;
    poster: string;
  };
}

export type ProjectCategory =
  | "developer-tool"
  | "library"
  | "application"
  | "documentation"
  | "unknown";

export interface CreativeBrief {
  project: {
    title: string;
    summary: string;
    category: ProjectCategory;
    audience: string[];
    visualNouns: string[];
  };
  direction: {
    prompt: string;
    tone: string[];
    avoid: string[];
  };
  outputs: {
    width: number;
    height: number;
    durationSeconds: number;
    loop: true;
  };
}

export type RequestedGenerationRoute = "auto" | "recipe" | "creator" | "ai-video";
export type ResolvedGenerationRoute = "recipe" | "creator" | "ai-video";
export type RecipeId = "transformation" | "terminal-craft";

export interface RouteSelection {
  requestedRoute: RequestedGenerationRoute;
  resolvedRoute: ResolvedGenerationRoute;
  recipeId?: RecipeId;
  reason: string;
  requiresManualStep: boolean;
}

export interface QualityGateResult {
  id: string;
  label: string;
  status: "pass" | "fail";
  severity: "hard" | "soft";
  details: string;
}

export interface QualityReport {
  route: RouteSelection;
  summary: {
    passed: boolean;
    hardFailures: number;
    softFailures: number;
  };
  artifacts: {
    source: string;
    gif: string;
    poster: string;
    contactSheet: string;
  };
  metrics: {
    gifBytes: number;
    width: number;
    height: number;
    posterVisiblePixels: number;
    posterColoredPixels: number;
  };
  gates: QualityGateResult[];
}
