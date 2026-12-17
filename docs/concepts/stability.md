# What you can count on

From 1.0 jikz follows [semantic versioning](https://semver.org): a
program that works with 1.2 works with every later 1.x. This page says
what that covers. Before 1.0 a minor version may break things, and its
changelog begins with how to upgrade; a patch does not. A release
candidate, `1.0.0-rc.1` and on, is what 1.0 is meant to be, on the npm
tag `next`; the next candidate may still change it.

## The API

Public is what the package's entries export: `@ozan.e/jikz`,
`@ozan.e/jikz/layout` and the others. The whole of it is written down in
[`api-report/jikz.api.md`](https://github.com/binboavetonik/jikz/blob/master/api-report/jikz.api.md),
which every change is checked against. Files reached in another way
(inside its `dist/` folder) are not public, nor is what their comments call
`@internal`.

| | in a minor version |
|---|---|
| an option of a function | may be added, never required |
| a member of something you are given: a `Picture`, a `Node`, a `Path` | may be added |
| a name in a set: an arrow tip, a shape, a dash pattern, a `JikzErrorCode` | may be added, so give a `switch` a `default` |
| the value of an exported constant, the text of a message | may change; an error's `code` does not |

### What you may write yourself

Nothing that has to be there is added to these before the next major
version, so an object or a class of your own goes on working:

| interface | for |
|---|---|
| `PictureRenderer` | another backend for `pic.renderWith()` |
| `Paintable`, `FrameMappable`, `CustomRenderable`, `PathLike` | things of your own that a picture draws |
| `MathRenderer` | formulas |
| `Shape`, `Anchorable` | shapes, and what edges can end at |
| `EdgeRouter`, `DecorationFn`, `ShapeKind` by `defineShape()`, `PatternKind` by `definePattern()`, `ArrowTipDefinition` | routes, decorations, shapes, patterns and arrow tips |

The classes to extend are `OutlineShape`, `AnchoredPolygon` and
`PortedShape`. The others may be extended, but a member added to them
later can have the name of one of yours.

## The drawings

What a program draws is part of what it does. In a minor version a
drawing changes only where it was wrong, and the changelog lists it under
*Output changes*. A better default is first an option, and becomes the
default in a major version.

Promised is the picture, not the bytes of the SVG: the order of
attributes and the elements that make up a line may change with any
version. So compare pictures, or pin the exact version if you compare
text. Of the markup you can rely on

- the `id`, `className` and `attributes` you give, on the element of the
  thing you give them to;
- the beginnings of generated ids: `arrow-<tip>-`, `jikz-gradient-`,
  `jikz-pattern-`, `jikz-shadow-`, `jikz-fading-`, `jikz-clip-`, `jikz-textpath-`;
- the class names and `data-*` attributes that the reference pages name.

## What is experimental

Some things are there to be tried, and will change when we know better.
They are marked `@experimental`, in the editor and in the
<a href="../api/index.html" target="_blank">API reference</a>, and any
minor version may change them; the changelog says how. Nothing that is
not marked depends on them.

That is `graph()` in `/layout`, with its force-directed and circular
layouts, and in `/shapes` the shapes with parts, `rectangle split` and
`circle split`. `tree`, `layered`, `chain` and `matrix` are stable, as
are all the extensions of this package.

## Deprecation

What is to go is marked `@deprecated` in a minor version, with the name
of what replaces it, and works until the next major one.

## What it runs on

| | from | |
|---|---|---|
| Node | 20.19 or 22.12 | a newer one is asked for only by a major version |
| TypeScript | 5.0 | a minor version may ask for a newer one that has been out for two years |
| browsers | ES2020 | a newer one is asked for only by a major version |

Both the Node and the TypeScript version are tried with every change.

## Size

How many bytes jikz adds to your bundle is not promised, and any
version may change it. We measure it with every change and work to keep
it down.
