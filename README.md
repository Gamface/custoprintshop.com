# CustoPrint website

Single-page site for CustoPrint (Rochester, NY): `index.html`.

## Design Lab product photos

`src/assets/{tee,hoodie,crewneck,tote}-{front,back}.png` are white garments on a transparent
background, 1000 × 1120 px (the Design Lab stage is 500 × 560 units, so print areas are given as
percentages in `PRINT_AREAS` inside `index.html`, next to `PRODUCTS`).

The page recolors them in CSS: the photo, then a color layer clipped to the garment with
`mask-image` (the same PNG) and `mix-blend-mode: multiply`, so folds and shadows stay visible.

They are rendered from `tools/render-products.js` (Playwright) and shrunk with
`tools/compress-assets.py`:

```
node tools/render-products.js
python3 tools/compress-assets.py   # pip install pillow imagequant
```

To switch to real photography, replace the PNGs with same-size white-garment shots on a
transparent background and adjust `PRINT_AREAS` if the garment sits differently.
