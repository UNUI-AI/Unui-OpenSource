/** @imgly/background-removal-data 的版本——与 @imgly/background-removal 包版本相同（它的默认地址就是用自己的版本号拼的）。 */
export const IMGLY_BACKGROUND_REMOVAL_DATA_VERSION = '1.7.0'

/** IMG.LY 官方数据目录（结尾必须有 `/`：@imgly 用 `new URL(chunk, publicPath)` 拼每一块的地址）。 */
export const REMOVE_BACKGROUND_PUBLIC_PATH = `https://staticimgly.com/@imgly/background-removal-data/${IMGLY_BACKGROUND_REMOVAL_DATA_VERSION}/dist/`

/** 用哪个模型。使用量化模型以减少下载量。 */
export const REMOVE_BACKGROUND_MODEL = 'isnet_quint8' as const

/**
 * CPU 推理时 @imgly 会拉的资源（`resources.json` 里的键）。总进度按这几样的字节总数算，
 * 所以进度条从 0 走到 100 只走一遍（以前按资源各算各的，35% → 100% → 35% → 100% 来回跳）。
 */
export const REMOVE_BACKGROUND_RESOURCE_KEYS = [
  `/models/${REMOVE_BACKGROUND_MODEL}`,
  '/onnxruntime-web/ort-wasm-simd-threaded.wasm',
  '/onnxruntime-web/ort-wasm-simd-threaded.mjs',
] as const

/** 下载中这么久一个字节都没收到，就算卡住：停下、说原因、让用户重试（不无限转圈）。 */
export const REMOVE_BACKGROUND_STALL_MS = 60_000
