# Third-party notices — dsh-selection-tools

Revised: 2026-12-20 (Asia/Shanghai).

Except for the shipped generated dictionary file `client.dictionary.js`, the
plugin's own source code (`index.js`, `client.js`, `client.ui.js`,
`client.card.js`, `client.ai.js`, `client.comments.js`, `client.net.js`,
`scripts/`, `docs/`, locale files and this notice) is **MIT**-licensed; see
[LICENSE](LICENSE).

The shipped generated dictionary file `client.dictionary.js` bundles third-party
dictionary data and is distributed under **GPL-3.0-only** because its merged
IPA data contains UK IPA derived from GPL-3.0 GitHub project `ipacards`. A
verbatim copy of GPL-3.0 is bundled at
[LICENSE-GPL-3.0.txt](LICENSE-GPL-3.0.txt).

This is a per-file mixed license: the GPL-3.0-only obligation applies to
`client.dictionary.js` alone; the rest of the plugin remains MIT-licensed and
is not relicensed by the bundled data.

The intermediate JSON files `data/entries.json`, `data/ipa.json` and
`data/inflections.json` are **not distributed**: `data/*.json` is git-ignored
and excluded from the package. Their contents are embedded in the shipped
`client.dictionary.js`.

## 1. ECDICT — English → Chinese definitions and inflections

- Upstream: <https://github.com/skywind3000/ECDICT>
- Source file: `ecdict.csv` (base edition, ~770k entries, 66,009,548 bytes)
- Exact blob: `0e527e22e0e0d22f012b0ed251a8dddd5891773b`
- Raw URL: <https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv>
- License: **MIT License**, <https://github.com/skywind3000/ECDICT/blob/master/LICENSE>
- Copyright: Copyright (c) 2025 Linwei
- Author: skywind3000 and ECDICT contributors.

What this plugin derives from it:

- `word`, `translation`, `pos` → the `entries` object in the shipped
  `client.dictionary.js` (Chinese glosses grouped by part of speech, restricted
  to common words using the `frq` / `bnc` ranks; generated via the git-ignored
  intermediate `data/entries.json`).
- `exchange` → the `inflections` object in the shipped `client.dictionary.js`
  (irregular reverse lookups such as `ran → run`, `mice → mouse`, `went → go`;
  generated via the git-ignored intermediate `data/inflections.json`); regular
  `-s/-ed/-ing` forms are deliberately filtered out to keep the file small.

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
  Copyright (c) 2016 dohliam:
  "All material in this repository released under the MIT license unless
  otherwise specified. Please note that third-party datasets retain their
  original licenses."
- English (US) data: based on a modified version of
  [cmudict-ipa](https://github.com/lingz/cmudict-ipa) by Lingliang Zhang
  (Copyright (c) 2016 Lingliang Zhang, **MIT**), with stress markers added using
  [syllabify](https://github.com/kylebgorman/syllabify) by Kyle Gorman.
- English (UK) data: derived from [ipacards](https://github.com/leoboiko/ipacards)
  by Melissa Boiko (@leoboiko), which is **GPL-3.0-only**
  (<https://github.com/leoboiko/ipacards/blob/master/LICENSE>,
  <https://www.gnu.org/licenses/gpl-3.0.html>).

What this plugin derives from it:

- US and UK IPA transcriptions → the `ipa` object in the shipped
  `client.dictionary.js` (generated via the git-ignored intermediate
  `data/ipa.json`).

### License split and obligations

- `client.dictionary.js` merges ECDICT data and US/UK IPA data, and is therefore
  treated as **GPL-3.0-only** as a whole because it contains the UK IPA derived
  from GPL-3.0 ipacards. If you redistribute `client.dictionary.js`, comply with
  GPL-3.0-only: keep the notices, ship the bundled license copy
  (`LICENSE-GPL-3.0.txt`), and provide the corresponding source. The
  corresponding source for the bundled data is the generation code
  (`scripts/build-dict.mjs`, `scripts/build-chunk.mjs`) together with the
  upstream inputs identified by the URLs and blob hashes in this notice; this
  repository is publicly accessible.
- The plugin implementation files are **MIT**, not GPL-3.0-only. They read the
  dictionary object at runtime and are separate works; they are not a derivative
  of the GPL transcriptions. A package containing both files is a per-file
  mixed-license distribution, which is why `package.json` declares
  `MIT AND GPL-3.0-only`; files other than `client.dictionary.js` remain MIT.
- `data/entries.json`, `data/ipa.json` and `data/inflections.json` are build
  intermediates only and are not shipped; do not refer to them as distributed
  files.
- If you need a pure-MIT distribution, rebuild the dictionary without the UK
  input (`en_UK.txt` / ipacards), so the `ipa` object contains US-only MIT data,
  and remove the GPL-license notice for that build.

## 3. MIT license text (ECDICT, ipa-dict, cmudict-ipa)

The following MIT license text applies to ECDICT (Copyright (c) 2025 Linwei),
ipa-dict (Copyright (c) 2016 dohliam), and cmudict-ipa (Copyright (c) 2016
Lingliang Zhang):

```text
MIT License

Copyright (c) 2025 Linwei (ECDICT)
Copyright (c) 2016 dohliam (ipa-dict)
Copyright (c) 2016 Lingliang Zhang (cmudict-ipa)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 4. Provenance and build notes

- `scripts/build-dict.mjs` is a zero-dependency Node script; it reads the three
  raw input files from the git-ignored `.tmp/dict-sources/` cache and writes the
  three compact intermediate JSON files under the git-ignored `data/` directory.
- `scripts/build-chunk.mjs` wraps those intermediates into the single shipped
  Client chunk `client.dictionary.js`.
- `raw.githubusercontent.com` was unreachable from the original build
  environment (`ECONNRESET`); the identical GitHub blobs were downloaded through
  the GitHub REST API (`api.github.com`, blob/contents endpoints with HTTP
  Range). The SHA-1 values above identify the exact bytes used.
- Rebuild commands:
  - `node plugins/dsh-selection-tools/scripts/build-dict.mjs`
  - `node plugins/dsh-selection-tools/scripts/build-chunk.mjs`
- Output JSON is sorted by key, UTF-8, no BOM; the generated chunk carries no
  hidden dependencies.
