-- |
-- File: Generate.hs
-- Purpose: Random programs from a seed: any tree at all, or one that is built to have a given type.
-- Author: Colile
module Generate (Gen, generate, anyProgram, typedProgram, wildProgram) where

import Control.Monad (replicateM)
import Control.Monad.State (State, evalState, state)

import Small.Syntax

type Gen = State Int

-- | Purpose: make a random thing. The same seed always gives the same thing.
generate :: Int -> Gen a -> a
generate seed g = evalState g (seed * 7919 + 1)

below :: Int -> Gen Int
below n = state (\s -> let s' = (s * 1103515245 + 12345) `mod` 2147483648 in ((s' `div` 65536) `mod` n, s'))

pick :: [a] -> Gen a
pick xs = (xs !!) <$> below (length xs)

oneOf :: [Gen a] -> Gen a
oneOf gs = pick gs >>= id

several :: Int -> Gen a -> Gen [a]
several most g = below (most + 1) >>= \n -> replicateM n g

e :: Node -> Expr
e = Expr (0, 0)

p :: PatternNode -> Pattern
p = Pattern (0, 0)

someName :: Gen Name
someName = pick ["x", "y", "z", "count", "item_2", "f", "go"]

someLiteral :: Gen Literal
someLiteral = oneOf [Number . fromIntegral <$> below 1000, (\n -> Number (fromIntegral n / 8)) <$> below 1000, Text <$> several 4 (pick "ab \"\\\n-|é")]

-- | A pattern, unlike an expression, holds a number below zero as one literal.
patternLiteral :: Gen Literal
patternLiteral = oneOf [someLiteral, Number . negate . fromIntegral <$> below 1000]

-- | Purpose: any program that can be written down, right or wrong.
anyProgram :: Gen Program
anyProgram = (++) <$> several 2 declaredType <*> ((:) <$> definition <*> several 2 (oneOf [definition, Show (0, 0) <$> anyExpr 4]))
  where
    definition = Define (0, 0) <$> someName <*> several 2 someName <*> anyExpr 4
    declaredType = DefineType (0, 0) <$> pick ["Shape", "Tree"] <*> several 2 (pick ["a", "b"]) <*> ((:) <$> option <*> several 2 option)
    option = (,,) (0, 0) <$> pick ["Red", "Node"] <*> several 2 (typeText (2 :: Int))
    typeText 0 = oneOf [Variable (0, 0) <$> pick ["a", "b"], (\n -> Named (0, 0) n []) <$> pick ["Number", "Text"]]
    typeText n = oneOf [typeText 0, (\t -> Named (0, 0) "List" [t]) <$> typeText (n - 1), Arrow <$> typeText (n - 1) <*> typeText (n - 1)]

anyExpr :: Int -> Gen Expr
anyExpr = anyWith someName (pick ["True", "Node", "Red"])

-- | Purpose: any expression with names from the given sources.
anyWith :: Gen Name -> Gen Name -> Int -> Gen Expr
anyWith name upper = go
  where
    go :: Int -> Gen Expr
    go 0 = e <$> oneOf [Constant <$> someLiteral, Var <$> name, Constructor <$> upper]
    go n = let sub = go (n - 1) in oneOf
      [ go 0
      , e . List <$> several 3 sub
      , e . Record <$> several 2 ((,) <$> pick ["name", "mark"] <*> sub)
      , (\x f -> e (Field x f)) <$> sub <*> pick ["name", "mark"]
      , (\f x -> e (Apply f x)) <$> sub <*> sub
      , (\op a b -> e (Operator op a b)) <$> pick operators <*> sub <*> sub
      , e . Negate <$> sub
      , (\n1 ns b -> e (Function (n1 : ns) b)) <$> name <*> several 1 name <*> sub
      , (\a b c -> e (If a b c)) <$> sub <*> sub <*> sub
      , (\x ps v b -> e (Let x ps v b)) <$> name <*> several 1 name <*> sub <*> sub
      , (\v b bs -> e (Case v (b : bs))) <$> sub <*> branch sub <*> several 2 (branch sub)
      ]
    branch sub = (,) <$> anyPattern name upper 2 <*> sub

operators :: [Name]
operators = ["or", "and", "==", "!=", "<", "<=", ">", ">=", "::", "++", "&", "+", "-", "*", "/", "%"]

anyPattern :: Gen Name -> Gen Name -> Int -> Gen Pattern
anyPattern name upper = go
  where
    go :: Int -> Gen Pattern
    go 0 = p <$> oneOf [pure Anything, Bind <$> name, Exactly <$> patternLiteral, pure (Match "[]" [])]
    go n = oneOf [go 0, (\a b -> p (Match "::" [a, b])) <$> go (n - 1) <*> go (n - 1), (\c ps -> p (Match c ps)) <$> upper <*> several 2 (go (n - 1))]

-- | Purpose: a small program with no plan behind it. Most are wrong; the checker must only let through those that run.
wildProgram :: Gen Program
wildProgram = (\body -> [shapes, Show (0, 0) body]) <$> anyWith (pick ["map", "length", "toText", "x", "y"]) (pick ["True", "Red", "Node"]) 3

shapes :: Declaration
shapes = DefineType (0, 0) "Shape" ["a"] [((0, 0), "Red", []), ((0, 0), "Node", [Variable (0, 0) "a", Named (0, 0) "Shape" [Variable (0, 0) "a"]])]

-- | Types the typed generator can aim for.
data Aim = Num | Txt | Boo | Lst Aim | Fun Aim Aim | Rec Aim | Shp Aim
  deriving Eq

-- | Purpose: a program built to be right, using functions, records, choices, lists and local names.
typedProgram :: Gen Program
typedProgram = do
  a <- aim 2
  b <- aim 2
  first <- typed 4 [] a
  second <- typed 4 [("one", a)] b
  result <- aim 1 >>= typed 4 [("one", a), ("two", b)]
  pure [shapes, Define (0, 0) "one" [] first, Define (0, 0) "two" [] second, Show (0, 0) result, Show (0, 0) (e (Var "two"))]

aim :: Int -> Gen Aim
aim 0 = pick [Num, Txt, Boo]
aim n = oneOf [aim 0, Lst <$> aim (n - 1), Fun <$> aim (n - 1) <*> aim (n - 1), Rec <$> aim (n - 1), Shp <$> aim (n - 1)]

-- | Purpose: an expression of a given type. Inputs: size left, names in reach with their types, the type.
typed :: Int -> [(Name, Aim)] -> Aim -> Gen Expr
typed n names want = oneOf (known ++ if n <= 0 then [simplest] else simplest : own ++ anywhere)
  where
    known = concat (replicate 2 [pure (e (Var x)) | (x, t) <- reachable, t == want])
    reachable = [(x, t) | (i, (x, t)) <- zip [0 :: Int ..] names, x `notElem` map fst (take i names)]
    sub = typed (n - 1) names
    simplest = case want of
      Num -> e . Constant . Number . fromIntegral <$> below 20
      Txt -> e . Constant . Text <$> several 3 (pick "abc")
      Boo -> e . Constructor <$> pick ["True", "False"]
      Lst _ -> pure (e (List []))
      Shp _ -> pure (e (Constructor "Red"))
      Rec t -> (\v m -> e (Record [("name", v), ("mark", m)])) <$> typed (n - 1) names t <*> typed (n - 1) names Num
      Fun a b -> do
        x <- newName
        e . Function [x] <$> typed (n - 1) ((x, a) : names) b
    newName = (\i -> "v" ++ show i) <$> below 4
    binary ops a b = (\op l r -> e (Operator op l r)) <$> pick ops <*> sub a <*> sub b
    call f args = foldl (\g x -> e (Apply g x)) (e (Var f)) <$> sequence args
    own = case want of
      Num -> [binary ["+", "-", "*", "/", "%"] Num Num, e . Negate <$> sub Num, aim 1 >>= \t -> call "length" [sub (Lst t)], call "floor" [sub Num], (\r -> e (Field r "mark")) <$> (aim 1 >>= sub . Rec)]
      Txt -> [binary ["&"] Txt Txt, aim 1 >>= \t -> call "toText" [sub t]]
      Boo -> [binary ["and", "or"] Boo Boo, binary ["<", "<=", ">", ">="] Num Num, aim 1 >>= \t -> binary ["==", "!="] t t, call "not" [sub Boo]]
      Lst t -> [e . List <$> several 3 (sub t), binary ["::"] t want, binary ["++"] want want, aim 1 >>= \a -> call "map" [sub (Fun a t), sub (Lst a)], call "keep" [sub (Fun t Boo), sub want]]
      Shp t -> [(\a b -> e (Apply (e (Apply (e (Constructor "Node")) a)) b)) <$> sub t <*> sub want]
      _ -> []
    anywhere =
      [ (\a b c -> e (If a b c)) <$> sub Boo <*> sub want <*> sub want
      , do { t <- aim 1; x <- newName; v <- sub t; e . Let x [] v <$> typed (n - 1) ((x, t) : names) want }
      , do { a <- aim 1; b <- aim 1; f <- newName; x <- newName; v <- typed (n - 1) ((x, a) : filter ((/= f) . fst) names) b; e . Let f [x] v <$> typed (n - 1) ((f, Fun a b) : names) want }
      , do { a <- aim 1; (\f x -> e (Apply f x)) <$> sub (Fun a want) <*> sub a }
      , (\r -> e (Field r "name")) <$> sub (Rec want)
      , do { t <- aim 1; x <- newName; v <- sub (Lst t); none <- sub want; some <- typed (n - 1) ((x, t) : ("others", Lst t) : names) want
           ; pure (e (Case v [(p (Match "[]" []), none), (p (Match "::" [p (Bind x), p (Bind "others")]), some)])) }
      , do { t <- aim 1; x <- newName; v <- sub (Shp t); deep <- typed (n - 1) ((x, t) : names) want; other <- sub want
           ; pure (e (Case v [(p (Match "Node" [p (Bind x), p (Match "Red" [])]), deep), (p Anything, other)])) }
      ]
