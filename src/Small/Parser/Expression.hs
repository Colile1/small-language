-- |
-- File: Expression.hs
-- Purpose: Read expressions, from the loosest operators to the tightest.
-- Author: Colile
module Small.Parser.Expression (readExpr) where

import Small.Lexer (Kind (..))
import Small.Parser.Core
import Small.Parser.Pattern (readPattern)
import Small.Syntax

data Side = LeftFirst | RightFirst | Once

-- | Operators from loosest to tightest. Small.Printer relies on the same order.
levels :: [(Side, [Kind])]
levels =
  [ (RightFirst, [Keyword "or"]), (RightFirst, [Keyword "and"])
  , (Once, map Symbol ["==", "!=", "<", "<=", ">", ">="])
  , (RightFirst, map Symbol ["::", "++", "&"])
  , (LeftFirst, map Symbol ["+", "-"]), (LeftFirst, map Symbol ["*", "/", "%"])
  ]

-- | Purpose: read any expression.
readExpr :: Parser Expr
readExpr = do
  start <- here
  found <- peek
  let block inner = Expr start <$> (advance *> inner)
  case found of
    Keyword "fn" -> block (Function <$> names1 <* symbol "->" "after the names" <*> readExpr)
    Keyword "if" -> block (If <$> readExpr <* keyword "then" "after the question" <*> readExpr <* keyword "else" "because every if needs both answers" <*> readExpr)
    Keyword "let" -> block (Let <$> lowerName "a name after let" <*> names <* symbol "=" "after the name" <*> readExpr <* keyword "in" "after the value" <*> readExpr)
    Keyword "case" -> block (Case <$> readExpr <* keyword "of" "after the value to look at" <*> branches)
    _ -> operators levels

names, names1 :: Parser [Name]
names = tryKind (\k -> case k of Lower n -> Just n; _ -> Nothing) >>= maybe (pure []) (\n -> (n :) <$> names)
names1 = (:) <$> lowerName "a name after fn" <*> names

-- | Purpose: read one or more branches, each starting with a bar.
branches :: Parser [Branch]
branches = do
  symbol "|" "before each pattern"
  branch <- (,) <$> readPattern <* symbol "->" "after the pattern" <*> readExpr
  more <- (== Symbol "|") <$> peek
  if more then (branch :) <$> branches else pure [branch]

-- | Purpose: read operators of the given levels and everything tighter.
operators :: [(Side, [Kind])] -> Parser Expr
operators [] = negation
operators ((side, ops) : tighter) = operators tighter >>= loop
  where
    operator = tryKind (\k -> if k `elem` ops then Just (describeOp k) else Nothing)
    describeOp k = case k of Symbol s -> s; Keyword w -> w; _ -> ""
    build op left right = Expr (at left) (Operator op left right)
    loop left = operator >>= maybe (pure left) (\op -> continue op left)
    continue op left = case side of
      LeftFirst -> operand tighter >>= loop . build op left
      RightFirst -> build op left <$> operand ((side, ops) : tighter)
      Once -> do
        right <- operand tighter
        again <- peek
        if again `elem` ops then stop "Two comparisons follow each other." "Join them with and:  1 < x and x < 5." else pure (build op left right)

-- | Purpose: read the right side of an operator, which may be a block such as if or fn.
operand :: [(Side, [Kind])] -> Parser Expr
operand level = do
  found <- peek
  if found `elem` map Keyword ["fn", "if", "let", "case"] then readExpr else operators level

negation :: Parser Expr
negation = do
  start <- here
  minus <- tryKind (\k -> if k == Symbol "-" then Just () else Nothing)
  maybe application (const (Expr start . Negate <$> negation)) minus

-- | Purpose: read a value followed by the values it is applied to.
application :: Parser Expr
application = field >>= loop
  where
    loop f = do
      k <- peek
      if startsAtom k then field >>= loop . Expr (at f) . Apply f else pure f

startsAtom :: Kind -> Bool
startsAtom k = case k of
  Lower _ -> True
  Upper _ -> True
  NumberToken _ -> True
  TextToken _ -> True
  Symbol s -> s `elem` ["(", "[", "{"]
  _ -> False

-- | Purpose: read a value followed by any number of  .name
field :: Parser Expr
field = atom >>= loop
  where
    loop e = tryKind (\k -> if k == Symbol "." then Just () else Nothing) >>= maybe (pure e) (const (lowerName "a field name after the dot" >>= loop . Expr (at e) . Field e))

atom :: Parser Expr
atom = do
  start <- here
  found <- peek
  let simple x = Expr start x <$ advance
  case found of
    Lower n -> simple (Var n)
    Upper n -> simple (Constructor n)
    NumberToken n -> simple (Constant (Number n))
    TextToken t -> simple (Constant (Text t))
    Symbol "(" -> advance *> readExpr <* symbol ")" "to close the bracket"
    Symbol "[" -> Expr start . List <$> (advance *> sepBy readExpr "]")
    Symbol "{" -> Expr start . Record <$> (advance *> sepBy ((,) <$> lowerName "a field name" <* symbol "=" "after the field name" <*> readExpr) "}")
    _ -> stop ("Expected a value, but found " ++ describe found ++ ".") (hint found)

hint :: Kind -> String
hint found = case found of
  Symbol "=" -> "Use == to compare two values."
  End -> "Something is missing at the end of this definition. Lines that continue a definition start with a space."
  _ -> "Write a number, a text, a name or a bracket here."
