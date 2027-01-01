-- |
-- File: Properties.hs
-- Purpose: What must hold for every random program.
-- Author: Colile
module Properties (Result (..), printing, typesHold, runnersAgree) where

import Generate
import Small (check, run)
import Small.Check (Checked)
import Small.Parser (readProgram)
import Small.Printer (printProgram)
import Small.Run.Interpreter (interpret)
import Small.Run.Machine (Limits (..))
import Small.Run.Value (Stop (..))
import Small.Syntax (stripProgram)

-- | Good, not counted (rejected or too long), or bad with the program that shows it.
data Result = Good | Skipped | Bad String

-- | Purpose: printing a program and reading it again gives the same program.
printing :: Int -> Result
printing seed
  | either (const False) ((== program) . stripProgram) (readProgram text) = Good
  | otherwise = Bad (text ++ either show (printProgram . stripProgram) (readProgram text))
  where
    program = generate seed anyProgram
    text = printProgram program

-- | Purpose: a program the checker accepts never fails because of a wrong type or a missing case.
typesHold :: Int -> Result
typesHold seed = case check program of
  Left _ -> Skipped
  Right checked -> same text checked
  where
    program = generate seed wildProgram
    text = printProgram program

-- | Purpose: a program built to be right is accepted, and both runners give the same answer.
runnersAgree :: Int -> Result
runnersAgree seed = either (\why -> Bad (show why ++ "\n" ++ text)) (same text) (check program)
  where
    program = generate seed typedProgram
    text = printProgram program

-- | Purpose: compare the virtual machine with the simple interpreter.
same :: String -> Checked -> Result
same text checked = case (fst <$> run (Limits 200000 20000) checked, interpret 200000 checked) of
  (Left (Broken why), _) -> Bad ("machine: " ++ why ++ "\n" ++ text)
  (_, Left (Broken why)) -> Bad ("interpreter: " ++ why ++ "\n" ++ text)
  (Left OutOfSteps, _) -> Skipped
  (_, Left OutOfSteps) -> Skipped
  (a, b) | a == b -> Good
         | otherwise -> Bad (show a ++ "\n" ++ show b ++ "\n" ++ text)
