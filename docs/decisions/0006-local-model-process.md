# 0006: Run the local model in a helper process

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

Parakeet needs over 1 GB of memory while it's loaded. Measured with sherpa-onnx 1.13.8 on Linux:

| | Memory |
|---|---|
| Loaded, transcribing pieces of up to 22 s | 1.2 to 1.5 GB |
| Transcribing 5 minutes at once | 5.6 GB |
| After unloading the model, in the same process | about 650 MB |

The target is under 40 MB when idle, so unloading inside the app isn't good enough. A crash in the native runtime would also take down the app and lose the dictation. Linking the runtime into the app would load it at every start, also for people who only use OpenAI.

## Decision

- The model runs in a second process of Voocl's own executable (`voocl speech-worker`). It gets audio over stdin and returns text over stdout, so nothing is written to disk.
- The process starts when a recording starts, and ends after 5 minutes without use or when the app exits.
- The runtime is loaded with `purego` when that process starts, not linked. It's downloaded together with the model.
- Recordings over 20 seconds are split at pauses.

## Consequences

- All memory is free again once the process ends.
- A crash costs one retry, with a new process.
- The app stays a single small file, and building it doesn't need the runtime.
- The C API is mirrored by hand in `provider/parakeet/sherpa.go` and has to be checked when updating sherpa-onnx.
- The first dictation after a pause waits for the model to load (about 4 s) unless it's longer than that.
