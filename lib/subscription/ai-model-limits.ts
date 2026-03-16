import type { AIModel } from "@/lib/seekter/types"

const ALL_MODELS: AIModel[] = [
  "gpt-5.2-pro",
  "gpt-5.2",
  "gpt-5.2-mini",
  "gpt-4.1",
  "gpt-4.1-mini",
  "auto",
]

/** Starter: 4.1 mini only */
const STARTER_MODELS: AIModel[] = ["gpt-4.1-mini"]

/** Growth: 4.1 mini, 4.1, 5.2 mini */
const GROWTH_MODELS: AIModel[] = ["gpt-4.1-mini", "gpt-4.1", "gpt-5.2-mini"]

/**
 * Returns the list of AI model values allowed for the given plan and admin flag.
 * - Starter: only gpt-4.1-mini
 * - Growth: gpt-4.1-mini, gpt-4.1, gpt-5.2-mini
 * - Business: all models
 * - Admin: all models
 * - Unknown/loading (plan null): starter list so we don't expose higher tiers before plan is known
 */
export function getAllowedAiModelsForPlan(
  plan: string | null,
  isAdmin: boolean
): AIModel[] {
  if (isAdmin) return [...ALL_MODELS]
  switch (plan) {
    case "early_adopter":
    case "starter":
      return [...STARTER_MODELS]
    case "growth":
      return [...GROWTH_MODELS]
    case "business":
      return [...ALL_MODELS]
    default:
      return [...STARTER_MODELS]
  }
}

/** Default model for a plan when current selection is not allowed (e.g. after downgrade). */
export function getDefaultAiModelForPlan(
  plan: string | null,
  isAdmin: boolean
): AIModel {
  const allowed = getAllowedAiModelsForPlan(plan, isAdmin)
  return allowed[0] ?? "gpt-4.1-mini"
}
