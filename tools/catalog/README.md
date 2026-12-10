# Catalog photos

The eight stones in `#collections` each have four photos in `assets/img/catalog/`:

- `thumb`: the flat, face-on polished slab (4:5).
- `angle`: a sample piece on a plinth, showing the 3 cm edge (4:5).
- `room-a`: the stone in a finished room (4:3).
- `room-b`: a second view of the same room (4:3).

The masters are 2K PNGs in `C:/dev/columbia-quartz-source/catalog/masters/<slug>/`. They are kept out of git.

- They were generated with `google/nano-banana-pro` on Replicate.
- The source was the photo region of each product label.
- The generator scripts are `gen.py` and `specs.py` in the same folder.
- Rejected takes are in `rejects/`.

Every master was zoom-checked for AI artifacts before it was exported.

After replacing a master, re-export the web sizes:

```
python tools/catalog/export_images.py
```

Bump `?v=` on `catalog.css` and `catalog.js` in `index.html` when either changes, because `/assets/` is cached for 7 days.

Stone copy, looks and room captions live in `assets/js/catalog.js`. The grid cards are plain HTML in `index.html`, so keep both in sync.
