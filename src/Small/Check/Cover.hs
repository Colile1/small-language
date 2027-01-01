-- |
-- File: Cover.hs
-- Purpose: Check that a case has an answer for every possible value.
-- Author: Colile
module Small.Check.Cover (uncovered) where

import Data.List (sortOn)
import qualified Data.Map as Map
import Data.Maybe (listToMaybe, mapMaybe)

import Small.Check.Types (ConstructorInfo (..), Constructors (..))
import Small.Syntax

-- | Purpose: find a value no branch answers. Inputs: known choices, the patterns. Output: an example, or Nothing.
uncovered :: Constructors -> [Pattern] -> Maybe Pattern
uncovered constructors patterns = missing constructors 1 (map (: []) patterns) >>= listToMaybe

-- | Purpose: the same for several values side by side. Each row is one branch.
missing :: Constructors -> Int -> [[Pattern]] -> Maybe [Pattern]
missing _ 0 rows = if null rows then Just [] else Nothing
missing constructors n rows = case [name | Pattern _ (Match name _) : _ <- rows] of
  [] -> (anything :) <$> missing constructors (n - 1) [rest | first : rest <- rows, fitsAll first]
  name : _ -> listToMaybe (sortOn size (mapMaybe without (siblings name)))
  where
    siblings name = maybe [] (\info -> Map.findWithDefault [] (owner info) (choicesOf constructors)) (Map.lookup name (byName constructors))
    without name = rebuild name (arity name) <$> missing constructors (arity name + n - 1) (mapMaybe (open name) rows)
    arity name = maybe 0 (length . parts) (Map.lookup name (byName constructors))
    rebuild name k found = let (own, rest) = splitAt k found in Pattern (0, 0) (Match name own) : rest
    open name row = case row of
      Pattern _ (Match other inside) : rest -> if other == name then Just (inside ++ rest) else Nothing
      first : rest | fitsAll first -> Just (replicate (arity name) anything ++ rest)
      _ -> Nothing

-- | Purpose: number of choices in an example, so the simplest example is shown.
size :: [Pattern] -> Int
size = sum . map count
  where
    count (Pattern _ (Match _ inside)) = 1 + size inside
    count _ = 0

anything :: Pattern
anything = Pattern (0, 0) Anything

fitsAll :: Pattern -> Bool
fitsAll (Pattern _ inner) = case inner of
  Anything -> True
  Bind _ -> True
  _ -> False
