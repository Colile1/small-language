/**
 * File: first.js
 * Purpose: Lessons 1 to 6: values, names, functions, texts, choosing, and reading mistakes.
 * Author: Colile
 *
 * In "teach", a text is a paragraph and { code } an example. "tests" holds either "shows" (what the program itself
 * must show) or "tries" (expressions the lesson adds, with the answer each must give).
 */
export const first = [
  {
    id: "show",
    title: "Show a value",
    summary: "Make the computer show something.",
    teach: [
      "A program is a list of instructions that the computer reads. The word show makes it show a value.",
      { code: "show \"Hello\"\nshow 3 + 4" },
      "\"Hello\" is a text. A text always stands between double quotes. 3 + 4 is a calculation, so the computer shows its answer, 7.",
      "Multiply with * and divide with /. Each instruction starts at the left edge of its own line.",
    ],
    task: "Show the text \"Good morning\". On the next line, show 6 times 7.",
    start: "show \"Hello\"\n",
    hint: "You need two lines, and both start with show. The second one uses *.",
    answer: "show \"Good morning\"\nshow 6 * 7\n",
    tests: { shows: ["\"Good morning\"", "42"] },
    praise: "You wrote a program that shows a text and a calculation.",
  },
  {
    id: "names",
    title: "Give a value a name",
    summary: "Use a name instead of writing a value again.",
    teach: [
      "With = you give a value a name. After that, the name stands for the value.",
      { code: "price = 15\namount = 4\n\nshow price * amount" },
      "A name starts with a small letter and has no spaces. To join words, start each next word with a capital letter: pricePerDay.",
      "A name keeps its value for the whole program. It cannot change later.",
    ],
    task: "An hour has 60 minutes and a day has 24 hours. Make a name minutesPerDay and work out its value from the two names that are there.",
    start: "minutesPerHour = 60\nhoursPerDay = 24\n\n",
    hint: "Write minutesPerDay = and then the two names with * between them.",
    answer: "minutesPerHour = 60\nhoursPerDay = 24\n\nminutesPerDay = minutesPerHour * hoursPerDay\n\nshow minutesPerDay\n",
    tests: { tries: [["minutesPerDay", "1440"]] },
    praise: "The names now explain what the numbers mean.",
  },
  {
    id: "functions",
    title: "Write a function",
    summary: "Do the same work for many values.",
    teach: [
      "A function takes a value and gives an answer. Put a name for the value between the function's name and the = sign.",
      { code: "double x = x * 2\n\nshow double 5\nshow double 21" },
      "To use the function, write its name, a space and the value. No brackets are needed.",
      "Use brackets when the value is a calculation or is below zero: double (3 + 4) and double (-5).",
    ],
    task: "Write a function toFahrenheit that turns degrees Celsius into degrees Fahrenheit: multiply by 9, divide by 5 and add 32.",
    start: "toFahrenheit c = c\n\nshow toFahrenheit 100\n",
    hint: "Replace the c after the = sign with the whole calculation. It starts with c * 9.",
    answer: "toFahrenheit c = c * 9 / 5 + 32\n\nshow toFahrenheit 100\n",
    tests: { tries: [["toFahrenheit 0", "32"], ["toFahrenheit 100", "212"], ["toFahrenheit (-40)", "-40"]] },
    praise: "One line of yours now works for every temperature.",
  },
  {
    id: "texts",
    title: "Join texts",
    summary: "Build a sentence out of parts.",
    teach: [
      "The sign & joins two texts. The computer adds no spaces, so put them inside the quotes yourself.",
      { code: "greet name = \"Hello, \" & name & \"!\"\n\nshow greet \"Naledi\"" },
      "A number is not a text. The function toText turns it into one.",
      { code: "show \"I am \" & toText 12" },
      "A function can take more than one value. Put a space between them.",
    ],
    task: "Write a function result that takes a name and a mark. result \"Colile\" 72 must give \"Colile: 72\".",
    start: "result name mark = name\n\nshow result \"Colile\" 72\n",
    hint: "Join three parts with &: the name, the text \": \", and the mark turned into a text.",
    answer: "result name mark = name & \": \" & toText mark\n\nshow result \"Colile\" 72\n",
    tests: { tries: [["result \"Colile\" 72", "\"Colile: 72\""], ["result \"Pieter\" 8.5", "\"Pieter: 8.5\""]] },
    praise: "You joined texts and a number into one line.",
  },
  {
    id: "choosing",
    title: "Choose with if",
    summary: "Give a different answer in different cases.",
    teach: [
      "An if asks a question. When the answer is True, it gives the value after then. Otherwise it gives the value after else.",
      { code: "grade mark = if mark >= 50 then \"pass\" else \"fail\"\n\nshow grade 72\nshow grade 48" },
      "Compare with == (equal), != (not equal), <, <=, > and >=. The sign <= means \"less than or equal to\".",
      "Every if needs an else, because there must always be an answer.",
    ],
    task: "A ticket costs 20 for children younger than 12 and 50 for everybody else. Write a function ticket that takes an age and gives the price.",
    start: "ticket age = 50\n\nshow ticket 8\nshow ticket 30\n",
    hint: "Somebody who is exactly 12 pays 50. Which of < and <= fits?",
    answer: "ticket age = if age < 12 then 20 else 50\n\nshow ticket 8\nshow ticket 30\n",
    tests: { tries: [["ticket 8", "20"], ["ticket 11", "20"], ["ticket 12", "50"], ["ticket 30", "50"]] },
    praise: "Your function also gets the edge right: exactly 12.",
  },
  {
    id: "mistakes",
    title: "Read a mistake",
    summary: "Find and fix what is wrong.",
    teach: [
      "Everybody who writes programs makes mistakes. The computer checks your program before it runs, and tells you what it found.",
      "Read a message in this order: the line, then the arrow, then the explanation. The arrow points at the place where the computer noticed the problem.",
      "The computer reports one mistake at a time. After you fix it, the next one may appear. That is progress.",
    ],
    task: "This program has two mistakes. Press Run, read the message and fix them. The program should show \"Total: 60\".",
    start: "first = 25\nsecond = 35\ntotal = first + secnd\n\nshow \"Total: \" & total\n",
    hint: "The first mistake is a spelling mistake. For the second, look at how the lesson about texts turned a number into a text.",
    answer: "first = 25\nsecond = 35\ntotal = first + second\n\nshow \"Total: \" & toText total\n",
    tests: { shows: ["\"Total: 60\""] },
    praise: "You found and fixed two mistakes with the help of the messages.",
  },
];
