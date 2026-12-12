# Third-party notices

Daystack is © 2026 Silverlight DevTech and licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). It ships the third-party files below, which keep their own licenses.

## Fonts

The fonts are self-hosted from `public/fonts/` (no web font requests). Files are the Latin subsets published by the Fontsource project (`@fontsource/darker-grotesque` 5.3.1 and `@fontsource/epilogue` 5.3.1), stored unchanged.

| File | Family, weight | SHA-256 |
|---|---|---|
| `darker-grotesque-latin-700-normal.woff2` | Darker Grotesque 700 | `822b1bf66ee842830a25a805607e42592a4b3c2ec7961bf13ee1efd6bebe55da` |
| `darker-grotesque-latin-900-normal.woff2` | Darker Grotesque 900 | `9313fe276d5567cebf505c03863b742dad555744b0fd708c873c11f08ea69186` |
| `epilogue-latin-400-normal.woff2` | Epilogue 400 | `0af87aa515adb067ff9bb75a0086748d8f16b4a3d20cdfd27c069be07193e484` |
| `epilogue-latin-500-normal.woff2` | Epilogue 500 | `a159f49794918e53207f9cf253a770c32f80c7eab6e2ae89d40bcc24c8b50657` |
| `epilogue-latin-700-normal.woff2` | Epilogue 700 | `7a2fc4c8568b0905c9f15d9aa8863400ee89e9d5f2130b7cbd3ffcc4716d8d95` |

- **Darker Grotesque**: Copyright 2019 The Darker Grotesque Project Authors (https://github.com/bettergui/DarkerGrotesque). Licensed under the SIL Open Font License, Version 1.1.
- **Epilogue**: Copyright 2020 The Epilogue Project Authors (https://github.com/Etcetera-Type-Co/Epilogue). Licensed under the SIL Open Font License, Version 1.1.

The SIL Open Font License 1.1 is available at https://openfontlicense.org. In short: the fonts may be used, bundled and redistributed freely, may not be sold on their own, and modified versions must not use the reserved font names.

## JavaScript dependencies

React and React DOM (MIT License, Copyright Meta Platforms, Inc. and affiliates) are bundled into the built app. Build and test tools (Vite, vite-plugin-pwa / Workbox, Vitest) are not shipped except for the generated service worker runtime (Workbox, MIT License, Copyright Google LLC).
