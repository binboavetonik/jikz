# Where jikz differs from TikZ, and why

jikz takes TikZ as its reference: the names of anchors, shapes, arrow
tips and options, the angles of `out` and `in`, what a scope's `scale`
does. Where it does something else, it is on purpose, and this page
says what and why. The [mapping](./tikz-mapping.md) translates idioms
one by one; the [support matrix](./tikz-support.md) says what is there.

## Coordinates and units

**Screen space by default.** A picture counts in px, y down, and an
angle turns clockwise on the screen. TikZ counts in cm, y up,
counter-clockwise. SVG and the web are y-down, and in screen space
nothing has to be flipped when the picture is drawn, so text stays
upright and a 1px line stays 1px. `picture({ frame: 'math' })` is
TikZ's: y up, counter-clockwise, one unit a centimetre. Statements are
mapped into the screen as they are written, so either frame draws the
same way.

## Lines and arrow tips

**A line is 1px.** TikZ's default, `thin`, is 0.4pt; jikz's is 1px,
which is crisp on a screen. The other widths keep TikZ's ratios to it:
`ultra thin` a quarter, `thick` twice, `ultra thick` four times.

**Round caps and joins.** TikZ draws butt caps and mitred joins. At
screen widths round ones make polylines and plotted data look whole, and
named dashes are made to suit them.

**Arrow tips are markers.** A tip is sized as PGF sizes it, `stealth` 3
plus 4.5 times the line width, read in px. It is drawn as an SVG marker,
one for each colour and direction, so that every SVG renderer, a browser
or Inkscape or a converter, shows it the same.

## Nodes and shapes

**Shapes are values.** A picture knows the shapes it is given,
`picture({ shapes: allShapes })`, and nothing is registered for the
whole process. A name is typed with the options its shape takes; a
program carries only the shapes it uses; two libraries cannot both claim
a name.

**`width` and `height` are the outer box.** In TikZ they are only
minimums. A grid of nodes or a dashboard needs sizes it can count on;
leave them out and a node is sized round its text, as in TikZ.

**Text is measured from tables, not fonts.** jikz measures with the
metrics of Helvetica, Times and Courier, which Arial, Liberation and
Nimbus share, in Node and the browser alike. The same text then has the
same size on the server and on the page, and nothing moves when a page
rendered on the server comes to life. TikZ measures the TeX font it
sets.

## Edges, labels and paths

**`pos` is a share of the length.** `pos: 0.5` is halfway along the
line as you see it. TikZ's `pos` is the curve's time parameter, which on
an uneven curve is somewhere else; `pos: { t: 0.5 }` is TikZ's.

**A restyle mid-statement is a run of its own.** `pen.push({ style })`
changes what is drawn after it, as a separate stroke. TikZ applies a
colour given mid-path to the whole path, which in SVG would make the
option useless.

**Rounded corners never overshoot.** The inset is held to half of the
shorter side of a corner. PGF does not hold it, and a large inset on a
short side runs past the next corner.

**Decorations fit their path.** A snake or a zigzag is a whole number of
waves, stretched to end where the path ends. TikZ keeps the segment
length and draws what is left over straight.

## Layouts

**Spacing is border to border.** `levelSep` and `siblingSep` in a tree,
and the gaps of a chain or a layered layout, are between the nodes'
borders. TikZ's `level distance` and `sibling distance` are between
centres, which suits nodes of one size, not nodes sized by their text.

**Trees pack by outline.** A tree is laid out by the outline of each
subtree (van der Ploeg's method), so nodes of any size, growing in any
of the four directions, do not overlap and stay close.

## Charts

**Smooth data does not overshoot.** In `@ozan.e/jikz-dataviz` a smooth
series whose x runs one way is drawn monotone: between two samples it
stays between their values. TikZ's `smooth` invents peaks between
samples, and goes back on itself where they are unevenly spaced. Where
the data turns back or closes, the chart uses TikZ's curve, which
`smoothPath` keeps for drawings.

## Formulas and output

**Formulas go to a renderer you choose.** KaTeX for a page, MathJax's
SVG for a file that has to stand alone; jikz holds neither and reads
no global. TeX is TeX only between `$…$`; plain text is never set as
math. TikZ has TeX to hand.

**The output is a string, and the same each time.** `toSVG()` runs in
Node, workers and the browser, writes attributes in order and names a
definition by what is in it, so the same picture gives the same bytes
and two pictures on one page do not mix their gradients or tips.
