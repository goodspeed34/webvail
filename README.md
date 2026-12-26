# webvail

A browser CW decoder by Gong BI1XJT. Build with Zig 0.14.1, Make and Python 3. Run `make test` with Node 22 to build and decode three simultaneous signals and a locked carrier. Set ZIG to a custom executable path if necessary.

Run `make bump` to refresh [vail-decoder](https://github.com/TheRealKamisama/vail-decoder) from the default branch, rebuild and test. Review and commit the vendor diff including REVISION and any license changes. VAIL_URL can point at a local checkout.

webvail is licensed under GNU AGPL version 3 or later. See LICENSE. The unmodified vail-decoder sources in vendor retain their GPL version 3 or later license. See vendor/LICENSE. The combined work follows section 13 of the licenses.

See [architecture](ARCHITECTURE.md) and [development instructions](AGENTS.md).
