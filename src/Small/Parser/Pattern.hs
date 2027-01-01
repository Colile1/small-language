-- |
-- File: Pattern.hs
-- Purpose: Read the patterns of a case: names, numbers, texts, lists and choices.
-- Author: Colile
module Small.Parser.Pattern (readPattern) where

import Small.Lexer (Kind (..))
import Small.Parser.Core
import Small.Syntax

-- | Purpose: read a whole pattern, such as  first :: rest  or  Circle r.
readPattern :: Parser Pattern
readPattern = do
  start <- here
  first <- choice
  isJoin <- (== Symbol "::") <$> peek
  if isJoin then advance >> (\rest -> Pattern start (Match "::" [first, rest])) <$> readPattern else pure first

-- | Purpose: read a choice with its parts, or a simple pattern.
choice :: Parser Pattern
choice = do
  start <- here
  name <- tryKind (\k -> case k of Upper n -> Just n; _ -> Nothing)
  case name of
    Just n -> Pattern start . Match n <$> parts
    Nothing -> atom
  where
    parts = do
      k <- peek
      if startsAtom k then (:) <$> atom <*> parts else pure []

startsAtom :: Kind -> Bool
startsAtom k = case k of
  Lower _ -> True
  Upper _ -> True
  NumberToken _ -> True
  TextToken _ -> True
  Symbol s -> s `elem` ["_", "(", "[", "-"]
  _ -> False

-- | Purpose: read a pattern that needs no brackets.
atom :: Parser Pattern
atom = do
  start <- here
  found <- peek
  let simple x = Pattern start x <$ advance
  case found of
    Lower n -> simple (Bind n)
    Upper n -> simple (Match n [])
    NumberToken n -> simple (Exactly (Number n))
    TextToken t -> simple (Exactly (Text t))
    Symbol "_" -> simple Anything
    Symbol "-" -> advance *> tryKind (\k -> case k of NumberToken n -> Just n; _ -> Nothing)
      >>= maybe (stop "Expected a number after the minus." "In a pattern, a minus can only stand before a number.") (pure . Pattern start . Exactly . Number . negate)
    Symbol "(" -> advance *> readPattern <* symbol ")" "to close the bracket"
    Symbol "[" -> do
      advance
      items <- sepBy readPattern "]"
      pure (foldr (\p rest -> Pattern (patternAt p) (Match "::" [p, rest])) (Pattern start (Match "[]" [])) items)
    _ -> stop ("Expected a pattern, but found " ++ describe found ++ ".") "A pattern is a name, a number, a text, a list, a choice, or _ for anything."
