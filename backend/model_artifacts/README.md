# Local ML Model Artifacts Store

Trained model artifact files serialized as SHA-256 verified JSON envelopes are persisted here outside Git.
Only `README.md` is tracked; binary/serialized artifacts under `<MODEL_CODE>/<VERSION_TAG>/` remain ignored via `.gitignore`.
