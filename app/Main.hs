-- |
-- File: Main.hs
-- Purpose: Command line: small run <file> | small types <file> | small report <run or check>
-- Author: Colile
module Main (main) where

import GHC.IO.Encoding (setLocaleEncoding, utf8)
import System.Environment (getArgs)
import System.Exit (die, exitFailure)
import System.IO (hPutStr, hSetEncoding, stderr, stdin, stdout)

import Guard (guarded)
import Small (checkOnly, defaultLimits, reportOn)
import Small.Problem (explain)
import Small.Report (Report (..), reportJson)

-- | Purpose: read the command, run it and print the result.
main :: IO ()
main = do
  setLocaleEncoding utf8
  mapM_ (`hSetEncoding` utf8) [stdin, stdout, stderr]
  arguments <- getArgs
  case arguments of
    ["run", path] -> readFile path >>= \source -> printReport source shownValues (reportOn defaultLimits source)
    ["types", path] -> readFile path >>= \source -> printReport source (map (\(name, t) -> name ++ " : " ++ t) . typesFound) (checkOnly source)
    ["report", "run"] -> getContents >>= sendReport . reportOn defaultLimits
    ["report", "check"] -> getContents >>= sendReport . checkOnly
    _ -> die "Usage: small run <file>  or  small types <file>"

-- | Purpose: print the wanted lines of a report, then the problem if there is one.
printReport :: String -> (Report -> [String]) -> Report -> IO ()
printReport source wanted report = do
  mapM_ putStrLn (wanted report)
  mapM_ (\problem -> hPutStr stderr (explain source problem) >> exitFailure) (trouble report)

-- | Purpose: print a report as JSON for the web server, which allows a little more time than this.
sendReport :: Report -> IO ()
sendReport report = guarded 4 (reportJson . Report [] [] Nothing . Just) (reportJson report) >>= putStrLn
