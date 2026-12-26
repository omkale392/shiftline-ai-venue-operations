# Floor 1.0 model card

## Scope

The input is an English maintenance note. The output is a ranking over display, facilities, network, payment, print and safety. The output informs a suggestion. It does not merge tickets, make payments or contact anyone.

## Training and inference

- 168 short synthetic training notes in `ml/train.txt`, 28 per class.
- Binary word features and padded character trigrams. Character features receive a weight of 0.36. Smoothed inverse document frequency and L2 normalisation limit the influence of common and repeated words.
- Multiclass logistic regression with C = 24. The exported file stores 1,360 feature rows, class weights and intercepts.
- The JavaScript scorer computes the same softmax distribution without a network request. Tests compare eight probes against scikit-learn with absolute tolerance 0.000001.
- The evidence panel shows positive contributions to the top class logit, grouping shared trigrams under the first word containing them. These are approximate explanations.

The score is uncalibrated. The classifier abstains when no full word is recognised, the largest score is below 0.46, or the lead over the next class is below 0.14. Those are demo thresholds. A separate safety cue rule can override a low score.

## Reproducible evaluation

Run `npm run evaluate` for the confusion matrix and failure examples. **Model lab** uses exactly the same holdout.

| Measure | Result |
| --- | --- |
| Separate synthetic examples | 48, eight per class |
| Correct first choice | 47 of 48 |
| Macro F1 | 0.979 |
| Sent for manual classification | 7 of 48 |
| Correct among non-abstained cases | 41 of 41 |
| Coverage before safety and asset rules | 85.4% |

The note “Kiosk has a purple stripe across the picture” should be classed as display. The top prediction is safety with a score of about 0.42. The abstention policy passes this case to a person. This is a useful example of the difference between ranking a class and being confident enough to recommend it.

All notes were created for this prototype. The training and evaluation sets share vocabulary and authorship. These numbers cannot establish field accuracy, production readiness or risk reduction. The safety pattern can miss paraphrases or flag negations. The model also struggles with short descriptions, new equipment, multiple simultaneous faults and languages other than English.

A pilot would need independent annotations, venue and time-based splits, class-specific recall, risk-weighted error costs, and evaluation of duplicate suggestions separately from text classification. Human overrides and incident outcomes would inform future threshold changes.
