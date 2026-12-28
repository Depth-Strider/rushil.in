---
title: Book recommender
summary: Describe the book you want in your own words and it finds matches using TF-IDF text similarity.
disciplines: [computing]
date: 2025-09-23
tags: [machine-learning, text, tf-idf]
featured: true
cover: { art: ranking }
demo: books
math: true
role: Personal project
year: 2025
stack: [Python, scikit-learn, Tkinter]
---

Takes a short description of the kind of book you want and searches the Google Books API for candidates. It scores each one against your description with TF-IDF and cosine similarity, and shows the best five with a short extract.

The demo above scores books the same way in the browser, on a small shelf stored on this page instead of
live Google Books results.

## The code

```python
import requests
import tkinter as tk
import re
from tkinter import messagebox
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

def clean(text):
    return re.sub(r'[^a-z0-9\s]', '', (text or "").lower())

def fetch_books(query, max_results=15):
    """Return list of (title, authors, combined_text) for each found book."""
    url="https://www.googleapis.com/books/v1/volumes"
    try:
        resp=requests.get(url, params={"q": query, "maxResults": max_results}, timeout=8)
        resp.raise_for_status()
        data=resp.json()
    except Exception as e:

        return []

    books=[]
    for item in data.get("items", []):
        info=item.get("volumeInfo", {})
        title=info.get("title", "Untitled")
        authors_list=info.get("authors") or ["Unknown author"]
        authors=", ".join(authors_list)

        description=info.get("description") or info.get("subtitle") or ""
        extra=[]
        if info.get("publisher"):
            extra.append(info.get("publisher"))
        if info.get("categories"):

            extra.extend(info.get("categories"))
        combined_text=" ".join([title, authors, description] + extra)

        books.append((title, authors, combined_text))
    return books

def recommend(user_description, top_n=5):

    books=fetch_books(user_description, max_results=20)
    if not books:
        return ["No books found (network/API issue or no results)."]


    docs=[clean(user_description)] + [clean(content) for _, _, content in books]

    try:
        vecs=TfidfVectorizer(stop_words="english").fit_transform(docs)

        scores=cosine_similarity(vecs[0:1], vecs[1:]).flatten()
    except Exception as e:

        return ["Text processing error: " + str(e)]


    ranked=sorted(zip(books, scores), key=lambda x: x[1], reverse=True)[:top_n]


    results=[]
    for i, ((title, authors, content), score) in enumerate(ranked, 1):
        snippy=content.strip()
        if len(snippy)>300:
            snippy=snippy[:300].rsplit(" ", 1)[0] + "..."
        results.append(f"{i}. {title} — {authors} ({score*100:.1f}%)\n{snippy}\n")
    return results

def buttonclick():
    user_input=text_entry.get("1.0", tk.END).strip()
    if not user_input:
        messagebox.showinfo("Input needed", "Please describe the kind of book you want.")
        return
    result_box.config(state=tk.NORMAL)
    result_box.delete("1.0", tk.END)
    results=recommend(user_input, top_n=5)
    for r in results:
        result_box.insert(tk.END, r + "\n")
    result_box.config(state=tk.DISABLED)

root=tk.Tk()
root.title("Book Recommender")
tk.Label(root, text="Describe the kind of book you want:").pack(pady=5)
text_entry=tk.Text(root, height=5, width=60)
text_entry.pack(pady=5)
tk.Button(root, text="Recommend Books", command=buttonclick).pack(pady=5)
result_box=tk.Text(root, height=15, width=80, state=tk.DISABLED, wrap=tk.WORD)
result_box.pack(pady=5, padx=5)

root.mainloop()
```
