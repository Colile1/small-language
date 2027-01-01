-- |
-- File: Lexer.hs
-- Purpose: Cut program text into words, numbers, texts and symbols, each with its place.
-- Author: Colile
module Small.Lexer (Token (..), Kind (..), tokens, keywords, symbols) where

import Data.Char (isAlpha, isAlphaNum, isDigit, isSpace, isUpper)
import Data.List (isPrefixOf, stripPrefix)

import Small.Problem (Position, Problem (..))
import Small.Syntax (Name)

data Kind = Lower Name | Upper Name | Keyword String | Symbol String | NumberToken Double | TextToken String | End
  deriving (Eq, Show)

data Token = Token { position :: Position, kind :: Kind }
  deriving (Eq, Show)

keywords, symbols :: [String]
keywords = ["type", "show", "fn", "if", "then", "else", "let", "in", "case", "of", "and", "or"]
symbols = ["->", "::", "++", "==", "!=", "<=", ">=", "+", "-", "*", "/", "%", "&", "<", ">", "=", "|", "(", ")", "[", "]", "{", "}", ",", ".", "_"]

-- | Purpose: cut a program into tokens. A comment runs from "--" to the end of its line.
-- Inputs: program text. Output: tokens, or the first problem.
tokens :: String -> Either Problem [Token]
tokens = go (1, 1)
  where
    go _ [] = Right []
    go (line, _) ('\n' : rest) = go (line + 1, 1) rest
    go here text@(c : rest)
      | "--" `isPrefixOf` text = go here (dropWhile (/= '\n') text)
      | c == '\t' = Left (Problem here "This line uses a tab." "Use spaces instead.")
      | isSpace c = go (next here 1) rest
      | isDigit c = let (value, size, after) = readNumber text in
          if isInfinite value then Left (Problem here "This number is too large." "Use a smaller number.") else add here (NumberToken value) size after
      | isAlpha c = let (word, after) = span (\x -> isAlphaNum x || x == '_') text in add here (wordKind word) (length word) after
      | c == '"' = readText here (next here 1) "" rest
      | otherwise = case [(s, after) | s <- symbols, Just after <- [stripPrefix s text]] of
          (s, after) : _ -> add here (Symbol s) (length s) after
          [] -> Left (Problem here ("The character " ++ [c] ++ " is not used in this language.") "Remove it, or put it inside quotes if it is text.")
    add here what size after = (Token here what :) <$> go (next here size) after
    readText start here done text = case text of
      '"' : after -> (Token start (TextToken (reverse done)) :) <$> go (next here 1) after
      '\\' : c : after | Just real <- lookup c [('n', '\n'), ('"', '"'), ('\\', '\\')] -> readText start (next here 2) (real : done) after
      '\\' : _ -> Left (Problem here "Only \\n, \\\" and \\\\ can follow a backslash." "Write \\\\ for a single backslash.")
      c : after | c /= '\n' -> readText start (next here 1) (c : done) after
      _ -> Left (Problem start "This text has no closing quote." "Add \" at the end of the text.")

next :: Position -> Int -> Position
next (line, column) size = (line, column + size)

wordKind :: String -> Kind
wordKind word
  | word `elem` keywords = Keyword word
  | isUpper (head word) = Upper word
  | otherwise = Lower word

-- | Purpose: read digits with an optional decimal part. Output: value, letters used, rest.
readNumber :: String -> (Double, Int, String)
readNumber text = case after of
  '.' : more@(d : _) | isDigit d -> let (part, rest) = span isDigit more in (read (whole ++ "." ++ part), length whole + 1 + length part, rest)
  _ -> (read whole, length whole, after)
  where (whole, after) = span isDigit text
