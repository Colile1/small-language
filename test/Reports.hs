-- |
-- File: Reports.hs
-- Purpose: What the web server is told about a program.
-- Author: Colile
module Reports (reports) where

import Data.List (isInfixOf)

import Small (checkOnly, defaultLimits, reportOn)
import Small.Problem (Problem (..))
import Small.Report

-- | (what is tested, whether it holds)
reports :: [(String, Bool)]
reports =
  [ ("values shown before a mistake are kept", shownValues halfway == ["1", "2"] && (place <$> trouble halfway) == Just (3, 6))
  , ("a program that ends has its steps counted", maybe False (> 0) (stepsUsed (go "show 1")) && stepsUsed halfway == Nothing)
  , ("types of the program's own names only", typesFound (checkOnly "double x = x * 2") == [("double", "Number -> Number")])
  , ("checking does not run", trouble (checkOnly "show 1 / 0") == Nothing)
  , ("a mistake inside a ready-made function has no line", (fst . place <$> trouble (go (big ++ "show sum [big, big]"))) == Just 0)
  , ("letters are escaped in JSON", "[\"\\\"a\\\\\\\\\\\\n\\\\\\\"\\\"\"]" `isInfixOf` reportJson (go "show \"a\\\\\\n\\\"\""))
  , ("long output is cut", (\(r, cut) -> cut && map length (shownValues r) == [10004]) (shorten (go "show range 1 5000")))
  , ("many outputs are cut", (\(r, cut) -> cut && length (shownValues r) == 1000) (shorten (go (concat (replicate 1001 "show 1\n")))))
  , ("short output is not cut", not (snd (shorten halfway)))
  ]
  where
    go = reportOn defaultLimits
    halfway = go "show 1\nshow 2\nshow 1 / 0\nshow 4"
    big = "big = 1" ++ replicate 308 '0' ++ "\n"
