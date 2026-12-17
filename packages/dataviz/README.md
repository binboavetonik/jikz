# @ozan.e/jikz-dataviz

Charts for [jikz](https://www.npmjs.com/package/@ozan.e/jikz), its
answer to TikZ's `datavisualization`: axes with nice ticks, line, area,
scatter, bar and candlestick series, legends, pies and sparklines, drawn
into a jikz picture, and tooltips, zoom and brushing in the browser.

```sh
npm install @ozan.e/jikz@next @ozan.e/jikz-dataviz@next
```

`@next` while jikz 1.0 is a release candidate; without it, npm takes
jikz 0.10, which the charts do not draw with.

```ts
import { picture, point } from '@ozan.e/jikz'
import { chart } from '@ozan.e/jikz-dataviz'

const pic = picture()
chart(pic, {
  at: point(50, 230), width: 320, height: 180,
  x: { label: 'n', ticks: 5 },
  y: { label: 'ms', grid: true },
  series: [{ data: [[1, 4], [2, 9], [3, 15]], label: 'measured', marks: 'o' }],
  legend: true,
})
const svg = pic.toSVG({ fit: true })
```

jikz is a peer dependency: the charts draw with the jikz you have, into
your pictures. ES modules only, on Node 20.19+ or 22.12+ (which
`require()` them too) and in any bundler.

**0.x.** Until 1.0, a minor version may change what a chart draws or
takes; [CHANGELOG.md](https://github.com/binboavetonik/jikz/blob/master/packages/dataviz/CHANGELOG.md)
says how.

[Reference](https://binboavetonik.github.io/jikz/reference/ext-dataviz) ·
[Gallery](https://binboavetonik.github.io/jikz/) ·
[Source](https://github.com/binboavetonik/jikz/tree/master/packages/dataviz)
