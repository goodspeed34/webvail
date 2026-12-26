# webvail

A browser CW decoder by Gong BI1XJT. Build with Zig 0.14.1, Make and Python 3. Run `make test` with Node 22 to build and decode three simultaneous signals and a locked carrier. Set ZIG to a custom executable path if necessary.

Run `make bump` to refresh [vail-decoder](https://github.com/TheRealKamisama/vail-decoder) from the default branch, rebuild and test. Review and commit the vendor diff including REVISION and any license changes. VAIL_URL can point at a local checkout.

webvail is licensed under GNU AGPL version 3 or later. See LICENSE. The unmodified vail-decoder sources in vendor retain their GPL version 3 or later license. See vendor/LICENSE. The combined work follows section 13 of the licenses.

See [architecture](ARCHITECTURE.md) and [development instructions](AGENTS.md).

## Run locally

If Zig is missing, run `make toolchain` once to install Zig 0.14.1 under build/ with pip. Then run `make test` and `make serve`. Open [webvail](http://127.0.0.1:8000). For phones and tablets, serve both files in dist/ together on an HTTPS static host. Keep source.zip beside index.html so the source link works. No backend, tracking or external runtime dependencies are needed.

## Tune a signal

- Carrier mode opens at 700 Hz. The muted demo starts with twelve seconds of generated audio already processed. Use the speaker to listen. Replay starts from zero.
- Select Microphone, allow access, then choose the receiver sound card in Audio input. Stop releases the track. Alternatively, open a browser-supported audio file. Files are decoded into memory in full.
- Skimming follows CW signals from 200 to 1200 Hz. Brighter waterfall marks indicate stronger tones. The waterfall spans 4.25 seconds, with a new line every 10.625 ms and display points about 0.98 Hz apart. Actual tone separation depends on the 160 ms window and signal duration. Brightness only affects the display.
- Tap a trace or a frequency to follow one carrier. Enter a pitch or adjust it in 5 Hz steps. Changing tuning starts a new decoder with up to 15 seconds of recent audio.
- Copy takes only the decoded text. In Skimming, copy one frequency or use Copy all for one line per signal. Save includes frequency, speed and SNR. Copy or save before changing input, tuning or reloading. The display and export include up to 100 channels. Vail can revise text while receiving more audio.

## Browser verification

Check a narrow phone viewport, a tablet and a desktop. Expect a single BI1XJT signal on launch, three rows in Skimming and one when switching back. Try pause, resume, microphone permission denial, a known CW recording and text export. Check the console for uncaught errors.
