---
title: A small orbit integrator in Python
summary: Comparing Euler and Verlet integration on a two-body orbit, and why one drifts while the other keeps its energy.
disciplines: [computing, mathematics]
date: 2026-10-12
tags: [python, physics, numerical-methods]
featured: true
role: Solo project
year: 2026
stack: [Python, NumPy, Matplotlib]
---

Sample fixture entry. A simple orbit, integrated two ways. With the explicit Euler method the planet slowly spirals outwards because each step adds a little energy. The velocity Verlet method is symplectic, so the energy error stays bounded and the orbit closes.

## What it shows

The interesting part is not the code but the plot of total energy over a thousand orbits: one line climbs, the other wobbles around a constant.
