-- |
-- File: Value.hs
-- Purpose: What a program works with while it runs, and the ways a run can end early.
-- Author: Colile
module Small.Run.Value (Value (..), Stop (..), truth, listOf, printValue) where

import Data.List (intercalate)

import Small.Printer (printNumber, printText)
import Small.Problem (Problem)
import Small.Syntax (Name)

-- | A value. The type f is how one runner stores its functions.
data Value f
  = NumberValue Double
  | TextValue String
  | Choice Name [Value f]
  | RecordValue [(Name, Value f)]
  | FunctionValue f

data Stop
  = Mistake Problem    -- ^ something types cannot rule out, such as dividing by zero
  | OutOfSteps         -- ^ the limit on steps or waiting calls was reached
  | Broken String      -- ^ a fault in the language itself; a checked program must never cause this
  deriving (Eq, Show)

truth :: Bool -> Value f
truth b = Choice (if b then "True" else "False") []

listOf :: [Value f] -> Value f
listOf = foldr (\x rest -> Choice "::" [x, rest]) (Choice "[]" [])

-- | Purpose: write a value the way it is written in a program.
printValue :: Value f -> String
printValue = go False
  where
    go inside v = case v of
      NumberValue n -> brackets (inside && n < 0) (printNumber n)
      TextValue t -> printText t
      Choice "[]" _ -> "[]"
      Choice "::" _ -> "[" ++ intercalate ", " (items v) ++ "]"
      Choice name [] -> name
      Choice name parts -> brackets inside (unwords (name : map (go True) parts))
      RecordValue fields -> "{" ++ intercalate ", " [n ++ " = " ++ go False x | (n, x) <- fields] ++ "}"
      FunctionValue _ -> "a function"
    items (Choice "::" [x, rest]) = go False x : items rest
    items _ = []
    brackets needed s = if needed then "(" ++ s ++ ")" else s
