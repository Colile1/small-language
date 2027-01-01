-- |
-- File: Interpreter.hs
-- Purpose: The simple, slow way to run a program: walk the tree. It exists to check the virtual machine.
-- Author: Colile
module Small.Run.Interpreter (interpret) where

import Control.Monad (foldM)
import Control.Monad.State (StateT, evalStateT, get, lift, put)
import Data.List (sortOn)
import qualified Data.Map as Map

import Small.Check (Checked (..))
import Small.Run.Primitive
import Small.Run.Value
import Small.Syntax

newtype Call = Call (Val -> Run Val)
type Val = Value Call
type Run = StateT Int (Either Stop)
type Env = Map.Map Name Val

-- | Purpose: run a checked program. Inputs: limit on steps, program. Output: the shown values, or why it stopped.
interpret :: Int -> Checked -> Either Stop [String]
interpret limit program = flip evalStateT limit $ do
  let start = Map.fromList ([(n, native n) | (n, _) <- builtinTypes] ++ [(n, choice n k) | (n, k) <- arities program])
  env <- foldM addGroup start (ordered program)
  mapM (\(_, e, _) -> printValue <$> eval env e) (shown program)

native :: Name -> Val
native n = FunctionValue (Call (lift . callBuiltin n))

-- | Purpose: a choice that waits for its parts one at a time.
choice :: Name -> Int -> Val
choice name = go []
  where
    go done 0 = Choice name (reverse done)
    go done k = FunctionValue (Call (\v -> pure (go (v : done) (k - 1))))

-- | Purpose: give a group of definitions their values. Functions in a group can all see each other.
addGroup :: Env -> [(Name, Expr)] -> Run Env
addGroup env group = case mapM asFunction group of
  Just functions -> let new = Map.union (Map.fromList [(n, function new params body) | (n, params, body) <- functions]) env in pure new
  Nothing -> foldM (\known (n, e) -> (\v -> Map.insert n v known) <$> eval known e) env group
  where
    asFunction (n, Expr _ (Function params body)) = Just (n, params, body)
    asFunction _ = Nothing

function :: Env -> [Name] -> Expr -> Val
function env params body = case params of
  [] -> FunctionValue (Call (const (eval env body)))
  [p] -> FunctionValue (Call (\v -> eval (Map.insert p v env) body))
  p : more -> FunctionValue (Call (\v -> pure (function (Map.insert p v env) more body)))

eval :: Env -> Expr -> Run Val
eval env (Expr place inner) = tick >> case inner of
  Constant (Number n) -> pure (NumberValue n)
  Constant (Text t) -> pure (TextValue t)
  Var n -> name n
  Constructor n -> name n
  List items -> listOf <$> mapM (eval env) items
  Record fields -> RecordValue . sortOn fst <$> mapM (traverse (eval env)) fields
  Field e n -> eval env e >>= \v -> case v of
    RecordValue fields | Just x <- lookup n fields -> pure x
    _ -> broken "a field was asked of something without it"
  Negate e -> eval env e >>= lift . negateValue
  Operator "and" a b -> decide a (eval env b) (pure (truth False))
  Operator "or" a b -> decide a (pure (truth True)) (eval env b)
  Operator op a b -> do
    x <- eval env a
    y <- eval env b
    lift (operate place op x y)
  Function params body -> pure (function env params body)
  If a b c -> decide a (eval env b) (eval env c)
  Let n [] value body -> eval env value >>= \v -> eval (Map.insert n v env) body
  Let n params value body -> addGroup env [(n, Expr place (Function params value))] >>= \new -> eval new body
  Case value branches -> eval env value >>= \v -> choose v branches
  Apply f x -> do
    called <- eval env f
    v <- eval env x
    case called of
      FunctionValue (Call run) -> run v
      _ -> broken "something that is not a function was used as one"
  where
    name n = maybe (broken ("unknown name " ++ n)) pure (Map.lookup n env)
    decide question yes no = eval env question >>= \v -> case v of
      Choice "True" [] -> yes
      Choice "False" [] -> no
      _ -> broken "a question was not True or False"
    choose _ [] = broken "a case had no answer"
    choose v ((p, body) : more) = maybe (choose v more) (\bound -> eval (Map.union (Map.fromList bound) env) body) (match p v)

match :: Pattern -> Val -> Maybe [(Name, Val)]
match (Pattern _ inner) v = case (inner, v) of
  (Anything, _) -> Just []
  (Bind n, _) -> Just [(n, v)]
  (Exactly (Number a), NumberValue b) | a == b -> Just []
  (Exactly (Text a), TextValue b) | a == b -> Just []
  (Match n ps, Choice m vs) | n == m, length ps == length vs -> concat <$> sequence (zipWith match ps vs)
  _ -> Nothing

broken :: String -> Run a
broken = lift . Left . Broken

tick :: Run ()
tick = do
  left <- get
  if left <= 0 then lift (Left OutOfSteps) else put (left - 1)
