# webvail architecture

Make compiles vendor/src and native/bridge.c to a WASI reactor without host imports. Each audio session owns one worker and WebAssembly instance. web/decoder.js packs normalized mono samples into 85-sample signed PCM frames at 8 kHz. Six trailing frames and API_Flush finalize finite input. web/demo.js supplies deterministic Morse audio for test.mjs.

## Continuous reception and tuning

The implementation follows MorseSkimmer4Android revision 428ed22, especially engine.c, jni_bridge.c, Tuning.java, ChannelSnapshot.java, SpectrumView.java and MainActivity.java. The web host keeps its existing 8 kHz audio path and high-resolution display FFT.

- One Vail IQ front end receives real samples on I. Three overlapping 128-bin engines start at bins 18, 114 and 210. Guard bins stop at Nyquist. The engines share effort every eight frames. Overlap ownership prevents duplicate channels. The slice number and Vail channel ID form a stable numeric key.
- The worker reports all live channels. Each snapshot carries text, per-character call flags from VAIL_WORD_CALL, character frame numbers, decoding state, measured frequency, speed and SNR. The UI keeps up to 100 channel snapshots for skimming. Vail can revise or roll off earlier content.
- web/tuning.js follows an existing ID through drift. Auto initially chooses the strongest channel with text. A tap chooses the nearest channel decoding or holding text within 50 Hz. Both ties prefer lower frequency. On an empty tap the UI holds that target until Vail creates a channel nearby. Manual targets survive capture restarts. Taps and mode switches operate entirely on snapshots and the marker overlay.
- Clear records a per-channel frame cutoff so later revisions cannot restore cleared text. Rendering groups adjacent callsign characters in blue and preserves active selections. Copy returns plain text. Save includes signal metadata.

## Browser and packaging

- package.py embeds CSS, JavaScript, worker code and the compiled WASM in dist/index.html. It packages the corresponding source and build files separately in dist/source.zip. These are the only static routes required. Blob workers and WASM execution must be permitted by the host.
- web/app.js owns source selection, permission state, playback, timing, tuning and export. Microphone and desktop audio streams use a fourth-order low-pass filter followed by web/capture.js, an AudioWorklet that takes 8,000 samples per second into 512-sample batches. Browser file decoding uses an 8 kHz OfflineAudioContext and mono mixdown.
- Desktop Audio requests getDisplayMedia from a click and asks for system audio. The picker requires a video track. webvail disables it and sends only an audio track into Web Audio. Cancellation, stale requests and video-only streams keep the current input. Stop, a track ending, switching sources or leaving the page releases the screen share. Embedded deployments may need to allow display-capture in Permissions Policy.
- web/worker.js receives the module, sample blocks and an optional finish command. It publishes 2,305-point display spectra and channel snapshots. Session IDs prevent stale asynchronous permission and file requests from taking control.
- web/spectrum.js computes a separate 8,192-point FFT using a 1,280-sample Hann window and zero padding. web/scope.js renders the spectrum and 400 waterfall lines at 85 samples per hop. web/index.html, web/icons.js and web/style.css define controls and responsive layout. Decoded text and filenames enter the DOM through textContent. Audio, device IDs and transcripts stay in memory until release or page close.

## Localization

package.py validates matching keys and numeric placeholders in web/locales/*.json and embeds the catalogs into the static page. web/i18n.js matches navigator.languages in priority order, falls back to navigator.language when needed, and defaults to English. Automatic mode follows languagechange events. Help can set an override in localStorage under webvail.language. If storage is blocked, the choice lasts for the page session.

Use data-t, data-label, data-title and data-placeholder for translated elements and t(key, number) for dynamic strings with an optional {n} placeholder. Only interface strings are translated. Language changes refresh controls and existing channel views without altering the receiver, waterfall, audio inputs or transcript data.
