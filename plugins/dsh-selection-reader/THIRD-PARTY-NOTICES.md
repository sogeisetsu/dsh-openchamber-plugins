# Third-party notices — dsh-selection-reader offline dictionary

Generated: 2026-11-29 (Asia/Shanghai). These notices cover the **offline data**
under `data/`. The plugin's own source code is MIT-licensed; the bundled IPA
data is GPL-3.0 because of its UK component. Keep the two distinct.

## 1. ECDICT — English → Chinese definitions and inflections

- Upstream: <https://github.com/skywind3000/ECDICT>
- Source file: `ecdict.csv` (base edition, ~770k entries, 66,009,548 bytes)
- Exact blob: `0e527e22e0e0d22f012b0ed251a8dddd5891773b`
- Raw URL: <https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv>
- License: **MIT License**, <https://github.com/skywind3000/ECDICT/blob/master/LICENSE>
- Author: skywind3000 and ECDICT contributors.

What this plugin derives from it:

- `word`, `translation`, `pos` → `data/entries.json` (Chinese glosses grouped by
  part of speech, restricted to common words using the `frq` / `bnc` ranks).
- `exchange` → `data/inflections.json` (irregular reverse lookups such as
  `ran → run`, `mice → mouse`, `went → go`); regular `-s/-ed/-ing` forms are
  deliberately filtered out to keep the file small.

ECDICT's data is MIT-licensed. Its README credits BNC, WordNet, NodeBox and
community contributions; those upstream corpora are used inside ECDICT under
their own terms and are not redistributed here directly.

## 2. ipa-dict — English US/UK IPA

- Upstream: <https://github.com/open-dict-data/ipa-dict>
- Source files: `data/en_US.txt` (3,180,267 bytes),
  `data/en_UK.txt` (1,684,124 bytes)
- Exact blobs: `f7cdfe30714777ad3f928977586e7425881687b4` (US),
  `f33a9d08cba10e434e20b0a6d417857e11680030` (UK)
- Raw URLs:
  - <https://raw.githubusercontent.com/open-dict-data/ipa-dict/master/data/en_US.txt>
  - <https://raw.githubusercontent.com/open-dict-data/ipa-dict/master/data/en_UK.txt>
- Repository license: **MIT License**, <https://github.com/open-dict-data/ipa-dict/blob/master/LICENSE>,
  "All material in this repository released under the MIT license unless
  otherwise specified. Please note that third-party datasets retain their
  original licenses."
- English (US) data: based on a modified version of
  [cmudict-ipa](https://github.com/lingz/cmudict-ipa) by @lingz, with stress
  markers added using [syllabify](https://github.com/kylebgorman/syllabify);
  that source is **MIT**.
- English (UK) data: derived from [ipacards](https://github.com/leoboiko/ipacards)
  by @leoboiko, which is **GPL-3.0**
  (<https://github.com/leoboiko/ipacards/blob/master/LICENSE>,
  <https://www.gnu.org/licenses/gpl-3.0.html>).

### License split (important)

- `data/ipa.json` merges US and UK transcriptions and therefore is treated as
  **GPL-3.0** as a whole. If you redistribute that file, comply with GPL-3.0
  (source/notice availability, same-license derivative works).
- `data/entries.json` and `data/inflections.json` come from MIT-licensed ECDICT
  and remain MIT-compatible.
- The plugin implementation (`client.js`, `index.js`, build script, docs) is
  **MIT**, not GPL-3.0. It merely reads the data files; it is not a derivative
  of the GPL transcriptions.
- If you need a pure-MIT distribution, drop `data/ipa.json` (or repopulate it
  with the US subset only) before shipping.

## 3. Provenance / build notes

- `scripts/build-dict.mjs` is a zero-dependency Node script; it reads only the
  three raw files above from the git-ignored `.tmp/dict-sources/` cache and
  writes the three compact JSON files under `data/`.
- `raw.githubusercontent.com` was unreachable from the build environment
  (`ECONNRESET`); the identical GitHub blobs were downloaded through the
  GitHub REST API (`api.github.com`, blob/contents endpoints with HTTP Range).
  SHA-1 values above identify the exact bytes used.
- Rebuild command:
  `node plugins/dsh-selection-reader/scripts/build-dict.mjs`
- Output is sorted by key, UTF-8, no BOM, and carries no hidden dependencies.
