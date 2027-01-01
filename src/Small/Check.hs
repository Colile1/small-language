-- |
-- File: Check.hs
-- Purpose: Check a whole program before it runs, and hand over what the runners need.
-- Author: Colile
module Small.Check (Checked (..), Signature, checkProgram) where

import Control.Monad (foldM, forM, forM_, when)
import Control.Monad.State (lift)
import Data.List ((\\), nub)
import qualified Data.Map as Map

import Small.Check.Expression (Names, bindNames, typeOf)
import Small.Check.Order (Definition (..), inOrder)
import Small.Check.Solve
import Small.Check.Types
import Small.Problem (Position, Problem)
import Small.Syntax

type Signature = (Name, Type)

-- | A program that passed: groups of definitions in a safe order (functions that need each other share a group), choices with their number of parts, and what to show.
data Checked = Checked
  { ordered :: [[(Name, Expr)]]
  , arities :: [(Name, Int)]
  , shown :: [(Position, Expr, Type)]
  , signatures :: [Signature]
  }

-- | Purpose: check a program. Inputs: types of the built-in functions, the program. Output: the checked program or the first problem.
checkProgram :: [(Name, Scheme)] -> Program -> Either Problem Checked
checkProgram builtins program = runSolver $ do
  constructors <- foldM addType builtinConstructors [(p, n, vs, os) | DefineType p n vs os <- program]
  forM_ [os | DefineType _ _ _ os <- program] (mapM_ (\(_, _, ts) -> mapM_ (knownTypes constructors) ts))
  noDoubles (map (\(n, _) -> ((0, 0), n)) builtins ++ [(p, n) | Define p n _ _ <- program])
  groups <- lift (inOrder [Definition p n ps e | Define p n ps e <- program])
  names <- foldM (addGroup constructors) (Map.fromList builtins) groups
  results <- forM [(p, e) | Show p e <- program] (\(p, e) -> (,,) p e <$> (typeOf constructors names e >>= settle))
  pure (Checked [[(name d, asFunction d) | d <- group] | group <- groups] [(n, length (parts i)) | (n, i) <- Map.toList (byName constructors)] results [(n, t) | (n, ForAll _ t) <- Map.toList names])

-- | Purpose: check definitions that need each other together, then make their types general.
addGroup :: Constructors -> Names -> [Definition] -> Solver Names
addGroup constructors names group = do
  selves <- mapM (const fresh) group
  let inside = bindNames (zip (map name group) selves) names
  forM_ (zip group selves) $ \(d, self) -> do
    t <- typeOf constructors inside (asFunction d)
    expect (at (body d)) ("The definition of " ++ name d) (\_ _ -> "It is used elsewhere in a different way.") self t
  general <- mapM (generalise []) selves
  pure (Map.union (Map.fromList (zip (map name group) general)) names)

-- | Purpose: turn  f x = body  into  f = fn x -> body.
asFunction :: Definition -> Expr
asFunction d = if null (params d) then body d else Expr (at (body d)) (Function (params d) (body d))

-- | Purpose: refuse a name that is defined twice.
noDoubles :: [(Position, Name)] -> Solver ()
noDoubles = go Map.empty
  where
    go _ [] = pure ()
    go seen ((p, n) : rest) = do
      forM_ (Map.lookup n seen) (\(line, _) -> problem p (n ++ " is already defined" ++ (if line > 0 then " on line " ++ show line else " by the language") ++ ".") "Choose another name.")
      go (Map.insert n p seen) rest

-- | Purpose: add one declared type and its choices.
addType :: Constructors -> (Position, Name, [Name], [(Position, Name, [TypeText])]) -> Solver Constructors
addType known (place, typeName, variables, options) = do
  when (typeName `Map.member` choicesOf known || typeName `elem` ["Number", "Text"]) (problem place ("The type " ++ typeName ++ " already exists.") "Choose another name.")
  forM_ (take 1 (variables \\ nub variables)) $ \v -> problem place ("The name " ++ v ++ " is used twice in this type.") "Give each part its own name."
  let numbers = zip variables [0 ..]
      result = Con typeName (map (Unknown . snd) numbers)
  infos <- forM options $ \(p, n, ts) -> do
    when (n `Map.member` byName known || length [() | (_, m, _) <- options, m == n] > 1) (problem p ("The choice " ++ n ++ " already exists.") "Choose another name.")
    types <- mapM (readType numbers) ts
    pure (n, ConstructorInfo typeName types (ForAll (map snd numbers) (foldr (-->) result types)))
  pure (Constructors (Map.union (Map.fromList infos) (byName known)) (Map.insert typeName [n | (_, n, _) <- options] (choicesOf known)))

-- | Purpose: turn a written type into a type.
readType :: [(Name, Int)] -> TypeText -> Solver Type
readType variables t = case t of
  Named _ n ts -> Con n <$> mapM (readType variables) ts
  Arrow a b -> (-->) <$> readType variables a <*> readType variables b
  Variable p n -> maybe (problem p ("The type has no part called " ++ n ++ ".") ("Add " ++ n ++ " after the name of the type, before the = sign.")) (pure . Unknown) (lookup n variables)

-- | Purpose: check that every type named in a declaration exists and gets the right number of parts.
knownTypes :: Constructors -> TypeText -> Solver ()
knownTypes constructors t = case t of
  Variable _ _ -> pure ()
  Arrow a b -> mapM_ (knownTypes constructors) [a, b]
  Named p n ts -> do
    wanted <- maybe (problem p ("There is no type called " ++ n ++ ".") "The built-in types are Number, Text, Bool and List.") pure (size n)
    when (length ts /= wanted) (problem p (n ++ " needs " ++ show wanted ++ " type(s) after it, but has " ++ show (length ts) ++ ".") (if wanted == 0 then "Write only " ++ n ++ "." else "For example:  (List Number)"))
    mapM_ (knownTypes constructors) ts
  where
    size n
      | n `elem` ["Number", "Text"] = Just 0
      | otherwise = do
          first : _ <- Map.lookup n (choicesOf constructors)
          ForAll vs _ <- scheme <$> Map.lookup first (byName constructors)
          pure (length vs)
