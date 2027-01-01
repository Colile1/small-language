-- |
-- File: Types.hs
-- Purpose: Types, and how to write them for a beginner.
-- Author: Colile
module Small.Check.Types
  ( Type (..), Scheme (..), Constructors (..), ConstructorInfo (..)
  , number, text, bool, list, (-->), record, freeIn, printTypes, plain, instantiateWith, builtinConstructors
  ) where

import qualified Data.IntMap as IntMap
import qualified Data.IntSet as IntSet
import Data.List (intercalate)
import qualified Data.Map as Map

import Small.Syntax (Name)

-- | A record is Con "{}" [row]. A row is a chain of fields that ends in NoMore, or in a variable for "maybe more fields".
data Type = Unknown Int | Con Name [Type] | FieldType Name Type Type | NoMore
  deriving (Eq, Show)

-- | A type that works for any choice of the listed variables.
data Scheme = ForAll [Int] Type
  deriving (Eq, Show)

data ConstructorInfo = ConstructorInfo { owner :: Name, parts :: [Type], scheme :: Scheme }

-- | Every choice with its type, and every type with its choices.
data Constructors = Constructors { byName :: Map.Map Name ConstructorInfo, choicesOf :: Map.Map Name [Name] }

number, text, bool :: Type
number = Con "Number" []
text = Con "Text" []
bool = Con "Bool" []

list :: Type -> Type
list t = Con "List" [t]

record :: Type -> Type
record row = Con "{}" [row]

infixr 5 -->
(-->) :: Type -> Type -> Type
a --> b = Con "->" [a, b]

-- | Purpose: a type without variables to choose.
plain :: Type -> Scheme
plain = ForAll []

-- | Purpose: variables inside a type.
freeIn :: Type -> IntSet.IntSet
freeIn t = case t of
  Unknown v -> IntSet.singleton v
  Con _ ts -> IntSet.unions (map freeIn ts)
  FieldType _ a rest -> freeIn a <> freeIn rest
  NoMore -> IntSet.empty

-- | Purpose: put types in the place of variables.
instantiateWith :: IntMap.IntMap Type -> Type -> Type
instantiateWith new t = case t of
  Unknown v -> IntMap.findWithDefault t v new
  Con name ts -> Con name (map (instantiateWith new) ts)
  FieldType name a rest -> FieldType name (instantiateWith new a) (instantiateWith new rest)
  NoMore -> NoMore

builtinConstructors :: Constructors
builtinConstructors = Constructors
  (Map.fromList
    [ ("True", ConstructorInfo "Bool" [] (plain bool)), ("False", ConstructorInfo "Bool" [] (plain bool))
    , ("[]", ConstructorInfo "List" [] (ForAll [0] (list (Unknown 0))))
    , ("::", ConstructorInfo "List" [Unknown 0, list (Unknown 0)] (ForAll [0] (Unknown 0 --> list (Unknown 0) --> list (Unknown 0))))
    ])
  (Map.fromList [("Bool", ["True", "False"]), ("List", ["[]", "::"])])

-- | Purpose: write types with the letters a, b, c for unknown parts, using the same letter for the same part.
printTypes :: [Type] -> [String]
printTypes ts = map (go 0) ts
  where
    letters = IntMap.fromList (zip (IntSet.toList (IntSet.unions (map freeIn ts))) ([[c] | c <- ['a' .. 'z']] ++ ["t" ++ show n | n <- [1 :: Int ..]]))
    letter v = IntMap.findWithDefault "?" v letters
    go :: Int -> Type -> String
    go level t = case t of
      Unknown v -> letter v
      Con "->" [a, b] -> brackets (level > 0) (go 1 a ++ " -> " ++ go 0 b)
      Con "{}" [row] -> "{" ++ intercalate ", " (fields row) ++ "}"
      Con name [] -> name
      Con name args -> brackets (level > 1) (unwords (name : map (go 2) args))
      _ -> "{" ++ intercalate ", " (fields t) ++ "}"
    fields row = case row of
      FieldType name a rest -> (name ++ " : " ++ go 0 a) : fields rest
      NoMore -> []
      _ -> ["..."]
    brackets needed s = if needed then "(" ++ s ++ ")" else s
