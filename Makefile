ZIG ?= zig
export ZIG_GLOBAL_CACHE_DIR ?= $(CURDIR)/build/zig-cache
exports = begin feed finish count read_channel channel_id hz db wpm locked dropped
.PHONY: all test bump
all: build/vail.wasm
	python3 package.py
build/vail.wasm: native/bridge.c vendor/src/* vendor/REVISION Makefile
	mkdir -p build
	$(ZIG) cc -target wasm32-wasi -mexec-model=reactor -O3 -Ivendor/src native/bridge.c vendor/src/*.c $(foreach f,$(exports),-Wl,--export=$(f)) -o $@
test: all
	node test.mjs
bump:
	sh bump.sh
