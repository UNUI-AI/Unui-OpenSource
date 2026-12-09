import {
  buildCatalogTaskRequest,
  runCatalogGenerationTask,
  type CatalogTaskRunOptions,
} from './catalogTaskActions'

export type GenerateImageOptions = CatalogTaskRunOptions

export const buildImageGenerationRequest = buildCatalogTaskRequest

export { runCatalogGenerationTask as generateImage }
