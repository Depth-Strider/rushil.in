---
title: Running AI on my own PC
summary: How I went from 50 to over 500 tokens a second on one gaming PC, and why I now use local models for most things.
disciplines: [computing]
date: 2026-12-29
tags: [local-ai, llm, hardware, privacy]
---

I have always cared about privacy, and AI that runs on my own hardware with no usage limits was the holy grail for me.
Nothing I type leaves the room, and nobody counts my messages. When I got my gaming PC, I could finally try it.

## The machine

- Graphics card: NVIDIA RTX 5080, with 16 GB of video memory
- Memory: 32 GB of RAM

## First setup: Ollama and Open WebUI

I started with [Ollama](https://ollama.com/) to run the model and [Open WebUI](https://openwebui.com/) as the chat window
in front of it. The model was Google's [Gemma 4 26B A4B](https://lmstudio.ai/models/google/gemma-4-26b-a4b). It worked, but
it only gave me about 50 tokens a second. A token is a piece of a word, so that is roughly 35 to 40 words a second.

## Second setup: Basalt and Qwen4

Then I heard about [Basalt](https://basaltllm.com/engine/), an open-source inference engine written only for NVIDIA's newest
generation of cards, the RTX 50 series. I combined it with Alibaba's
[Qwen4 35B A3B](https://contabo.com/blog/what-is-qwen4/).

On average I got 220 tokens a second, with a context of around 550,000 tokens. The context is how much text the model can
keep in mind at once. The price was memory: it filled all 16 GB of video memory and all 32 GB of RAM.

## Why a 35 billion parameter model fits

On paper this model is far too big for my card. Two things make it work.

1. **Only part of the model works at a time.** "35B A3B" means 35 billion parameters in total, but only about 3 billion are
   active for each token. The model is split into many small "experts", and for every token it picks a few of them.
2. **Basalt splits the model across both kinds of memory.** It keeps the experts that are used most on the graphics card and
   the rest in normal RAM. It also stores them in a compact 4-bit format. That is why my RAM fills up as well.

## Now: Glimmer 1.5, my first dense model

My main model now is Meta's [Muse Glimmer 1.5](https://dev.to/paullovelace/meta-muse-glimmer-15-is-live-30b-open-model-1m-context-and-the-22-gib-local-math-4cgp),
with 30 billion parameters. It is the first dense model I have used as my main one. Dense means there are no experts to
choose from: every parameter works on every token.

To fit it on my card I use a 2.5-bit quant. Quantising means storing each parameter with fewer bits, so the model gets
smaller but loses a little precision. At 2.5 bits, 30 billion parameters take up roughly 9 GB instead of about 60 GB at
the usual 16 bits. That leaves room in my 16 GB for the context.

It is a great model for coding and for agents. I get 130 tokens a second on prose, over 500 on code, and a context of
450,000 tokens.

<figure class="bars" style="--max: 540">
  <ol role="list">
    <li style="--v: 50" class="is-start"><span>Ollama with Gemma 4 26B A4B</span><b>50 tokens/s</b></li>
    <li style="--v: 220"><span>Basalt with Qwen4 35B A3B</span><b>220 tokens/s</b></li>
    <li style="--v: 130"><span>Basalt with Glimmer 1.5, prose</span><b>130 tokens/s</b></li>
    <li style="--v: 500"><span>Basalt with Glimmer 1.5, code</span><b>over 500 tokens/s</b></li>
  </ol>
  <figcaption>Speeds when writing an answer, measured on my PC. The model changed as well as the engine, so this compares whole setups.</figcaption>
</figure>

Code comes out so much faster than prose because Basalt runs a small helper model that guesses the next tokens ahead of
the big one. Code is predictable, so most guesses are right. Prose is not.

## Dense or MoE?

Models split into experts are called MoE, short for mixture of experts. My rule so far: MoE is good if you have low specs,
because only a small part of the model works at a time. Dense is good for quality.

## What I use it for

Now I run [OpenClaw](https://www.techradar.com/pro/what-is-openclaw), an agent that can carry out tasks on the computer,
and everything runs locally. I give it the mundane jobs I would hate doing: sorting files, installing things, and so on.

## What went wrong, and what surprised me

It did not work first time. I downloaded the wrong files more than once and fought with settings that were not configured
properly. Each time I learned how to fix it.

What surprised me most is how capable local models have become. I now use them as my main AI. Researching models and tuning
my setup has turned into a hobby, and I like comparing results with other people on Reddit.

## Sources

- [Basalt engine](https://basaltllm.com/engine/), and [Basalt explained](https://hoangyell.com/basalt-blackwell-inference-explained/) by HoangYell (how it splits a model between video memory and RAM, and its helper model)
- [Meta Muse Glimmer 1.5 is live](https://dev.to/paullovelace/meta-muse-glimmer-15-is-live-30b-open-model-1m-context-and-the-22-gib-local-math-4cgp), DEV Community, and [Muse Glimmer 1.5](https://akitaonrails.com/en/2026/12/19/muse-glimmer-1-5-the-new-king-of-local-open-weight-models/) by Akita on Rails (dense, 30 billion parameters)
- [What is Qwen4?](https://contabo.com/blog/what-is-qwen4/), Contabo (what 35B and A3B mean)
- [Gemma 4 26B A4B](https://lmstudio.ai/models/google/gemma-4-26b-a4b), LM Studio
- [What is OpenClaw?](https://www.techradar.com/pro/what-is-openclaw), TechRadar
