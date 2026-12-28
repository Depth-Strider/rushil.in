---
title: Finding the nth prime
summary: Trial division that only tests odd numbers up to the square root, used to find the nth prime.
disciplines: [mathematics, computing]
date: 2026-07-29
tags: [number-theory, primes]
featured: true
cover: { art: primes }
demo: nth-prime
math: true
role: Personal project
year: 2026
stack: [Python]
---

Asks for $n$ and prints the $n$th prime. A number is tested by dividing it by odd numbers only, and only up to its square root: if $x$ had a factor larger than $\sqrt{x}$, it would also have one smaller than $\sqrt{x}$, so nothing past that point needs checking.

The demo above is a JavaScript version of the program below, so it runs in the browser.

## The code

```python
def is_prime(x:int)->bool:
    if x<2:
        return False
    if x%2==0:
        return x==2
    p=3
    while p*p<=x:
        if x%p==0:
            return False
        p+=2
    return True
def nth_prime(n:int)->int:
    if n<1:
        raise ValueError("n must be a positive integer (n >= 1).")
    count = 0
    candidate = 1
    while True:
        candidate+=1
        if is_prime(candidate):
            count+=1
            if count==n:
                return candidate

n=int(input("Enter n: ").strip())
print(f"The {n}th prime is {nth_prime(n)}")
```
