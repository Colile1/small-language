# test

- `Generate.hs`: random programs from a seed
- `Properties.hs`: what must hold for all of them
- `Examples.hs`: known answers and expected messages
- `Reports.hs`: what the web server is told
- `Main.hs`: runs everything. `tests 5000 runners 5001` runs one part (`examples`, `printing`, `types` or `runners`) on 5,000 programs from number 5,001, so parts can run side by side.

The tests of the web server are in `web/test`.
