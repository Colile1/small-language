# lessons

- `first.js`, `second.js`: the lessons, in order
- `index.js`: finds a lesson and the next one
- `checker.js`: decides whether a program solves a lesson

To add a lesson, copy one and change it. Its `tests` hold either `shows`, what the program itself must show, or `tries`, expressions the checker adds with the answer each must give. `npm test` then checks that the model answer passes, that the starting program does not, and that every example works.

Do not change the `id` of a lesson. Finished lessons are remembered by it.
