/**
 * File: second.js
 * Purpose: Lessons 7 to 12: lists, records, own types, functions that call themselves, and putting it together.
 * Author: Colile
 *
 * The shape of a lesson is explained in first.js.
 */
export const second = [
  {
    id: "lists",
    title: "Work with lists",
    summary: "Do something with every item, or keep only some.",
    teach: [
      "A list holds many values of the same type, between square brackets.",
      { code: "marks = [72, 48, 85]\n\nshow length marks\nshow sum marks" },
      "map uses a function on every item. keep leaves only the items for which a question is True.",
      { code: "double x = x * 2\nbig x = x > 50\n\nshow map double [1, 2, 3]\nshow keep big [72, 48, 85]" },
      "You can also write a small function without a name: fn x -> x * 2 takes x and gives x * 2. Put it in brackets when you hand it to another function.",
    ],
    task: "Write a function passed that takes a list of marks and gives only the marks of 50 and higher.",
    start: "passed marks = marks\n\nshow passed [72, 48, 50, 31]\n",
    hint: "Use keep. It first wants a question, such as (fn mark -> ...), and then the list.",
    answer: "passed marks = keep (fn mark -> mark >= 50) marks\n\nshow passed [72, 48, 50, 31]\n",
    tests: { tries: [["passed [72, 48, 50, 31]", "[72, 50]"], ["passed [10]", "[]"], ["passed []", "[]"]] },
    praise: "Your function works for a list of any length, even an empty one.",
  },
  {
    id: "records",
    title: "Keep facts together",
    summary: "Store several facts about one thing.",
    teach: [
      "A record keeps facts that belong together. Each fact has a name.",
      { code: "learner = {name = \"Naledi\", mark = 48}\n\nshow learner.name\nshow learner.mark + 5" },
      "A dot and a name read one fact.",
      "A function can take a record. It works for every record that has the facts it reads.",
    ],
    task: "A rectangle is a record such as {width = 4, height = 3}. Write a function area that takes one and gives its width times its height.",
    start: "area shape = 0\n\nshow area {width = 4, height = 3}\n",
    hint: "Read the two facts with shape.width and shape.height.",
    answer: "area shape = shape.width * shape.height\n\nshow area {width = 4, height = 3}\n",
    tests: { tries: [["area {width = 4, height = 3}", "12"], ["area {height = 10, width = 2.5, name = \"door\"}", "25"]] },
    praise: "The order of the facts does not matter, and extra facts do no harm.",
  },
  {
    id: "types",
    title: "Make your own type",
    summary: "List the choices, then answer each one.",
    teach: [
      "Sometimes a value is one of a few choices. With type you name the choices. They start with a capital letter.",
      { code: "type Answer = Yes | No | Maybe\n\nreply answer = case answer of\n  | Yes -> \"Good!\"\n  | No -> \"Pity.\"\n  | Maybe -> \"Think about it.\"\n\nshow reply Maybe" },
      "case looks at which choice it is. Each branch starts with | and has an arrow -> before its answer.",
      "If you forget a choice, the program does not start and the message names the one you forgot.",
    ],
    task: "Write a function action for a traffic light: Red gives \"stop\", Orange gives \"slow down\" and Green gives \"go\".",
    start: "type Light = Red | Orange | Green\n\naction light = case light of\n  | Red -> \"stop\"\n\nshow action Red\n",
    hint: "Press Run and read which choice is missing. Add a branch for it, then press Run again.",
    answer: "type Light = Red | Orange | Green\n\naction light = case light of\n  | Red -> \"stop\"\n  | Orange -> \"slow down\"\n  | Green -> \"go\"\n\nshow action Red\n",
    tests: { tries: [["action Red", "\"stop\""], ["action Orange", "\"slow down\""], ["action Green", "\"go\""]] },
    praise: "Every choice has an answer, and the computer checked that for you.",
  },
  {
    id: "again",
    title: "Do it again",
    summary: "Let a function call itself.",
    teach: [
      "To repeat something, a function can use itself on a smaller problem.",
      { code: "sumTo n = if n == 0 then 0 else n + sumTo (n - 1)\n\nshow sumTo 4" },
      "sumTo 4 is 4 + sumTo 3, which is 4 + 3 + sumTo 2, and so on until sumTo 0 gives 0.",
      "Two things are always needed: a case where it ends, and a step that comes closer to that end. Without them the program would never stop, so the computer stops it for you.",
    ],
    task: "Write a function power that takes a number x and a whole number n, and multiplies x by itself n times. power 2 5 is 2 * 2 * 2 * 2 * 2, so 32. power x 0 is 1.",
    start: "power x n = x * n\n\nshow power 2 5\n",
    hint: "When n is 0, the answer is 1. Otherwise it is x times a power with a smaller n: power x (n - 1).",
    answer: "power x n = if n == 0 then 1 else x * power x (n - 1)\n\nshow power 2 5\n",
    tests: { tries: [["power 2 5", "32"], ["power 7 0", "1"], ["power 10 3", "1000"]] },
    praise: "Your function calls itself and knows when to end.",
  },
  {
    id: "inside",
    title: "Look inside a list",
    summary: "Go through a list one item at a time.",
    teach: [
      "A list is either empty, [], or it is a first item and the rest: first :: rest. A case can look at which one it is.",
      { code: "total numbers = case numbers of\n  | [] -> 0\n  | first :: rest -> first + total rest\n\nshow total [5, 10, 20]" },
      "The function answers the empty list directly. For any other list it uses the first item and calls itself on the rest.",
      "The ready-made functions such as sum and map work in the same way.",
    ],
    task: "Write a function count that takes a value and a list, and tells how often the value is in the list.",
    start: "count wanted items = case items of\n  | [] -> 0\n  | first :: rest -> 1 + count wanted rest\n\nshow count 2 [2, 5, 2]\n",
    hint: "Now every item is counted. Add 1 only if first == wanted, and otherwise add nothing. An if after the arrow can choose.",
    answer: "count wanted items = case items of\n  | [] -> 0\n  | first :: rest -> (if first == wanted then 1 else 0) + count wanted rest\n\nshow count 2 [2, 5, 2]\n",
    tests: { tries: [["count 2 [2, 5, 2]", "2"], ["count \"a\" [\"b\", \"a\"]", "1"], ["count True []", "0"]] },
    praise: "It counts numbers, texts and anything else that can be compared.",
  },
  {
    id: "together",
    title: "Put it together",
    summary: "Records, lists, texts and functions in one program.",
    teach: [
      "Large programs are small functions that use each other. Write one, try it with show, and then write the next.",
      { code: "learners = [{name = \"Naledi\", mark = 48}, {name = \"Pieter\", mark = 85}]\n\npassed learner = learner.mark >= 50\n\nshow keep passed learners" },
      "Here passed answers a question about one learner, and keep asks that question about each of them.",
    ],
    task: "Write a function passList that takes a list of learners and gives a list of lines, one for each learner with 50 or more. For Pieter the line is \"Pieter passed with 85\".",
    start: "learners = [{name = \"Naledi\", mark = 48}, {name = \"Pieter\", mark = 85}, {name = \"Colile\", mark = 50}]\n\npassed learner = learner.mark >= 50\n\npassList list = []\n\nshow passList learners\n",
    hint: "First write a function line that turns one learner into a text. Then use map line on the learners that keep leaves over. Put the keep part in brackets.",
    answer: "learners = [{name = \"Naledi\", mark = 48}, {name = \"Pieter\", mark = 85}, {name = \"Colile\", mark = 50}]\n\npassed learner = learner.mark >= 50\nline learner = learner.name & \" passed with \" & toText learner.mark\n\npassList list = map line (keep passed list)\n\nshow passList learners\n",
    tests: {
      tries: [
        ["passList [{name = \"Naledi\", mark = 48}, {name = \"Pieter\", mark = 85}, {name = \"Colile\", mark = 50}]", "[\"Pieter passed with 85\", \"Colile passed with 50\"]"],
        ["passList []", "[]"],
      ],
    },
    praise: "You built a program out of small functions. That was the last lesson; the editor is yours.",
  },
];
