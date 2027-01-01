-- |
-- File: Problem.hs
-- Purpose: A mistake in a program: where it is, why it is wrong and a likely fix.
-- Author: Colile
module Small.Problem (Position, Problem (..), explain, closest) where

import Data.List (sortOn)

-- | Line and column, both counted from 1. Line 0 means no place in the program.
type Position = (Int, Int)

data Problem = Problem
  { place :: Position
  , reason :: String
  , fix :: String
  } deriving (Eq, Show)

-- | Purpose: write a problem for a beginner, with the line and an arrow under the place.
-- Inputs: program text, problem. Output: several lines of text.
explain :: String -> Problem -> String
explain source (Problem (line, column) why how) = unlines (heading ++ shownLine ++ [why] ++ [how | not (null how)])
  where
    heading = ["Line " ++ show line ++ ":" | line > 0]
    shownLine = case drop (line - 1) (lines source) of
      text : _ | line > 0 -> ["  " ++ text, "  " ++ replicate (column - 1) ' ' ++ "^"]
      _ -> []

-- | Purpose: find the known name that is nearest to a misspelt one.
-- Inputs: the name, known names. Output: a name at most two edits away.
closest :: String -> [String] -> Maybe String
closest name known = case sortOn fst [(edits name k, k) | k <- known, k /= name] of
  (distance, best) : _ | distance <= min 2 (length name `div` 2) -> Just best
  _ -> Nothing

-- | Purpose: count the letters to add, remove or change to get from one word to another.
edits :: String -> String -> Int
edits a b = last (foldl next [0 .. length b] a)
  where
    next [] _ = []
    next row@(first : rest) letter = scanl step (first + 1) (zip3 b row rest)
      where step left (other, corner, above) = minimum [left + 1, above + 1, corner + (if letter == other then 0 else 1)]
