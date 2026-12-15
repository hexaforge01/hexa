# Hexa language guide

Use a new line for each statement. A semicolon can separate statements on one line. Start block contents on a new line and close the block with `end`. Spaces help readers see the structure. Use `#` or `//` to start a comment.

## Names and values

Names use English letters, digits and underscores. They cannot start with a digit. Names are case-sensitive.

```text
set score = 8
set score = score + 1
keep goal = 10
say score
say score == goal
```

`set` updates the nearest visible variable or creates it in the current scope. Each block and each loop iteration gets a new scope. `keep` creates a constant, including its nested values. Reassigning a constant is an error.

| Type | Example |
| --- | --- |
| number | `3.5`, `-1`, `1.2e3` |
| string | `"Hello"`, `"a\\nb"` |
| boolean | `true`, `false` |
| array | `[1, "two", false]` |
| dictionary | `{"red": 3, "blue": 7}` |

Strings use double quotes. Write `\n` for a line break, `\t` for a tab, `\"` for a quote and `\\` for a backslash.

## Input and output

```text
ask name "Name? "
set price = num(ask("Price? "))
say name + " owes " + price
```

`ask` reads a line as text. `say` prints one value and a line break. `num` accepts a number or numeric text. Conversion fails on invalid text.

## Expressions

From tightest to loosest, operators are indexing and calls, power `**`, unary `+` `-` `!`, multiplication `*` division `/` remainder `%`, addition `+` subtraction `-`, numeric ordering `< <= > >=`, equality `== !=`, `not`, `and`, then `or`. Power groups from the right. Use parentheses for clarity.

- Numbers use double precision. Order comparisons require numbers.
- `+` joins text when either side is a string. Otherwise both sides must be numbers.
- Arrays and dictionaries compare by content. `true == 1` is false.
- Conditions must be booleans. `and` and `or` skip the right side when the left side settles the result.
- `-2 ** 2` gives −4. `(-2) ** 2` gives 4. `-8 % 3` gives −2.

## Conditions and loops

```text
for n in range(1, 7)
    if n % 2 == 0
        say "even"
    else if n == 3
        say "three"
    else
        say n
    end
end
```

`for` visits a snapshot of an array, a string's Unicode code points or a dictionary's sorted keys. The loop variable is local. `repeat` evaluates a non-negative whole number once. `while` tests a boolean before each iteration. `break` exits the nearest loop. `continue` starts its next iteration.

```text
set count = 3
while count > 0
    say count
    set count = count - 1
end
repeat 2
    say "Go!"
end
```

## Collections

```text
set scores = [10, 20, 20]
add 30 to scores
remove 20 from scores
set scores[0] = 15
say scores               # [15, 20, 30]

set teams = {"red": scores}
set teams["red"][1] = 25
set teams["blue"] = [7, 9]
say scores[1]            # 20
say teams["red"][1]      # 25
```

Arrays use whole-number indexes starting at zero. Out-of-range indexes raise an error. `remove` deletes the first matching item if present. `add` and `remove` take a named mutable array. Dictionaries require unique string keys. Setting a final key creates or replaces that entry. Intermediate keys must exist. Assignment, loop variables and function arguments have value semantics.

## Functions

```text
define factorial(n)
    if n <= 1
        return 1
    end
    return n * factorial(n - 1)
end

say factorial(5)         # 120
```

Define each function at the top level before calling it. Every call must return a value. Use a call in an expression such as `say factorial(5)`. Functions see their local variables and globals. They cannot read another function's locals.

## Built-in reference

| Call | Result |
| --- | --- |
| `num(x)`, `text(x)`, `type(x)` | A number, printable text or the type name |
| `size(x)` | Item count or UTF-8 byte count for strings |
| `len(x)` | Item count or Unicode code point count for strings |
| `range(stop)`, `range(start, stop, step)` | Whole numbers up to an excluded stop. The default start is 0 and step is 1. Use a negative step to count down. |
| `sum(items)`, `min(a, b)`, `max(a, b)` | Numeric sum, smaller value or larger value |
| `abs(x)`, `sqrt(x)` | Absolute value or non-negative square root |
| `floor(x)`, `ceil(x)`, `round(x)` | Round down, up or nearest with ties away from zero |
| `lower(s)`, `upper(s)` | Change ASCII letter case |
| `split(s, separator)`, `join(items, separator)` | Split text or join printable values. An empty separator splits into code points. |
| `contains(x, value)`, `reverse(x)` | Find a substring or array item, or return a reversed copy of text or an array |
| `has(d, key)`, `keys(d)`, `values(d)` | Test a key, list sorted keys or list the values in the same order |

## Earlier syntax

Older programs can use `let`, `const`, `show(...)`, braces, assignment, `!`, `&&` and `||`. End legacy statements with semicolons.

```text
let x = 2;
const base = 10;
if (x < base) { x = x + 1; show(x); }
```

## Runtime limits

Both engines cap recursion at 128 active function calls and ranges at one million items. The playground uses a fresh worker per run. It limits active time to about six seconds, excluding time spent waiting for a reply. It also limits source and output to 150,000 UTF-16 code units each, source to 60,000 tokens, execution to two million interpreter steps, and collection size, nesting and cumulative allocation. Large programs may hit a limit before reaching a range or call-depth cap. Use Stop to interrupt a program.

The engines use the host's numeric routines and have different resource limits. Extremely small floating-point values, rounding near a boundary, invalid input and very deep expressions can behave differently. The shared tests cover common cases and regressions.
