---
title: Global temperatures and investment in spaceflight
summary: A school mathematics study asking whether rising global temperatures go along with more investment in spaceflight, using Pearson's correlation and regression.
disciplines: [mathematics]
date: 2025-04-08
tags: [statistics, correlation, regression, spaceflight, climate]
featured: true
cover: { art: scatter }
math: true
role: Author
year: 2025
stack: [Pearson's r, Linear regression, Min-max normalisation]
links:
  - label: Read the paper
    href: "#reader-title"
paper:
  pdf: /files/global-temperatures-and-spaceflight.pdf
  pages: 15
---

As climate change speeds up, the idea of humans living beyond Earth gets talked about more and
more. This paper asks one question: **as global temperatures rise, does investment in spaceflight
rise with them?**

<div data-figure="spaceflight-timeline"></div>

## Method

I compared the yearly global temperature anomaly with two measures of spaceflight activity:

1. NASA's annual budget from 1959 to 2022, in constant 2020 US dollars.
2. The number of top-tier scientific publications from experiments on the International Space Station.

The variables have very different units, so each was rescaled to lie between 0 and 1 with min-max
normalisation:

$$
x' = \frac{x - x_{\min}}{x_{\max} - x_{\min}}
$$

For each pair I drew a scatter plot with a regression line, then measured the strength of the
relationship with Pearson's correlation coefficient

$$
r = \frac{\sum (x_i - \bar{x})(y_i - \bar{y})}{\sqrt{\sum (x_i - \bar{x})^2 \, \sum (y_i - \bar{y})^2}}
$$

and the coefficient of determination $R^2$.

## Results

<div data-figure="spaceflight-scatter"></div>

| Comparison                                | $r$   | $R^2$ | Regression line        |
| ----------------------------------------- | ----- | ----- | ---------------------- |
| Temperature and NASA's budget             | 0.163 | 0.027 | $y = 0.1126x + 0.4973$ |
| Temperature and ISS top-tier publications | 0.783 | 0.613 | $y = 0.8746x - 0.0856$ |

<figure class="bars" style="--max: 100">
  <ol role="list">
    <li style="--v: 2.7"><span>NASA's budget</span><b>2.7%</b></li>
    <li style="--v: 61.3"><span>ISS top-tier publications</span><b>61.3%</b></li>
  </ol>
  <figcaption>How much of the variation in each goes along with temperature (R², out of 100%).</figcaption>
</figure>

**NASA's budget** shows only a weak positive correlation. Just 2.7% of the variation in the
budget is explained by temperature; politics, world events and decisions by the US Congress matter
far more. Some of the largest budgets come from the coldest years in the data, during the Space
Race.

**Scientific publications from the ISS** show a strong positive correlation: 61.3% of their
variation goes along with the variation in temperature.

## What it means, and what it doesn't

Correlation is not causation. Both quantities have grown over time, and other factors are likely
involved. The results do suggest that climate change may be a growing driver of scientific
interest in space, even if it does not move institutional budgets.

The study has limits that I set out in the paper. The publication counts were read from a NASA bar
chart by measuring bar heights in pixels (about 0.2 publications per pixel), which adds some error.
NASA's budget is not the same as spending on space colonisation. Normalising removes units, so the
regression slopes have no real-world meaning. A stronger follow-up would use exact publication
counts, include private companies such as SpaceX, and use multivariate analysis.

Sources include NOAA Climate.gov, Our World in Data (CSIS Aerospace Security Project), NASA and
UNHCR. The full list is at the end of the paper below.
