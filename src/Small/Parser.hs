-- |
-- File: Parser.hs
-- Purpose: Read a whole program. A definition starts at the left edge; its other lines start with a space.
-- Author: Colile
module Small.Parser (readProgram) where

import Control.Monad.State (evalStateT)

import Small.Lexer (Kind (..), Token (..), tokens)
import Small.Parser.Core
import Small.Parser.Expression (readExpr)
import Small.Problem (Problem)
import Small.Syntax

-- | Purpose: read a program. Inputs: program text. Output: declarations, or the first problem.
readProgram :: String -> Either Problem Program
readProgram source = tokens source >>= mapM (evalStateT (declaration <* finish)) . chunks

-- | Purpose: split tokens where a line starts at the left edge, and close each part with an End token.
chunks :: [Token] -> [[Token]]
chunks [] = []
chunks (first : rest) = (first : inside ++ [Token end End]) : chunks others
  where
    (inside, others) = break ((== 1) . snd . position) rest
    end = case position (last (first : inside)) of (line, column) -> (line, column + 1)

finish :: Parser ()
finish = do
  found <- peek
  if found == End then pure () else stop ("Did not expect " ++ describe found ++ " here.") "Check for a missing operator or bracket. A new definition starts at the left edge."

declaration :: Parser Declaration
declaration = do
  start <- here
  found <- peek
  case found of
    Keyword "show" -> Show start <$> (advance *> readExpr)
    Keyword "type" -> advance *> typeDeclaration
    _ -> Define start <$> lowerName "a definition" <*> parameters <* symbol "=" "after the name" <*> readExpr

parameters :: Parser [Name]
parameters = tryKind (\k -> case k of Lower n -> Just n; _ -> Nothing) >>= maybe (pure []) (\n -> (n :) <$> parameters)

upperName :: String -> Parser Name
upperName use = tryKind (\k -> case k of Upper n -> Just n; _ -> Nothing) >>= maybe (stop ("Expected " ++ use ++ ".") "Types and their choices start with a capital letter.") pure

typeDeclaration :: Parser Declaration
typeDeclaration = do
  start <- here
  DefineType start <$> upperName "the name of the type" <*> parameters <* symbol "=" "after the type name" <*> options
  where
    options = do
      option <- (,,) <$> here <*> upperName "the name of a choice" <*> parts
      more <- tryKind (\k -> if k == Symbol "|" then Just () else Nothing)
      maybe (pure [option]) (const ((option :) <$> options)) more
    parts = do
      k <- peek
      if startsType k then (:) <$> typeAtom <*> parts else pure []

startsType :: Kind -> Bool
startsType k = case k of Upper _ -> True; Lower _ -> True; Symbol "(" -> True; _ -> False

-- | Purpose: read a type without spaces outside brackets.
typeAtom :: Parser TypeText
typeAtom = do
  start <- here
  found <- peek
  case found of
    Lower n -> Variable start n <$ advance
    Upper n -> Named start n [] <$ advance
    Symbol "(" -> advance *> typeExpr <* symbol ")" "to close the bracket"
    _ -> stop ("Expected a type, but found " ++ describe found ++ ".") "Write a type such as Number, Text or (List Number)."

typeExpr :: Parser TypeText
typeExpr = do
  start <- here
  found <- peek
  left <- case found of
    Upper n -> Named start n <$> (advance *> arguments)
    _ -> typeAtom
  arrow <- tryKind (\k -> if k == Symbol "->" then Just () else Nothing)
  maybe (pure left) (const (Arrow left <$> typeExpr)) arrow
  where arguments = do
          k <- peek
          if startsType k then (:) <$> typeAtom <*> arguments else pure []
