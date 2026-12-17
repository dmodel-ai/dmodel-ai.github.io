---
title: 'Scaling RLVR for Automated Interpretability with Sparse Autoencoder Feature Descriptions'
author: 'Shaurya Jain^\*^, Adam Scherlis, Alexana Dubois<br><span class="author-note">\* Core contributor</span>'
bibliography: references.bib
link-citations: true
---

[$d_{\text{model}}$]{.dmodel} *creates reinforcement learning (RL) environments that improve AI agents' ability to work on the most challenging, meaningful problems in interpretability and alignment. Here, we show how one of our simplest environments improves a model's performance at a core interpretability task: describing sparse autoencoder features.*

# Introduction

To prevent models from causing harm, we need to understand what drives their behavior. When researchers at OpenAI fine-tuned GPT-4o on insecure code, they found that the model produced malicious answers to questions unrelated to coding [@betley2025emergent]. They were able to trace the cause of this behavior to a "toxic persona" feature [@wang2025persona] using a sparse autoencoder (SAE) and automated interpretability.

SAEs separate model activations into features [@bricken2023monosemanticity; @cunningham2023sae], but they alone cannot label features. Without the ability to label features, we cannot diagnose which ones are causing harmful model behavior. Automated interpretability, however, allows for labeling the huge number of features SAEs can have without any human intervention! [@bills2023language]

So why not just use automated interpretability to label every feature? The downside of this process is that **high-quality descriptions are costly to make and therefore difficult to scale.** For example, describing all 262,144 features of a single SAE on one layer of Gemma 2 2B [@lieberum2024gemmascope] using Claude Sonnet 5.5 [@anthropic2026sonnet55] would cost over \$100,000 (see [Figure 1](#fig:sae-heldout-cost-score)).

We aim to close the gap between closed-source frontier models and cheaper open-weight models for automated interpretability. To do so, we need a reliable way to measure what makes a good SAE description.

OpenAI  [@bills2023language] proposed scoring neuron descriptions with an explain-then-simulate process where one model writes a description of a neuron and then a second model reads that description, and uses it to predict how strongly the neuron fires on new text. The description can then be scored by correlation between those predictions and the neuron's true activations. Because this score is computed automatically against ground truth, it can be treated as a verifiable reward, just like checking a math answer or running code against unit tests. We used this reward for SAE descriptions to train a cheaper open-weight model for automated interpretability with reinforcement learning.

# Results

We fine-tuned DeepSeek V4.1 Flash 1017 with thousands of our environments to perform roughly at the level of Claude Sonnet 5.5 and beat or approach the performance of other frontier models. We used the [Fireworks Training API](https://docs.fireworks.ai/fine-tuning/training-api/introduction) [@fireworks2026trainingapi].

::: {#fig:sae-heldout-cost-score .sae-figure}
```{=html}
<div class="saefig" data-fig="1"></div>
```

::: figcaption
Mean grade on the held-out sparse autoencoder feature-description problems (graded by GLM-5.3-flash [@zai2026glm53flash; @glm5team2026glm5vibecodingagentic]) against cost per description (log scale). All models run at maximum reasoning effort. Fine-tune is the base DeepSeek V4.1 Flash 1017 [@deepseekai2026deepseekv41flash; @deepseekai2026v41flash1017] after our training. Models: Claude Opus 5.5 [@anthropic2026opus55], Claude Sonnet 5.5 [@anthropic2026sonnet55], Claude Haiku 5.5 [@anthropic2026haiku55], Claude Fable 5.2 [@anthropic2026fable52], GPT-6.2 Sol and Astra [@openai2026gpt62], Gemini 4 Carbon [@gdm2026gemini4carbon] and Neon [@gdm2026gemini4neon], Kimi K3.1 Pro [@moonshot2026kimik31pro], Grok 4.7 [@xai2026grok47], and StepFun Step 5 [@stepfun2026step5]. The lines show the best score available at or below each price, with and without our model.
:::
:::

At a high level, the behavior of the trained model changes to include additional details beyond which tokens fired, such as conditions that separate firing from non-firing. In turn, SAE descriptions become more precise.

::: {#fig:visit-contrasts .sae-figure}
```{=html}
<div class="saefig" data-fig="2"></div>
```

::: figcaption
How descriptions changed from the untrained to the trained model, for three training problems. In each problem, the trained description names the condition that separates firing from look-alike tokens (bold). The bracketed number in each description box is that single description's score. The green numbers under each feature are the mean score over rollouts at each point in training. Below each row are seed excerpts the agent saw, with the peak token highlighted, plus near-miss controls from the grader panel. A near-miss is a look-alike excerpt that fits the untrained description but on which the feature does not fire at all (activation = 0.00). A good description should predict these as zero. Every number on the right of the seed excerpts is the raw SAE activation of the highlighted token, not a description score.
:::
:::

As an example, we also compare our model's descriptions with those publicly available on Neuronpedia [@lin2023neuronpedia]. Based on Neuronpedia's [public exports](https://docs.neuronpedia.org/api-and-data/exports), most of its descriptions come from GPT-4o mini [@openai2024gpt4omini] and Gemini 2.5 Flash-Lite [@gdm2025gemini25flashlite], which score 0.312 and 0.322 under our setup at \$0.0014 and \$0.0026 per description, respectively.

Our descriptions are longer but more specific, and that can transform what a feature appears to mean. Take the example in [Figure 3](#fig:neuronpedia-vs-ours): Neuronpedia's description identifies only the kind of content the feature responds to ("email addresses, file names, or version numbers"). Our trained model's description not only provides a fuller description ("identifiers, numbers, URLs, versions, timestamps and addresses") but also identifies that repetition is what triggers the feature ("Fires on later copies of a token/string repeated earlier in the document"). We think these more complex descriptions would make for a great addition to Neuronpedia.

::: {#fig:neuronpedia-vs-ours .sae-figure}
```{=html}
<div class="saefig" data-fig="3"></div>
```

::: figcaption
Neuronpedia's description vs. our trained model's description of the same feature, both scored by our grader (number in brackets). Below the descriptions, a seed excerpt with each token shaded by the feature's raw SAE activation (darker is stronger; unshaded tokens are exactly 0).
:::
:::

Our model's descriptions also revealed some rather exotic SAE features. In [Figure 4](#fig:exotic-features), we highlight two interesting features, labeled by Neuronpedia as "AI uncertainty/questioning" and "apologetic responses," compared to our model's descriptions.

::: {#fig:exotic-features .sae-figure}
```{=html}
<div class="saefig" data-fig="4"></div>
```

::: figcaption
Two features we found especially interesting, neither of which our model was trained on. Every row shows Neuronpedia's label and a typical description from our trained model, each with its own score from our grader (number in brackets). Below each row, a gray note summarizes what the feature does, with example text where the highlighted token is where it fires.
:::
:::

In our setup, agents do not run the model they are describing. Instead, we provide excerpts and activations at positions in those excerpts, and limit the number of turns the agent has to generate an answer. We found that when we provide agents access to run the model, they performed *worse* in describing most features. In our experience, lower performance is the result of an agent overthinking the description, over-indexing on minor cues, and struggling to identify the general pattern features fire on. We plan to address this performance issue by scaling the data and designing more clever task curricula.

We also note that training a model with hundreds of environments does not substantially improve the model, but scaling to thousands does.

To verify that the improvements were not specific to our judge model (GLM-5.3-flash), we regraded descriptions under different judge models; the relative rankings stayed essentially the same. More intelligent models generally make stronger simulations, even from weaker descriptions. However, in practice, we found that using a stronger judge results in a roughly uniform lift across our evaluation set. With Opus 5.5 as the judge model, the score lift was about 0.09 across the board.

## In summary: {#in-summary .unnumbered}

- our descriptions beat every open model we evaluated and approach the best-source models for a fraction of the cost;

- our model generates more specific SAE descriptions than public labels;

- agents who experimented with the model produced worse-performing descriptions;

- training on thousands of environments, not hundreds, makes a difference for model improvement; and

- changing the judge model does not affect ranking.

# Implications

Training models with verifiable rewards can make automated interpretability better and cheaper. We think that the same recipe should extend beyond SAE features to neurons, attention heads, and other model components. For the interpretability and alignment community, this approach could bring analyses previously too expensive to run at scale within reach in 2027.

We think that different types of feature-level and model-component descriptions could have diverse downstream use cases, such as white-box monitoring and misalignment localization, among other AI alignment and safety applications.

# What's next

We plan to continue training and adjust our data and infrastructure before scaling further. We are looking forward to releasing more results using our more ambitious interpretability and alignment environments!

We are also considering releasing some ways to access our model for descriptions. If you are as excited by these early results as we are, or have use cases for our model, reach out to <info@dmodel.ai>

# References {.unnumbered}

::: {#refs}
:::
