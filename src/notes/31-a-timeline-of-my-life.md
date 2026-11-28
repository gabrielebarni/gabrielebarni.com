---
title: "A timeline of my life"
date: "2026-11-28"
tags:
  - future-of-work
  - governance-and-value
keywords:
  - RAG
  - personal notes
  - AI agents
  - sqlite-vec
  - Ollama
summary: "I gave my agents access to 15 years of notes, asked for a timeline of my life ending at 85, and had a chart in under 30 seconds. The past looks like mine. The dotted years are a projection, drawn from what I actually wrote."
legacy_id: a-timeline-of-my-life
original_ids:
  - a-timeline-of-my-life
related:
  - agents-onboarded-like-employees
  - open-weights-new-linux
---

*This morning I gave some of my agents a very simple prompt: "make a timeline of my life, assume it ends at 85". In less than 30 seconds I had a chart of my whole life.*

## Grounded in my notes

I finally gave some of them MCP access to Evernote, where I've kept 15 years of personal notes, thoughts and IDPs. They can also search the rest of my personal data through a local RAG index I built on my NAS.

Every document is split into small chunks. A model running locally through Ollama turns each chunk into a vector, a numerical fingerprint of its meaning, and those vectors are stored in SQLite with sqlite-vec on the NAS. When an agent gets a question, it first looks up the passages closest in meaning and then answers from those. So it works from what I actually wrote.

## Five lines

This is what came back. Five lines, from self-construction and professional impact to intellectual and philosophical contribution, family and relationships, and freedom and exploration. The lines are solid up to today, age 41, and dotted from there to 85.

<figure class="chart">
<a href="/assets/img/life-timeline.webp"><img src="/assets/img/life-timeline.webp" width="1200" height="1247" alt="Chart of a life from age 0 in 1985 to 85 in 2070, with five lines for self-construction, professional impact, intellectual and philosophical contribution, family and relationships, and freedom and exploration. Lines are solid up to age 41 in 2026 and dotted thereafter." loading="lazy" decoding="async"></a>
<figcaption>Five lines across a life, solid to 41 and dotted from there.</figcaption>
</figure>

It's surprisingly accurate, especially the green Freedom line. I thought it was already at the bottom, but apparently there's a new bottom I'm about to discover soon. The good news is that it's supposed to pick up again around 62.

The solid part looks like my life. The dotted part is only a projection. I keep coming back to how much of that accuracy comes from the agents working against my own notes.

Here you go, future... can't wait to see you.
