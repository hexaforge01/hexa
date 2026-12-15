// Each example has its own local draft.
const examples=[
  ['main','Fibonacci sequence',`# Welcome to Hexa!
say "Hello, Hexa!"

# Generate Fibonacci numbers
define fibonacci(n)
    set a = 0
    set b = 1
    set sequence = []

    repeat n
        add a to sequence
        set next = a + b
        set a = b
        set b = next
    end

    return sequence
end

say "Fibonacci sequence:"
say fibonacci(10)`],
  ['hello','Hello, world',`# Edit the name and press Run
set name = "World"
say "Hello, " + name + "!"`],
  ['input','Interactive greeting',`ask name "What's your name? "
say "Welcome to Hexa, " + name + "!"

ask year "What year were you born? "
set age = 2030 - num(year)
say "In 2030 you turn " + age + "."`],
  ['grades','Grade calculator',`keep scores = [86, 90, 100, 96]
set average = sum(scores) / size(scores)
say "Average: " + average

if average >= 90
    say "Grade A"
else if average >= 80
    say "Grade B"
else
    say "Keep practicing!"
end`],
  ['fizzbuzz','FizzBuzz',`for i in range(1, 21)
    if i % 15 == 0
        say "FizzBuzz"
    else if i % 3 == 0
        say "Fizz"
    else if i % 5 == 0
        say "Buzz"
    else
        say i
    end
end`],
  ['factorial','Recursive factorial',`define factorial(n)
    if n <= 1
        return 1
    end
    return n * factorial(n - 1)
end

for n in range(1, 8)
    say n + "! = " + factorial(n)
end`],
  ['collections','Arrays and dictionaries',`set team = {"red": [8, 9], "blue": [7, 8]}
set team["blue"][0] = 10
set team["green"] = [6, 9]

for color in team
    say upper(color) + " scored " + sum(team[color])
end`],
  ['words','Word counter',`ask line "Type a few words: "
set counts = {}
for word in split(lower(line), " ")
    if word == ""
        continue
    end
    if not has(counts, word)
        set counts[word] = 0
    end
    set counts[word] = counts[word] + 1
end

for word in counts
    say word + " × " + counts[word]
end`]
];
const guide=[
  ['First program','Write one command per line. Use # for comments. Text goes inside double quotes. Start a block on a new line and finish it with end. Indent with four spaces to make your code easier to read.',examples[1][2]],
  ['Variables and constants','set creates a name or updates the nearest visible variable. keep creates a constant. Each block gets its own local names. Values can be numbers, strings, booleans, arrays or dictionaries.',`keep tax = 0.1
set price = 50
set price = price + price * tax
say "Total: " + price`],
  ['Input and output','say prints one value per line. ask waits for a line of text in the Output panel. Use num to convert text into a number, text for the reverse and type to check a value.',`ask name "Your name? "
ask age "Your age? "
say name + " turns " + (num(age) + 1) + " next."`],
  ['Math and comparisons','Use +, -, *, /, % for remainder and ** for powers. Compare with ==, !=, <, <=, > or >=. Combine true and false values with and, or and not. Parentheses group expressions. Use abs, sqrt, floor, ceil, round, min and max for calculations.',`say 2 ** 3
say 17 % 5
say sqrt(49)
say max(7, 3)
say 5 > 2 and not false`],
  ['Decisions','An if condition must give true or false. Add else if for more tests and else for a fallback.',examples[3][2]],
  ['Loops and ranges','repeat runs a fixed number of times. while runs as long as a condition stays true. for visits each item in a snapshot. range excludes the stop value and accepts an optional step. break exits the nearest loop. continue skips to the next iteration.',`repeat 2
    say "Ready?"
end
for n in range(5, 0, -1)
    say n
end
set x = 0
while x < 3
    set x = x + 1
    say x
end`],
  ['Functions','Declare functions at the top level, before you call them. Call them inside expressions and return a value on every path. Parameters are local copies. Functions can access globals. Recursion allows up to 128 nested calls.',examples[5][2]],
  ['Arrays','Indexes start at 0. Use add and remove with a variable name. remove deletes the first match. Copying an array or dictionary keeps later updates independent. Use sum on numbers, contains to test membership and reverse to flip order.',`set list = [10, 20, 30]
add 40 to list
remove 20 from list
set list[0] = 15
say list
say sum(list)
say contains(list, 40)`],
  ['Dictionaries','Use strings as keys. Set a key to insert or replace a value. has checks if a key exists. keys and values follow sorted key order. size counts entries. You can combine arrays and dictionaries.',examples[6][2]],
  ['Strings','Use + to join text. size counts UTF-8 bytes. len and indexing use Unicode code points. upper and lower change English letters. split, join, contains and reverse work on text. Escape a quote with \\" or insert a newline with \\n.',`set words = split("one two three", " ")
say join(words, " / ")
say reverse("Hexa")
say "Hexa"[0]
say len("Hello!")`],
  ['Older Hexa syntax','Existing programs can use let, const, show, braces and semicolons. The logical operators &&, || and ! work too.',`let x = 3;
if (x > 2) {
    show("Yes");
}`],
  ['Running and sharing','Programs run in a worker on this device. Stop cancels a run. The playground limits code size, steps, output, memory use and active time. Time waiting for input is excluded. Each example has a separate local draft. A shared link contains the code itself. Anyone with the link can read it.']
];
if (typeof module!=='undefined') module.exports=examples;
