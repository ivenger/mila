import { env, pipeline } from './vendor/transformers.min.js'

env.allowLocalModels = false
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', self.location).href
const revisions = {
  ivrit: 'c71eadaca74c0923a06632bdaeb7413ff9cff4cf',
  tiny: '5332fcc35e32a33b86612b9a57a89be7906102b1',
  base: '64da57285918e20ea79ea5c88eed7197933abaa8',
  small: '2d67713f236afa48a18992566e7647f6ca848e13',
}
// Transformers.js can finish loading even when browser storage is full.
async function hasWeights(model) {
  try {
    const cache = await caches.open('transformers-cache')
    const keys = (await cache.keys()).filter((key) =>
      key.url.includes('/' + revisions[model] + '/onnx/'),
    )
    return ['encoder_model_', 'decoder_model_merged_'].every((name) =>
      keys.some((key) => key.url.includes('/' + name)),
    )
  } catch {
    return false
  }
}
let transcribe

self.onmessage = async ({ data }) => {
  try {
    if (
      data.automatic &&
      data.model === 'ivrit' &&
      !(await hasWeights(data.model))
    ) {
      return postMessage({ missing: true })
    }
    if (!transcribe) {
      transcribe = await pipeline(
        'automatic-speech-recognition',
        data.model === 'ivrit'
          ? 'instush/ivrit-whisper-large-v3-turbo-timestamped-onnx'
          : 'Xenova/whisper-' + data.model,
        {
          revision: revisions[data.model],
          dtype: data.model === 'ivrit' ? 'q4' : 'q8',
          device: 'wasm',
          progress_callback: ({ status, file, loaded }) => {
            if (status === 'progress')
              postMessage({
                progress:
                  file.split('/').pop() +
                  ' · ' +
                  (loaded / 1e6).toFixed(1) +
                  ' MB',
              })
          },
        },
      )
    }
    if (!data.samples)
      return postMessage({ ready: true, cached: await hasWeights(data.model) })
    const result = await transcribe(data.samples, {
      language: data.language,
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    })
    postMessage({ text: result.text.trim() })
  } catch (error) {
    postMessage({ error: error.message })
  }
}
