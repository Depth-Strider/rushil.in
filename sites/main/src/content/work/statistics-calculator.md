---
title: Statistics calculator
summary: Enter a list of numbers and get the mean, median, quartiles, spread, a frequency table and an outlier check.
disciplines: [mathematics, computing]
date: 2025-09-16
tags: [statistics]
demo: statistics
math: true
role: Personal project
year: 2025
stack: [Python]
---

Every statistic is written out from its definition, with no libraries. It reports the count, range, mean, median, quartiles, IQR, variance and standard deviation, then a frequency table. The outlier check uses the usual fences, $Q_1 - 1.5\,\mathrm{IQR}$ and $Q_3 + 1.5\,\mathrm{IQR}$.

The demo above is a JavaScript version of the program below, so it runs in the browser.

## The code

```python

def mean(data):
    return sum(data) / len(data)

def median(data):
    n = len(data)
    s = sorted(data)
    mid = n // 2
    if n % 2 == 0:
        return (s[mid - 1] + s[mid]) / 2
    else:
        return s[mid]

def quartiles(data):
    s = sorted(data)
    n = len(s)
    mid = n // 2

    if n % 2 == 0:
        lower = s[:mid]
        upper = s[mid:]
    else:
        lower = s[:mid]
        upper = s[mid+1:]

    Q1 = median(lower)
    Q3 = median(upper)
    return Q1, Q3

def variance(data):
    m = mean(data)
    return sum((x - m) ** 2 for x in data) / len(data)

def stddev(data):
    return variance(data) ** 0.5

def freq_table(data):
    counts = {}
    for x in data:
        counts[x] = counts.get(x, 0) + 1
    return counts

def find_outliers(data, Q1, Q3):
    IQR = Q3 - Q1
    lower = Q1 - 1.5 * IQR
    upper = Q3 + 1.5 * IQR
    outliers = [x for x in data if x < lower or x > upper]
    return outliers, lower, upper

def main():
    nums = input("Enter numbers separated by space: ").split()
    data = [float(x) for x in nums]
    n = len(data)

    m = mean(data)
    med = median(data)
    Q1, Q3 = quartiles(data)
    IQR = Q3 - Q1
    var = variance(data)
    sd = stddev(data)
    rng = max(data) - min(data)

    print("n =", n)
    print("Min =", min(data))
    print("Max =", max(data))
    print("Range =", rng)
    print("Mean =", round(m, 4))
    print("Median =", round(med, 4))
    print("Q1 =", round(Q1, 4))
    print("Q3 =", round(Q3, 4))
    print("IQR =", round(IQR, 4))
    print("Variance =", round(var, 4))
    print("Std Dev =", round(sd, 4))

    print("\nFrequencies:")
    ft = freq_table(data)
    for k in sorted(ft.keys()):
        print(k, ":", ft[k])
    outliers, lower, upper = find_outliers(data, Q1, Q3)
    print("\nOutlier check:")
    print("Lower fence =", round(lower, 4))
    print("Upper fence =", round(upper, 4))
    if outliers:
        print("Outliers:", outliers)
    else:
        print("No outliers")

main()
```
