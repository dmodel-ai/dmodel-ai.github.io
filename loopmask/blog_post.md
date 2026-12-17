---
title: 'LoopMask: Frontier Agents Find a Better Algorithm for Circuit Discovery'
author: 'David Cao^\*^, Shaurya Jain, Alex Sanchez-Stern^†^<br><span class="author-note">\* Core contributor &nbsp; † Senior contributor<br>✉ Correspondence: <a href="mailto:info@dmodel.ai">info@dmodel.ai</a></span>'
bibliography: all.bib
link-citations: true
# The abstract, kept out of the page for now:
# abstract: |
#  In mechanistic interpretability, circuits -- small subgraphs of a model's computational graph that carry out specific computations -- explain part of a model's behavior. Current circuit-discovery methods, however, either require manual analysis or are automated methods that cannot consistently find sparse and accurate circuits. We therefore ask whether frontier coding agents can discover circuits on their own. We find that the strongest-performing agents converge on a shared algorithm (whose circuits are 38% sparser than those of the best prior automated method, Edge Pruning, among circuits that pass the accuracy floor), which we call LoopMask: a learned mask is applied to each node and edge of the model, refined by repeatedly dropping a node and re-tuning the remaining edges, and the result is the circuit. We find that the best agents outperform EAP-IG and Edge Pruning, and their extra steps on top of LoopMask find sparser circuits, but because we only consider circuits that pass the accuracy floor, and LoopMask fails the floor more often than the agents, LoopMask achieves a higher sparsity score. We further introduce CircuitBench, which measures how well frontier agents can find and improve on circuit-discovery algorithms, and find that the best mean score (circuit sparsity over nodes and edges, gated on circuit accuracy) rose from 0.331 to 0.598 across 2026 releases, with open-weight models trailing the frontier by four to four and a half months. Together, we conclude that frontier agents can discover new algorithms for finding sparse, accurate circuits almost entirely on their own.
---

::: summary
The best frontier coding agents converge on a new circuit-discovery algorithm, **LoopMask**, which finds [**[38% smaller]{.accent}**](#agentic-circuit-discovery) circuits than the best prior automated methods. We release LoopMask and introduce **CircuitBench**, a benchmark for how well agents discover and improve on circuit-discovery algorithms.
:::

<p class="codelink"><svg class="gh" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z"/></svg> <strong>LoopMask Code:</strong> <a href="https://github.com/dmodel-ai/loopmask_circuits">https://github.com/dmodel-ai/loopmask_circuits</a></p>


::: interactive
# Interactive {.unnumbered #interactive}

```{=html}
<div class="snip" id="snip">

<p id="intro"></p>
<div class="tabs" role="tablist" aria-label="Choose a board">
  <button role="tab" id="tab-simple" aria-selected="true">Your puzzle</button>
  <button role="tab" id="tab-agent" aria-selected="false">The agent's circuit</button>
</div>
<p id="task"></p>
<div id="board"><svg id="svg" role="group" aria-label="Circuit board"></svg><button id="big" hidden aria-label="Watch the agent prune it"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M40 30Q40 25 44 28L71 47Q75 50 71 53L44 72Q40 75 40 70Z"/></svg></button><div id="tip"></div></div>
<section id="replay" hidden>
  <p id="cap"></p><p id="note"></p>
  <div class="row"><button class="go" id="play">Pause</button><button id="prev">Back a step</button><button id="next">Next step</button><button id="done">Skip to the end</button></div>
  <svg id="trace" aria-hidden="true"></svg>
  <input type="range" id="scrub" min="0" value="0" aria-label="Step in the agent's run">
</section>
<p id="say" role="status"></p>
<p id="nudge" hidden>This board has 27 wires. The agent's board had 5,633, and it wrote its own tools to search it. <button id="go">See what it did</button></p>
<div class="stats">
  <div id="s-acc"><small>Accuracy</small><b id="acc">…</b><div class="bar"><i id="accbar"></i><u style="left:90%"></u></div><small id="accsub"></small></div>
  <div id="s-sp"><small>Sparseness</small><b id="sp">…</b><div class="bar"><i id="spbar"></i></div><small id="spsub"></small></div>
  <div id="s-sc"><small>Score</small><b id="sc">…</b><div class="bar"><i id="scbar"></i><u id="best"></u></div><small id="scsub"></small></div>
</div>
<div class="row" id="tools"><button class="go" id="watch" hidden>Watch the agent again</button><button id="undo">Undo</button><button id="reset">Start over</button></div>
<section id="misses" style="margin-top:32px"><h2 id="mh">What it gets wrong</h2><div class="miss" id="miss"></div></section>
<details><summary>How the numbers work</summary>
<p>Switching something off doesn't remove it. It sends its average signal instead of its real one, so it no longer says anything about the input in front of it. A node with nothing coming in or nothing going out is switched off for you.</p>
<p>Accuracy is the share of 250 test inputs where all ten output digits are right. The agents were graded on 10,000; these 250 are a random sample of those, so the number here can be a few points off the official one. Sparseness is higher the fewer parts and wires are left on. The score is the sparseness if accuracy is above 90%, and 0 if it isn't. Otherwise these are the same rules the agents were graded by, run live in your browser.</p></details>
</div>
```
:::

# Introduction

One of the central goals of mechanistic interpretability is to understand what specific nodes of a model do, so that we can explain the model's behavior and determine where to intervene. For instance, we want to be able to say with confidence, 'these five heads and these two MLP blocks are responsible for a particular reward-hacking behavior', and then ablate those nodes to remove that behavior. We call such a group of nodes a **circuit**: a small subgraph of the model's computational graph (a directed acyclic graph, or DAG) that performs a specific task [@olah2020zoom]. The nodes of a circuit can be defined at different levels of granularity, from attention heads and MLP blocks to individual neurons or features learned by sparse autoencoders (SAEs) [@bricken2023monosemanticity; @cunningham2024sparse] or transcoders [@dunefsky2024transcoders].

Prior work has extensively studied circuit discovery. For instance, in GPT-2 small [@radford2019language], researchers have found circuits for indirect object identification [@wang2023interpretability], for gender bias in pronoun prediction [@chintam2023identifying], and, in a small encoder-decoder transformer, for string-edit operations such as sequence reversal [@mondorf2025circuit].

Circuits can be found either manually or with automated methods. Manual analyses typically combine causal interventions on the model's nodes, such as ablations and patching methods (activation patching [@meng2022locating; @vig2020investigating], attribution patching [@nanda2023attribution], and path patching [@goldowskydill2023localizing]), with observational tools such as direct logit attribution (DLA) and the logit lens [@nostalgebraist2020logitlens], as well as weight-based analyses of each head's QK and OV circuits and of the Q/K/V composition between heads [@elhage2021mathematical]. On the other hand, automated methods like ACDC [@conmy2023towards], EAP-IG [@hanna2024faith], and Edge Pruning [@bhaskar2024finding] apply greedy, attribution-based, or learned-mask methods to more efficiently discover circuits.

As frontier models improve and agents become more capable of complex reasoning, we aim to explore whether agents themselves are able to find circuits that are both small and faithful, and whether, in doing so, they find better methods for circuit discovery.

::: claimbox
In this blog post, we demonstrate that frontier agents can discover a new algorithm that finds sparser circuits than current automated methods, at the same accuracy.
:::

We therefore define five classes of circuits, and give a frontier coding agent only a model's weights and a circuit specification. We find that the best frontier agents converge on the same new algorithm, which imposes learned masks on each node and edge of the model, updated by repeatedly dropping the least-damaging node and re-tuning the remaining edges. Run as a fixed script, this algorithm finds circuits that score higher than those of EAP-IG and Edge Pruning [@bhaskar2024finding], two standard automated methods. The agents' extra steps on top of it find sparser circuits, but because we only consider circuits that pass the accuracy floor when comparing circuit sizes, and LoopMask fails the floor more often than the agents, LoopMask achieves a higher sparsity score. We further build a benchmark of such problems and find that scores rose quickly across 2026 model releases, while open-weight models trail frontier models by several months.

::: namebox
We call the agents' algorithm **[LoopMask]{.accent}**, and introduce our benchmark **[CircuitBench]{.accent}**.
:::

# Preliminaries

## Circuits

A circuit is a connected sub-component of the full model that is responsible for performing a specific computation. We can think of the full model as a directed acyclic graph (DAG) of nodes, where the nodes are either attention heads (Q/K/V) or entire MLP/MoE blocks, and the circuit is a subgraph of this graph. Note that nodes can be defined at many levels of granularity; for instance, a finer-grained approach treats individual neurons in the MLP blocks as nodes. In this work, we choose coarser block-level nodes for MLPs in alignment with previous work (ACDC [@conmy2023towards], EAP-IG [@hanna2024faith], and Edge Pruning [@bhaskar2024finding]). An edge in this graph is a causal path between two nodes, where one node writes to the residual stream and the other reads from it. The mechanism for reading from and writing to the residual stream depends on the type of node: for attention heads, the head reads from the residual stream through its query, key, and value weights and writes through its output weights, and for MLP blocks, the block reads through its input weights and writes through its output weights (MoE works the same way, with a router to the specific MLP block).

## Seq2Seq Digit Transformers

In this study, we find circuits within **Seq2Seq Digit Transformers**. These models are small transformers of varying sizes (scaled-down GPT-2-style decoder-only transformers [@radford2019language], some with mixture-of-experts (MoE) blocks [@shazeer2017outrageously]), each trained to compute one or more known functions that map a sequence of input digits to a sequence of output digits, which it does with high accuracy. Our models are similar to those of @allenzhu2023physics, who train GPT-style models on synthetic context-free grammars and check their internals (hidden states and attention patterns) against a known algorithm. Algorithms for the Seq2Seq models range from computer science to pure mathematics to signal processing to physics and so on. These algorithms often require the model to compute several intermediate steps. For instance, Segment-Reverse-3 (SegRev3), which reverses the digits within each segment of the input delimited by the digit 3, requires both a reverse-only circuit and a 3-detector circuit.

# Domain Circuits

We define five different types of circuits, each responsible for a unique task in a model. Herein, for the sake of clarity, we focus on **domain** circuits (see Figure [1](#fig:circuit-classes)), which make up some of CircuitBench.

![**Opus 5.5 finds a domain circuit for the Schmitt trigger with 3 of the model's 36 nodes.** **(A)** General example of a circuit. **(B)** The Schmitt trigger, an algorithm that outputs the state of a latch: a digit ≤ 3 resets it to 0, a digit ≥ 6 sets it to 9, and the digits 4 and 5 leave it unchanged. **(C)** The domain circuit ('no hold band': inputs with no 4 or 5) that an agent (Opus 5.5) discovered.](images/circuit_classes.svg){#fig:circuit-classes}

**For a domain circuit, we condition on the input domain to collapse the model to a simpler algorithm.** The domain circuit is therefore responsible for implementing that simpler algorithm. For example, the Schmitt trigger (Figure [1B](#fig:circuit-classes)) reads the input one digit at a time and outputs the state of a latch: a digit ≤ 3 resets the latch to 0, a digit ≥ 6 sets it to 9, and the digits 4 and 5 leave it unchanged. A domain circuit on this model conditions on inputs with no 4 or 5. On these inputs, every digit sets or resets the latch, so each output digit depends only on the input digit at the same position (0 for a digit ≤ 3, 9 for a digit ≥ 6), and the circuit only has to implement this simpler map.

We score a domain circuit on inputs from its domain only: we **mean-ablate every node and edge outside the circuit (each node that is not in the circuit receives the mean output of the edge's sender node to the residual stream across thousands of inputs)**, and its accuracy is the share of these inputs on which all output digits are correct. The domain circuit that Opus 5.5 found for the Schmitt trigger uses under a tenth of the model's nodes (see Figure [1C](#fig:circuit-classes)).

# Agentic Circuit Discovery

We give an autonomous frontier coding agent the weights of a trained model (Seq2Seq) and a circuit specification, and nothing else. Working in a sandbox, the agent is tasked with finding the smallest possible circuit that is faithful to the task domain, and submits its circuit. A grader then runs and scores the circuit based on how large the circuit is (the smaller the better) and how accurate the circuit is on its task domain. All scores lie between 0 and 1, where a smaller circuit (fewer nodes and edges) scores higher. We also implement an accuracy floor for the circuits (0.9 for domain circuits and 0.8 for the other classes),[^floor] and any circuit whose accuracy falls below that floor receives a score of 0.

Concretely, a circuit that keeps $N$ of the model's $N_{\text{full}}$ nodes and $E$ of its $E_{\text{full}}$ edges has the sparsity score
$$S = \left(1 - \frac{N}{N_{\text{full}}}\right)\left(1 - \frac{E}{E_{\text{full}}}\right),$$
and its score is $S$ if its accuracy is above the floor, and 0 otherwise. By this score, among circuits that pass the accuracy floor, LoopMask's circuits are 38% sparser than those of Edge Pruning, the best prior automated method.

We evaluate the agents on problems from five circuit classes (domain, contrast, suppression, probe, and bridge), spanning a range of algorithms and model architectures.

# Results

## LoopMask

**The highest-scoring agents (Fable 5.2, GPT-6.3 Astra and Opus 5.5) converge on the same method, which we generalize and call LoopMask**. We release code for LoopMask at <https://github.com/dmodel-ai/loopmask_circuits>.

LoopMask runs in three steps (Algorithm [1](#alg:loopmask)): (1) a learned mask over the full model's nodes and edges, (2) a looped learned edge mask over the best circuit kept from (1), and (3) a final edge clean-up.

```{=html}
<div class="algorithm" id="alg:loopmask">
<div class="alg-caption"><strong>Algorithm 1</strong> LoopMask</div>
<div class="alg-head"><strong>Input:</strong> model graph <span class="math inline">G</span>; accuracy floor <span class="math inline">\tau</span></div>
<div class="alg-head"><strong>Output:</strong> circuit <span class="math inline">C = (N, E)</span> with nodes <span class="math inline">N</span> and edges <span class="math inline">E</span></div>
<div class="alg-head"><strong>Loss:</strong> <span class="math inline">\mathcal{L}_\lambda = \mathrm{CE} + \lambda \cdot f(|N|, |E|)</span></div>
<div class="alg-head"><strong>Check:</strong> <span class="math inline">C</span> <em>passes</em> if its validation accuracy <span class="math inline">\mathrm{acc}(C) \ge \tau + 0.01</span></div>
<div class="alg-step"><a href="#step-1"><strong>Step 1: Full-model learned mask</strong></a></div>
<div class="alg-line i0"><strong>for</strong> <span class="math inline">\lambda \in \{0.03,\ 0.1,\ 0.3,\ 1\}</span> <strong>do</strong></div>
<div class="alg-line i1">train hard-concrete gates (initially open) on all nodes and edges of <span class="math inline">G</span> to minimize <span class="math inline">\mathcal{L}_\lambda</span></div>
<div class="alg-line i1"><span class="math inline">C_\lambda \gets</span> nodes and edges whose gate rounds to <span class="math inline">1</span></div>
<div class="alg-line i0"><span class="math inline">P \gets \{\, C_\lambda : C_\lambda \text{ passes} \,\}</span></div>
<div class="alg-line i0"><strong>if</strong> <span class="math inline">P = \emptyset</span> <strong>then</strong></div>
<div class="alg-line i1"><span class="alg-cmt">▷ skip steps 2 and 3</span><strong>return</strong> the most accurate <span class="math inline">C_\lambda</span></div>
<div class="alg-line i0"><span class="math inline">C \gets</span> smallest circuit in <span class="math inline">P</span></div>
<div class="alg-line i0"><span class="math inline">\lambda^\star \gets</span> the <span class="math inline">\lambda</span> that produced <span class="math inline">C</span></div>
<div class="alg-step"><a href="#step-2"><strong>Step 2: Looped learned edge mask</strong></a></div>
<div class="alg-line i0"><span class="math inline">k \gets 1</span></div>
<div class="alg-line i0"><span class="alg-cmt">▷ stop after 8 failed tries in a row</span><strong>while</strong> <span class="math inline">k \le \min(8, |N|)</span> <strong>do</strong></div>
<div class="alg-line i1"><span class="math inline">v \gets</span> <span class="math inline">k</span>-th least impactful node, by cost <span class="math inline">\mathrm{acc}(C) - \mathrm{acc}(C \setminus \{v\})</span></div>
<div class="alg-line i1"><span class="math inline">C' \gets C \setminus \{v\}</span></div>
<div class="alg-line i1">using <span class="math inline">\lambda^\star</span>, train hard-concrete gates on all edges of <span class="math inline">G</span> among <span class="math inline">N \setminus \{v\}</span> to minimize <span class="math inline">\mathcal{L}_{\lambda^\star}</span></div>
<div class="alg-line i1"><span class="math inline">C'' \gets C' \setminus \{\, e : \text{gate of } e \text{ rounds to } 0 \,\}</span></div>
<div class="alg-line i1">remove dangling parts from <span class="math inline">C''</span></div>
<div class="alg-line i1"><strong>if</strong> <span class="math inline">C''</span> passes <strong>then</strong></div>
<div class="alg-line i2"><span class="math inline">C \gets C''</span>;&ensp;<span class="math inline">k \gets 1</span></div>
<div class="alg-line i1"><strong>else</strong></div>
<div class="alg-line i2"><span class="math inline">k \gets k + 1</span></div>
<div class="alg-step"><a href="#step-3"><strong>Step 3: Edge clean-up</strong></a></div>
<div class="alg-line i0"><span class="alg-cmt">▷ each edge tried once</span><strong>for</strong> each edge <span class="math inline">e \in E</span> <strong>do</strong></div>
<div class="alg-line i1"><span class="math inline">C' \gets C \setminus \{e\}</span>, dangling parts removed</div>
<div class="alg-line i1"><strong>if</strong> <span class="math inline">C'</span> passes <strong>then</strong></div>
<div class="alg-line i2"><span class="math inline">C \gets C'</span></div>
<div class="alg-line i0"><strong>return</strong> <span class="math inline">C</span></div>
</div>
```

[**1. Full-model learned mask:**]{#step-1} LoopMask assigns a gated mask between 0 and 1 to every node and edge of the model, and trains these masks with gradient descent inside a differentiable copy of the scoring function. The loss is the per-digit cross-entropy on the correct output digits plus λ times the expected fraction of nodes and of edges kept, akin to how we score the agent. Every mask starts open (1); after training, each is rounded to 0 or 1, and every node and edge at 0 is removed. LoopMask runs this step four times, once for each penalty (λ = 0.03, 0.1, 0.3, and 1), and keeps the circuit that scores best on the validation rows. Learned masks tend to be far more efficient than greedy search like ACDC, especially for larger models, as (a) testing nodes and edges one at a time takes far too long, and (b) each node may causally depend on another node in unpredictable ways that greedy methods cannot account for.

The agents try different types of gated masks. First, the agents attempt to apply a plain sigmoid, which often results in the gate settling at 0.5. This is less than ideal, as it leads to poorer-scoring circuits due to a sharper collapse. Second, some agents employ concrete gates [@louizos2018learning; @maddison2017concrete], which apply some noise and temperature to the sigmoid so that training pushes the gate close to 0 or 1 rather than 0.5. This is what the stronger models tend to use, and what our script uses.

[**2. Looped learned edge mask:**]{#step-2} Starting from the best circuit kept after step 1, and using its λ sparsity penalty, LoopMask repeats the following: (a) it drops the least impactful node, i.e., the one whose removal costs the least validation accuracy, (b) it trains a new, smaller learned mask on the edges among the remaining nodes, and (c) it rounds this mask to 0 or 1 and removes any dangling nodes and edges. If the resulting circuit still passes the accuracy floor, LoopMask keeps it; otherwise, it discards it and tries the next least impactful node, up to a total of eight tries.

[**3. Edge clean-up:**]{#step-3} Finally, LoopMask tries removing each remaining edge once (along with any nodes this leaves dangling), and keeps the removal if the circuit still passes the accuracy floor.

**Agentic add-ons:** On top of LoopMask, the agents add steps of their own. Two steps increase their scores the most: (a) a stronger loop, which tests many single-node removals in parallel and keeps the smallest circuit (after removing dangling edges), rather than the first that passes, and (b) adapting λ while the learned masks train. These give the agents a small bump over plain LoopMask.

## Comparison with Other Methods {#sec:comparison}

We compare the best agent's circuits (Fable 5.2 at max effort, 1-hour time budget)[^astra] with those of two standard automated methods, EAP-IG and Edge Pruning, and with those of LoopMask.

**EAP-IG** (edge attribution patching with integrated gradients) [@hanna2024faith; @sundararajan2017axiomatic; @syed2024attribution] is a standard automated circuit-discovery method that prunes the edges of a model. Each edge has a sender and a receiver node. EAP-IG scores every edge at once by running the model on a clean input and a corrupted input, taking the gradient of a task metric (here, the log-probability of the correct output digits) with respect to the input of each edge's receiving node, and multiplying it by the difference between the sender node's clean and corrupted outputs to the residual stream. This measures how much the metric would change if that one edge were switched to its corrupted value, and the circuit consists of the top-*n* edges, with the smallest *n* that clears the floor on validation rows.

**Edge Pruning** [@bhaskar2024finding] instead learns which edges to keep. Like LoopMask, it places a hard-concrete gate on every edge and node, but it trains the gates on the KL divergence between the full model's and the circuit's outputs, plus a Lagrangian term that drives the fraction of edges kept to a target. It does not retrain the learned mask on edges after each node removal, and also does not have LoopMask's loop. We train it at 10 targets from 0.3% to 25% of edges kept and keep the sparsest circuit that meets the accuracy floor.

![**Among circuits that pass the accuracy floor, the circuits that the agent and LoopMask discover are far smaller than those of Edge Pruning and EAP-IG.** Each bar shows the median size, across problems, of the best circuit that a method finds, with 95% intervals. **(A)** Circuit edges / model edges (log scale). **(B)** Circuit nodes / model nodes.](images/size_vs_accuracy.svg){#fig:size_vs_accuracy}

Among circuits that pass the accuracy floor, the agent's circuits have a score of 0.607 on average, far higher than those of Edge Pruning (0.389) and EAP-IG (0.362). They are also far smaller (6.1% of the model's edges and 34.8% of its nodes at the median, against 7.7% and 63.4% for Edge Pruning and 7.1% and 75.7% for EAP-IG; Figure [2](#fig:size_vs_accuracy)). However, the agent does not do better than the LoopMask script, whose circuits are 3% smaller among those that pass the accuracy floor: LoopMask has a score of 0.628 and keeps 4.8% of the edges and 34.4% of the nodes. Note that we only consider circuits that pass the accuracy floor when comparing circuit sizes, and LoopMask fails the floor more often than the agent (15.8% of runs against 1.7%), but LoopMask's passing circuits achieve a higher sparsity score.

::: claimbox
Among circuits that pass the accuracy floor, agents and LoopMask find circuits that are 36% and 38% sparser, respectively, than those of Edge Pruning, the best previous method.
:::

## CircuitBench: Comparing Frontier Agents

We run 12 frontier models on CircuitBench: six Claude models [@anthropic2026opus47; @anthropic2026fable5; @anthropic2026opus5; @anthropic2026fable51; @anthropic2026opus55; @anthropic2026fable52] at max effort, GPT-6.1 Sol [@openai2026gpt61sol], GPT-6.3 Astra [@openai2026gpt63astra], Gemini 4 Neon [@google2026gemini4neon], Gemini 4 Carbon [@google2026gemini4carbon], Kimi K3.1 Pro [@moonshot2026kimik31pro], and GLM-5.3 [@zai2026glm53]. We report each model's mean score.

See Figure [3](#fig:price_and_release_score), which plots every model's mean score against its cost per run (A) and its release date (B).

![**Frontier Claude, GPT and Gemini models lead the price--score Pareto frontier curve, and Claude models' best mean scores rose substantially from 0.331 to 0.598 over 2026.** Each data point is a model's mean score, rounded to two decimals. **(A)** Mean score against cost per run. The purple line and shading mark the price--score frontier. **(B)** Mean score against the model's release date. The step line marks the best mean score to date. Open-weight models are months behind frontier models in score, and the model scores are increasing consistently over time.](images/price_and_release_score.svg){#fig:price_and_release_score}

**GPT-6.1 Sol is the most cost-efficient agent.** It scores 0.567 at just \$2.32 per run. Fable 5.2, GPT-6.3 Astra, Opus 5.5 and Gemini 4 Carbon score slightly higher (0.573 to 0.604), but they cost significantly more; Fable 5.2 and GPT-6.3 Astra in particular cost more than five times as much per run as GPT-6.1 Sol.

**Scores rose quickly across releases.** The best Claude model's mean score rose from 0.331 for Opus 4.7 in April 2026 to 0.598 for Fable 5.2 in November 2026.

**Open-weight models trail by four to four and a half months.** The two open-weight models, Kimi K3.1 Pro and GLM-5.3, score 0.434 and 0.328, respectively. On score alone, Kimi K3.1 Pro (released in October 2026) scores just below Fable 5 (0.480), which was released four and a half months prior, and similarly, GLM-5.3 (released in August 2026) was released around two months later than Fable 5 (and scores worse).

# Limitations

**Small models with known algorithms:** Every Seq2Seq model in CircuitBench is a small transformer trained on a known algorithm with explicit ground truth and data distributions, whereas in large-scale LLMs, circuit behaviors are almost never as well defined, so CircuitBench may not scale well to circuits in larger frontier models. However, this also comes with two advantages. First, because each model's function is known exactly, every circuit can be scored automatically and exactly. Second, because the models are separately trained, their circuits do not appear in any prior work, so an agent cannot simply recall an answer and has to actually find the circuit itself.

**Coarse nodes:** Our nodes consist of attention heads and MLP/MoE blocks. Circuits made up of specific neurons or SAE features, for instance, may yield different results.

**Finding a circuit is not explaining it:** It would be interesting to experiment with how well agents can also derive the purpose of each node in the circuit. As future work, an agent that explains circuits, such as HyVE [@khan2026language], could be run on top of our pipeline to work out what each component of a discovered circuit does.

# Conclusion

In this blog post, we show that frontier agents can find a new algorithm for discovering circuits, in particular, LoopMask, which repeatedly trains learned masks on nodes and edges of the model and repeatedly removes nodes and edges. We find that the best agents outperform EAP-IG and Edge Pruning, and their extra steps on top of LoopMask find sparser circuits, but because we only consider circuits that pass the accuracy floor when comparing circuit sizes, and LoopMask fails the floor more often than the agents, LoopMask achieves a higher sparsity score. Additionally, we introduce CircuitBench; from this, we find that agents' scores rose quickly across 2026 model releases, and the open-weight models we tested trail the frontier models by four to four and a half months.

As agent evals and post-training become more and more central to improving the performance of frontier models, we can anticipate more and more ambitious circuit-related problems being solvable with agents, and we hope CircuitBench can serve as the foundation. For next steps, we plan to scale up CircuitBench with more problems from the other circuit classes, run LoopMask on larger models and on finer nodes such as SAE features, and test whether agents can also describe what each node of a circuit does.

::: correction
**Correction (December 17, 2026):** We revised the numbers in this post in two ways. (a) When we say that method A's circuits are X% sparser than method B's, X is now $1 - S_B / S_A$, where $S_A$ and $S_B$ are the two methods' sparsity scores. (b) When we compare circuit sizes, we only consider circuits that pass the accuracy floor.
:::

[^astra]: GPT-6.3 Astra, the other highest-scoring agent, scores about the same as Fable 5.2 (about 0.600).

[^floor]: The floor is lower for contrast circuits because their accuracy on the held-out inputs is a product of two accuracies.

# References

::: {#refs}
:::
