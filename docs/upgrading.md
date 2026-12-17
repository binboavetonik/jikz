# Upgrading to 1.0

1.0 changes names and drawings in one go, so that 1.x does not have to.
It takes four steps, and the first one before you install anything.

1. **Run the codemod**, with 0.10 still installed. It reads its types, so
   it knows a circle's `pointAt` from a line's:

   ```sh
   curl -O https://raw.githubusercontent.com/binboavetonik/jikz/v1.0.0-rc.1/scripts/codemod-1.0.mjs
   node codemod-1.0.mjs --dry      # says what it would change
   node codemod-1.0.mjs
   ```

   It takes the files of your `tsconfig.json`, or those you name, and
   needs `typescript` to be installed. JavaScript works too. Run it once,
   on a clean working tree, and read the diff: it moves imports, renames,
   turns every `in` of an edge, keeps `canvas` transforms what they were,
   and prints the places where you have to decide.

2. **Install 1.0**, on Node 20.19+ or 22.12+: `npm i @ozan.e/jikz@next`
   while 1.0 is a release candidate, `npm i @ozan.e/jikz@1` after. If
   you draw charts, add `@ozan.e/jikz-dataviz` the same way, `@next`
   and then without a tag: they are a package of their own now.

3. **Let TypeScript say what is left.** A name that is gone is in the
   second table below, with what to write for it.

4. **Look at your drawings.** These have new defaults and no error:
   line widths by name (`thick` is twice a line now, as in TikZ), the
   named colours, the size of arrow tips, shapes that grow to hold their
   text, labels, which stand by their box and not by their middle, and
   loops. Each is in the last table, with how to keep the old look.

What a version promises from now on is in
[What you can count on](concepts/stability.md).

<!--@include: ../CHANGELOG.md#upgrade-->
