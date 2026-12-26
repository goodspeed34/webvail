// SPDX-License-Identifier: AGPL-3.0-or-later
// Slice layout and channel ownership follow MorseSkimmer4Android's engine.c.
#include "vail.h"
#include <math.h>

enum { SLICES = 3, FIRST = 18, STEP = 96, CAP = 1501 };
static vail_iq *front;
static vail_api *api[SLICES];
static int16_t pcm[VAIL_HOP_SAMPLES];
static float iq[2 * VAIL_HOP_SAMPLES];
static unsigned frames;
static double spacing;
static int counts[SLICES], slice, id, snr, speed, state;
static float frequency;
static vail_char chars[CAP];
static vail_place places[CAP];
static uint8_t message[CAP], calls[CAP];
static int32_t ordinals[CAP];

int16_t *begin(void) {
    front = vail_iq_new(VAIL_SAMPLE_RATE);
    if (!front || vail_iq_hop(front) != VAIL_HOP_SAMPLES)
        return 0;
    spacing = vail_iq_bin_hz(front);
    for (int i = 0; i < SLICES; ++i) {
        api[i] = API_New();
        if (!api[i])
            return 0;
        API_BinGrid(api[i], (FIRST + i * STEP) * spacing, spacing);
    }
    return pcm;
}

void feed(void) {
    for (int i = 0; i < VAIL_HOP_SAMPLES; ++i)
        iq[2 * i] = pcm[i] / 32768.0f;
    int center = vail_iq_bins(front) / 2;
    const float *power = vail_iq_process(front, iq) + center;
    const float *bins = vail_iq_complex(front) + 2 * center;
    for (int i = 0; i < SLICES; ++i) {
        int start = FIRST + i * STEP, end = start + VAIL_N_BINS;
        float outside = 0;
        // At 8 kHz the last slice's guard band extends beyond Nyquist.
        for (int k = start - VAIL_OUTSIDE_BINS; k < end + VAIL_OUTSIDE_BINS && k < center; ++k)
            if (k >= 0 && (k < start || k >= end) && power[k] > outside)
                outside = power[k];
        API_FeedBins(api[i], bins + 2 * start, outside);
    }
    if (++frames % 8 == 0)
        vail_share_effort(api, SLICES, VAIL_EFFORT);
}

void finish(void) {
    for (int i = 0; i < SLICES; ++i)
        API_Flush(api[i], VAIL_FE_DELAY);
}

int count(void) {
    int n = 0;
    for (int i = 0; i < SLICES; ++i)
        n += (counts[i] = vail_channel_count_all(api[i]));
    return n;
}

// Read the current snapshot before the next feed. Skip duplicate overlap bins.
int read_channel(int index) {
    for (slice = 0; slice < SLICES && index >= counts[slice]; ++slice)
        index -= counts[slice];
    if (slice == SLICES)
        return -1;
    vail_api *h = api[slice];
    int pitch;
    char unused[1];
    vail_channel_text(h, index, unused, sizeof unused, &pitch, &id);
    int bin = (int)lround((pitch - 200) / 7.8125);
    if ((slice && bin < 16) || (slice < SLICES - 1 && bin >= 16 + STEP))
        return -1;
    frequency = (FIRST + slice * STEP + bin) * spacing;
    if (frequency < 250 || frequency > 2500)
        return -1;
    if (!vail_channel_stats(h, index, &snr, &speed, &state))
        return -1;
    int n = vail_channel_chars(h, index, chars, CAP);
    if (n < 0 || vail_channel_places(h, index, places, CAP) != n)
        return -1;
    for (int j = 0; j < n; ++j) {
        message[j] = chars[j].ch;
        calls[j] = chars[j].wordType == VAIL_WORD_CALL;
        ordinals[j] = places[j].frame;
    }
    return n;
}

uint8_t *text_bytes(void) { return message; }
uint8_t *callsigns(void) { return calls; }
int32_t *positions(void) { return ordinals; }
double channel_id(void) { return slice * 4294967296.0 + (uint32_t)id; }
float hz(void) { return frequency; }
int db(void) { return snr; }
int wpm(void) { return speed; }
int decoding(void) { return state == API_STATE_DECODING || state == API_STATE_LOCKED_DECODING; }
