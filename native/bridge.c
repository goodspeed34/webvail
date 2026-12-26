// SPDX-License-Identifier: AGPL-3.0-or-later
#include "vail.h"

static vail_fe *fe;
static vail_api *api;
static int16_t pcm[VAIL_HOP_SAMPLES];
static char message[16384];
static int pitch, id, snr, speed, state, lock;

int16_t *begin(int hz) {
    fe = vail_fe_new();
    api = API_New();
    lock = hz;
    return fe && api ? pcm : 0;
}

const float *feed(void) {
    const float *power = vail_fe_process(fe, pcm);
    API_FeedBins(api, vail_fe_bins(fe), vail_fe_outside(fe));
    // PitchLock toggles and requires the joint engine created on first feed.
    if (lock) {
        API_PitchLock(api, lock);
        lock = 0;
    }
    return power;
}

void finish(void) { API_Flush(api, VAIL_FE_DELAY); }
int count(void) { return vail_channel_count_all(api); }
char *read_channel(int i) {
    vail_channel_text(api, i, message, sizeof message, &pitch, &id);
    vail_channel_stats(api, i, &snr, &speed, &state);
    return message;
}
int channel_id(void) { return id; }
int hz(void) { return pitch; }
int db(void) { return snr; }
int wpm(void) { return speed; }
int locked(void) { return state >= API_STATE_LOCKED_PAUSE; }
long dropped(int i) { return vail_channel_dropped(api, i); }
