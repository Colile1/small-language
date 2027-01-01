-- |
-- File: Patterns.hs
-- Purpose: Types of patterns and of the names they bind.
-- Author: Colile
module Small.Check.Patterns (patternType, findConstructor) where

import qualified Data.IntMap as IntMap
import Data.List ((\\), nub)
import qualified Data.Map as Map

import Small.Check.Solve
import Small.Check.Types
import Small.Problem (Position, closest)
import Small.Syntax

-- | Purpose: check a pattern against the type of the value. Output: the names it binds with their types.
patternType :: Constructors -> Type -> Pattern -> Solver [(Name, Type)]
patternType constructors wanted whole = case boundBy whole \\ nub (boundBy whole) of
  name : _ -> problem (patternAt whole) ("The name " ++ name ++ " is used twice in this pattern.") "Give each part its own name."
  [] -> go wanted whole
  where
    go t (Pattern place inner) = case inner of
      Anything -> pure []
      Bind name -> pure [(name, t)]
      Exactly (Number _) -> [] <$ check place t number
      Exactly (Text _) -> [] <$ check place t text
      Match name inside -> do
        info <- findConstructor constructors place name
        let ForAll vs _ = scheme info
        new <- mapM (const fresh) vs
        let copy = instantiateWith (IntMap.fromList (zip vs new))
        if length inside == length (parts info)
          then check place t (Con (owner info) new)
          else problem place (name ++ " has " ++ count (length (parts info)) ++ ", but this pattern gives " ++ show (length inside) ++ ".") "Use _ for a part you do not need."
        concat <$> sequence (zipWith go (map copy (parts info)) inside)
    check place t found = expect place "This pattern" (\_ _ -> "All patterns must fit the value after case.") t found
    count n = show n ++ (if n == 1 then " part" else " parts")

-- | Purpose: look up a choice such as Circle, with a hint for a misspelt one.
findConstructor :: Constructors -> Position -> Name -> Solver ConstructorInfo
findConstructor constructors place name = case Map.lookup name (byName constructors) of
  Just info -> pure info
  Nothing -> problem place ("There is no choice called " ++ name ++ ".") $ case closest name (Map.keys (byName constructors)) of
    Just near -> "Did you mean " ++ near ++ "?"
    Nothing -> "Add it to a type, for example:  type Shape = " ++ name ++ " Number"
