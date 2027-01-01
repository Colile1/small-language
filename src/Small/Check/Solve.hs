-- |
-- File: Solve.hs
-- Purpose: Work out unknown types by making pairs of types equal.
-- Author: Colile
module Small.Check.Solve (Solver, fresh, expect, problem, settle, instantiate, generalise, runSolver) where

import Control.Monad.State (StateT, evalStateT, gets, lift, modify)
import qualified Data.IntMap as IntMap
import qualified Data.IntSet as IntSet

import Small.Check.Types
import Small.Problem (Position, Problem (..))
import Small.Syntax (Name)

data Known = Known { nextVariable :: Int, solved :: IntMap.IntMap Type }

type Solver = StateT Known (Either Problem)

runSolver :: Solver a -> Either Problem a
runSolver work = evalStateT work (Known 1000 IntMap.empty)

fresh :: Solver Type
fresh = do
  v <- gets nextVariable
  modify (\k -> k { nextVariable = v + 1 })
  pure (Unknown v)

problem :: Position -> String -> String -> Solver a
problem place' why how = lift (Left (Problem place' why how))

-- | Purpose: put in everything known so far.
settle :: Type -> Solver Type
settle t = gets (go . solved)
  where
    go known = full t
      where full x = case x of
              Unknown v -> maybe x full (IntMap.lookup v known)
              Con name ts -> Con name (map full ts)
              FieldType name a rest -> FieldType name (full a) (full rest)
              NoMore -> NoMore

-- | Purpose: a new copy of a general type for one use.
instantiate :: Scheme -> Solver Type
instantiate (ForAll vs t) = do
  new <- mapM (const fresh) vs
  pure (instantiateWith (IntMap.fromList (zip vs new)) t)

-- | Purpose: make a type general in everything the surroundings do not fix. Inputs: types in the surroundings, the type.
generalise :: [Scheme] -> Type -> Solver Scheme
generalise around t = do
  own <- freeIn <$> settle t
  fixed <- IntSet.unions <$> mapM outer around
  ForAll (IntSet.toList (IntSet.difference own fixed)) <$> settle t
  where outer (ForAll vs a) = if IntSet.null (freeIn a) then pure IntSet.empty else (`IntSet.difference` IntSet.fromList vs) . freeIn <$> settle a

-- | Purpose: demand that a value has the wanted type.
-- Inputs: place, what is being checked, a function that suggests a fix from both types, wanted type, found type.
expect :: Position -> String -> (Type -> Type -> String) -> Type -> Type -> Solver ()
expect place' what how wanted found = do
  clash <- unify wanted found
  case clash of
    Nothing -> pure ()
    Just why -> do
      w <- settle wanted
      f <- settle found
      let written = printTypes [w, f]
      problem place' (what ++ " should be " ++ concat (take 1 written) ++ ", but it is " ++ concat (drop 1 written) ++ "." ++ why) (how w f)

-- | Purpose: make two types equal. Output: Nothing when it worked, or extra words about why it cannot.
unify :: Type -> Type -> Solver (Maybe String)
unify a b = do
  x <- settle a
  y <- settle b
  case (x, y) of
    _ | x == y -> pure Nothing
    (Unknown v, _) -> set v y
    (_, Unknown v) -> set v x
    (Con n xs, Con m ys) | n == m && length xs == length ys -> firstClash (zip xs ys)
    (FieldType name t rest, _) -> withField name t rest y
    (_, FieldType name _ _) -> pure (Just (onlyOne name))
    _ -> pure (Just "")
  where
    set v t
      | v `IntSet.member` freeIn t = pure (Just " It would have to contain itself.")
      | otherwise = Nothing <$ modify (\k -> k { solved = IntMap.insert v t (solved k) })
    firstClash [] = pure Nothing
    firstClash ((p, q) : more) = unify p q >>= maybe (firstClash more) (pure . Just)

-- | Purpose: find a field in the other record, adding it when that record may still have more fields.
withField :: Name -> Type -> Type -> Type -> Solver (Maybe String)
withField name t rest other = case other of
  FieldType n u more
    | n == name -> unify t u >>= maybe (unify rest more) (pure . Just)
    | otherwise -> do
        gap <- fresh
        clash <- withField name t gap more
        maybe (unify rest (FieldType n u gap)) (pure . Just) clash
  Unknown v
    | lastPart rest == Unknown v -> pure (Just missing)
    | otherwise -> do
        gap <- fresh
        clash <- unify other (FieldType name t gap)
        maybe (unify rest gap) (pure . Just) clash
  _ -> pure (Just missing)
  where missing = onlyOne name

onlyOne :: Name -> String
onlyOne name = " Only one of them has the field " ++ name ++ "."

lastPart :: Type -> Type
lastPart (FieldType _ _ rest) = lastPart rest
lastPart t = t
