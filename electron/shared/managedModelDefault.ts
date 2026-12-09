// This flag is attached after matching the public policy ID against the account inventory.
export function isManagedModelDefault(meta: unknown): boolean {
  return typeof meta === 'object' && meta !== null && 'managedDefault' in meta && meta.managedDefault === true
}
