---
title: Eigenvalue and eigenvector finder
summary: Type in a square matrix and get its eigenvalues and eigenvectors, solved symbolically with SymPy.
disciplines: [mathematics, computing]
date: 2026-08-14
tags: [linear-algebra, sympy]
featured: true
cover: { art: eigen }
demo: eigenvalues
math: true
role: Personal project
year: 2026
stack: [Python, SymPy]
---

Give it a matrix size and the rows, and it works out the eigenvalues and eigenvectors the way you would on paper. It builds the characteristic polynomial $\det(A - \lambda I)$, solves it for $\lambda$, then finds the null space of $A - \lambda I$ for each eigenvalue. SymPy keeps the answers exact, so fractions and roots stay as they are instead of becoming decimals.

The demo above is a JavaScript version of the same method for 2 × 2 and 3 × 3 matrices, so it runs in
the browser. The original is the Python program below.

## The code

```python
import sympy as sp
sp.init_printing(use_unicode=True)
n = int(input("Matrix size: "))
rows = []
for i in range(n):
    row = [sp.sympify(x) for x in input(f"Row {i+1}: ").split()]
    rows.append(row)
mat = sp.Matrix(rows)
lamby = sp.symbols('λ')
n=mat.shape[0]
charpoly=(mat-(lamby*sp.eye(n))).det()
factor=charpoly.factor()
eigenvalues=sp.solve(charpoly,lamby)
for lam in eigenvalues:
    eigspace = (mat - lam * sp.eye(n)).nullspace()
    print(f"λ = {lam}")
    print("Eigenvalue:")
    sp.pprint(eigspace)
```
