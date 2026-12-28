---
title: Digit-rotation doubler search
summary: A brute-force search for numbers that double when their last digit moves to the front.
disciplines: [mathematics, computing]
date: 2026-07-29
tags: [number-theory, puzzles]
demo: digit-rotation
math: true
role: Personal project
year: 2026
stack: [Python]
---

A number puzzle: find a number that doubles when you take its last digit and put it at the front. The program starts from a big number and counts upwards, printing every match. Small cases can be found by hand, but the smallest answer has many digits, which is where a loop beats paper.

The demo above is a JavaScript version of the program below, so it runs in the browser.

## The code

```python
s=105263157894736840
l=[]
while True:
    s_digits=str(s)
    out_digits = s_digits[-1] + s_digits[:-1]
    out=int(out_digits)
    if out==s*2:
        print(out)
        l.append(out)
    s=s+1
    print(s)
    print(l)
```
