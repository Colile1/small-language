-- |
-- File: Compiler.hs
-- Purpose: Turn a checked program into simple instructions for the virtual machine. Local names become positions.
-- Author: Colile
module Small.Run.Compiler (Instruction (..), Code, Test (..), Compiled (..), compile) where

import Data.List (elemIndex)

import Small.Check (Checked (..))
import Small.Problem (Position)
import Small.Syntax

type Code = [Instruction]

-- | The machine has a stack of values and a list of locals; position 0 is the newest local.
data Instruction
  = Push Literal
  | Local Int
  | Global Name
  | MakeList Int
  | MakeRecord [Name]
  | GetField Name
  | MakeFunction Code
  | MakeRecursive Code            -- ^ the function finds itself as local 1 and its input as local 0
  | Call
  | JumpCall                      -- ^ a last call: nothing is left to do here, so no return place is kept
  | Work Position Name
  | Minus
  | Choose Code Code
  | Branches [(Test, Code)]
  | Keep                          -- ^ move the top of the stack to the locals
  | Forget Int
  | Return
  deriving (Eq, Show)

-- | A pattern without names: parts to keep are kept left to right.
data Test = Ignore | KeepIt | Equals Literal | Is Name [Test]
  deriving (Eq, Show)

data Compiled = Compiled { globals :: [(Name, Code)], outputs :: [Code] }

-- | Purpose: compile a whole program.
compile :: Checked -> Compiled
compile program = Compiled [(n, expr [] e [Return]) | group <- ordered program, (n, e) <- group] [expr [] e [Return] | (_, e, _) <- shown program]

-- | Purpose: compile an expression. Inputs: local names (newest first), the expression, the instructions that follow it.
expr :: [Name] -> Expr -> Code -> Code
expr names (Expr place inner) after = case inner of
  Constant l -> Push l : after
  Var n -> maybe (Global n) Local (elemIndex n names) : after
  Constructor n -> Global n : after
  List items -> each items (MakeList (length items) : after)
  Record fields -> each (map snd fields) (MakeRecord (map fst fields) : after)
  Field e n -> expr names e (GetField n : after)
  Negate e -> expr names e (Minus : after)
  Operator "and" a b -> expr names a [Choose (expr names b after) (answer False : after)]
  Operator "or" a b -> expr names a [Choose (answer True : after) (expr names b after)]
  Operator op a b -> each [a, b] (Work place op : after)
  Function params body -> function names params body : after
  If a b c -> expr names a [Choose (expr names b after) (expr names c after)]
  Let n [] value body -> expr names value (Keep : expr (n : names) body (forget 1 after))
  Let n params value body -> recursive names n params value : Keep : expr (n : names) body (forget 1 after)
  Case value branches -> expr names value [Branches [(test p, expr (reverse (boundBy p) ++ names) e (forget (length (boundBy p)) after)) | (p, e) <- branches]]
  Apply f x -> each [f, x] (call after)
  where each items rest = foldr (expr names) rest items

answer :: Bool -> Instruction
answer b = Global (if b then "True" else "False")

-- | Purpose: use a last call where nothing follows, so that recursion does not fill up memory.
call :: Code -> Code
call [Return] = [JumpCall]
call after = Call : after

-- | Purpose: drop locals that are out of reach. Before a return there is no need, because all locals go.
forget :: Int -> Code -> Code
forget _ [Return] = [Return]
forget 0 after = after
forget n after = Forget n : after

-- | Purpose: a function takes one input at a time, so several inputs become functions inside functions.
function :: [Name] -> [Name] -> Expr -> Instruction
function names params body = MakeFunction (inputs names params body)

inputs :: [Name] -> [Name] -> Expr -> Code
inputs names params body = case params of
  p : more@(_ : _) -> [function (p : names) more body, Return]
  _ -> expr (params ++ names) body [Return]

-- | Purpose: a local function that can use its own name.
recursive :: [Name] -> Name -> [Name] -> Expr -> Instruction
recursive names self params body = MakeRecursive (inputs (self : names) params body)

test :: Pattern -> Test
test (Pattern _ inner) = case inner of
  Anything -> Ignore
  Bind _ -> KeepIt
  Exactly l -> Equals l
  Match n ps -> Is n (map test ps)
