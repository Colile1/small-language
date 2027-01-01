-- |
-- File: Printer.hs
-- Purpose: Write a tree back as program text, with brackets only where they are needed.
-- Author: Colile
module Small.Printer (printProgram, printPattern, printNumber, printText) where

import Data.List (intercalate, stripPrefix)
import Numeric (showFFloat)

import Small.Syntax

-- | Purpose: write a program. Reading the result gives the same tree.
printProgram :: Program -> String
printProgram = unlines . map declaration

declaration :: Declaration -> String
declaration (Show _ body) = "show " ++ expr 0 body
declaration (Define _ name names body) = unwords (name : names) ++ " = " ++ expr 0 body
declaration (DefineType _ name names options) = "type " ++ unwords (name : names) ++ " = " ++ intercalate " | " [unwords (n : map (typeText True) ts) | (_, n, ts) <- options]

typeText :: Bool -> TypeText -> String
typeText inside t = case t of
  Variable _ name -> name
  Named _ name [] -> name
  Named _ name parts -> brackets inside (unwords (name : map (typeText True) parts))
  Arrow a b -> brackets inside (typeText (isArrow a) a ++ " -> " ++ typeText False b)
  where isArrow (Arrow _ _) = True
        isArrow _ = False

brackets :: Bool -> String -> String
brackets needed text = if needed then "(" ++ text ++ ")" else text

-- | Level of an operator and the levels its two sides need. Same order as in Small.Parser.Expression.
operatorLevel :: Name -> (Int, Int, Int)
operatorLevel op
  | op == "or" = (1, 2, 1)
  | op == "and" = (2, 3, 2)
  | op `elem` ["==", "!=", "<", "<=", ">", ">="] = (3, 4, 4)
  | op `elem` ["::", "++", "&"] = (4, 5, 4)
  | op `elem` ["+", "-"] = (5, 5, 6)
  | otherwise = (6, 6, 7)

-- | Purpose: write an expression that stands where the given level is needed; 0 allows anything, 9 only simple values.
expr :: Int -> Expr -> String
expr level (Expr _ inner) = case inner of
  Constant (Number n) -> printNumber n
  Constant (Text t) -> printText t
  Var name -> name
  Constructor name -> name
  List items -> "[" ++ intercalate ", " (map (expr 0) items) ++ "]"
  Record fields -> "{" ++ intercalate ", " [name ++ " = " ++ expr 0 e | (name, e) <- fields] ++ "}"
  Field e name -> expr 9 e ++ "." ++ name
  Apply f x -> brackets (level > 8) (expr 8 f ++ " " ++ expr 9 x)
  Negate e -> brackets (level > 7) ("-" ++ expr 8 e)
  Operator op a b -> let (own, left, right) = operatorLevel op in brackets (level > own) (expr left a ++ " " ++ op ++ " " ++ expr right b)
  Function names body -> block ("fn " ++ unwords names ++ " -> " ++ expr 0 body)
  If a b c -> block ("if " ++ expr 0 a ++ " then " ++ expr 0 b ++ " else " ++ expr 0 c)
  Let name names value body -> block ("let " ++ unwords (name : names) ++ " = " ++ expr 0 value ++ " in " ++ expr 0 body)
  Case value options -> block ("case " ++ expr 0 value ++ " of " ++ unwords ["| " ++ printPattern p ++ " -> " ++ expr 1 e | (p, e) <- options])
  where block = brackets (level > 0)

-- | Purpose: write a pattern.
printPattern :: Pattern -> String
printPattern = pattern' (0 :: Int)
  where
    pattern' level (Pattern _ inner) = case inner of
      Anything -> "_"
      Bind name -> name
      Exactly (Number n) -> printNumber n
      Exactly (Text t) -> printText t
      Match "[]" [] -> "[]"
      Match "::" [a, b] -> brackets (level > 0) (pattern' 1 a ++ " :: " ++ pattern' 0 b)
      Match name [] -> name
      Match name parts -> brackets (level > 1) (unwords (name : map (pattern' 2) parts))

-- | Purpose: write a number without a needless ".0".
printNumber :: Double -> String
printNumber n
  | n == fromIntegral whole && abs n < 1e15 = show whole
  | otherwise = maybe written reverse (stripPrefix "0." (reverse written))
  where
    whole = truncate n :: Integer
    written = showFFloat Nothing n ""

-- | Purpose: write a text with quotes.
printText :: String -> String
printText text = "\"" ++ concatMap escape text ++ "\""
  where
    escape '\n' = "\\n"
    escape '"' = "\\\""
    escape '\\' = "\\\\"
    escape c = [c]
