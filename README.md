# Hexa 0.1.0

[Open the Hexa Playground](https://hexaforge01.github.io/hexa/) · [Language guide](LANGUAGE.md) · [Example program](main.hexa)

Hexa is a small interpreted language with English commands and explicit block endings. Write a program in a `.hexa` file or try it in the browser.

```text
keep scores = [86, 90, 100, 96]
set average = sum(scores) / size(scores)
say "Average: " + average

if average >= 90
    say "Grade A"
else
    say "Keep practicing!"
end
```

## Run the C++ interpreter

A C++17 compiler and the standard library are enough.

```sh
g++ -std=c++17 -O2 -Wall -Wextra -pedantic main.cpp -o hexa
./hexa --version
./hexa main.hexa
./hexa examples/collections.hexa
```

## Run the website locally

```sh
make serve
```

Open [localhost on port 8000](http://127.0.0.1:8000). Use an HTTP server so the browser can start the interpreter worker. No build step, dependencies, API keys or server-side code execution are needed. A static host can serve the contents of `dist/` from the root or a subdirectory.

- Press **Ctrl + Enter** or **⌘ + Enter** to run or stop a program.
- Enter replies to `ask` directly in the Output panel.
- Choose from eight examples or open a local file. Download a copy to keep a backup.
- The editor stores drafts in local browser storage. The share link contains a readable copy of the source encoded in its fragment. Keep private information out of shared programs.
- The default Fibonacci example runs automatically. Shared and imported code waits for Run.

## Check a change

Use Make, a C++17 compiler, Python 3 and Node.js 20 or later.

```sh
make test
```

The test suite runs 121 cases in each engine, then checks eight examples in both engines and four browser limits. Python and Node use their standard libraries only. The browser engine is a separate JavaScript implementation, so run the shared cases after any language change.

| File | Purpose |
| --- | --- |
| `main.cpp` | Native lexer, parser, evaluator and command-line entry point |
| `dist/hexa.js` | Browser interpreter with resumable input |
| `dist/worker.js` | Isolates a running program from the editor |
| `dist/app.js` | Editor, output, local drafts and sharing |
| `dist/content.js` | Examples and searchable help |
| `test_hexa.py` | Input, output and error fixtures for both engines |
| `tests/examples.js` | Runs the examples and checks browser limits |

## What's new since 0.0.6

- Dictionaries, nested updates, string indexing and iteration over strings and keys.
- Powers, remainders, scientific notation and ranges with a step.
- New math, text and collection functions. Higher precision for large integers and fractions.
- Fixed loop state after returning from a function and improved error line numbers.
- Added the browser playground, shared test suite and language guide.

## Scope

Hexa 0.1.0 runs one source file at a time. It does not implement imports, classes, user-defined types, a native-code compiler or an interactive command-line REPL. Programs can use numbers, text, booleans, arrays and dictionaries. The browser imposes limits described in the [guide](LANGUAGE.md#runtime-limits). The native interpreter has no wall-clock or memory quota. Run trusted files locally and use appropriate process isolation for untrusted input.

## Publishing

[GitHub Pages](https://hexaforge01.github.io/hexa/) serves the playground from the root of the [gh-pages branch](https://github.com/hexaforge01/hexa/tree/gh-pages). The development files live in `dist/` on `main`.

Run `make test` before publishing a new version. To publish, copy the contents of `dist/` to the root of `gh-pages`, keep `.nojekyll`, then commit and push that branch. A push to `main` runs the tests only.
