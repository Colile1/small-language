-- |
-- File: Syntax.hs
-- Purpose: The tree a program becomes after reading.
-- Author: Colile
module Small.Syntax
  ( Name, Expr (..), Node (..), Branch, Pattern (..), PatternNode (..), Literal (..), TypeText (..)
  , Declaration (..), Program, stripProgram, stripExpr, renameUsed, boundBy
  ) where

import Small.Problem (Position)

type Name = String

type Program = [Declaration]

data Declaration
  = Define Position Name [Name] Expr
  | DefineType Position Name [Name] [(Position, Name, [TypeText])]
  | Show Position Expr
  deriving (Eq, Show)

-- | A type as written in a type declaration.
data TypeText = Named Position Name [TypeText] | Variable Position Name | Arrow TypeText TypeText
  deriving (Eq, Show)

-- | An expression and the place where it starts.
data Expr = Expr { at :: Position, node :: Node }
  deriving (Eq, Show)

type Branch = (Pattern, Expr)

data Literal = Number Double | Text String
  deriving (Eq, Show)

data Node
  = Constant Literal
  | Var Name
  | Constructor Name
  | List [Expr]
  | Record [(Name, Expr)]
  | Field Expr Name
  | Apply Expr Expr
  | Operator Name Expr Expr
  | Negate Expr
  | Function [Name] Expr
  | If Expr Expr Expr
  | Let Name [Name] Expr Expr
  | Case Expr [Branch]
  deriving (Eq, Show)

data Pattern = Pattern { patternAt :: Position, shape :: PatternNode }
  deriving (Eq, Show)

data PatternNode = Anything | Bind Name | Exactly Literal | Match Name [Pattern]
  deriving (Eq, Show)

-- | Purpose: names a pattern gives a value to, left to right.
boundBy :: Pattern -> [Name]
boundBy (Pattern _ (Bind name)) = [name]
boundBy (Pattern _ (Match _ parts)) = concatMap boundBy parts
boundBy _ = []

-- | Purpose: forget all places, so two programs can be compared by meaning.
stripProgram :: Program -> Program
stripProgram = map strip
  where
    strip (Define _ name names body) = Define nowhere name names (stripExpr body)
    strip (Show _ body) = Show nowhere (stripExpr body)
    strip (DefineType _ name names options) = DefineType nowhere name names [(nowhere, n, map stripType ts) | (_, n, ts) <- options]
    stripType (Named _ name parts) = Named nowhere name (map stripType parts)
    stripType (Variable _ name) = Variable nowhere name
    stripType (Arrow a b) = Arrow (stripType a) (stripType b)

nowhere :: Position
nowhere = (0, 0)

-- | Purpose: forget all places in one expression.
stripExpr :: Expr -> Expr
stripExpr (Expr _ inner) = Expr nowhere $ case inner of
  Case value branches -> Case (stripExpr value) [(stripPattern p, stripExpr e) | (p, e) <- branches]
  other -> overParts stripExpr other

-- | Purpose: give the names an expression uses other names. Names it binds itself must not be among them.
renameUsed :: (Name -> Name) -> Expr -> Expr
renameUsed new (Expr place inner) = Expr place $ case inner of
  Var name -> Var (new name)
  other -> overParts (renameUsed new) other

-- | Purpose: change every expression directly inside a node.
overParts :: (Expr -> Expr) -> Node -> Node
overParts change inner = case inner of
  List items -> List (map change items)
  Record fields -> Record (map (fmap change) fields)
  Field e name -> Field (change e) name
  Apply f x -> Apply (change f) (change x)
  Operator name a b -> Operator name (change a) (change b)
  Negate e -> Negate (change e)
  Function names body -> Function names (change body)
  If a b c -> If (change a) (change b) (change c)
  Let name names value body -> Let name names (change value) (change body)
  Case value branches -> Case (change value) (map (fmap change) branches)
  other -> other

stripPattern :: Pattern -> Pattern
stripPattern (Pattern _ (Match name parts)) = Pattern nowhere (Match name (map stripPattern parts))
stripPattern (Pattern _ other) = Pattern nowhere other
