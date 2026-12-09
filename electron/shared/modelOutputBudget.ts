export function compatibleOutputBudget(requested?: number, modelLimit?: number, contextWindow?: number): number {
  return Math.min(requested ?? 8192, modelLimit ?? Infinity, contextWindow ?? Infinity);
}
