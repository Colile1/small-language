# Language guide

A program is a list of definitions. Each one starts at the left edge; its other lines start with a space. A comment starts with `--`.

## Values

| Kind | Examples |
|---|---|
| Number | `7`, `2.5`, `-3` |
| Text | `"hello"`; use `\n` for a new line |
| True or false | `True`, `False` |
| List | `[1, 2, 3]`, `1 :: [2, 3]` |
| Record | `{name = "Colile", mark = 72}`, read with `learner.mark` |

## Names and functions

```
total = 5
double x = x * 2
show double total
```

`show` prints a value. Functions take their values after a space, without brackets. `fn x -> x * 2` is a function without a name. `let` names something for one expression: `let y = 2 in y * y`.

## Operators

| Operators | For |
|---|---|
| `+ - * / %` | numbers |
| `&` | joining texts |
| `++` | joining lists |
| `== !=` | any two values of the same type |
| `< <= > >=` | numbers |
| `and or not` | True and False |

## Choosing

```
grade mark = if mark >= 50 then "pass" else "fail"
```

`type` lists the choices for a new kind of value, and `case` looks at which one it is. Every choice needs an answer, or the program does not start.

```
type Shape = Circle Number | Box Number Number

area shape = case shape of
  | Circle r -> 3.14 * r * r
  | Box w h -> w * h
```

A case inside a branch needs brackets around it. A branch can also look for an exact number or text, such as `| 0 ->`, `| -1 ->` or `| "yes" ->`, and `_` fits anything.

## Repeating

A function can call itself. There are no loops.

```
countDown n = if n == 0 then [] else n :: countDown (n - 1)
```

## Ready-made functions

`map f list`, `keep test list`, `fold f start list`, `length`, `sum`, `reverse`, `range first last`, `toText`, `textLength`, `floor`, `not`.

Your program may use one of the names from `map` to `range` for its own function. The other ready-made functions keep working as before.

## Types

You never have to write types for functions. The editor shows the ones the language worked out under the output, and so does `small types <file>`. In a `type` line, parts can be `Number`, `Text`, `Bool`, `(List Number)`, your own types, functions such as `(Number -> Bool)`, or a small letter for "any type".

## What can still go wrong while running

Dividing by zero, a number that is too large, comparing two functions, a program that never ends, and one that needs too much memory. Each stops the program with a message. What it showed before a mistake stays.
