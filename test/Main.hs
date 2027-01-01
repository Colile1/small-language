-- |
-- File: Main.hs
-- Purpose: Run tests:  tests <random programs per property, 10000 when left out> <which part, all when left out> <first seed>
-- Author: Colile
module Main (main) where

import Control.Monad (unless)
import Data.List (isInfixOf)
import GHC.IO.Encoding (setLocaleEncoding, utf8)
import System.Environment (getArgs)
import System.Exit (die, exitFailure)

import Examples (answers, mistakes)
import Properties
import Reports (reports)
import Small (defaultLimits, runText)

-- | Purpose: run the chosen parts, and fail when anything is wrong. Parts do not depend on each other, so they can run side by side.
main :: IO ()
main = do
  setLocaleEncoding utf8
  arguments <- getArgs
  let (count, which, first) = case arguments of
        [] -> (10000, "all", 1)
        [n] -> (read n, "all", 1)
        [n, part] -> (read n, part, 1)
        n : part : seed : _ -> (read n, part, read seed)
      parts = ("examples", examples) : [(name, tally title (map property [first .. first + count - 1])) | (name, title, property) <- properties]
      chosen = [work | (name, work) <- parts, which `elem` ["all", name]]
  unless (not (null chosen)) (die ("Unknown part. Choose from: all " ++ unwords (map fst parts)))
  results <- sequence chosen
  unless (and results) exitFailure

properties :: [(String, String, Int -> Result)]
properties =
  [ ("printing", "Printed and read again", printing)
  , ("types", "Accepted wild programs that ran", typesHold)
  , ("runners", "Typed programs, both runners equal", runnersAgree)
  ]

-- | Purpose: check everything with a written answer.
examples :: IO Bool
examples = and <$> sequence
  [ report "Programs with a known answer" (length answers) [name ++ ": " ++ show got | (name, source, want) <- answers, let got = runText defaultLimits source, got /= Right want]
  , report "Mistakes with the right message" (length mistakes) [source ++ "\n" ++ show got | (source, wanted) <- mistakes, let got = runText defaultLimits source, either (\m -> not (all (`isInfixOf` m) wanted)) (const True) got]
  , report "Reports for the web" (length reports) [name | (name, False) <- reports]
  ]

-- | Purpose: print how many of a list were right, and what was wrong.
report :: String -> Int -> [String] -> IO Bool
report name total wrong = do
  putStrLn (name ++ ": " ++ show (total - length wrong) ++ " of " ++ show total)
  mapM_ (putStrLn . ("  wrong: " ++)) (take 5 wrong)
  pure (null wrong)

-- | Purpose: count the results of a property and show the first failures.
tally :: String -> [Result] -> IO Bool
tally name results = do
  let count want = length (filter want results)
      bad = [why | Bad why <- results]
  putStrLn (name ++ ": " ++ show (count (\r -> case r of { Good -> True; _ -> False })) ++ " right, " ++ show (length bad) ++ " wrong, " ++ show (count (\r -> case r of { Skipped -> True; _ -> False })) ++ " not counted")
  mapM_ (putStrLn . ("  wrong: " ++)) (take 2 bad)
  pure (null bad)
