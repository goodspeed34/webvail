ZIG ?= $(if $(wildcard build/toolchain/ziglang/zig),$(CURDIR)/build/toolchain/ziglang/zig,zig)
export ZIG_GLOBAL_CACHE_DIR ?= $(CURDIR)/build/zig-cache
exports = begin feed finish count read_channel channel_id hz db wpm decoding text_bytes callsigns positions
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
.PHONY: toolchain serve
toolchain:
	python3 -m pip install --target build/toolchain ziglang==0.14.1
serve: all
	python3 -m http.server --bind 127.0.0.1 --directory dist 8000
