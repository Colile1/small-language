-- |
-- File: Library.hs
-- Purpose: Functions every program can use, written in the language itself.
-- Author: Colile
module Small.Library (libraryFor) where

import Data.List (intersect)

import Small.Parser (readProgram)
import Small.Problem (Problem)
import Small.Syntax

-- | Purpose: the ready-made functions for one program. Where the program defines such a name itself, the original stays
-- under a name with spaces, which no program can write, so the other ready-made functions keep working.
-- Places are removed, because a line number in here means nothing to the reader.
libraryFor :: Program -> Either Problem Program
libraryFor program = (\library -> map (hide (names library `intersect` names program)) (stripProgram library)) <$> readProgram librarySource
  where
    names declarations = [name | Define _ name _ _ <- declarations]
    hide replaced declaration = case declaration of
      Define place name inputs body -> Define place (hidden name) inputs (renameUsed hidden body)
      other -> other
      where hidden name = if name `elem` replaced then "the ready-made " ++ name else name

librarySource :: String
librarySource = unlines
  [ "map f items = case items of | [] -> [] | x :: rest -> f x :: map f rest"
  , "keep test items = case items of | [] -> [] | x :: rest -> (if test x then x :: keep test rest else keep test rest)"
  , "fold f start items = case items of | [] -> start | x :: rest -> fold f (f start x) rest"
  , "length items = fold (fn n x -> n + 1) 0 items"
  , "sum items = fold (fn a b -> a + b) 0 items"
  , "reverse items = fold (fn done x -> x :: done) [] items"
  , "range first last = if first > last then [] else first :: range (first + 1) last"
  ]
