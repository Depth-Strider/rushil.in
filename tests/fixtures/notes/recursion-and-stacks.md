---
title: What a stack overflow actually is
summary: Following a recursive function frame by frame to see where the memory goes, and how Python decides when to stop.
disciplines: [computing]
date: 2026-09-15
tags: [python, recursion]
---

Sample fixture entry. Every call to a function pushes a frame. Recursion without a base case pushes frames until Python's recursion limit raises an error.
