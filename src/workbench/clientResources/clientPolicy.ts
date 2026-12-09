import type { ClientResourceState } from '../../../electron/shared/contracts/clientResources'
import { compareCatalogVersions } from './catalogVersion'

export function resolveClientPolicy(state: ClientResourceState) {
  const { releases, policy } = state.catalog
  const release = releases.find((item) => item.platform === state.platform)
  const belowMinimum = !!policy.minimum_version && compareCatalogVersions(state.appVersion, policy.minimum_version) < 0
  const available = release && compareCatalogVersions(release.version, state.appVersion) > 0
  const upgradeRequired = belowMinimum || (!!available && policy.update_mode === 'forced')
  const required = upgradeRequired && !state.offline && state.catalogVerified === true
  const recommended = (!required && upgradeRequired) || (!!available && policy.update_mode === 'recommended')
  return { release, belowMinimum, required, recommended }
}
