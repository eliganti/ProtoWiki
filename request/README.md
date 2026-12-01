# Prototype request

This folder holds the prototype request: an image export of a filled-in
prototype request template from Figma.

- `request.png`: the whole request, 6320 × 8858 pixels.
- `pieces/`: the same image cut into pieces of at most 1500 × 1500 pixels,
  overlapping by 100 pixels, so the text stays readable. Names are
  `r<row>-c<column>.png`, rows from the top and columns from the left.
  Pieces that show only background are left out.
- `pieces.txt`: where each piece sits in the whole image.
