-- |
-- File: Report.hs
-- Purpose: Everything there is to say about one program: what it showed, its types, and what went wrong.
-- Author: Colile
module Small.Report (Report (..), tooLong, tooMuchMemory, stopProblem, shorten, reportJson) where

import Small.Json (Json (..), printJson)
import Small.Problem (Problem (..))
import Small.Run.Value (Stop (..))
import Small.Syntax (Name)

data Report = Report
  { shownValues :: [String]          -- ^ also filled when the program stopped halfway
  , typesFound :: [(Name, String)]   -- ^ empty when the program did not pass the checker
  , stepsUsed :: Maybe Int           -- ^ only for a program that ran to its end
  , trouble :: Maybe Problem
  } deriving (Eq, Show)

tooLong, tooMuchMemory :: Problem
tooLong = Problem (0, 0) "The program ran for too long and was stopped." "Check that every function that calls itself has a case where it ends."
tooMuchMemory = Problem (0, 0) "The program needed too much memory and was stopped." "Check for a list or a text that keeps growing."

-- | Purpose: write the end of a run as a problem for the reader.
stopProblem :: Stop -> Problem
stopProblem stop = case stop of
  Mistake problem -> problem
  OutOfSteps -> tooLong
  Broken what -> Problem (0, 0) ("This is a fault in the language, not in your program: " ++ what ++ ".") ""

mostValues, mostLetters :: Int
mostValues = 1000
mostLetters = 10000

-- | Purpose: cut a report to a size a page can show. Output: the report, and whether anything was cut.
shorten :: Report -> (Report, Bool)
shorten report = (report { shownValues = map cut (take mostValues values), typesFound = map (fmap cut) (typesFound report), trouble = cutReason <$> trouble report }, tooBig)
  where
    values = shownValues report
    tooBig = longer mostValues values || any (longer mostLetters) (take mostValues values)
    longer n = not . null . drop n
    cut text = if longer mostLetters text then take mostLetters text ++ " ..." else text
    cutReason problem = problem { reason = cut (reason problem) }

-- | Purpose: write a report as JSON for the web server.
reportJson :: Report -> String
reportJson whole = printJson $ Object
  [ ("shown", Array (map Str (shownValues report)))
  , ("cut", Boolean isCut)
  , ("types", Array [Object [("name", Str name), ("type", Str t)] | (name, t) <- typesFound report])
  , ("steps", maybe Null Whole (stepsUsed report))
  , ("problem", maybe Null problemJson (trouble report))
  ]
  where
    (report, isCut) = shorten whole
    problemJson (Problem (line, column) why how) =
      Object [("line", Whole line), ("column", Whole column), ("reason", Str why), ("fix", Str how)]
