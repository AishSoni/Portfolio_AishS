export const loadingStrategies = ["staged", "eager"] as const;
export type LoadingStrategy = (typeof loadingStrategies)[number];
export const defaultLoadingStrategy: LoadingStrategy = "staged";

export const loadingStrategyLabels: Record<LoadingStrategy, string> = {
  staged: "Staged",
  eager: "Eager main world",
};
