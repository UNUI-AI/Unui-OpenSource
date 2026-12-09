import {
  buildCatalogTaskRequest,
  runCatalogGenerationTask,
  type CatalogTaskRunOptions,
} from './catalogTaskActions'

export type GenerateVideoOptions = CatalogTaskRunOptions

export const buildVideoGenerationRequest = buildCatalogTaskRequest

export { runCatalogGenerationTask as generateVideo }
