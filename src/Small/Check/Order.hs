-- |
-- File: Order.hs
-- Purpose: Put definitions in an order where everything a definition needs comes first.
-- Author: Colile
module Small.Check.Order (Definition (..), inOrder, namesUsed) where

import Data.Graph (SCC (..), stronglyConnComp)
import qualified Data.Set as Set

import Small.Problem (Position, Problem (..))
import Small.Syntax

data Definition = Definition { definedAt :: Position, name :: Name, params :: [Name], body :: Expr }

-- | Purpose: group definitions that need each other, needed groups first.
-- Output: the groups, or a problem when a plain value needs itself.
inOrder :: [Definition] -> Either Problem [[Definition]]
inOrder definitions = mapM check (stronglyConnComp [(d, name d, Set.toList (needs d)) | d <- definitions])
  where
    needs d = namesUsed (body d) `Set.difference` Set.fromList (params d)
    check (AcyclicSCC d) = Right [d]
    check (CyclicSCC group) = case filter (not . isFunction) group of
      [] -> Right group
      d : _ -> Left (Problem (definedAt d) ("The value " ++ name d ++ " is needed to work out itself.") "Give it a value that does not use its own name, or make it a function.")
    isFunction d = not (null (params d)) || isFn (body d)
    isFn (Expr _ (Function _ _)) = True
    isFn _ = False

-- | Purpose: names an expression takes from outside.
namesUsed :: Expr -> Set.Set Name
namesUsed (Expr _ inner) = case inner of
  Var n -> Set.singleton n
  List items -> foldMap namesUsed items
  Record fields -> foldMap (namesUsed . snd) fields
  Field e _ -> namesUsed e
  Apply f x -> namesUsed f <> namesUsed x
  Operator _ a b -> namesUsed a <> namesUsed b
  Negate e -> namesUsed e
  Function ps e -> namesUsed e `without` ps
  If a b c -> foldMap namesUsed [a, b, c]
  Let n ps value e -> (namesUsed value `without` (if null ps then [] else n : ps)) <> (namesUsed e `without` [n])
  Case value branches -> namesUsed value <> foldMap (\(p, e) -> namesUsed e `without` boundBy p) branches
  _ -> Set.empty
  where without found gone = found `Set.difference` Set.fromList gone
