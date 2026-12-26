# webvail architecture

Make compiles vendor/src and native/bridge.c to a WASI reactor without host imports. Each decoder owns a fresh instance. web/decoder.js packs normalized mono samples into 85-sample signed PCM frames at 8 kHz, feeds complex bins with out-of-band power, and collects revised text by channel ID. Carrier mode pins a channel after joint engine initialization. Six trailing frames and API_Flush finalize finite input. web/demo.js supplies deterministic Morse audio for test.mjs.

## Browser and packaging

- package.py embeds CSS, JavaScript, worker code and the compiled WASM in dist/index.html. It packages the corresponding source and build files separately in dist/source.zip. These are the only static routes required. Blob workers and WASM execution must be permitted by the host.
- web/app.js owns source selection, permission state, playback, timing, tuning and export. Microphone streams use a fourth-order low-pass filter followed by web/capture.js, an AudioWorklet that takes 8,000 samples per second into 512-sample batches. Browser file decoding uses an 8 kHz OfflineAudioContext and mono mixdown.
- web/worker.js receives the module and pitch, sample blocks and an optional finish command. It publishes 1,025-point display spectra and snapshots of up to 100 channels. Switching modes replaces the worker and replays recent input. Session IDs prevent stale asynchronous permission and file requests from taking control.
- web/spectrum.js computes a separate 8,192-point FFT using a 1,280-sample Hann window and zero padding. web/scope.js renders the spectrum and 400 waterfall lines at 85 samples per hop. web/index.html, web/icons.js and web/style.css define controls and responsive layout. Decoded text and filenames enter the DOM through textContent. Audio, device IDs and transcripts stay in memory until release or page close.
- Carrier starts at the pitch input value and displays its metrics in the transcript header. Skimming renders one copy control per channel. Manual selection holds the selected text steady until released. Clipboard actions omit metadata, while file export retains it.
