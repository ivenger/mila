# Mila Voice Notes

[Install the web app](https://ivenger.github.io/mila/) from Safari or Chrome using Add to Home Screen. Launch it and choose Whisper Tiny (~42 MB), Base (~80 MB) or Small (~252 MB) and tap Download model. Keep the app open while recording and transcribing. Save recordings before leaving. Only the latest transcript is stored locally.

This independent phone adaptation of [Mila](https://github.com/island-io/mila) uses Transformers.js 3.8.1 and ONNX Runtime Web to run multilingual Whisper locally. The model downloads from Hugging Face. Accuracy can differ from the desktop models, especially for Hebrew.

The published files are served directly from main. Change the cache version in sw.js whenever updating files. See NOTICE, LICENSE and the licenses in vendor.
