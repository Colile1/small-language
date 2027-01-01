-- |
-- File: Guard.hs
-- Purpose: Stop a program that takes too much time or memory, with a message instead of a crash.
-- Author: Colile
module Guard (guarded) where

import Control.Exception (AsyncException (HeapOverflow, StackOverflow), evaluate, handleJust)
import Data.Maybe (fromMaybe)
import System.Timeout (timeout)

import Small.Problem (Problem)
import Small.Report (tooLong, tooMuchMemory)

-- | Purpose: work out a text completely within the limits. The limit on memory is set in small-language.cabal.
-- Inputs: seconds allowed, what to write when it is stopped, the text. Output: the text, or the other one.
guarded :: Int -> (Problem -> String) -> String -> IO String
guarded seconds stopped text = handleJust memory (pure . stopped) $
  fromMaybe (stopped tooLong) <$> timeout (seconds * 1000000) (text <$ evaluate (length text))
  where
    memory problem = case problem of
      HeapOverflow -> Just tooMuchMemory
      StackOverflow -> Just tooMuchMemory
      _ -> Nothing
