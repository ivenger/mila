import { env, pipeline } from './vendor/transformers.min.js'

env.allowLocalModels = false
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', self.location).href
let transcribe

self.onmessage = async ({ data }) => {
  try {
    if (!transcribe) {
      transcribe = await pipeline(
        'automatic-speech-recognition',
        'Xenova/whisper-tiny',
        {
          revision: '5332fcc35e32a33b86612b9a57a89be7906102b1',
          dtype: 'q8',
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
    if (!data.samples) return postMessage({ ready: true })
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
