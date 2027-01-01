-- |
-- File: Core.hs
-- Purpose: The small set of tools every part of the parser is built from.
-- Author: Colile
module Small.Parser.Core (Parser, peek, here, advance, stop, symbol, keyword, lowerName, tryKind, sepBy, describe) where

import Control.Monad.State (StateT, gets, lift, modify)

import Small.Lexer (Kind (..), Token (..))
import Small.Problem (Position, Problem (..))
import Small.Syntax (Name)

-- | A parser eats tokens; the list always ends with an End token.
type Parser = StateT [Token] (Either Problem)

peek :: Parser Kind
peek = gets (kind . head)

here :: Parser Position
here = gets (position . head)

-- | Purpose: move past one token, but never past the end.
advance :: Parser ()
advance = modify (\ts -> if length (take 2 ts) > 1 then tail ts else ts)

-- | Purpose: stop with a problem at the current token.
stop :: String -> String -> Parser a
stop why how = do
  place' <- here
  lift (Left (Problem place' why how))

-- | Purpose: move past a token if the function accepts it. Output: Just the result, or Nothing without moving.
tryKind :: (Kind -> Maybe a) -> Parser (Maybe a)
tryKind accept = do
  found <- accept <$> peek
  maybe (pure Nothing) (\x -> Just x <$ advance) found

-- | Purpose: demand one kind of token. Inputs: the token, why it is needed.
demand :: Kind -> String -> Parser ()
demand wanted why = do
  found <- peek
  if found == wanted then advance else stop ("Expected " ++ describe wanted ++ " " ++ why ++ ", but found " ++ describe found ++ ".") ("Add " ++ describe wanted ++ " here.")

symbol, keyword :: String -> String -> Parser ()
symbol = demand . Symbol
keyword = demand . Keyword

-- | Purpose: demand a name that starts with a small letter. Inputs: what the name is for.
lowerName :: String -> Parser Name
lowerName use = tryKind (\k -> case k of Lower n -> Just n; _ -> Nothing) >>= maybe failed pure
  where
    failed = do
      found <- peek
      stop ("Expected " ++ use ++ ", but found " ++ describe found ++ ".") $ case found of
        Upper _ -> "Names of values start with a small letter."
        Keyword _ -> "This word has a special meaning. Choose another name."
        _ -> "Write a name that starts with a small letter."

-- | Purpose: read items with commas between them up to a closing symbol, which is also read.
sepBy :: Parser a -> String -> Parser [a]
sepBy item closing = do
  done <- tryKind (is closing)
  maybe more (const (pure [])) done
  where
    more = do
      x <- item
      again <- tryKind (is ",")
      case again of
        Just () -> (x :) <$> more
        Nothing -> [x] <$ symbol closing "or a comma"
    is s k = if k == Symbol s then Just () else Nothing

-- | Purpose: name a token for a beginner.
describe :: Kind -> String
describe k = case k of
  Lower n -> n
  Upper n -> n
  Keyword w -> "the word " ++ w
  Symbol s -> s
  NumberToken _ -> "a number"
  TextToken _ -> "a text"
  End -> "the end of the definition"
