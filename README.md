# Mila Voice Notes

[Install the web app](https://ivenger.github.io/mila/) from Safari or Chrome using Add to Home Screen. Launch it and choose Whisper Tiny (~42 MB), Base (~80 MB) or Small (~252 MB) and tap Download model. Keep the app open while recording and transcribing. Save recordings before leaving. Only the latest transcript is stored locally.

For Hebrew, select **עברית** and download [ivrit.ai Whisper large-v3-turbo, Q4 ONNX conversion](https://huggingface.co/instush/ivrit-whisper-large-v3-turbo-timestamped-onnx) (~760 MB) on Wi-Fi. Mila remembers the language and the model used for each language. This model needs substantial memory and can take minutes even for short clips. Try Base on smaller devices. Use **Transcribe again** to retry the current audio after switching models, before closing the app. Copy any edits first.

To import a recording, tap **Import audio**, select one file, choose the language and model, then tap **Transcribe file**. On supported Android installations, share the recording directly to Mila from another app. On iPhone, use Share → Save to Files first. A link to a recording will not work. File support depends on your browser's audio codecs.

This independent phone adaptation of [Mila](https://github.com/island-io/mila) uses Transformers.js 3.8.1 and ONNX Runtime Web to run multilingual Whisper locally. The model downloads from Hugging Face. Accuracy can differ from the desktop models, especially for Hebrew.

The published files are served directly from main. Change the cache version in sw.js whenever updating files. See NOTICE, LICENSE and the licenses in vendor.
