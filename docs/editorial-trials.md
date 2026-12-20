# German drafting trial, 20 December 2026

Keep approval manual. Neither writer delivered a complete edition. For further supervised work, try Llama 3.3 first on stories with nuanced conditions. Its B1 bank draft preserved existing appointments, their times and the new location. Its opening still implied the whole bank was moving. The evidence only established a change to the consultation venue. A model review accepted that wording.

## Method

The same five fictional packets covered local transport, park seating, bank appointments, a proposed film series and a running event. No publisher content was sent. Each edition had two A2, two B1 and one B2 task. All runs used temperature 0.2 and at most one rewrite per story. A separate call to the same model checked the article and vocabulary when earlier checks passed. Manual means eligible for a person to inspect. No articles were approved.

The initial structured article experiments returned stray model markers, short copy and an empty vocabulary list. Version 4 requested plain prose and retained structured vocabulary and review. Figures below are the original observations before correcting a false rejection of German punctuation. Each row represents one run. Call counts include corrections. Seconds sum request durations.

| Writer and scenario | Draft calls | Word calls | Reviews | Input tokens | Output tokens | Seconds | Neurons | Manual / 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Llama 3.3 70B, empty | 9 | 2 | 1 | 6308 | 1895 | 43.7 | 556.33 | 1 |
| Llama 3.1 8B, empty | 6 | 4 | 4 | 7951 | 4942 | 24.5 | 205.06 | 1 |
| Llama 3.3 70B, reuse | 10 | 0 | 1 | 6937 | 1373 | 27.5 | 466.19 | 1 |
| Llama 3.3 70B, repair | 7 | 3 | 1 | 5483 | 1902 | 56.9 | 535.76 | 1 |

The four measured runs used 1,763.34 Neurons. Three preliminary runs used 850.89. Across all 81 requests the unrounded measurements sum to 2,614.22 Neurons after rounding once. These numbers come from response usage fields. They exclude unrelated account activity. Failed drafts often skipped vocabulary and review, so these runs cannot establish the cost of a successful daily edition.

## What to fix next

- A2 drafts repeatedly missed the minimum. The bus story stayed below 60 words even after correction. Supply more independently checked details or select another event. Keep the minimum and reject padding.
- Requiring exact dictionary forms ahead of time caused unnecessary failures. Prefer selecting useful words after drafting and checking their senses manually. The smaller model once invented a time difference between Berlin and Munich in an example. Check examples as carefully as the article.
- The previous validator mistook a colon before a list of routes for a link. Local replay now accepts that punctuation. The replay does not add a review or change any measured result.
- Repeat on new authorized packets and require reliable full editions, verified dictionary forms and manual editorial sign-off before considering automation.
