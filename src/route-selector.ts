import type {
  CreativeBrief,
  RecipeId,
  RequestedGenerationRoute,
  RouteSelection
} from "./types.js";

export interface SelectGenerationRouteOptions {
  requestedRoute?: RequestedGenerationRoute;
  creativeBrief: CreativeBrief;
  capabilities?: {
    aiVideo?: boolean;
  };
}

function chooseRecipe(brief: CreativeBrief): RecipeId {
  const nouns = brief.project.visualNouns.map((noun) => noun.toLowerCase());
  const prompt = brief.direction.prompt.toLowerCase();

  if (
    nouns.includes("cli") ||
    prompt.includes("terminal") ||
    prompt.includes("command")
  ) {
    return "terminal-craft";
  }

  return "transformation";
}

export function selectGenerationRoute(options: SelectGenerationRouteOptions): RouteSelection {
  const requestedRoute = options.requestedRoute ?? "auto";

  if (requestedRoute === "creator") {
    return {
      requestedRoute,
      resolvedRoute: "creator",
      reason: "Lottie Creator MCP was explicitly requested.",
      requiresManualStep: true
    };
  }

  if (requestedRoute === "ai-video") {
    if (options.capabilities?.aiVideo !== true) {
      throw new Error("The AI video route is not configured");
    }

    return {
      requestedRoute,
      resolvedRoute: "ai-video",
      reason: "AI video was explicitly requested and a provider route is configured.",
      requiresManualStep: false
    };
  }

  return {
    requestedRoute,
    resolvedRoute: "recipe",
    recipeId: chooseRecipe(options.creativeBrief),
    reason:
      requestedRoute === "auto"
        ? "The deterministic recipe route provides maximum autonomy and repeatability."
        : "The deterministic recipe route was explicitly requested.",
    requiresManualStep: false
  };
}
