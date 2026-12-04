# Light Cycle assets

- `upitis-mesh.json` — the triangulated mesh of MartinsUpitis' original Light Cycle
  model, exported with normalized coordinates (+X forward, +Y left, +Z up;
  length 1, wheels at Z = 0). The background simulation rasterizes this mesh with
  per-pixel depth and the simulation palette — no hand-drawn approximation and no
  3D loader at runtime.
- `pose.webp`, `turn.webp` — presentation renders of the bike.
- `top.webp` — top view used by the journey guide that rides the card borders.

Attribution and modifications: see [`CREDITS.txt`](CREDITS.txt) — original model by
[MartinsUpitis](https://github.com/MartinsUpitis/Blender-model-Lightcycle), CC BY 4.0.
The Blender export and render scripts used to produce these files were removed when
the repository went public; they remain in the git history.
