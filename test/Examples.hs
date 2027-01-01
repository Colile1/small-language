-- |
-- File: Examples.hs
-- Purpose: Small programs with known answers, and mistakes with the message a beginner should see.
-- Author: Colile
module Examples (answers, mistakes) where

-- | (what is tested, program, shown values)
answers :: [(String, String, [String])]
answers =
  [ ("order of operators", "show 1 + 2 * 3 - 4 / 2", ["5"])
  , ("minus from the left", "show 10 - 3 - 2", ["5"])
  , ("remainder follows the divisor", "show (-7) % 3", ["2"])
  , ("and skips its right side", "show False and 1 / 0 == 1", ["False"])
  , ("functions take inputs one at a time", "add a b = a + b\nshow map (add 10) [1, 2]", ["[11, 12]"])
  , ("a general function used in two ways", "same x = x\nshow [same 1]\nshow same \"a\"", ["[1]", "\"a\""])
  , ("functions that need each other", "even n = if n == 0 then True else odd (n - 1)\nodd n = if n == 0 then False else even (n - 1)\nshow even 10001", ["False"])
  , ("the nearest name wins", "x = 1\nshow let x = 2 in (fn x -> x) 3 + x", ["5"])
  , ("a definition may come later", "show later\nlater = 5", ["5"])
  , ("fields in any order are equal", "show {a = 1, b = 2} == {b = 2, a = 1}", ["True"])
  , ("a function for any record with the field", "get r = r.a\nshow get {a = 1}\nshow get {b = 2, a = 3}", ["1", "3"])
  , ("300 000 last calls need no extra memory", "count n = if n == 0 then \"done\" else count (n - 1)\nshow count 300000", ["\"done\""])
  , ("a program may replace a library name", "length x = 7\nshow length 1", ["7"])
  , ("a replaced name does not change the library", "fold = 5\nshow sum [1, 2]\nshow length [1]\nshow fold", ["3", "1", "5"])
  , ("a replaced name of the same type does not change it either", "fold f start list = start\nshow sum [1, 2]", ["3"])
  , ("large whole numbers have no .0", "show 1000000 * 1000000 * 1000000", ["1000000000000000000"])
  , ("a pattern may be a number below zero", "type T = A Number\nshow case A (-1) of | A -1 -> \"yes\" | _ -> \"no\"", ["\"yes\""])
  ]

-- | (program with a mistake, words that must be in the message)
mistakes :: [(String, [String])]
mistakes =
  [ ("show 1 + \"a\"", ["Line 1", "Each side of + should be Number, but it is Text", "Use &"])
  , ("total = 5\nshow totl", ["Line 2", "nothing called totl", "Did you mean total?"])
  , ("show if 1 then 2 else 3", ["The question of an if should be Bool, but it is Number"])
  , ("show if True then 2", ["Expected the word else"])
  , ("f x = x + 1\nshow f 1 2", ["f is not waiting for another value"])
  , ("show [1, \"a\"]", ["This item should be Number, but it is Text"])
  , ("show case [1] of | [] -> 0", ["no answer for _ :: _"])
  , ("type Shape = Circle Number | Box Number\nshow case Circle 1 of | Circle 1 -> 1 | Box _ -> 2", ["no answer for Circle _"])
  , ("type Shape = Circle Number\nshow Cirle 1", ["Did you mean Circle?"])
  , ("show {a = 1}.b", ["Only one of them has the field"])
  , ("show fn x -> x x", ["contain itself"])
  , ("f r = [{a = 1, b = r.c}, r]\nshow f", ["Only one of them has the field c"])
  , ("x = x + 1", ["needed to work out itself"])
  , ("x = 1\nx = 2", ["x is already defined on line 1"])
  , ("show 1 / 0", ["divides by zero"])
  , ("show \"abc", ["no closing quote"])
  , ("show 1 < 2 < 3", ["Two comparisons"])
  , ("type T = A Nmber", ["no type called Nmber"])
  , ("type T = A (List)", ["List needs 1 type(s)"])
  , ("loop n = loop n\nshow loop 1", ["ran for too long"])
  , ("deep n = 1 + deep n\nshow deep 1", ["ran for too long"])
  , ("show (1 + 2", ["Expected ) to close the bracket"])
  , ("show 2 = 2", ["Did not expect ="])
  , ("show " ++ replicate 400 '9', ["Line 1", "This number is too large"])
  , ("type T a a = A a", ["The name a is used twice in this type"])
  ]
