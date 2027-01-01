-- |
-- File: Small.hs
-- Purpose: Public API: check and run a program from its text.
-- Author: Colile
module Small (check, run, runText, reportOn, checkOnly, defaultLimits) where

import Small.Check (Checked (..), checkProgram)
import Small.Check.Types (printTypes)
import Small.Library (libraryFor)
import Small.Parser (readProgram)
import Small.Problem (Problem, explain)
import Small.Report (Report (..), stopProblem)
import Small.Run.Compiler (compile)
import Small.Run.Machine (Limits (..), runCompiled)
import Small.Run.Primitive (builtinTypes)
import Small.Run.Value (Stop)
import Small.Syntax

defaultLimits :: Limits
defaultLimits = Limits 5000000 200000

-- | Purpose: check a program together with the library. A program may define a library name itself; its own one is then used.
check :: Program -> Either Problem Checked
check program = libraryFor program >>= checkProgram builtinTypes . (++ program)

-- | Purpose: run a checked program on the virtual machine. Output: shown values and steps used.
run :: Limits -> Checked -> Either Stop ([String], Int)
run limits checked = let (texts, end) = runShowing limits checked in (,) texts <$> end

-- | Purpose: the same, but keep the values shown before a stop.
runShowing :: Limits -> Checked -> ([String], Either Stop Int)
runShowing limits checked = runCompiled limits (arities checked) (compile checked)

-- | Purpose: check and run a program. Inputs: limits, program text. Output: everything there is to say about it.
reportOn :: Limits -> String -> Report
reportOn limits source = checkThen source $ \checked types ->
  let (texts, end) = runShowing limits checked
  in Report texts types (either (const Nothing) Just end) (either (Just . stopProblem) (const Nothing) end)

-- | Purpose: check a program without running it. The report holds the types of its own definitions.
checkOnly :: String -> Report
checkOnly source = checkThen source (\_ types -> Report [] types Nothing Nothing)

-- | Purpose: check a program and go on with it, or report the first problem.
checkThen :: String -> (Checked -> [(Name, String)] -> Report) -> Report
checkThen source next = either (Report [] [] Nothing . Just) id $ do
  program <- readProgram source
  checked <- check program
  pure (next checked [(n, concat (printTypes [t])) | Define _ n _ _ <- program, Just t <- [lookup n (signatures checked)]])

-- | Purpose: from program text to shown values, or to an explanation for a beginner.
runText :: Limits -> String -> Either String [String]
runText limits source = maybe (Right (shownValues report)) (Left . explain source) (trouble report)
  where report = reportOn limits source
