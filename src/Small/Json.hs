-- |
-- File: Json.hs
-- Purpose: Write JSON, the format the web server reads.
-- Author: Colile
module Small.Json (Json (..), printJson) where

import Data.List (intercalate)
import Numeric (showHex)

data Json = Null | Boolean Bool | Whole Int | Str String | Array [Json] | Object [(String, Json)]

-- | Purpose: write a value on one line.
printJson :: Json -> String
printJson json = case json of
  Null -> "null"
  Boolean b -> if b then "true" else "false"
  Whole n -> show n
  Str s -> quoted s
  Array items -> "[" ++ intercalate "," (map printJson items) ++ "]"
  Object fields -> "{" ++ intercalate "," [quoted name ++ ":" ++ printJson value | (name, value) <- fields] ++ "}"

quoted :: String -> String
quoted s = "\"" ++ concatMap escape s ++ "\""
  where
    escape c
      | c `elem` "\"\\" = ['\\', c]
      | c < ' ' = "\\u" ++ replicate (4 - length (hex c)) '0' ++ hex c
      | otherwise = [c]
    hex c = showHex (fromEnum c) ""
