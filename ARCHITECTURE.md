# webvail architecture

Make compiles vendor/src and native/bridge.c to a WASI reactor without host imports. Each decoder owns a fresh instance. web/decoder.js packs normalized mono samples into 85-sample signed PCM frames at 8 kHz, feeds complex bins with out-of-band power, and collects revised text by channel ID. Carrier mode pins a channel after joint engine initialization. Six trailing frames and API_Flush finalize finite input. web/demo.js supplies deterministic Morse audio for test.mjs.
