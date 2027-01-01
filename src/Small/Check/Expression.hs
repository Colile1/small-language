-- |
-- File: Expression.hs
-- Purpose: Work out the type of an expression (the Hindley-Milner method), with a reason for every demand.
-- Author: Colile
module Small.Check.Expression (Names, typeOf, bindNames) where

import Control.Monad (foldM)
import Data.List ((\\), nub)
import qualified Data.Map as Map

import Small.Check.Cover (uncovered)
import Small.Check.Patterns (findConstructor, patternType)
import Small.Check.Solve
import Small.Check.Types
import Small.Printer (printPattern)
import Small.Problem (Position, closest)
import Small.Syntax

type Names = Map.Map Name Scheme

bindNames :: [(Name, Type)] -> Names -> Names
bindNames new names = Map.union (Map.fromList [(n, plain t) | (n, t) <- new]) names

-- | Purpose: type of an expression. Inputs: known choices, known names, the expression.
typeOf :: Constructors -> Names -> Expr -> Solver Type
typeOf constructors names (Expr place inner) = case inner of
  Constant (Number _) -> pure number
  Constant (Text _) -> pure text
  Var name -> maybe (unknownName names place name) instantiate (Map.lookup name names)
  Constructor name -> findConstructor constructors place name >>= instantiate . scheme
  List items -> do
    t <- fresh
    mapM_ (demand "This item" (\_ _ -> "All items in a list have the same type.") t) items
    pure (list t)
  Record fields -> do
    noRepeats place "field" (map fst fields)
    foldr (\(n, t) rest -> FieldType n t rest) NoMore <$> mapM (traverse go) fields >>= pure . record
  Field e name -> do
    t <- fresh
    rest <- fresh
    demand "This" (\_ _ -> "Check the spelling of the field, or add it to the record.") (record (FieldType name t rest)) e
    pure t
  Negate e -> number <$ demand "The value after the minus" numberFix number e
  Operator op a b -> operator op a b
  Apply f x -> application f x
  Function params body -> function names place params body
  If question yes no -> do
    demand "The question of an if" (\_ _ -> "Use a comparison such as  x > 0.") bool question
    t <- go yes
    t <$ demand "The answer after else" (\_ _ -> "Both answers of an if have the same type.") t no
  Let name params value body -> do
    general <- definition name params value
    typeOf constructors (Map.insert name general names) body
  Case value branches -> do
    t <- go value
    answer <- fresh
    mapM_ (branch t answer) branches
    case uncovered constructors (map fst branches) of
      Nothing -> pure answer
      Just example -> problem place ("This case has no answer for " ++ printPattern example ++ ".") ("Add a branch:  | " ++ printPattern example ++ " -> ...")
  where
    go = typeOf constructors names
    demand what how wanted e = go e >>= expect (at e) what how wanted

    branch t answer (p, body) = do
      bound <- patternType constructors t p
      found <- typeOf constructors (bindNames bound names) body
      expect (at body) "This answer" (\_ _ -> "All branches of a case give the same type.") answer found

    function around place' params body = do
      noRepeats place' "name" params
      types <- mapM (const fresh) params
      result <- typeOf constructors (bindNames (zip params types) around) body
      pure (foldr (-->) result types)

    definition name params value = do
      self <- fresh
      t <- if null params then go value else function (bindNames [(name, self)] names) (at value) params value
      if null params then pure () else expect (at value) ("The function " ++ name) (\_ _ -> "It is used inside itself in a different way.") self t
      generalise (Map.elems names) t

    application f x = do
      wanted <- go f >>= settle
      found <- go x
      case wanted of
        Con "->" [input, output] -> output <$ expect (at x) ("The value given to " ++ nameOf f) inputFix input found
        Unknown _ -> do
          output <- fresh
          output <$ expect (at f) "This" (\_ _ -> "") (found --> output) wanted
        _ -> problem (at x) (nameOf f ++ " is not waiting for " ++ (if isApplied f then "another value" else "a value") ++ ".") "Remove the extra value, or check for a missing operator or comma."

    operator op a b
      | op `elem` ["and", "or"] = bool <$ mapM_ (demand ("Each side of " ++ op) (\_ _ -> "Use a comparison such as  x > 0.") bool) [a, b]
      | op `elem` ["==", "!="] = do
          t <- go a
          bool <$ demand ("The right side of " ++ op) (\_ _ -> "Only values of the same type can be compared.") t b
      | op `elem` ["<", "<=", ">", ">="] = bool <$ numbers
      | op == "::" = do
          t <- go a
          list t <$ demand "The right side of ::" (\_ _ -> "Write  item :: list.") (list t) b
      | op == "++" = do
          t <- list <$> fresh
          t <$ mapM_ (demand "Each side of ++" (\_ f -> if f == text then "Use & to join texts." else "++ joins two lists.") t) [a, b]
      | op == "&" = text <$ mapM_ (demand "Each side of &" (\_ _ -> "Use toText to turn a value into text.") text) [a, b]
      | otherwise = number <$ numbers
      where numbers = mapM_ (demand ("Each side of " ++ op) numberFix number) [a, b]

-- | Purpose: suggest a fix where a number is needed.
numberFix :: Type -> Type -> String
numberFix _ found
  | found == text = "Use & to join texts."
  | otherwise = "Only numbers can be used here."

inputFix :: Type -> Type -> String
inputFix _ (Con "->" _) = "The value is a function that is still waiting for something. Give it all its values, in brackets."
inputFix wanted _ | wanted == text = "Use toText to turn a value into text."
inputFix _ _ = "Check the order of the values."

nameOf :: Expr -> String
nameOf (Expr _ inner) = case inner of
  Var name -> name
  Constructor name -> name
  Apply f _ -> nameOf f
  _ -> "this"

isApplied :: Expr -> Bool
isApplied (Expr _ (Apply _ _)) = True
isApplied _ = False

unknownName :: Names -> Position -> Name -> Solver a
unknownName names place name = problem place ("There is nothing called " ++ name ++ " here.") $ case closest name (Map.keys names) of
  Just near -> "Did you mean " ++ near ++ "?"
  Nothing -> "Define it first, or put it in quotes if it is text."

-- | Purpose: refuse a name that is used twice in one list.
noRepeats :: Position -> String -> [Name] -> Solver ()
noRepeats place what used = foldM (\_ name -> problem place ("The " ++ what ++ " " ++ name ++ " is used twice.") "Rename one of them.") () (used \\ nub used)
