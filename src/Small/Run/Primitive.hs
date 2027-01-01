-- |
-- File: Primitive.hs
-- Purpose: Operators and built-in functions, used by both runners.
-- Author: Colile
module Small.Run.Primitive (operate, negateValue, builtinTypes, callBuiltin) where

import Small.Check.Types
import Small.Problem (Position, Problem (..))
import Small.Run.Value
import Small.Syntax (Name)

-- | Purpose: work out an operator, except and / or, which the runners do themselves because they may skip a side.
operate :: Position -> Name -> Value f -> Value f -> Either Stop (Value f)
operate place op a b = case (op, a, b) of
  ("+", NumberValue x, NumberValue y) -> result (x + y)
  ("-", NumberValue x, NumberValue y) -> result (x - y)
  ("*", NumberValue x, NumberValue y) -> result (x * y)
  ("/", NumberValue _, NumberValue 0) -> stop "This divides by zero." "Check for zero first with an if."
  ("/", NumberValue x, NumberValue y) -> result (x / y)
  ("%", NumberValue _, NumberValue 0) -> stop "This takes the remainder after dividing by zero." "Check for zero first with an if."
  ("%", NumberValue x, NumberValue y) -> result (x - y * fromIntegral (floor (x / y) :: Integer))
  ("<", NumberValue x, NumberValue y) -> Right (truth (x < y))
  ("<=", NumberValue x, NumberValue y) -> Right (truth (x <= y))
  (">", NumberValue x, NumberValue y) -> Right (truth (x > y))
  (">=", NumberValue x, NumberValue y) -> Right (truth (x >= y))
  ("==", _, _) -> truth <$> same a b
  ("!=", _, _) -> truth . not <$> same a b
  ("&", TextValue x, TextValue y) -> Right (TextValue (x ++ y))
  ("::", _, _) -> Right (Choice "::" [a, b])
  ("++", _, _) -> join a
  _ -> Left (Broken ("operator " ++ op ++ " got the wrong kind of value"))
  where
    stop why how = Left (Mistake (Problem place why how))
    result x
      | isInfinite x || isNaN x = stop "This number is too large." "Use smaller numbers."
      | otherwise = Right (NumberValue x)
    join (Choice "[]" []) = Right b
    join (Choice "::" [x, rest]) = (\r -> Choice "::" [x, r]) <$> join rest
    join _ = Left (Broken "++ got something that is not a list")
    same x y = case (x, y) of
      (NumberValue p, NumberValue q) -> Right (p == q)
      (TextValue p, TextValue q) -> Right (p == q)
      (Choice n xs, Choice m ys) | n == m && length xs == length ys -> allSame (zip xs ys)
      (Choice _ _, Choice _ _) -> Right False
      (RecordValue xs, RecordValue ys) | map fst xs == map fst ys -> allSame (zip (map snd xs) (map snd ys))
      (FunctionValue _, FunctionValue _) -> stop "Two functions cannot be compared." "Compare the values they give instead."
      _ -> Left (Broken "== got values of different kinds")
    allSame [] = Right True
    allSame ((x, y) : more) = same x y >>= \ok -> if ok then allSame more else Right False

negateValue :: Value f -> Either Stop (Value f)
negateValue (NumberValue n) = Right (NumberValue (0 - n))
negateValue _ = Left (Broken "minus got something that is not a number")

builtinTypes :: [(Name, Scheme)]
builtinTypes =
  [ ("not", plain (bool --> bool)), ("toText", ForAll [0] (Unknown 0 --> text))
  , ("floor", plain (number --> number)), ("textLength", plain (text --> number)) ]

-- | Purpose: run a built-in function. A text given to toText stays as it is, without quotes.
callBuiltin :: Name -> Value f -> Either Stop (Value f)
callBuiltin name v = case (name, v) of
  ("not", Choice b []) -> Right (truth (b == "False"))
  ("toText", TextValue _) -> Right v
  ("toText", _) -> Right (TextValue (printValue v))
  ("floor", NumberValue n) -> Right (NumberValue (fromIntegral (floor n :: Integer)))
  ("textLength", TextValue t) -> Right (NumberValue (fromIntegral (length t)))
  _ -> Left (Broken (name ++ " got the wrong kind of value"))
