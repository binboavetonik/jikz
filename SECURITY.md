# Security policy

## Scope

jikz turns program input into SVG markup, as a string (`toSVG`) or as
DOM (`mount`). This covers both packages, `@ozan.e/jikz` and
`@ozan.e/jikz-dataviz`. What it promises, and what `test/security/`
checks with thousands of hostile inputs on every change:

- **Your data stays data.** Text, labels, titles, descriptions, ids,
  class names, attribute values and colours are escaped. Characters XML
  cannot hold, such as control characters and halves of a surrogate
  pair, are dropped. Tabs, line breaks and carriage returns are written
  so that the string reads back as the DOM holds it. Whatever the
  input, the string is well-formed XML, the DOM is the same tree, and
  nothing in either was added by your data: no element, no attribute,
  no CSS declaration. A regression here is a security bug.
- **Names are names.** The names of elements and attributes are
  checked, and one that is not an XML name throws. An attribute may
  carry the `xml:` prefix, the only one an SVG document declares;
  `xmlns` may only say SVG.
- **A colour is one value.** It is written into a single attribute
  (`fill`, `stroke`, `stop-color`, a formula's `color`), so it cannot
  add markup or a declaration. jikz does not judge what the value says:
  `url(…)` in a fill is a paint reference, as SVG reads it. If colours
  come from your users, check them.
- **Attributes you pass on.** `attributes` on an item sets any
  attribute, `onclick` and `href` included, with the value you give.
  jikz checks that it is an attribute, not what it does: do not take the
  names, or the values of those, from user input.
- **Definitions stay apart.** Markers, gradients, patterns, filters,
  masks and clips are named by what is in them, so two pictures on one
  page share an id only for the same definition, and every reference a
  picture makes resolves inside it. `idPrefix` keeps a picture's
  definitions to itself.
- **Style parsing.** `parseStyleString` and `mergeStyles` must not allow
  prototype pollution through keys such as `__proto__`.
- **Raw fragments.** `definePattern`, `SVGBuilder.raw` and the math
  adapters take SVG or HTML that is written as it is, less the
  characters XML cannot hold. They are trusted by design: only pass
  fragments you control, never user input.
- **Formulas.** With a math renderer, `$…$` in text goes to it, and what
  it returns is written as a raw fragment.
  - KaTeX: its own `trust` and `strict` options apply, and jikz adds
    none. With `trust` off, as it is by default, KaTeX draws `\href`,
    `\url` and `\htmlStyle` as red error text instead of following them.
  - MathJax follows `\href{javascript:…}` into a link, and `\class`,
    `\cssId` and `\style` into markup, unless its `safe` extension is
    loaded. With TeX from your users, load it: `SafeHandler` from
    `mathjax-full/js/ui/safe/SafeHandler.js`, or `ui/safe` in the
    browser loader. The adapter escapes the `&` and `<` that MathJax's
    serializers leave in its error messages, so the output stays XML.

Denial of service through pathological input (extremely large graphs,
deep trees) is a robustness concern rather than a security one, and is
tracked as ordinary bugs.

## Supported versions

The latest minor version of the latest major receives fixes. Before
1.0, that is the latest `0.x`.

## Reporting a vulnerability

Please do **not** open a public issue for a suspected vulnerability.
Email erdemirozan@gmail.com with:

- a minimal reproduction (the input and the SVG or behaviour it
  produces),
- the version of jikz and, if relevant, of KaTeX or MathJax,
- how you think it could be exploited.

You should get an acknowledgement within a week. Fixes ship as a patch
release with a changelog entry crediting the reporter unless you prefer
otherwise.
