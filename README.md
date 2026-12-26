# webvail

A browser CW decoder by Gong BI1XJT. Build with Zig 0.14.1, Make and Python 3. Run `make test` with Node 22 to build and decode three simultaneous signals and a locked carrier. Set ZIG to a custom executable path if necessary.

Run `make bump` to refresh [vail-decoder](https://github.com/TheRealKamisama/vail-decoder) from the default branch, rebuild and test. Review and commit the vendor diff including REVISION and any license changes. VAIL_URL can point at a local checkout.

webvail is licensed under GNU AGPL version 3 or later. See LICENSE. The unmodified vail-decoder sources in vendor retain their GPL version 3 or later license. See vendor/LICENSE. The combined work follows section 13 of the licenses.

See [architecture](ARCHITECTURE.md) and [development instructions](AGENTS.md).

## Run locally

If Zig is missing, run `make toolchain` once to install Zig 0.14.1 under build/ with pip. Then run `make test` and `make serve`. Open [webvail](http://127.0.0.1:8000). For phones and tablets, serve both files in dist/ together on an HTTPS static host. Keep source.zip beside index.html so the source link works. No backend, tracking or external runtime dependencies are needed.

## Language

webvail follows the first supported language in your browser’s preference list. English, Simplified Chinese and Japanese are available. Chinese language tags use Simplified Chinese. If none match, the interface uses English.

Open **Help (?) → Language** to choose a language for this browser or return to automatic selection. Switching languages keeps reception running. Decoded messages, callsigns and exported text remain unchanged.

## Tune a signal

- Carrier mode starts in Auto and follows the strongest station with text when decoding begins. The muted demo starts with twelve seconds of generated audio already processed. Use the speaker to listen. Replay starts from zero.
- Select Microphone, allow access, then choose the receiver sound card in Audio input. Stop releases the track. Alternatively, open a browser-supported audio file. Files are decoded into memory in full.
- For loopback, select **Desktop Audio** (Desktop on narrow screens). In the screen picker choose the radio tab and turn on **Share tab audio**, or choose an entire screen and enable **Share system audio** for a desktop receiver. Options depend on the platform. If the picker has no audio option for your app, try a browser tab or select a loopback device under Microphone.
- Desktop Audio requires HTTPS or localhost and a browser with audio sharing support. webvail disables the video track and processes audio locally. Stop or the browser’s Stop sharing control releases capture. Start opens a new picker.
- Both views continuously decode CW from 250 to 2500 Hz. Skimming shows multiple transcripts. Recognized callsigns appear in blue. Brighter waterfall marks indicate stronger tones. The waterfall spans 4.25 seconds, with a new line every 10.625 ms and display points about 0.98 Hz apart. Actual tone separation depends on the 160 ms window and signal duration. Brightness only affects the display.
- Tap the spectrum, waterfall or a signal frequency to follow a station immediately. Taps and typed frequencies snap to the closest active or decoded carrier within 50 Hz. Empty taps wait for a station to appear there. Use the arrows to switch stations or Auto to reacquire the strongest decoded signal. Tuning preserves other decoders and waterfall history.
- Clear hides the selected station’s text through the latest character. New characters continue on that frequency.
- Copy takes only the decoded text. In Skimming, copy one frequency or use Copy all for one line per signal. Save includes frequency, speed and SNR. Copy or save before changing input or reloading. The display and export include up to 100 channels. Vail can revise text while receiving more audio.

## Browser verification

Check a narrow phone viewport, a tablet and a desktop. Expect a single BI1XJT signal on launch, three rows in Skimming and one when switching back. Pause, tap the 425 Hz trace, check that JA1ABC is blue and confirm that only the marker moves on the plot. Tap an empty frequency to verify the waiting state. Switch back to Skimming and confirm that all three stations remain available. Try resume, microphone permission denial, a known CW recording and text export. Check Desktop Audio with a tab playing CW. Canceling or sharing without audio should preserve the current session. Verify both Stop and the browser’s Stop sharing control. Check the console for uncaught errors.
