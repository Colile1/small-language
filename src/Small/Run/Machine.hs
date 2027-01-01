-- |
-- File: Machine.hs
-- Purpose: The virtual machine. It does one instruction at a time, so a page can show every step.
-- Author: Colile
module Small.Run.Machine (Limits (..), Machine (..), Val, runCompiled, start, step) where

import Control.Monad (foldM)
import Data.List (sortOn)
import qualified Data.Map as Map

import Small.Run.Compiler
import Small.Run.Primitive
import Small.Run.Value
import Small.Syntax (Literal (..), Name)

data Limits = Limits { mostSteps :: Int, mostWaiting :: Int }

data Closure
  = Closure [Val] Code
  | Recursive [Val] Code
  | Builtin Name
  | Waiting Name Int [Val]   -- ^ a choice that needs this many more parts; the parts it has, newest first

type Val = Value Closure

-- | Everything the machine knows between two instructions.
data Machine = Machine
  { code :: Code
  , locals :: [Val]
  , stack :: [Val]
  , waiting :: [(Code, [Val])]
  , depth :: !Int
  , steps :: !Int
  }

-- | Purpose: run a compiled program. Inputs: limits, number of parts per choice, program.
-- Output: the values shown before the end, then the steps used or why it stopped.
runCompiled :: Limits -> [(Name, Int)] -> Compiled -> ([String], Either Stop Int)
runCompiled limits sizes program = case foldM define (known, 0) (globals program) of
  Left why -> ([], Left why)
  Right (values, used) -> showAll values used (outputs program)
  where
    known = Map.fromList ([(n, FunctionValue (Builtin n)) | (n, _) <- builtinTypes] ++ [(n, if k == 0 then Choice n [] else FunctionValue (Waiting n k [])) | (n, k) <- sizes])
    define (env, count) (n, c) = (\(v, now) -> (Map.insert n v env, now)) <$> run limits env (start count c)
    showAll _ count [] = ([], Right count)
    showAll values count (c : more) = case run limits values (start count c) of
      Left why -> ([], Left why)
      Right (v, now) -> let (texts, end) = showAll values now more in (printValue v : texts, end)

start :: Int -> Code -> Machine
start used c = Machine c [] [] [] 0 used

run :: Limits -> Map.Map Name Val -> Machine -> Either Stop (Val, Int)
run limits known m
  | steps m >= mostSteps limits || depth m >= mostWaiting limits = Left OutOfSteps
  | otherwise = step known m >>= either (\v -> Right (v, steps m + 1)) (run limits known)

-- | Purpose: do one instruction. Output: the final value (Left), or the next state (Right).
step :: Map.Map Name Val -> Machine -> Either Stop (Either Val Machine)
step known m = case (code m, stack m) of
  (Push l : next, vs) -> go next (literal l : vs)
  (Local n : next, vs) | v : _ <- drop n (locals m) -> go next (v : vs)
  (Global n : next, vs) | Just v <- Map.lookup n known -> go next (v : vs)
  (MakeList n : next, vs) -> let (items, rest) = splitAt n vs in go next (listOf (reverse items) : rest)
  (MakeRecord names : next, vs) -> let (items, rest) = splitAt (length names) vs in go next (RecordValue (sortOn fst (zip names (reverse items))) : rest)
  (GetField n : next, RecordValue fields : vs) | Just v <- lookup n fields -> go next (v : vs)
  (MakeFunction c : next, vs) -> go next (FunctionValue (Closure (locals m) c) : vs)
  (MakeRecursive c : next, vs) -> go next (FunctionValue (Recursive (locals m) c) : vs)
  (Work place op : next, b : a : vs) -> operate place op a b >>= go next . (: vs)
  (Minus : next, v : vs) -> negateValue v >>= go next . (: vs)
  (Choose yes no : _, Choice b [] : vs) | b `elem` ["True", "False"] -> go (if b == "True" then yes else no) vs
  (Branches options : _, v : vs) | (kept, c) : _ <- [(found, c) | (t, c) <- options, Just found <- [match t v]] -> move c (kept ++ locals m) vs
  (Keep : next, v : vs) -> move next (v : locals m) vs
  (Forget n : next, vs) -> move next (drop n (locals m)) vs
  (Call : next, v : FunctionValue f : vs) -> call f v vs ((next, locals m) : waiting m) (depth m + 1)
  (JumpCall : _, v : FunctionValue f : vs) -> call f v vs (waiting m) (depth m)
  (Return : _, v : vs) -> Right (back v vs (waiting m) (depth m))
  (instruction : _, _) -> Left (Broken ("the machine cannot do " ++ takeWhile (/= ' ') (show instruction)))
  ([], _) -> Left (Broken "the instructions ended without a return")
  where
    now = steps m + 1
    go next vs = move next (locals m) vs
    move next ls vs = Right (Right m { code = next, locals = ls, stack = vs, steps = now })
    enter c ls vs places d = Right (Right (Machine c ls vs places d now))
    call f v vs places d = case f of
      Closure ls c -> enter c (v : ls) vs places d
      Recursive ls c -> enter c (v : FunctionValue f : ls) vs places d
      Builtin n -> (\x -> back x vs places d) <$> callBuiltin n v
      Waiting n 1 got -> Right (back (Choice n (reverse (v : got))) vs places d)
      Waiting n k got -> Right (back (FunctionValue (Waiting n (k - 1) (v : got))) vs places d)
    back v vs places d = case places of
      [] -> Left v
      (c, ls) : others -> Right (Machine c ls (v : vs) others (d - 1) now)

literal :: Literal -> Val
literal (Number n) = NumberValue n
literal (Text t) = TextValue t

-- | Purpose: compare a value with a pattern. Output: the kept parts, newest first.
match :: Test -> Val -> Maybe [Val]
match t v = case (t, v) of
  (Ignore, _) -> Just []
  (KeepIt, _) -> Just [v]
  (Equals (Number a), NumberValue b) | a == b -> Just []
  (Equals (Text a), TextValue b) | a == b -> Just []
  (Is n ts, Choice m vs) | n == m, length ts == length vs -> concat . reverse <$> sequence (zipWith match ts vs)
  _ -> Nothing
