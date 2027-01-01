# app

- `Main.hs`: reads the command and prints the result. `small report run` and `small report check` read a program from standard input and write JSON; the web server uses them.
- `Guard.hs`: stops a program that needs too much time or memory
